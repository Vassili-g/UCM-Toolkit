/**
 * Le panneau des constats du mode Composant : le résumé du composant, puis ce que l'analyse en dit. Chaque état de l'analyse a son
 * écran : aucune sélection, structure libre, library à choisir, pas encore analysé, en cours, arrêtée, annulée, partielle, sans
 * constat, périmée. Une analyse partielle, annulée ou arrêtée ne dit jamais « aucun constat ».
 *
 * Une analyse rendue se lit par élément du composant (`../panneau/elements.ts`) : un sommaire de puces, puis une section par élément qui
 * a des points. Dans une section, les corrections (`corrections/`), les questions (`questions/`), puis ce qui reste à faire dans Figma
 * (`ignores/`). « Tout » montre les Bloquants en tête, les sections, puis les éléments tenus ; une puce choisie ne montre que son élément.
 * Une section s'ouvre d'elle-même jusqu'à cinq points, ou quand elle est seule ; le choix du designer survit à une nouvelle analyse du
 * même sujet et tombe quand le sujet change.
 *
 * Les constats `info` ne sont pas des points : ils forment la section Informations, après les éléments tenus de « Tout », repliée à
 * l'arrivée. Ils ne comptent ni dans le résumé, ni dans le sommaire.
 */
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { creerJauge } from 'ucm-plugin-socle/src/ui/Jauge';

import type { LectureDeComposant } from '../../composant';
import type { Constat } from '../../messages/commun';
import type { Application } from '../application';
import { analyseApplicable, selectionPermise, calculEnCours, demandeDAnalyseEnCours, analyseDuComposant, aDesLiaisonsPreparees, aPreparer, enStructureLibre, libraryAChoisir, type AnalyseRecue } from '../composant/analyse';
import { monterLesCorrections, noteDeLEcriture, resultatDuLotEcrit } from '../corrections';
import { cartesDeCorrections, type CarteDeCorrections, type ContexteDeCartes } from '../corrections/modele';
import type { ElementChoisi } from '../etat';
import { monterAFaire } from '../ignores';
import { carteDInformation } from '../ignores/carte';
import { correctionsDuConstat } from '../ignores/modele';
import { elementDuConstat, estUneInformation, nombreDePoints, sansLesBloquants, type ElementDuPanneau, type IdDElement, type PanneauParElements } from '../panneau/elements';
import { ligneDInformation } from '../panneau/informations';
import { panneauDeLAnalyse, pointsDeLAnalyse } from '../panneau/points';
import { creerEnTeteDesBloquants, creerSection, creerSectionInformations, creerSectionGardes, creerSectionTenue, creerSommaire } from '../panneau/rendu';
import { monterLesQuestions } from '../questions';
import { TEXTES } from '../textes';
import { telecharger } from '../telechargement';
import type { VueComposant } from '../vues/composant';
import { creerLAlerteDeLHote } from './hote';
import { contenuDuRapport, nomDuRapport } from './rapport';
import { ligneDuSceau } from './sceau';

const T = TEXTES.panneauDesConstats;
const P = TEXTES.panneau;

/** Une section s'ouvre d'elle-même jusqu'à ce nombre de points, comme les sections du compte rendu d'UCM Exporter. */
const POINTS_D_OUVERTURE = 5;

const heure = (millisecondes: number): string => new Date(millisecondes).toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' });

export interface PanneauDesConstats {
  readonly element: HTMLElement;
  /** Le sommaire des éléments : hôte durable, que le mode Composant masque pendant la préparation des tokens. */
  readonly sommaire: HTMLElement;
  /** Les sections, le pied et les constats ignorés : hôte durable, masqué de même. */
  readonly liste: HTMLElement;
  mettreAJour(): void;
  /** La sélection de Figma a changé : les boutons « Sélectionnés » redeviennent Sélectionner au prochain dessin. */
  oublierLaSelection(): void;
  /** Le panneau se ferme : la vue ne montre plus les liaisons à venir. */
  retirerLesLiaisonsDeLaVue(): void;
}

/** Ce que le panneau a calculé pour l'analyse rendue : de quoi redessiner sans tout recalculer. */
interface Rendu {
  readonly analyse: AnalyseRecue;
  readonly panneau: PanneauParElements;
  /** Les cartes à cocher de tout le panneau, réponses comprises, visibles ou non : le pied les compte toutes. */
  readonly cartes: readonly CarteDeCorrections[];
  /** Les cartes des corrections déjà écrites : elles restent, appliquées, jusqu'à la prochaine analyse. */
  readonly appliquees: readonly CarteDeCorrections[];
  readonly ignores: readonly Constat[];
  readonly contexte: ContexteDeCartes;
}

