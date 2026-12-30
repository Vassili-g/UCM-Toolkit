import { estHorsUcm } from '@ucm-kit/core/nommage';
/**
 * Le calcul des noms, sans le sandbox : de l'inventaire et des règles du fichier au `Bilan`. Le module est pur et n'importe ni
 * `figma`, ni le journal du mode Tokens, ni le socle d'interface ; il peut donc tourner dans le sandbox, dans un Worker de
 * l'interface ou sous Node. La session du sandbox l'appelle et y ajoute les tranches, le journal et les écritures.
 *
 * L'entrée (`EntreeDuCalcul`) tient en données seules : `structuredClone` la copie sans perte. Elle porte l'inventaire, avec la
 * protection de chaque variable et la marque de Palettes que le sandbox a lues, et les règles du fichier. La sortie est le `Bilan`
 * que l'écran reçoit, dans son ordre complet. `Moteur` permet à un test de compter les appels du kit.
 */
import {
  REGISTRES, REGISTRES_ARCHITECTURE, assembler, commencerLexique, decouperSegment, detecterParEtapes, indexerVocabulaire,
  motsAvecCasse, normaliserParEtapes, porteesTouchees, termeReconnu,
  type ConflitDeVocabulaire, type IndexDuVocabulaire, type Lexique, type Mots,
  type Collision, type Renommage, type ResultatDesQuestions, type ResultatDuLexique,
} from '@ucm-kit/core/referentiel';
import {
  CONVENTION_DES_COLLECTIONS, avecLesCheminsPublies, conventionsDe, ecritureEffective, idsNonRenommables, inventaireSelonLaProtection, nomsChangesALaPublication, nomsSelonLesRegles, palettesLibres,
  type Inventaire,
} from '@ucm-kit/core/nommage';
import type { Bilan, EcritureChoisie, EtapeDesNoms } from '../messages/nomenclature';
import { projeter, QUESTIONS_AU_PLUS, type EntreeDeProjection, type Projection } from './projection';
import { dejaJugeDuFichier, vocabulaireDuFichier, type ReglesDuFichier } from './regles';

export interface Moteur {
  readonly commencerLexique: typeof commencerLexique;
  readonly indexerVocabulaire: typeof indexerVocabulaire;
  readonly normaliserParEtapes: typeof normaliserParEtapes;
  readonly detecterParEtapes: typeof detecterParEtapes;
  readonly porteesTouchees: typeof porteesTouchees;
}
export const moteurDuKit: Moteur = { commencerLexique, indexerVocabulaire, normaliserParEtapes, detecterParEtapes, porteesTouchees };

/**
 * Le moteur qui annonce l'étape où le calcul entre : `lexique` à la préparation du lexique (qui précède les renommages), `questions` à la détection
 * des questions. Chaque étape s'annonce une fois. La session du sandbox et l'atelier du Worker l'emploient de la même façon, pour que l'écran
 * reçoive les mêmes événements de l'une ou de l'autre voie ; ses résultats ne changent pas.
 */
export function moteurAnnonceur(moteur: Moteur, signaler: (etape: EtapeDesNoms) => void): Moteur {
  const annoncees = new Set<EtapeDesNoms>();
  const annoncer = (etape: EtapeDesNoms): void => {
    if (annoncees.has(etape)) return;
    annoncees.add(etape);
    signaler(etape);
  };
  return {
    ...moteur,
    commencerLexique: (options) => { annoncer('lexique'); return moteur.commencerLexique(options); },
    detecterParEtapes: (lexique, index, dejaJuge, options) => { annoncer('questions'); return moteur.detecterParEtapes(lexique, index, dejaJuge, options); },
  };
}

const vocabulairesIndexes = new WeakMap<Moteur['indexerVocabulaire'], { readonly cle: string; readonly indexation: Indexation }>();

/**
 * L'index du vocabulaire que donnent ces règles. Le dernier index calculé se garde : un geste l'essaie avant d'écrire, puis le
 * recalcul des noms le reprend pour les mêmes termes.
 */
export function indexerLesRegles(moteur: Moteur, regles: ReglesDuFichier): Indexation {
  const vocabulaire = vocabulaireDuFichier(regles);
  const cle = JSON.stringify(vocabulaire);
  const deja = vocabulairesIndexes.get(moteur.indexerVocabulaire);
  if (deja?.cle === cle) return deja.indexation;
  const indexation = moteur.indexerVocabulaire(vocabulaire);
  vocabulairesIndexes.set(moteur.indexerVocabulaire, { cle, indexation });
  return indexation;
}

