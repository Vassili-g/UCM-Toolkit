/**
 * Le domaine `structure` de l'interface : il demande au sandbox les constats et les corrections de structure, ignore une réponse dont la
 * demande est remplacée, puis range leurs cartes dans les sections de l'onglet Constats (`tokens/panneau.ts`) : les constats à régler
 * dans Figma et les corrections de variables manquantes, de crans, de modes et de scopes, chacun dans le conteneur de sa catégorie.
 * Les cases arrivent décochées, sauf celles du renommage de vocabulaire, du remplacement unique d'alias C20 et d'une liaison de style aux
 * valeurs égales (C96). Le pied commun de l'onglet (`tokens/cochage.ts`) compte les cases cochées des renommages et des
 * corrections de structure ; Appliquer envoie d'abord les renommages, puis les corrections de structure que ce module envoie ici.
 * Après l'écriture, les variables du tableau se relisent avant la structure (`relireLesVariables`).
 * Le panneau tire le compte de l'onglet des cartes que ce module lui livre. Pendant une analyse, les cartes de la révision précédente
 * restent affichées : leurs cases, leurs gestes de section et leurs boutons d'Ignorer sont désactivés tant que la structure manque, et
 * Appliquer l'est tant que l'analyse n'est pas finie, noms compris.
 * Le lien « Télécharger le rapport d'analyse » est au pied des onglets (`rapport.ts`) ; il joint la durée du rendu mesurée ici.
 */
import { choisirUnDossier, type RegleDAlias } from '@ucm-kit/core/controles';
import type { DemandeDeStructure, EchecDeLecture, IgnoresDeStructure, MessageDeStructure } from '../../messages/structure';
import type { Constat, Correction } from '../../messages/commun';
import type { Coquille } from '../nomenclature/coquille';
import { QUESTIONS } from '../tokens/panneau';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { TEXTES } from '../textes';
import { monterLePied } from '../tokens/cochage';
import type { AccesAuTableau } from '../tokens/lienVersLeTableau';
import { monterAFaire } from './aFaire';
import { rendreLesMorceaux } from 'ucm-plugin-socle/src/ui/Morceaux';
import { entreesDAliasAttendus, enMorceaux, grouperLesAliasAttendus } from './carte';
import { creerHoteDeCartes } from '../virtualisation';
import { monterLesCorrections } from './corrections';
import { estUneQuestionDeStructure, GROUPES_DES_CARTES, lireLInformationDuTheme, lireLesConstats, lireLesCorrections, type GroupeDeConstat, type Noms } from './lecture';
import { creerLesMesuresDuPanneau, monterLeRapportDeTokens } from './rapport';
import { lireLesStylesGardes, monterLesStylesEnDur } from './stylesEnDur';

export interface OptionsDeStructure {
  readonly envoyer: (message: DemandeDeStructure) => void;
  /**
   * Relit les variables après une écriture ; l'hôte appelle `demander` quand cette lecture finit, réussie ou non. Le tableau montre ainsi les
   * valeurs écrites. Absent, seule la structure se relit.
   */
  readonly relireLesVariables?: () => void;
  /** Range les règles d'alias avec la réponse à la question d'un dossier hors règle, comme la Configuration le fait. */
  readonly rangerLesRegles?: (regles: readonly RegleDAlias[]) => void;
  /** Le relevé courant, lu au moment du rendu : une variable se retrouve par sa clé ou par son nom entier. */
  readonly noms: Noms;
  /** Montre dans le tableau les variables d'une carte (P60) ; absent, aucune carte n'a de bouton. */
  readonly tableau?: AccesAuTableau;
  /** Demande au sandbox les mesures du mode Tokens ; absent, le lien du rapport ne se monte pas. */
  readonly preparerLeRapport?: (auRetour: (mesures: string | null) => void) => void;
  readonly telecharger?: (nom: string, contenu: string, type: string) => void;
  readonly maintenant?: () => Date;
  /** Reçoit les constats des styles (C95) pour ouvrir les onglets en structure libre. */
  readonly surLesStyles?: (constats: readonly Constat[]) => void;
  readonly horsUcm?: () => boolean;
  /** Appelée après le rendu de chaque réponse `structure` retenue, que ce soit la lecture d'un Actualiser ou celle d'un Ignorer. */
  readonly apresLaStructure?: () => void;
  /** Rend le dernier lot écrit accessible dans l'Historique. */
  readonly surLotDeVariables?: (nombre: number) => void;
  /** L'horloge du rendu, en millisecondes. */
  readonly horloge?: () => number;
}