function bouton(libelle: string, onClick: () => void, action?: string): HTMLElement {
  const element = createButton({ label: libelle, variant: 'secondary', compact: true, onClick });
  if (action !== undefined) element.setAttribute('data-action', action);
  return element;
}

/** Les cartes de corrections d'un élément : celles d'une préparation d'abord. */
const correctionsDe = (element: Pick<ElementDuPanneau, 'corrections'> & { readonly preparee?: CarteDeCorrections | null }): readonly CarteDeCorrections[] =>
  [...(element.preparee ? [element.preparee] : []), ...element.corrections];

/** Les cartes dont le designer peut cocher les lignes : les corrections, et les réponses pas encore écrites. */
const cochablesDe = (element: Pick<ElementDuPanneau, 'corrections' | 'questions'> & { readonly preparee?: CarteDeCorrections | null }): readonly CarteDeCorrections[] =>
  [...correctionsDe(element), ...element.questions.flatMap(({ effet }) => (effet === undefined || effet.appliquee === true ? [] : [effet]))];

/** Les constats que le designer a ignorés, informations exclues : elles n'ont ni carte, ni « Ne plus ignorer ». */
const ignoresDe = (analyse: AnalyseRecue): Constat[] => enStructureLibre(analyse) ? [] : analyse.tous.filter((constat) => analyse.ignores.includes(constat.id) && !estUneInformation(constat));

/** Une autre sélection n'a rien changé dans le document : ses trois textes ne disent pas que le composant a changé. */
const titreDePeremption = (cause: AnalyseRecue['cause']): string => (cause === 'selection' ? T.selectionTitre : T.perimeTitre);
const metaDePeremption = (cause: AnalyseRecue['cause']): string => (cause === 'selection' ? T.selectionMeta : T.perimeMeta);
const texteDePeremption = (cause: AnalyseRecue['cause']): string => (cause === 'selection' ? T.selectionTexte : T.perimeTexte);

/** La phrase d'une cause de lecture partielle. */
function ligneDeCause(cause: AnalyseRecue['causes'][number]): string {
  switch (cause.cause) {
    case 'variants': return T.partielleCauses.variants(cause.lus, cause.total);
    case 'layers': return T.partielleCauses.layers(cause.lus, cause.total);
    case 'lectures': return T.partielleCauses.lectures(cause.nombre);
    case 'declaration': return T.partielleCauses.declaration(cause.etat);
    case 'catalogue': return T.partielleCauses.catalogue(cause.library);
    default: return T.partielleCauses[cause.cause];
  }
}

/** La bannière d'une analyse partielle : une ligne par cause, puis la portée des constats. */
function alerteDeLaPartielle(causes: AnalyseRecue['causes']): HTMLElement {
  const alerte = creerAlerte('verifier', { titre: T.partielleTitre });
  const corps = alerte.querySelector('.alerte-corps') as HTMLElement;
  if (causes.length > 0) {
    const liste = document.createElement('ul');
    liste.className = 'causes';
    for (const cause of causes) {
      const ligne = document.createElement('li');
      ligne.textContent = ligneDeCause(cause);
      liste.append(ligne);
    }
    corps.append(liste);
  }
  const portee = document.createElement('p');
  portee.textContent = T.partielleTexte;
  corps.append(portee);
  return alerte;
}

/**
 * Le focus posé dans la carte d'une question, à rendre après un redessin : répondre remplace le dessin de la carte, et le clavier doit
 * rester sur la réponse cochée. Le bouton que la réponse retire rend le focus à cette réponse.
 */
function retenirLeFocus(hote: HTMLElement): () => void {
  const cartes = (): HTMLElement[] => Array.from(hote.querySelectorAll<HTMLElement>('.carte-constat'));
  const cle = (carte: HTMLElement): string | undefined => carte.dataset.question ?? carte.dataset.reponse;
  const actif = document.activeElement as HTMLElement | null;
  const carte = actif === null ? undefined : cartes().find((candidate) => cle(candidate) !== undefined && candidate.contains(actif));
  if (actif === null || carte === undefined) return () => {};
  const id = cle(carte);
  const action = actif.dataset.action;
  const balise = actif.tagName.toLowerCase();
  const rang = Array.from(carte.querySelectorAll(balise)).indexOf(actif);
  return () => {
    const suivante = cartes().find((candidate) => cle(candidate) === id);
    if (!suivante) return;
    const meme = action === undefined ? suivante.querySelectorAll<HTMLElement>(balise)[rang]
      : Array.from(suivante.querySelectorAll<HTMLElement>('button')).find((bouton) => bouton.dataset.action === action);
    const cible = meme ?? Array.from(suivante.querySelectorAll<HTMLInputElement>('input')).find((entree) => entree.checked);
    cible?.focus({ preventScroll: true });
  };
}