// Les règles qui comptent pour le calcul

export const premierLancement = (regles: ReglesDuFichier): boolean => regles.ecriture === undefined || regles.ecritureDeLaV1;
export const memes = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Les mots d'un terme tels que le kit les découpe : `foregroundMain` donne `foreground` et `main`. */
export const motsDe = (texte: string): Mots => decouperSegment(texte.trim()).map((mot) => mot.toLowerCase());
export const jointure = (mots: Mots): string => mots.map((mot) => mot.toLowerCase()).join(' ');

/** Le mot, ses formes tolérées et leurs découpes, pour un terme UCM désigné par son identifiant. */
export function motsDuTermeUcm(id: string): Mots[] {
  const mots: Mots[] = [decouperSegment(id)];
  for (const registre of [...REGISTRES, ...REGISTRES_ARCHITECTURE]) {
    for (const tolere of termeReconnu(registre, id)?.toleres ?? []) mots.push(decouperSegment(tolere));
  }
  return mots;
}

/** Les suites de mots dont une règle a changé : celles qui gardent un terme, celles qu'il remplace, et les formes d'un terme UCM écarté. */
function termesChanges(avant: ReglesDuFichier, apres: ReglesDuFichier): Mots[] {
  const lister = (regles: ReglesDuFichier) => new Map(regles.termes.map((terme) => [jointure(terme.terme), terme]));
  const a = lister(avant);
  const b = lister(apres);
  const touches: Mots[] = [];
  for (const cle of new Set([...a.keys(), ...b.keys()])) {
    const ancien = a.get(cle);
    const nouveau = b.get(cle);
    if (memes(ancien ?? null, nouveau ?? null)) continue;
    for (const terme of [ancien, nouveau]) if (terme) touches.push(terme.terme, ...terme.remplace);
  }
  const ecartsAvant = new Set(avant.ecartsUcm);
  const ecartsApres = new Set(apres.ecartsUcm);
  for (const id of new Set([...ecartsAvant, ...ecartsApres])) {
    if (ecartsAvant.has(id) !== ecartsApres.has(id)) touches.push(...motsDuTermeUcm(id));
  }
  return avecLesFormesChainees(touches, [...avant.termes, ...apres.termes]);
}

/**
 * Le kit suit une chaîne de remplacements jusqu'à sa cible : quand bar remplace foo, puis baz remplace bar, foo devient baz.
 * Un terme dont une règle a changé touche donc aussi les formes que ses remplacements remplacent à leur tour.
 */
function avecLesFormesChainees(touches: Mots[], termes: ReglesDuFichier['termes']): Mots[] {
  const vus = new Map(touches.map((mots) => [jointure(mots), mots] as const));
  for (let file = [...vus.values()]; file.length > 0;) {
    const suivants: Mots[] = [];
    for (const regle of termes) {
      if (!vus.has(jointure(regle.terme))) continue;
      for (const forme of regle.remplace) if (!vus.has(jointure(forme))) { vus.set(jointure(forme), forme); suivants.push(forme); }
    }
    file = suivants;
  }
  return [...vus.values()];
}

/** Ce qui change la détection : les jugements du fichier, et le nombre de questions mises de côté qui agrandit le plafond. */
const jugementsDuFichier = (regles: ReglesDuFichier) => {
  const { distincts, voulus, collectionsGardees } = dejaJugeDuFichier(regles);
  return { distincts, voulus, collectionsGardees, misesDeCote: regles.plusTard.length };
};

// Le calcul

export interface Indexation { readonly index: IndexDuVocabulaire; readonly conflits: readonly ConflitDeVocabulaire[] }
export interface Calcul {
  readonly lexique: Lexique;
  /** Le résultat du lexique, avant l'ajout des collections que le fichier renomme. */
  readonly brut: ResultatDuLexique;
  readonly nonRenommables: readonly string[];
  readonly indexation: Indexation;
  readonly ecriture: EcritureChoisie;
  readonly resultat: ResultatDuLexique;
  readonly questions: ResultatDesQuestions;
}
export interface Etat extends Calcul {
  readonly generation: number;
  readonly inventaire: Inventaire;
  readonly regles: ReglesDuFichier;
  readonly entree: EntreeDeProjection;
  readonly projection: Projection;
}

/**
 * Les questions sont détectées sans `plusTard` : la projection sépare celles que le fichier met de côté.
 * Le plafond s'agrandit du nombre de clés mises de côté, puis la projection garde dix questions ouvertes.
 */