export interface Structure {
  /** Range la taille du message `releve`, reçu par l'application : le rapport la joint. */
  noterLaTaille(message: 'releve', octets: number): void;
  /** Demande une nouvelle lecture ; la réponse d'une demande plus ancienne est ignorée. */
  demander(): void;
  recevoir(message: MessageDeStructure): void;
}

export function monterStructure(coquille: Coquille, { envoyer, relireLesVariables, rangerLesRegles, noms, tableau, preparerLeRapport, telecharger, maintenant, apresLaStructure, surLesStyles, horsUcm, surLotDeVariables, horloge = () => globalThis.performance?.now() ?? Date.now() }: OptionsDeStructure): Structure {
  const mesures = creerLesMesuresDuPanneau();
  let derniereStructure: Extract<MessageDeStructure, { type: 'structure' }> | null = null;
  const rapport = preparerLeRapport
    ? monterLeRapportDeTokens({ preparer: preparerLeRapport, mesures, structure: () => derniereStructure, ...(telecharger ? { telecharger } : {}), ...(maintenant ? { maintenant } : {}) })
    : null;
  if (rapport) coquille.pied.append(rapport.element);
  /** Les demandes de ce domaine se numérotent à part : prendre un numéro du compteur de l'application décalerait celui de la vue composant. */
  let compteur = 0;
  const nouvelleDemande = (): number => (compteur += 1);
  let demande: number | null = null;
  let demandeDApplication: number | null = null;
  /** Les lignes du dernier lot envoyé : la ligne verte du résultat en tire la demande de publier la library. */
  let envoyees: readonly string[] = [];
  let recu: { readonly constats: readonly Constat[]; readonly corrections: readonly Correction[]; readonly ignores: IgnoresDeStructure; readonly echec?: EchecDeLecture; readonly pageDifferente?: true; readonly reglesDAlias?: readonly RegleDAlias[] } | null = null;

  /** Un geste d'Ignorer prend un numéro neuf : la réponse est la relecture de la structure, et celle d'une lecture plus ancienne est laissée. */
  const demanderAvec = (message: (numero: number) => DemandeDeStructure): void => {
    demande = nouvelleDemande();
    envoyer(message(demande));
  };
  const { tokens } = coquille;
  /**
   * Chaque catégorie a un conteneur que le panneau attache dans sa section ; dedans, un sous-conteneur par module (`display: contents`),
   * les corrections d'abord. Les modules y remplacent leurs cartes sans toucher à celles de l'autre.
   */
  const sousHote = (categorie: Parameters<typeof tokens.hote>[0]): HTMLElement => {
    const sous = document.createElement('div');
    sous.className = 'structure-groupe';
    tokens.hote(categorie).append(sous);
    return sous;
  };
  const hotesDeCorrections = { manquantes: sousHote('manquantes'), crans: sousHote('crans'), modes: sousHote('modes'), scopes: sousHote('scopes'), rangement: sousHote('rangement'), alias: sousHote('alias'), textes: sousHote('textes'), ombres: sousHote('ombres') };
  const hotesDAFaire = Object.fromEntries(GROUPES_DES_CARTES.map((groupe) => [groupe, sousHote(groupe)])) as Record<GroupeDeConstat, HTMLElement> & { textes: HTMLElement; ombres: HTMLElement };
  /** Les listes longues ne gardent que les cartes à question sous la puce Questions du sommaire. */
  const questionsSeules = (): boolean => tokens.choix() === QUESTIONS;
  const garderUnEcart = (constat: string): void => demanderAvec(numero => ({ type: 'garder-un-ecart-de-paire', demande: numero, constat }));
  /**
   * La réponse à une question. Celle d'un dossier hors règle est un réglage : elle se range comme dans la Configuration, puis la structure se
   * relit. Sans les règles reçues, rien ne part : une liste vide effacerait les règles rangées.
   */
  function repondreAuLien(constat: string, choix: string): void {
    const dossier = recu?.constats.find(({ id, faits }) => id === constat && faits.genre === 'dossier-hors-regle');
    if (dossier === undefined) return demanderAvec((numero) => ({ type: 'repondre-au-lien', demande: numero, constat, choix }));
    const regles = recu?.reglesDAlias;
    if (regles?.length) {
      const { collection, sorte, dossier: nom } = dossier.faits;
      rangerLesRegles?.(choisirUnDossier(regles, String(collection), sorte === 'couleur' ? 'COLOR' : null, String(nom), choix === 'voulu' ? 'voulu' : 'signaler'));
    }
    demander();
  }
  const garderUnEcartDeJeu = (constat: string): void => demanderAvec(numero => ({ type: 'garder-un-ecart-de-jeu', demande: numero, constat }));
  const stylesEnDur = monterLesStylesEnDur({ textes: sousHote('textes'), ombres: sousHote('ombres') }, questionsSeules, { garder: garderUnEcart }, tableau ?? null);
  const aFaire = monterAFaire(hotesDAFaire, tokens.ignores, tableau ?? null, {
    ignorerPourLaPalette: (constat, justification) => demanderAvec((numero) => ({ type: 'ignorer-constat-de-structure', demande: numero, constat, justification })),
    ignorerDansLeFichier: (role, justification) => demanderAvec((numero) => ({ type: 'ignorer-role', demande: numero, role, justification })),
    nePlusIgnorerLeConstat: (constat) => demanderAvec((numero) => ({ type: 'retablir-constat-de-structure', demande: numero, constat })),
    nePlusIgnorerLeRole: (role) => demanderAvec((numero) => ({ type: 'retablir-role', demande: numero, role })),
    repondreAuLien,
    garderUnEcart,
    garderUnEcartDeJeu,
    nePlusGarderUnEcart: (constat) => demanderAvec((numero) => ({ type: 'ne-plus-garder-un-ecart', demande: numero, constat })),
    fusionner(constat, garder) {
      envoyees = [constat];
      demandeDApplication = nouvelleDemande();
      envoyer({ type: 'fusionner-variables', demande: demandeDApplication, constat, garder });
    },
  }, questionsSeules, noms.rampe, horsUcm, true);
  const aliasGroupes = creerHoteDeCartes(sousHote('alias'), questionsSeules);
  const hoteDuResultat = document.createElement('div');
  hoteDuResultat.className = 'page-stack';
  let recompter = (): void => {};
  const corrections = monterLesCorrections({ aliasARegrouper: true, element: hoteDuResultat, hotes: hotesDeCorrections, auChangement: () => recompter(), questionsSeules, tableau,
    garderUnEcart,
    garderUnEcartDeJeu,
    ignorer(constats, justification) {
      for (const constat of constats) demanderAvec((numero) => ({ type: 'ignorer-constat-de-structure', demande: numero, constat: constat.id, justification }));
    },
  });
  for (const categorie of Object.keys(hotesDeCorrections) as (keyof typeof hotesDeCorrections)[]) tokens.poserLesGestes(categorie, corrections.gestes[categorie]);
  /** L'information de QV-4 : en tête du mode Tokens, avant la ligne verte du résultat. */
  const hoteDeLInformation = document.createElement('div');
  hoteDeLInformation.className = 'page-stack';
  hoteDeLInformation.hidden = true;
  /** L'échec de la lecture (E4.2) : l'alerte tient la place du « tout est bon » que des listes vides laisseraient croire. */
  const hoteDeLEchec = document.createElement('div');
  hoteDeLEchec.className = 'page-stack';
  hoteDeLEchec.hidden = true;
  const hoteDeLaPage = document.createElement('div');
  hoteDeLaPage.className = 'page-stack';
  hoteDeLaPage.hidden = true;
  tokens.haut.append(hoteDeLEchec, hoteDeLInformation, hoteDeLaPage, hoteDuResultat);
  const pied = monterLePied({
    hote: tokens.pied,
    analyseEnCours: () => tokens.attente().structure || tokens.attente().noms,
    renommages: coquille.renommages(),
    structure: {
      idsCoches: corrections.idsCoches,
      lignes: corrections.nombre,
      toutCocher: () => corrections.toutCocher(),
      relire: relireApresUneEcriture,
      ecrire(ids) {
        envoyees = ids;
        demandeDApplication = nouvelleDemande();
        envoyer({ type: 'appliquer-structure', demande: demandeDApplication, ids });
      },
    },
  });
  recompter = pied.recompter;
  tokens.surAttente(() => {
    const perimee = tokens.attente().structure;
    corrections.figer(perimee);
    aFaire.figer(perimee);
    stylesEnDur.figer(perimee);
    pied.recompter();
  });

  function rendre(): void {
    const constats = recu ? lireLesConstats(recu.constats, noms, true) : null;
    const questions = new Set(recu?.constats.filter(estUneQuestionDeStructure).map(({ id }) => id));
    aFaire.poser(constats, recu ? { constats: lireLesConstats(recu.ignores.constats, noms), roles: recu.ignores.roles, gardes: [...lireLesConstats(recu.ignores.gardes ?? [], noms), ...lireLesStylesGardes(recu.ignores.gardes ?? [])], justifications: recu.ignores.justifications, justificationsDesRoles: recu.ignores.justificationsDesRoles } : undefined, questions,
      recu ? { constats: recu.constats, ignores: recu.ignores.constats, gardes: recu.ignores.gardes ?? [] } : undefined);
    stylesEnDur.poser(recu?.constats ?? []);
    surLesStyles?.(recu?.constats ?? []);
    corrections.poser(recu ? lireLesCorrections(recu.corrections, noms, recu.constats, true) : null, recu ?? undefined);
    aliasGroupes.poser(grouperLesAliasAttendus(entreesDAliasAttendus(recu?.constats ?? [], [...aFaire.cartesDAlias(), ...corrections.cartesDAlias()])), true);
    const information = recu ? lireLInformationDuTheme(recu.constats) : null;
    hoteDeLInformation.hidden = information === null;
    if (information === null) hoteDeLInformation.replaceChildren();
    else {
      const phrase = document.createDocumentFragment();
      phrase.append(...rendreLesMorceaux(enMorceaux(information.phrase)));
      hoteDeLInformation.replaceChildren(creerAlerte('info', { texte: phrase, meta: information.statut }));
    }
    const pageDifferente = recu?.pageDifferente === true;
    hoteDeLaPage.hidden = !pageDifferente;
    if (pageDifferente) hoteDeLaPage.replaceChildren(creerAlerte('info', { texte: TEXTES.pageDifferente }));
    else hoteDeLaPage.replaceChildren();
    const echec = recu?.echec;
    hoteDeLEchec.hidden = echec === undefined;
    if (echec === undefined) hoteDeLEchec.replaceChildren();
    else hoteDeLEchec.replaceChildren(creerAlerte('verifier', { texte: TEXTES.lectureDeStructureEchouee[echec] }));
    tokens.poserLaStructure(recu ? { constats: recu.constats, corrections: recu.corrections, noms, partielle: echec !== undefined, horsUcm: horsUcm?.() } : null);
  }

  function demander(): void {
    demande = nouvelleDemande();
    envoyer({ type: 'lire-structure', demande });
  }

  /** Les renommages ou les corrections sont écrits : le relevé affiché, puis les constats, datent d'avant. */
  function relireApresUneEcriture(): void {
    if (relireLesVariables) relireLesVariables();
    else demander();
  }

  return {
    noterLaTaille: (message, octets) => mesures.noterLaTaille(message, octets),
    demander,
    recevoir(message) {
      if (message.type === 'structure') {
        if (message.demande !== demande) return;
        derniereStructure = message;
        mesures.noterLaTaille('structure', JSON.stringify(message).length);
        const debut = horloge();
        recu = { constats: message.constats, corrections: message.corrections, ignores: message.ignores, ...(message.echec ? { echec: message.echec } : {}), ...(message.pageDifferente ? { pageDifferente: true as const } : {}), ...(message.reglesDAlias ? { reglesDAlias: message.reglesDAlias } : {}) };
        rendre();
        mesures.noterLeRendu(horloge() - debut);
        rapport?.poser(true);
        apresLaStructure?.();
        return;
      }
      if (message.demande !== demandeDApplication) return;
      demandeDApplication = null;
      corrections.appliquee(envoyees, message.ecrites, message.sautees, message.sansAnnulation);
      if (message.ecrites > 0) surLotDeVariables?.(message.ecrites);
      pied.structureRevenue();
      relireApresUneEcriture();
    },
  };
}