/** Ce que les tests remplacent : le téléchargement et l'horloge. */
export interface OptionsDuPanneau {
  readonly telecharger?: typeof telecharger;
  readonly maintenant?: () => Date;
}

export function monterLePanneau(app: Application, vue: VueComposant, options: OptionsDuPanneau = {}): PanneauDesConstats {
  const { etat } = app;
  const colonne = document.createElement('div');
  colonne.className = 'container';
  const pile = document.createElement('div');
  pile.className = 'page-stack';
  colonne.append(pile);

  const sommaireHote = document.createElement('div');
  const listeHote = document.createElement('div');
  listeHote.className = 'liste liste-des-constats';
  let rendu: Rendu | null = null;
  /** Les sections que le designer a ouvertes ou fermées, pour le sujet `sujetDesChoix`. */
  const choixDeSections = new Map<IdDElement, boolean>();
  /** La section Informations arrive repliée ; le designer l'ouvre pour le sujet `sujetDesChoix`. */
  let informationsOuvertes = false;
  let gardesOuverts = false;
  let sujetDesChoix = '';
  /** Le rapport : au repos, en préparation chez le sandbox, ou échoué. */
  let etatDuRapport: 'repos' | 'prepare' | 'echoue' = 'repos';
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma. */
  let selectionDuPlugin: readonly string[] = [];

  function selectionner(layers: readonly string[]): void {
    selectionDuPlugin = layers;
    vue.poserLaSelectionDuPlugin(layers);
    app.selectionner(layers);
    dessiner();
  }
  const selectionnes = (): readonly string[] => selectionDuPlugin;

  /** Mène aux blocs de règles de ces composants : Figma change de page au besoin, et le sandbox y sélectionne les blocs. */
  function montrerLesRegles(composants: readonly string[]): void {
    selectionDuPlugin = [];
    vue.poserLaSelectionDuPlugin([]);
    app.selectionner([], composants);
    dessiner();
  }

  /** Quand le designer coche ou décoche, la vue Composant montre les liaisons à venir. */
  const corrections = monterLesCorrections({
    appliquer: (ids, liaisons) => app.appliquer(ids, liaisons),
    selectionner,
    selectionnes,
    montrerLesRegles,
    ignorer: (constats) => app.ignorerLaProposition(constats),
    ignorerLesConstats: (constats, justification) => { for (const constat of constats) app.ignorer(constat, justification); },
    garder: (constats) => { for (const constat of constats) app.garder(constat); },
    auChangement: () => poserLesLiaisonsDansLaVue(),
  });
  const questions = monterLesQuestions({
    repondre: (question, reponse) => app.repondre(question, reponse),
    annuler: (question) => app.annulerLaReponse(question),
    ignorer: (constats, justification) => { for (const constat of constats) app.ignorer(constat, justification); },
    nePlusProposer: (constats) => app.ignorerLaProposition(constats),
    garder: (constats) => { for (const constat of constats) app.garder(constat); },
    selectionner,
    selectionnes,
    reponse: (effet, composer) => corrections.reponse(effet, composer),
    redessiner: () => dessiner(),
  });
  const aFaire = monterAFaire({
    selectionner,
    selectionnes,
    proposer: (constat, variant) => {
      // Les corrections arrivent dans la section du constat, dont le nombre de points peut la replier : elle reste ouverte.
      for (const autre of rendu?.analyse.constats ?? []) if (autre.code === 'C81' && autre.faits.modele === constat.faits.modele) choixDeSections.set(elementDuConstat(autre), true);
      app.servirDeModele(variant);
    },
    ignorer: (constat, justification) => app.ignorer(constat, justification),
    garder: (constat) => app.garder(constat),
    nePlusIgnorer: (constat) => app.nePlusIgnorer(constat),
    redessiner: () => dessiner(),
  });

  /** Ce que la vue montre déjà des liaisons à venir : la vue ne se redessine que si cela change. */
  let dansLaVue = '[]';
  function poserLesLiaisonsDansLaVue(): void {
    const liaisons = corrections.liaisonsAVenir();
    const cle = JSON.stringify(liaisons);
    if (cle === dansLaVue) return;
    dansLaVue = cle;
    vue.poserLesCorrections(liaisons, (calques) => {
      const carte = corrections.ouvrirPourLesCalques(calques);
      if (carte) reveler(carte);
    });
  }

  /** La carte que la vue désigne se voit : son élément est choisi ou « Tout », et sa section est ouverte. */
  function reveler(carte: CarteDeCorrections): void {
    const element = rendu?.panneau.elements.find((candidat) => cochablesDe(candidat).some((autre) => autre.cle === carte.cle));
    if (element) {
      choixDeSections.set(element.id, true);
      if (etat.panneau.element !== 'tout' && etat.panneau.element !== element.id) etat.panneau = { ...etat.panneau, element: 'tout' };
    }
    dessiner();
    app.rendre(['barre']);
  }

  function resume(lecture: LectureDeComposant, etatDeLAnalyse: string, nombreDeVariants = lecture.sujet.variants.length): HTMLElement {
    const element = document.createElement('div');
    element.className = 'arch-resume';
    const ligne = document.createElement('div');
    ligne.className = 'arch-resume-ligne';
    const titre = document.createElement('span');
    titre.className = 'arch-resume-titre';
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = P.resume(Math.max(1, nombreDeVariants), etatDeLAnalyse);
    titre.append(`${lecture.sujet.nom} `, meta);
    ligne.append(titre);
    element.append(ligne);
    return element;
  }

  function ouvrirLaConfiguration(): void {
    app.ouvrirLaConfiguration();
  }

  function changerLesCollections(): void {
    app.ouvrirLesCollectionsDesTokens();
  }

  /**
 * Les constats écrits, réduits à leurs corrections écrites : de quoi dessiner les cartes appliquées. Elles restent tant que la ligne de réussite
 * du lot reste (jusqu'à la prochaine analyse) ; un changement du document la fait tomber, et Architect ne sait plus si le lot tient encore.
 */
  function constatsEcrits(analyse: AnalyseRecue): Constat[] {
    const ecrites = new Set(analyse.appliquees);
    return analyse.constats.flatMap((constat) => {
      const deLaLigne = correctionsDuConstat(constat).filter(({ id }) => ecrites.has(id));
      return deLaLigne.length === 0 ? [] : [{ ...constat, correction: undefined, corrections: deLaLigne }];
    });
  }

  /** Range l'analyse par élément, remet les modules à jour, puis dessine. Rend le nombre de points. */
  function preparer(lecture: LectureDeComposant, analyse: AnalyseRecue): number {
    const sujet = analyse.identite.sujet;
    if (sujet !== sujetDesChoix) {
      sujetDesChoix = sujet;
      choixDeSections.clear();
      informationsOuvertes = false;
      gardesOuverts = false;
      etatDuRapport = 'repos';
    }
    const { contexte, panneau } = panneauDeLAnalyse(etat, lecture, analyse);
    const cartes = panneau.elements.flatMap(cochablesDe);
    const appliquees = analyse.lot === null || analyse.appliquees.length === 0 ? [] : cartesDeCorrections(constatsEcrits(analyse), { ...contexte, constats: analyse.constats }).map((carte) => ({ ...carte, cle: `${carte.cle}|appliquee`, appliquee: true as const }));
    rendu = { analyse, panneau, cartes, appliquees, contexte, ignores: ignoresDe(analyse) };
    corrections.poser({ analyse, contexte, cartes });
    questions.poser(analyse);
    aFaire.poser({ analyse, contexte });
    dessiner();
    return nombreDePoints(panneau);
  }

  /** L'élément que le sommaire montre seul ; « Tout » quand le choix n'a plus de point. */
  function elementChoisi(panneau: PanneauParElements): ElementChoisi {
    const { element } = etat.panneau;
    return element !== 'tout' && panneau.elements.some((candidat) => candidat.id === element) ? element : 'tout';
  }

  function choisir(element: ElementChoisi): void {
    etat.panneau = { ...etat.panneau, element };
    dessiner();
    for (const puce of Array.from(sommaireHote.querySelectorAll<HTMLElement>('.puce-element'))) if (puce.dataset.element === element) puce.focus();
  }

  /** Les cartes d'une section ou de l'en-tête : corrections, puis questions, puis ce qui reste à faire dans Figma. */
  function cartesDe(element: Pick<ElementDuPanneau, 'corrections' | 'questions' | 'aFaire'> & { readonly preparee?: CarteDeCorrections | null; readonly sansTokens?: boolean }): HTMLElement[] {
    return [
      ...corrections.cartes(correctionsDe(element)),
      ...questions.cartes(element.questions),
      ...(element.sansTokens ? [aFaire.carteSansTokens()] : []),
      ...aFaire.cartes(element.aFaire),
    ];
  }

  /** Le lien discret sous la liste, quand une analyse rendue porte des constats. */
  function pied(analyse: AnalyseRecue): HTMLElement {
    const hote = document.createElement('div');
    hote.className = 'pied-rapport';
    const lien = document.createElement('button');
    lien.type = 'button';
    lien.className = 'lien-rapport';
    const enCours = etatDuRapport === 'prepare';
    lien.textContent = enCours ? T.rapportEnCours : T.rapport;
    lien.disabled = enCours;
    if (!enCours) lien.title = T.rapportInfobulle;
    lien.addEventListener('click', () => preparerLeRapport(analyse));
    hote.append(lien);
    if (etatDuRapport === 'echoue') {
      const note = document.createElement('span');
      note.className = 'note-rapport';
      note.textContent = T.rapportEchoue;
      hote.append(note);
    }
    return hote;
  }

  function preparerLeRapport(analyse: AnalyseRecue): void {
    if (etatDuRapport === 'prepare') return;
    etatDuRapport = 'prepare';
    dessiner();
    // `identite.sujet` est la clé publiée du jeu quand il en a une : le sandbox lit le nœud par son identifiant, celui de la lecture.
    const id = etat.composant.lecture?.sujet.id ?? analyse.identite.sujet;
    // Lu au clic, comme l'id : une sélection changée pendant la préparation ne renomme pas le rapport.
    const nom = etat.composant.lecture?.sujet.nom ?? analyse.identite.sujet;
    app.preparerLeRapport(id, (capture) => {
      try {
        if (capture === null) throw new Error('rapport illisible');
        const date = (options.maintenant ?? (() => new Date()))();
        (options.telecharger ?? telecharger)(nomDuRapport(nom, date), contenuDuRapport({ id, nom }, analyse, capture, date), 'application/json');
        etatDuRapport = 'repos';
      } catch {
        etatDuRapport = 'echoue';
      }
      dessiner();
    });
  }

  /** La section Informations, en dernier : une ligne par information, avec Sélectionner quand elle vise des layers. */
  function sectionDesInformations(analyse: AnalyseRecue, panneau: PanneauParElements, contexte: ContexteDeCartes): HTMLElement {
    return creerSectionInformations({
      ouverte: informationsOuvertes,
      nombre: panneau.informations.length,
      basculer: (suite) => {
        informationsOuvertes = suite;
        dessiner();
        // Le dessin remplace la bande : le clavier reprend là où il était.
        for (const section of Array.from(listeHote.querySelectorAll<HTMLElement>('.section-element'))) if (section.dataset.element === 'informations') section.querySelector<HTMLElement>('.bande-element')?.focus();
      },
      lignes: () => panneau.informations.map((constat) => creerCarteDeConstat(
        carteDInformation(ligneDInformation(constat, contexte), contexte, { selectionnes: selectionnes(), inactif: !analyseApplicable(analyse), selectionPermise: selectionPermise(analyse) }),
        { action: () => selectionner(constat.layers) },
        TEXTES.carteDeConstat,
      )),
    });
  }

  /** Le défilement lu quand l'écriture a commencé : l'écran d'écriture le perd, le panneau écrit le retrouve. */
  let defilementAvantLEcriture: Array<{ element: HTMLElement; haut: number; gauche: number }> | null = null;

  function dessiner(): void {
    const rendreLeFocus = retenirLeFocus(listeHote);
    composer();
    rendreLeFocus();
  }

  function composer(): void {
    if (!rendu) return;
    const { analyse, panneau, cartes, appliquees, ignores, contexte } = rendu;
    corrections.commencer();
    if (analyse.ecriture !== null) {
      sommaireHote.replaceChildren();
      listeHote.replaceChildren(noteDeLEcriture(analyse), corrections.pied(null, true));
      return;
    }
    const choisi = elementChoisi(panneau);
    const tout = choisi === 'tout';
    const montres = tout ? panneau.elements : panneau.elements.filter((element) => element.id === choisi);
    const sections = montres.map((element) => {
      const ouverte = choixDeSections.get(element.id) ?? (element.points <= POINTS_D_OUVERTURE || montres.length === 1);
      const aMontrer = tout ? sansLesBloquants(element) : element;
      return creerSection(element, {
        ouverte,
        basculer: (suite) => {
          choixDeSections.set(element.id, suite);
          dessiner();
          // Le dessin remplace la bande : le clavier reprend là où il était.
          for (const section of Array.from(listeHote.querySelectorAll<HTMLElement>('.section-element'))) if (section.dataset.element === element.id) section.querySelector<HTMLElement>('.bande-element')?.focus();
        },
        corps: () => cartesDe(aMontrer),
        // Une réponse cochée ne fait pas apparaître cette ligne : la carte répondue ne descend pas. Le pied prend sa case.
        actions: () => (correctionsDe(aMontrer).some((carte) => carte.lignes.length > 0) ? corrections.actionsDeSection(cochablesDe(aMontrer)) : null),
      });
    });
    const cartesEnTete = tout ? cartesDe(panneau.enTete) : [];
    const enTete = cartesEnTete.length > 0 ? [creerEnTeteDesBloquants(cartesEnTete)] : [];
    // Une section tenue dirait que le moteur a tout contrôlé : elle attend le résultat final, et une analyse partielle ne l'a pas lu en entier.
    // Quand tous les constats sont ignorés, un élément « tenu » dirait le contraire de ce que le designer a fait.
    const provisoire = analyse.statut === 'provisoire';
    const toutIgnore = panneau.elements.length === 0 && ignores.length > 0;
    const tenus = tout && !provisoire && analyse.statut !== 'partielle' && !toutIgnore && !(enStructureLibre(analyse) && analyse.sansTokens) ? panneau.tenus.map(creerSectionTenue) : [];
    const aucunVisible = toutIgnore && tout && !provisoire ? [videIgnores(ignores.length)] : [];
    const informations = tout && panneau.informations.length > 0 ? [sectionDesInformations(analyse, panneau, contexte)] : [];
    const ignoresMontres = tout ? ignores : ignores.filter((constat) => elementDuConstat(constat) === choisi);
    const visible = tout ? null : { cartes: montres.flatMap(cochablesDe), element: TEXTES.elementsDuPanneau.libelles[choisi] };
    sommaireHote.replaceChildren(...(nombreDePoints(panneau) > 0 || choisi !== 'tout' ? [creerSommaire(panneau.elements, choisi, choisir)] : []));
    listeHote.replaceChildren(...(analyse.perimee ? [resultatDuLotEcrit(analyse, montrerLesRegles)].filter((ligne): ligne is HTMLElement => ligne !== null) : []), ...corrections.cartes(appliquees), ...aucunVisible, ...enTete, ...sections, ...tenus, ...informations, ...aFaire.ignores(ignoresMontres, (lignes, nombre) => creerSectionGardes({
      ouverte: gardesOuverts, lignes, nombre,
      basculer: (suite) => {
        gardesOuverts = suite;
        dessiner();
        for (const section of Array.from(listeHote.querySelectorAll<HTMLElement>('.section-element'))) if (section.dataset.element === 'gardes') section.querySelector<HTMLElement>('.bande-element')?.focus();
      },
    })), ...(cartes.length > 0 && !provisoire ? [corrections.pied(visible)] : []), ...(!provisoire && !analyse.perimee && analyse.constats.length > 0 ? [pied(analyse)] : []));
  }

  /** « Aucun constat visible, N ignorés. », au-dessus des ignorés qui restent atteignables. */
  function videIgnores(nombreDIgnores: number): HTMLElement {
    const ligne = document.createElement('p');
    ligne.className = 'meta vide-ignores';
    ligne.textContent = T.aucunVisible(nombreDIgnores);
    return ligne;
  }

  /** Le sommaire et la liste d'une analyse rendue. */
  function montrerLesElements(lecture: LectureDeComposant, analyse: AnalyseRecue): { readonly points: number; readonly enfants: HTMLElement[] } {
    const points = preparer(lecture, analyse);
    return { points, enfants: [...(sommaireHote.hasChildNodes() ? [sommaireHote] : []), listeHote] };
  }

  /** L'alerte du composant qui pose la pièce interne ; son choix relance l'analyse avec l'hôte désigné. */
  const alerteDeLHote = (analyse: AnalyseRecue): HTMLElement[] => (analyse.hotes ? [creerLAlerteDeLHote(analyse.hotes, (hote) => app.analyser('analyser', hote))] : []);

  /** La ligne du sceau, sous le résumé ; une analyse périmée ne la montre plus. */
  const alerteDuSceau = (analyse: AnalyseRecue): HTMLElement[] => {
    if (!analyse.sceau || analyse.perimee || enStructureLibre(analyse)) return [];
    const { type, texte } = ligneDuSceau(analyse.sceau, pointsDeLAnalyse(etat, etat.composant.lecture, analyse));
    return [creerAlerte(type, { texte })];
  };

  /** En structure libre, la ligne qui dit dans quelles collections Architect a lu les tokens du composant, et ouvre leur choix dans la Configuration. */
  const ligneDesCollections = (analyse: AnalyseRecue, lecture: LectureDeComposant): HTMLElement[] => (enStructureLibre(analyse) && analyse.collectionsDesTokens !== undefined && analyse.collectionsDesTokens.length > 0
    ? [creerAlerte('info', { texte: T.collectionsDesTokens(lecture.sujet.nom, analyse.collectionsDesTokens), actions: [bouton(T.changerLesCollections(lecture.sujet.nom), changerLesCollections, 'changer-les-collections')] })] : []);

  function enfants(): HTMLElement[] {
    const { lecture } = etat.composant;
    const brute = etat.analyse;
    if (!lecture) return [creerAlerte('info', { texte: T.aucunComposant })];
    const variants = Math.max(1, lecture.sujet.variants.length);

    /** Le libellé de la phase en cours, la barre et Annuler : les mêmes avant et après les premiers constats. */
    const progressionDe = (enCours: AnalyseRecue['progression']): { readonly libelle: string; readonly barre: HTMLElement; readonly annuler: HTMLElement } => {
      const phase = enCours?.phase ? T.phases[enCours.phase] : enCours ? T.progression(enCours.lus, enCours.total) : P.enCours;
      const libelle = enCours?.fait !== undefined && enCours.total > 0 ? T.compteDeLecture(phase, enCours.fait, enCours.total) : phase;
      const barre = creerJauge({ valeur: enCours?.fraction ?? null, nomAccessible: libelle });
      return { libelle, barre, annuler: bouton(TEXTES.annuler, () => app.annulerAnalyse()) };
    };

    if (brute?.statut === 'provisoire' && !brute.perimee) {
      // Les premiers constats sont là, le moteur lit encore : la progression reste, les sections se remplissent, aucune n'est tenue.
      const { libelle, barre, annuler } = progressionDe(brute.progression);
      const { points, enfants: elements } = montrerLesElements(lecture, brute);
      const etatDeLAnalyse = points > 0 ? `${libelle}, ${TEXTES.elementsDuPanneau.points(points)}` : libelle;
      return [resume(lecture, etatDeLAnalyse, brute.variants.length), ...alerteDeLHote(brute), barre, annuler, brute.repris ? creerAlerte('info', { texte: T.provisoireRepris }) : creerAlerte('verifier', { texte: T.provisoire }), ...elements];
    }
    if ((brute && calculEnCours(brute)) || demandeDAnalyseEnCours(etat) !== null) {
      const { libelle, barre, annuler } = progressionDe(brute && calculEnCours(brute) ? brute.progression : null);
      return [resume(lecture, libelle), barre, annuler];
    }
    if (brute?.statut === 'arretee') {
      const message = String(brute.constats[0]?.faits.message ?? '');
      return [resume(lecture, T.arretee), creerAlerte('bloquant', { titre: T.arreteTitre, texte: T.arreteTexte(message), meta: T.arreteMeta })];
    }
    if (brute?.statut === 'annulee') return [resume(lecture, T.annulee), creerAlerte('info', { titre: T.annuleeTitre, texte: T.annuleeTexte, meta: T.annuleeMeta })];

    if (brute?.perimee && brute.statut === 'en-cours' && demandeDAnalyseEnCours(etat) === null) {
      return [resume(lecture, P.pasAnalyse), creerAlerte('info', { titre: titreDePeremption(brute.cause), texte: texteDePeremption(brute.cause) })];
    }
    const analyse = analyseDuComposant(etat, lecture);
    if (!analyse) {
      if (etat.reference && libraryAChoisir(etat)) {
        return [resume(lecture, P.pasAnalyse), creerAlerte('info', { titre: T.libraryTitre, texte: T.libraryTexte(etat.reference.candidates), actions: [bouton(T.ouvrirLaConfiguration, ouvrirLaConfiguration)] })];
      }
      return [resume(lecture, P.pasAnalyse), creerAlerte('info', { texte: P.avantAnalyse(variants, lecture.sujet.nom), meta: P.duree })];
    }

    const sansTokenLibre = enStructureLibre(analyse) && analyse.sansTokens;
    const alerteSansToken = sansTokenLibre ? [creerAlerte('info', { titre: T.sansTokenLibreTitre(lecture.sujet.nom), texte: T.sansTokenLibreTexte(lecture.sujet.nom), actions: [bouton(T.changerLesCollections(lecture.sujet.nom), changerLesCollections, 'changer-les-collections')] })] : [];

    const alertes: HTMLElement[] = [];
    // La déclaration annoncée est illisible ou plus récente que le plugin : si l'analyse ne l'a pas dit, l'écran le dit.
    const declaration = etat.architecture === 'illisible' || etat.architecture === 'future' ? etat.architecture : null;
    const declarationIncertaine = declaration !== null && !analyse.causes.some(({ cause }) => cause === 'declaration')
      ? [creerAlerte('verifier', { texte: T.declarationIncertaine(declaration) })] : [];
    // Plusieurs états se superposent : arrêtée, annulée, périmée, partielle, complète, dans cet ordre (Q-F89-14). Les deux premiers ont
    // rendu leur écran plus haut ; une analyse périmée garde sa liste sous la note « Actualisez » et ne montre plus la bannière partielle.
    if (analyse.statut === 'partielle') {
      if (!analyse.perimee) alertes.push(alerteDeLaPartielle(analyse.causes));
    } else if (!sansTokenLibre && analyse.constats.length === 0 && ignoresDe(analyse).length === 0 && !aPreparer(analyse) && !aDesLiaisonsPreparees(analyse) && !analyse.perimee && analyse.ecriture === null) {
      return [resume(lecture, P.analyseA(heure(analyse.recueA), analyse.dureeMs), analyse.variants.length), ...alerteDuSceau(analyse), ...ligneDesCollections(analyse, lecture), ...alerteDeLHote(analyse), ...declarationIncertaine, creerAlerte('tenu', { titre: T.aucunTitre(lecture.sujet.nom, variants), meta: T.aucunMeta })];
    }
    alertes.push(...alerteDeLHote(analyse), ...declarationIncertaine);
    if (analyse.perimee) alertes.push(creerAlerte('info', { titre: titreDePeremption(analyse.cause), texte: `${metaDePeremption(analyse.cause)} ${texteDePeremption(analyse.cause)}` }));
    // Le refus d'un Actualiser pendant l'écriture : l'écriture affichée ne change pas, le panneau dit seulement pourquoi rien n'est parti.
    if (analyse.refusPendantEcriture && analyse.ecriture !== null) alertes.push(creerAlerte('info', { titre: T.occupeTitre, texte: T.occupeTexte }));
    const { points, enfants: elements } = montrerLesElements(lecture, analyse);
    // Un provisoire périmé n'a pas d'heure d'analyse à dire : seuls ses points sont connus.
    const analyseA = analyse.statut === 'provisoire' ? P.pasAnalyse : P.analyseA(heure(analyse.recueA), analyse.dureeMs);
    const etatDeLAnalyse = points > 0 ? `${analyse.statut === 'provisoire' ? '' : `${analyseA}, `}${TEXTES.elementsDuPanneau.points(points)}` : analyseA;
    return [resume(lecture, etatDeLAnalyse, analyse.variants.length), ...alerteDuSceau(analyse), ...(sansTokenLibre ? alerteSansToken : ligneDesCollections(analyse, lecture)), ...alertes, ...elements];
  }

  return {
    element: colonne,
    sommaire: sommaireHote,
    liste: listeHote,
    oublierLaSelection() {
      selectionDuPlugin = [];
    },
    retirerLesLiaisonsDeLaVue() {
      if (dansLaVue === '[]') return;
      dansLaVue = '[]';
      vue.poserLesCorrections([], () => {});
    },
    mettreAJour() {
      // Remplacer les enfants peut ramener le défilement à zéro : celui du panneau et de ses parents est rendu après le dessin.
      const defilements: Array<{ element: HTMLElement; haut: number; gauche: number }> = [];
      for (let element: HTMLElement | null = colonne; element; element = element.parentElement) defilements.push({ element, haut: element.scrollTop, gauche: element.scrollLeft });
      const rendreLeFocus = retenirLeFocus(listeHote);
      const enEcriture = etat.analyse !== null && etat.analyse.ecriture !== null;
      if (enEcriture) defilementAvantLEcriture ??= defilements;
      pile.replaceChildren(...enfants());
      poserLesLiaisonsDansLaVue();
      const aRendre = enEcriture ? defilements : defilementAvantLEcriture ?? defilements;
      if (!enEcriture) defilementAvantLEcriture = null;
      for (const { element, haut, gauche } of aRendre) { element.scrollTop = haut; element.scrollLeft = gauche; }
      rendreLeFocus();
    },
  };
}