function* detecter(moteur: Moteur, lexique: Lexique, indexation: Indexation, regles: ReglesDuFichier): Generator<void, ResultatDesQuestions> {
  return yield* moteur.detecterParEtapes(lexique, indexation.index, { ...dejaJugeDuFichier(regles), plusTard: [] }, { maximum: QUESTIONS_AU_PLUS + regles.plusTard.length, sansUcm: estHorsUcm(regles.architecture) });
}

/** Le nom d'une collection UCM écrit dans la convention des collections, comme le kit l'écrit pour un renommage proposé. */
const nomDeCollection = (canonique: string): string =>
  assembler(canonique, motsAvecCasse(decouperSegment(canonique), CONVENTION_DES_COLLECTIONS.casse), CONVENTION_DES_COLLECTIONS.separateur);

/**
 * Ajoute un renommage par collection que le fichier renomme vers une collection UCM. Quand plusieurs collections finissent sous le même
 * nom, elles forment une collision et aucune ne se renomme, comme dans le kit. Une collection retenue reprend son ancien nom, qu'une
 * autre pouvait viser : le calcul recommence jusqu'à ce qu'aucune collision ne reste.
 */
function avecLesCollectionsRenommees(lexique: Lexique, brut: ResultatDuLexique, regles: ReglesDuFichier): ResultatDuLexique {
  // Hors UCM, aucune collection ne prend un nom UCM (invariants/nomenclature.md, structure libre).
  if (estHorsUcm(regles.architecture)) return brut;
  const renommees = Object.entries(regles.collectionsRenommees).filter(([id]) => lexique.noms.get(id)?.categorie === 'collections');
  if (renommees.length === 0) return brut;
  const parId = new Map(brut.renommages.map((renommage) => [renommage.id, renommage] as const));
  for (const [id, choisie] of renommees) {
    const cible = nomDeCollection(choisie);
    const ancien = lexique.noms.get(id)!.nom;
    if (ancien === cible) parId.delete(id);
    else parId.set(id, { id, categorie: 'collections', portee: 'document', ancienNom: ancien, nouveauNom: cible, regles: [`collection:${id}`], termes: [] });
  }
  const collections = [...lexique.noms.values()].filter((nom) => nom.categorie === 'collections');
  const collisions: Collision[] = [];
  for (let reste = true; reste;) {
    reste = false;
    const parNom = new Map<string, string[]>();
    for (const { id, nom } of collections) {
      const final = parId.get(id)?.nouveauNom ?? nom;
      parNom.set(final, [...(parNom.get(final) ?? []), id]);
    }
    for (const [nom, ids] of parNom) {
      if (ids.length < 2 || !ids.some((id) => parId.has(id))) continue;
      collisions.push({ categorie: 'collections', portee: 'document', nom, ids });
      for (const id of ids) parId.delete(id);
      reste = true;
    }
  }
  // Une collision du kit vise un nom que la collection choisie par le designer ne prend plus : elle n'a plus d'objet pour elle.
  const choisies = new Set(renommees.map(([id]) => id));
  const duKit = brut.collisions.flatMap((collision): Collision[] => {
    if (collision.categorie !== 'collections') return [collision];
    const ids = collision.ids.filter((id) => !choisies.has(id) || (parId.get(id)?.nouveauNom ?? collision.nom) === collision.nom);
    return ids.length === collision.ids.length ? [collision] : ids.length >= 2 ? [{ ...collision, ids }] : [];
  });
  return { renommages: dansLOrdre(lexique, parId), collisions: [...duKit, ...collisions] };
}

/**
 * Ajoute un renommage par nom publié de sorte « caractères » qui a un nom compatible (`nomsChangesALaPublication`), quand le fichier est hors UCM
 * et signale les noms publiés. La règle du groupe est `nom-publie`. Une variable que le calcul renomme déjà ou qu'il ne renomme pas
 * (`nonRenommables`) n'en reçoit pas. Le groupe arrive décoché comme tout groupe : un renommage casse le code qui lit l'ancien nom.
 */
function avecLesNomsCompatibles(inventaire: Inventaire, lexique: Lexique, brut: ResultatDuLexique, regles: ReglesDuFichier, nonRenommables: readonly string[]): ResultatDuLexique {
  if (!estHorsUcm(regles.architecture) || regles.ecriture?.signalerNomsPublies !== true) return brut;
  const exclus = new Set([...nonRenommables, ...brut.renommages.map((renommage) => renommage.id)]);
  const portees = new Map(inventaire.entrees.map((entree) => [entree.nom.id, entree.nom.portee]));
  const ajoutes: Renommage[] = nomsChangesALaPublication(inventaire).flatMap((nom): Renommage[] =>
    nom.propose === undefined || exclus.has(nom.id) || lexique.noms.get(nom.id) === undefined
      ? [] : [{ id: nom.id, categorie: 'variables', portee: portees.get(nom.id)!, ancienNom: nom.nom, nouveauNom: nom.propose, regles: ['nom-publie'], termes: [] }]);
  if (ajoutes.length === 0) return brut;
  const parId = new Map([...brut.renommages, ...ajoutes].map((renommage) => [renommage.id, renommage] as const));
  return { renommages: dansLOrdre(lexique, parId), collisions: brut.collisions };
}

