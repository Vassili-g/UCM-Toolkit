/**
 * Les corrections du panneau des constats : la carte de chaque règle, avec la case de chaque ligne dans son encart et son bouton Appliquer,
 * le pied qui compte ce qui est coché, la ligne de réussite d'un lot écrit et le message du composant périmé. Le panneau range les cartes
 * dans les sections ; ce module en pose le DOM par la carte commune du socle (`creerCarteDeConstat`), dont `./carte.ts` donne les données,
 * et garde ce que le designer a coché. La structure libre retire les actions d'Ignorer des données de carte.
 *
 * Appliquer, sur une carte, n'envoie que les lignes cochées de cette carte. « Appliquer tout », dans le pied, envoie toutes les lignes
 * cochées, de toutes les cartes du panneau, qu'une section les montre ou non. Une carte est toujours dépliée : elle dit la propriété et la
 * règle qui propose la correction. Une carte écrite reste, appliquée, jusqu'à la prochaine analyse. Le bouton Sélectionner change la sélection de Figma, et l'écran ne la
 * change jamais ailleurs. Une case change le dessin de la carte et du pied seulement : le clavier garde son focus. Ce que le designer a
 * coché tombe quand une nouvelle analyse arrive.
 *
 * La correction qu'une réponse tire n'a pas sa propre carte : la carte de la question la porte (`reponse`). Ses lignes arrivent cochées,
 * à la première réponse comme à une réponse qui la remplace ; ses cases, son Appliquer et le pied suivent les règles des autres cartes.
 */
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { creerCarteAvecJustification } from '../ignores';
import { ACTIONS_DE_CARTE } from '../ignores/carte';
import { creerAlerte, type TypeDAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';

import type { Constat } from '../../messages/commun';
import { estEcrite } from '../../messages/corrections';
import { analyseApplicable, selectionPermise, enStructureLibre, type AnalyseRecue } from '../composant/analyse';
import { TEXTES } from '../textes';
import { ACTIONS_DE_CORRECTION, carteDeCorrection, composantsDuBloc, nombreDeReglesAjoutees, type CarteDeCorrectionPrete } from './carte';
import type { CarteDeCorrections, ContexteDeCartes, LigneDeCarte } from './modele';

const T = TEXTES.correctionsDuComposant;

export interface OptionsDesCorrections {
  /** Envoie le lot : les identifiants cochés et le nombre de liaisons qu'il écrit. */
  readonly appliquer: (ids: readonly string[], liaisons: number) => void;
  /** Sélectionne ces layers dans Figma. */
  readonly selectionner: (layers: readonly string[]) => void;
  /** Mène aux blocs de règles de ces composants dans Figma. */
  readonly montrerLesRegles: (composants: readonly string[]) => void;
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma ; aucun par défaut. */
  readonly selectionnes?: () => readonly string[];
  /** Range le choix de ne plus proposer ces corrections. */
  readonly ignorer: (constats: readonly Constat[]) => void;
  /** Écarte les constats d'une carte de règles. */
  readonly ignorerLesConstats: (constats: readonly Constat[], justification: string) => void;
  /** Garde ces constats tels quels (C87, C88, C92 à couleur liée) : ni Appliquer ni justification. */
  readonly garder?: (constats: readonly Constat[]) => void;
  /** Appelée quand ce qui est coché change, pour que la vue Composant montre les liaisons à venir. */
  readonly auChangement: () => void;
}

export interface EntreeDesCorrections {
  readonly analyse: AnalyseRecue;
  readonly contexte: ContexteDeCartes;
  /** Toutes les cartes du panneau, visibles ou non, dans l'ordre où le panneau les range : la première s'ouvre d'elle-même. */
  readonly cartes: readonly CarteDeCorrections[];
}

/** Ce que la vue montre des cartes cochées quand un seul élément est choisi : ses cartes et son libellé. */
export interface PartVisible {
  readonly cartes: readonly CarteDeCorrections[];
  readonly element: string;
}

/** Une liaison que la vue Composant montrera changée : le layer, le nom d'avant et celui d'après. */
export interface LiaisonAVenir {
  readonly calques: readonly string[];
  readonly avant: string;
  readonly apres: string;
}

export interface Corrections {
  /** Retient les cartes de cette analyse. */
  poser(entree: EntreeDesCorrections): void;
  /** À appeler avant de dessiner : les cases d'un dessin précédent ne comptent plus. */
  commencer(): void;
  /** Dessine ces cartes. */
  cartes(cartes: readonly CarteDeCorrections[]): HTMLElement[];
  /**
   * Dessine la carte d'une question répondue : `dessiner` la compose avec la correction tirée et ses gestes, et une case qui change la
   * redessine comme les autres.
   */
  reponse(carte: CarteDeCorrections, dessiner: (prete: CarteDeCorrectionPrete, gestes: GestesDeCarte) => HTMLElement): HTMLElement;
  /** Le pied : le résumé de ce qui est coché dans tout le panneau, et « Appliquer tout ». `visible` dit la part que la vue montre, quand elle n'est pas entière. */
  pied(visible: PartVisible | null, inactif?: boolean): HTMLElement;
  /** « Tout cocher » et « Tout décocher » d'une section, ou `null` quand ses cartes n'ont aucune case. */
  actionsDeSection(cartes: readonly CarteDeCorrections[]): HTMLElement | null;
  /** Les liaisons que les corrections cochées vont changer. */
  liaisonsAVenir(): readonly LiaisonAVenir[];
  /** Ouvre la carte qui change ces layers ; rend la carte, ou `null` quand aucune ne les change. Le panneau se redessine ensuite. */
  ouvrirPourLesCalques(calques: readonly string[]): CarteDeCorrections | null;
}

/**
 * Le ton du lot écrit : tout écrit est une réussite (`tenu`, la ligne verte), écrit en partie est à vérifier (ce qui reste sauté attend le
 * designer), rien écrit avec des corrections sautées est bloquant (l'opération n'a pas abouti), rien écrit ni sauté est une information.
 */
export function tonDuLot(lot: { readonly ecrites: number; readonly sautees: number }): TypeDAlerte {
  if (lot.sautees === 0) return lot.ecrites > 0 ? 'tenu' : 'info';
  return lot.ecrites > 0 ? 'verifier' : 'bloquant';
}

/**
 * La ligne du lot écrit, que l'analyse périmée garde en tête de sa liste ; `null` quand aucun lot n'a été écrit. Verte seulement quand
 * tout est écrit. Un lot qui a écrit des règles propose de montrer leurs blocs.
 */
export function resultatDuLotEcrit(analyse: AnalyseRecue, montrerLesRegles?: (composants: readonly string[]) => void): HTMLElement | null {
  const { lot } = analyse;
  if (!lot) return null;
  const ton = tonDuLot(lot);
  const annulation = lot.ecrites > 0 ? T.ctrlZ : undefined;
  const { blocs = [] } = lot;
  const bouton = montrerLesRegles === undefined || blocs.length === 0 ? null : document.createElement('button');
  if (bouton !== null) {
    bouton.type = 'button';
    bouton.className = 'btn-texte';
    bouton.textContent = T.montrerLeBlocDeRegles;
    bouton.addEventListener('click', () => montrerLesRegles!(blocs));
  }
  if (ton !== 'tenu') return creerAlerte(ton, { texte: lot.resume, ...(annulation === undefined ? {} : { meta: annulation }), ...(bouton === null ? {} : { actions: [bouton] }) });
  const ligne = creerResultat(lot.resume, annulation);
  if (bouton !== null) ligne.querySelector('.resultat-corps')!.append(bouton);
  return ligne;
}

/** Le message de l'écriture en cours. */
export function noteDeLEcriture(analyse: AnalyseRecue): HTMLElement {
  const element = document.createElement('p');
  element.className = 'meta';
  element.textContent = analyse.ecriture !== null && analyse.ecriture.liaisons > 0 ? T.ecritureEnCours(analyse.ecriture.liaisons) : T.ecritureSansLiaison;
  return element;
}

const ecritLaLigne = (ligne: LigneDeCarte): boolean => estEcrite(ligne.correction.sorte);

export function monterLesCorrections(options: OptionsDesCorrections): Corrections {
  let entree: EntreeDesCorrections | null = null;
  let identite = '';
  const cochees = new Set<string>();
  /** Les lignes déjà posées de l'analyse : une ligne `delier` arrive cochée à sa première pose, et un décochage tient ensuite. */
  const posees = new Set<string>();
  /** Ce que chaque ligne d'une réponse tirée écrira : une réponse qui change la coche de nouveau. */
  const tirees = new Map<string, string>();
  let derniereAVenir = '';
  /** Les cartes du dessin en cours : une case ou un bouton qui change les redessine une à une. */
  let cartesPosees: Array<{ element: HTMLElement; dessiner: () => HTMLElement }> = [];
  let piedPose: { element: HTMLElement; visible: PartVisible | null; inactif: boolean } | null = null;

  const cartesDuPanneau = (): readonly CarteDeCorrections[] => entree?.cartes ?? [];
  const cochee = (ligne: LigneDeCarte): boolean => cochees.has(ligne.id);
  const lignesCochees = (cartes: readonly CarteDeCorrections[] = cartesDuPanneau()): LigneDeCarte[] => cartes.flatMap((carte) => carte.lignes.filter(cochee));
  /** Seule une analyse finale non périmée laisse cocher, appliquer ou écarter. */
  const applicable = (): boolean => analyseApplicable(entree?.analyse ?? null);

  /** Envoie ces lignes : celles qu'une écriture sait faire, et le nombre de liaisons qu'elles écrivent. */
  function ecrire(lignes: readonly LigneDeCarte[]): void {
    const aEcrire = lignes.filter(ecritLaLigne);
    options.appliquer(aEcrire.map((ligne) => ligne.id), aEcrire.filter((ligne) => ligne.correction.sorte === 'liaison').length);
  }

  function boutonTexte(libelle: string, inactif: boolean, auClic: () => void): HTMLButtonElement {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'btn-texte';
    bouton.textContent = libelle;
    bouton.disabled = inactif;
    bouton.addEventListener('click', auClic);
    return bouton;
  }

  /** Coche ou décoche toutes les lignes de ces cartes, puis recompte. */
  function poserLesCases(cartes: readonly CarteDeCorrections[], coche: boolean): void {
    for (const ligne of cartes.flatMap((carte) => carte.lignes)) {
      if (coche) cochees.add(ligne.id);
      else cochees.delete(ligne.id);
    }
    rafraichir();
  }

  function creerLePied(visible: PartVisible | null, inactif: boolean): HTMLElement {
    const element = document.createElement('div');
    element.className = 'corrections-pied';
    const resume = document.createElement('span');
    resume.className = 'corrections-resume';
    const lignes = lignesCochees();
    if (lignes.length === 0) resume.textContent = T.aucuneCochee;
    else {
      const cartesCochees = cartesDuPanneau().filter((carte) => carte.lignes.some(cochee));
      const sorte = (ligne: LigneDeCarte): string => ligne.correction.sorte;
      const cles = new Set(visible?.cartes.map((carte) => carte.cle));
      const cachees = visible !== null && cartesCochees.some((carte) => !cles.has(carte.cle))
        ? { dans: cartesCochees.filter((carte) => cles.has(carte.cle)).length, element: visible.element }
        : null;
      const texte = cartesCochees.every((carte) => carte.origine !== 'constats')
        ? T.piedDeLaCopie(lignes.length, cachees)
        : T.pied(
          cartesCochees.length,
          new Set(lignes.filter((ligne) => sorte(ligne) === 'liaison').map((ligne) => ligne.correction.cible.layer)).size,
          lignes.filter((ligne) => sorte(ligne) === 'regles' && !['ajouter', 'choix-icone'].includes(ligne.correction.apres.nom)).length,
          nombreDeReglesAjoutees(lignes),
          lignes.filter((ligne) => sorte(ligne) === 'nom-de-valeur').length,
          cachees,
          new Set(lignes.filter((l) => l.correction.apres.nom === 'choix-icone' && l.correction.avant).map((l) => l.correction.avant)).size,
        );
      const gras = document.createElement('b');
      gras.textContent = texte.gras;
      resume.append(gras, texte.suite);
    }
    const appliquer = createButton({
      label: T.appliquerTout,
      disabled: inactif || !applicable() || lignes.length === 0,
      onClick: () => ecrire(lignesCochees()),
    });
    const toutCocher = boutonTexte(T.toutCocher, inactif || !applicable(), () => poserLesCases(cartesDuPanneau(), true));
    toutCocher.classList.add('cocher-global');
    element.append(resume, toutCocher, appliquer);
    piedPose = { element, visible, inactif };
    return element;
  }

  /** Coche ou décoche ces corrections, puis redessine les cartes et le pied. */
  function poserLesIds(ids: readonly string[], coche: boolean): void {
    for (const id of ids) {
      if (coche) cochees.add(id);
      else cochees.delete(id);
    }
    rafraichir();
  }

  /** Les gestes du designer sur une carte : une case de ligne, la case d'en-tête, ou une action. */
  function gestesDe(carte: CarteDeCorrections, idsDeLigne: ReadonlyMap<string, readonly string[]>): GestesDeCarte {
    return {
      ligneCochee: (id, coche) => poserLesIds(idsDeLigne.get(id) ?? [], coche),
      toutesCochees: (coche) => poserLesIds(carte.lignes.map((ligne) => ligne.id), coche),
      action: (id) => {
        if (id === ACTIONS_DE_CORRECTION.appliquer) ecrire(lignesCochees([carte]));
        else if (id === ACTIONS_DE_CORRECTION.selectionner) options.selectionner(carte.layers);
        else if (id === ACTIONS_DE_CORRECTION.montrerLesRegles) options.montrerLesRegles(composantsDuBloc(carte, carte.appliquee === true ? 'appliquee' : undefined));
        else if (id === ACTIONS_DE_CORRECTION.nePlusProposer) options.ignorer(carte.constats);
        else if (id === ACTIONS_DE_CARTE.garder) options.garder?.(carte.constats);
      },
    };
  }

  /** Les données d'une carte d'après ce qui est coché maintenant. */
  function preter(carte: CarteDeCorrections): CarteDeCorrectionPrete {
    return carteDeCorrection(carte, entree!.contexte, {
      cochees,
      selectionnes: options.selectionnes?.() ?? [],
      inactif: !applicable(),
      selectionPermise: selectionPermise(entree?.analyse ?? null),
      ...(enStructureLibre(entree!.analyse) ? { sansIgnorer: true } : {}),
      ...(carte.appliquee === true ? { etat: 'appliquee' as const } : {}),
    });
  }

  /** Le dessin d'une carte de corrections. */
  function dessinerLaCarte(carte: CarteDeCorrections): HTMLElement {
    const { carte: donnees, idsDeLigne } = preter(carte);
    return creerCarteAvecJustification(donnees, gestesDe(carte, idsDeLigne), (texte) => options.ignorerLesConstats(carte.constats, texte));
  }

  function poserLaCarte(dessiner: () => HTMLElement): HTMLElement {
    const element = dessiner();
    cartesPosees.push({ element, dessiner });
    return element;
  }

  /** Remplace chaque carte par son dessin à jour ; le focus reste sur la même case ou le même bouton. */
  function redessinerLesCartes(): void {
    for (const posee of cartesPosees) {
      const actif = document.activeElement as HTMLElement | null;
      const balise = actif !== null && posee.element.contains(actif) ? actif.tagName.toLowerCase() : null;
      const rang = balise === null ? -1 : Array.from(posee.element.querySelectorAll<HTMLElement>(balise)).indexOf(actif!);
      const element = posee.dessiner();
      posee.element.replaceWith(element);
      posee.element = element;
      if (balise !== null && rang >= 0) Array.from(element.querySelectorAll<HTMLElement>(balise))[rang]?.focus();
    }
  }

  /** Reflète ce qui est coché dans les cartes et dans le pied. */
  function rafraichir(): void {
    redessinerLesCartes();
    if (piedPose) {
      const { element, visible, inactif } = piedPose;
      element.replaceWith(creerLePied(visible, inactif));
    }
    annoncerLaVue();
  }

  function annoncerLaVue(): void {
    const cle = JSON.stringify(liaisonsAVenir());
    if (cle === derniereAVenir) return;
    derniereAVenir = cle;
    options.auChangement();
  }

  function liaisonsAVenir(): LiaisonAVenir[] {
    if (!entree || entree.analyse.perimee || entree.analyse.ecriture !== null) return [];
    return lignesCochees().flatMap((ligne) => {
      const { correction } = ligne;
      return correction.sorte === 'liaison' && correction.avant !== null && correction.cible.layer !== undefined ? [{ calques: [correction.cible.layer], avant: correction.avant, apres: correction.apres.nom }] : [];
    });
  }

  return {
    poser(suivante) {
      const nouvelle = `${suivante.analyse.identite.sujet}:${suivante.analyse.identite.generation}`;
      if (nouvelle !== identite) {
        identite = nouvelle;
        cochees.clear();
        posees.clear();
        tirees.clear();
      }
      const presentes = new Set(suivante.cartes.flatMap((carte) => carte.lignes.map((ligne) => ligne.id)));
      for (const id of cochees) if (!presentes.has(id)) cochees.delete(id);
      for (const id of tirees.keys()) if (!presentes.has(id)) tirees.delete(id);
      for (const ligne of suivante.cartes.filter((carte) => carte.reponse === true).flatMap((carte) => carte.lignes)) {
        const ecriture = JSON.stringify(ligne.correction.apres);
        if (tirees.get(ligne.id) !== ecriture) cochees.add(ligne.id);
        tirees.set(ligne.id, ecriture);
      }
      for (const ligne of suivante.cartes.flatMap((carte) => carte.lignes)) {
        if (!posees.has(ligne.id) && (ligne.correction.sorte === 'delier' || ligne.correction.sorte === 'exposition-instance')) cochees.add(ligne.id);
        posees.add(ligne.id);
      }
      entree = suivante;
      annoncerLaVue();
    },
    commencer() {
      cartesPosees = [];
      piedPose = null;
    },
    cartes: (cartes) => cartes.map((carte) => poserLaCarte(() => dessinerLaCarte(carte))),
    reponse: (carte, dessiner) => poserLaCarte(() => {
      const prete = preter(carte);
      return dessiner(prete, gestesDe(carte, prete.idsDeLigne));
    }),
    pied: (visible, inactif = false) => creerLePied(visible, inactif),
    actionsDeSection(cartes) {
      if (!cartes.some((carte) => carte.lignes.length > 0)) return null;
      const element = document.createElement('div');
      element.className = 'section-actions';
      element.append(
        boutonTexte(T.toutCocher, !applicable(), () => poserLesCases(cartes, true)),
        boutonTexte(T.toutDecocher, !applicable(), () => poserLesCases(cartes, false)),
      );
      return element;
    },
    liaisonsAVenir,
    ouvrirPourLesCalques(calques) {
      const carte = cartesDuPanneau().find((candidate) => candidate.lignes.some((ligne) => ligne.correction.cible.layer !== undefined && calques.includes(ligne.correction.cible.layer)));
      if (!carte) return null;
      return carte;
    },
  };
}