function dansLOrdre(lexique: Lexique, parId: ReadonlyMap<string, Renommage>): Renommage[] {
  const renommages: Renommage[] = [];
  for (const id of lexique.noms.keys()) {
    const renommage = parId.get(id);
    if (renommage) renommages.push(renommage);
  }
  return renommages;
}

/** Les variables de Palettes se renomment quand Palettes suit les règles du fichier et qu'une écriture est rangée (le jugement du socle). */
export const palettesLibresSelon = (inventaire: Inventaire, regles: ReglesDuFichier): boolean => palettesLibres(inventaire, !premierLancement(regles));

/**
 * Le calcul complet depuis l'inventaire : lexique, vocabulaire, renommages, questions. Les collections exclues n'y entrent pas.
 * Les renommages viennent de `nomsSelonLesRegles` du socle, que UCM Palettes appelle aussi ; ici s'ajoutent les collections
 * que le fichier renomme, avant le contrôle des chemins publiés.
 */
export function* calculerTout(moteur: Moteur, inventaire: Inventaire, regles: ReglesDuFichier): Generator<void, Calcul> {
  const nonRenommables = idsNonRenommables(inventaire, regles.collectionsExclues, { palettesLibres: palettesLibresSelon(inventaire, regles) });
  const { lexique, indexation, ecriture, brut, resultat } = yield* nomsSelonLesRegles(
    inventaire,
    { architecture: regles.architecture, ecriture: regles.ecriture, vocabulaire: vocabulaireDuFichier(regles), ordinaires: regles.ordinaires, collectionsExclues: regles.collectionsExclues },
    nonRenommables,
    { moteur, ajuster: (lexiqueCalcule, resultatDuKit) => avecLesNomsCompatibles(inventaire, lexiqueCalcule, avecLesCollectionsRenommees(lexiqueCalcule, resultatDuKit, regles), regles, nonRenommables) },
  );
  const questions = yield* detecter(moteur, lexique, indexation, regles);
  return { lexique, nonRenommables, indexation, ecriture, brut, resultat, questions };
}

/** Les renommages précédents hors des portées recalculées, plus ceux du recalcul, dans l'ordre du lexique. */
function fusionner(lexique: Lexique, precedent: ResultatDuLexique, partiel: ResultatDuLexique, portees: readonly string[]): ResultatDuLexique {
  const recalculees = new Set(portees);
  const parId = new Map([...precedent.renommages.filter((renommage) => !recalculees.has(renommage.portee)), ...partiel.renommages]
    .map((renommage) => [renommage.id, renommage] as const));
  return {
    renommages: dansLOrdre(lexique, parId),
    collisions: [...precedent.collisions.filter((collision) => !recalculees.has(collision.portee)), ...partiel.collisions],
  };
}

/**
 * Le calcul que de nouvelles règles demandent, depuis l'état courant et sans lire Figma. Une collection exclue en plus
 * ou en moins refait le lexique depuis l'inventaire en mémoire. Sinon le lexique et sa détection de conventions
 * restent ; une autre écriture recalcule tout, un terme recalcule les portées où il apparaît, et les questions ne
 * sont détectées de nouveau que si une règle qui les touche a changé.
 */
export function* recalculer(moteur: Moteur, base: Etat, regles: ReglesDuFichier, avecQuestions: boolean): Generator<void, Calcul> {
  // Une collection exclue, ou un terme ordinaire, en plus ou en moins change les noms ou leur nature : tout le lexique se refait.
  // Le premier choix d'écriture libère les variables de Palettes : les noms non renommables changent, le calcul repart de zéro.
  if (!memes(base.regles.collectionsExclues, regles.collectionsExclues) || !memes(base.regles.ordinaires, regles.ordinaires)
    || base.regles.architecture !== regles.architecture
    || palettesLibresSelon(base.inventaire, base.regles) !== palettesLibresSelon(base.inventaire, regles)) return yield* calculerTout(moteur, base.inventaire, regles);
  const termes = termesChanges(base.regles, regles);
  const indexation = termes.length > 0 ? indexerLesRegles(moteur, regles) : base.indexation;
  const ecriture = ecritureEffective(regles, base.lexique);
  const options = { nonRenommables: base.nonRenommables };
  let brut = base.brut;
  if (!memes(ecriture, base.ecriture)) {
    brut = yield* moteur.normaliserParEtapes(base.lexique, conventionsDe(ecriture, indexation.index.sansUcm), indexation.index, options);
  } else if (termes.length > 0) {
    const portees = moteur.porteesTouchees(base.lexique, termes);
    if (portees.length > 0) {
      const partiel = yield* moteur.normaliserParEtapes(base.lexique, conventionsDe(ecriture, indexation.index.sansUcm), indexation.index, { ...options, portees });
      brut = fusionner(base.lexique, base.brut, partiel, portees);
    }
  }
  const redetecter = avecQuestions && (termes.length > 0 || !memes(jugementsDuFichier(base.regles), jugementsDuFichier(regles)));
  const questions = redetecter ? yield* detecter(moteur, base.lexique, indexation, regles) : base.questions;
  const resultat = brut !== base.brut || !memes(base.regles.collectionsRenommees, regles.collectionsRenommees)
    ? avecLesCheminsPublies(base.inventaire, avecLesNomsCompatibles(base.inventaire, base.lexique, avecLesCollectionsRenommees(base.lexique, brut, regles), regles, base.nonRenommables)) : base.resultat;
  return { lexique: base.lexique, nonRenommables: base.nonRenommables, indexation, ecriture, brut, resultat, questions };
}

export function construireEtat(generation: number, inventaire: Inventaire, regles: ReglesDuFichier, calcul: Calcul): Etat {
  const noms = new Map<string, string>();
  for (const entree of inventaire.entrees) if (entree.cible.type === 'variable') noms.set(entree.nom.id, entree.nom.nom);
  const entree: EntreeDeProjection = {
    generation, lexique: calcul.lexique, resultat: calcul.resultat, questions: calcul.questions, regles,
    // L'écran compte comme protégées les seules variables que le calcul ne renomme pas.
    ecriture: calcul.ecriture, inventaire: inventaireSelonLaProtection(inventaire, { palettesLibres: palettesLibresSelon(inventaire, regles) }),
    nomDeLaCible: (identifiant) => noms.get(identifiant),
  };
  return { ...calcul, generation, inventaire, regles, entree, projection: projeter(entree) };
}

// Le calcul pur : de l'entrée sérialisable au bilan

/**
 * Tout ce que le calcul lit. `inventaire` vient d'une acquisition fraîche du sandbox, avec la protection et les refus de lecture de
 * chaque entrée et la marque de Palettes ; `regles` est ce que le fichier range ; `generation` est le numéro que le bilan porte.
 * Aucune fonction, aucun objet Figma : `structuredClone` copie l'entrée sans perte.
 */
export interface EntreeDuCalcul {
  readonly generation: number;
  readonly inventaire: Inventaire;
  readonly regles: ReglesDuFichier;
}

/** Le bilan que l'écran reçoit pour cette entrée : lexique, renommages, collisions, questions, puis projection, dans l'ordre complet. */
export function* calculerLeBilan(entree: EntreeDuCalcul, moteur: Moteur = moteurDuKit): Generator<void, Bilan> {
  const calcul = yield* calculerTout(moteur, entree.inventaire, entree.regles);
  return construireEtat(entree.generation, entree.inventaire, entree.regles, calcul).projection.bilan();
}

/** Mène un calcul du kit jusqu'au bout sans céder : pour un Worker, un test ou un moteur qui n'a pas besoin de tranches. */
export function menerSansCeder<T>(calcul: Generator<void, T>): T {
  for (let etape = calcul.next(); ; etape = calcul.next()) if (etape.done) return etape.value;
}

/** Mène `calculerLeBilan` sans céder. */
export function calculerLeBilanDirect(entree: EntreeDuCalcul, moteur: Moteur = moteurDuKit): Bilan {
  return menerSansCeder(calculerLeBilan(entree, moteur));
}

/** L'état complet que le calcul de `entree` donne, sans céder : le Worker le garde pour répondre aux lectures et aux gestes. */
export function calculerLEtatDirect(entree: EntreeDuCalcul, moteur: Moteur = moteurDuKit): Etat {
  const calcul = menerSansCeder(calculerTout(moteur, entree.inventaire, entree.regles));
  return construireEtat(entree.generation, entree.inventaire, entree.regles, calcul);
}
