/**
 * Les variables qui valent une longueur : le classement que C29 et la préparation des tokens partagent. C29 classe les tokens
 * de `components` du composant (`candidatDeLongueur`, `classerLesCandidats`) ; la préparation cherche dans `layout` par
 * l'index, qui se construit une fois par catalogue et suppose le catalogue figé après sa lecture.
 */
import { formeReconnue } from '../referentiel/reconnaissance.js';
import { cheminDansLaCollection, collectionParCle, variableDuCatalogue, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';

/** Au-delà, une chaîne d'alias est lue comme sans valeur. */
const PROFONDEUR_MAX = 5;

export interface CandidatDeLongueur {
  variable: VariableDuCatalogue;
  /** La valeur en pixels de chaque mode, `undefined` si le mode ne se résout pas. */
  parMode: Readonly<Record<string, number | undefined>>;
  /** La valeur commune à tous les modes, à `EGALITE_EN_PIXELS` près ; absente si un mode ne se résout pas ou si les modes divergent. */
  exacte: number | undefined;
}

/** Une variable dont la valeur commune n'est pas celle cherchée, avec sa valeur et son écart absolu en pixels. */
export interface CandidatProche {
  variable: VariableDuCatalogue;
  valeur: number;
  ecart: number;
}

export interface CandidatsDeLongueur {
  /** Les variables dont tous les modes valent la valeur cherchée, dans l'ordre du catalogue. */
  exacts: readonly VariableDuCatalogue[];
  /**
   * Sans exact seulement : les variables les plus proches en dessous, puis les plus proches au-dessus, les plus basses d'abord. Chaque
   * côté en garde une seule, ou toutes celles qui sont à égalité de distance (Q-F3-11).
   */
  proches: readonly CandidatProche[];
}

export type IndexDeLongueurs = ReadonlyMap<string, readonly CandidatDeLongueur[]>;

const indexParCatalogue = new WeakMap<CatalogueDeReference, IndexDeLongueurs>();

type ValeursParMode = Record<string, number | undefined>;

/** Ce qu'une résolution a rencontré : les variables visitées, et si un cycle l'a coupée. */
interface Parcours {
  readonly visitees: Set<string>;
  coupee: boolean;
}

interface ResolutionMemorisee {
  readonly valeurs: Readonly<ValeursParMode> | undefined;
  readonly visitees: ReadonlySet<string>;
}

interface MemoireDesResolutions {
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombre: number;
  /** Par variable (l'objet, pas sa clé, qui peut se répéter), puis par profondeur. */
  readonly resolutions: Map<VariableDuCatalogue, (ResolutionMemorisee | undefined)[]>;
}

const memoiresDesResolutions = new WeakMap<CatalogueDeReference, MemoireDesResolutions>();

/** Même règle de validité que l'index des variables : le tableau `variables` et sa longueur. */
function memoireDesResolutions(catalogue: CatalogueDeReference): MemoireDesResolutions {
  const { variables } = catalogue;
  const connue = memoiresDesResolutions.get(catalogue);
  if (connue && connue.variables === variables && connue.nombre === variables.length) return connue;
  const neuve = { variables, nombre: variables.length, resolutions: new Map<VariableDuCatalogue, (ResolutionMemorisee | undefined)[]>() };
  memoiresDesResolutions.set(catalogue, neuve);
  return neuve;
}

/**
 * Deux longueurs égales à 1e-6 px près sont la même longueur : Figma stocke des flottants 32 bits (Q-F3-11). Le second terme absorbe
 * l'erreur des flottants sur un écart à la borne (`12 + 1e-6 - 12` vaut un peu plus que 1e-6).
 */
export const EGALITE_EN_PIXELS = 1e-6;
const TOLERANCE = 1e-9;
const memeLongueur = (a: number, b: number): boolean => Math.abs(a - b) <= EGALITE_EN_PIXELS + TOLERANCE;

/**
 * Le mode de la collection de `cible` qui répond au mode source d'un alias : le mode de même identifiant (même collection), sinon celui de même nom.
 * `undefined` quand aucun ne répond : l'appelant choisit alors (`valeurDeLEchelle` prend le premier mode, comme la fenêtre Variables de Figma).
 */
export function modeDeLaCible(catalogue: CatalogueDeReference, cible: VariableDuCatalogue, idDuMode: string, nomDuMode: string): { id: string; nom: string } | undefined {
  const modes = collectionParCle(catalogue, cible.collection)?.modes ?? [];
  return modes.find((mode) => mode.id === idDuMode) ?? modes.find((mode) => formeReconnue(mode.nom) === formeReconnue(nomDuMode));
}

const croise = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => {
  for (const cle of a) if (b.has(cle)) return true;
  return false;
};

/**
 * Les valeurs d'une variable dans chaque mode, alias suivis. Un renvoi (`profondeur` > 0) se mémorise par variable et profondeur
 * quand aucun cycle ne l'a coupé : son résultat ne change alors que si le chemin parcouru avant lui (`vus`) croise une variable
 * qu'il a visitée, et la mémoire ne le rend que sinon. Le résultat mémorisé est gelé ; celui de la variable de départ ne l'est pas.
 */
function* valeursParMode(
  variable: VariableDuCatalogue, catalogue: CatalogueDeReference, profondeur: number, vus: ReadonlySet<string>, appelant?: Parcours,
): Generator<void, ValeursParMode | undefined> {
  if (profondeur > PROFONDEUR_MAX) return undefined;
  if (vus.has(variable.cle)) {
    if (appelant) appelant.coupee = true;
    return undefined;
  }
  const memoire = profondeur > 0 ? memoireDesResolutions(catalogue) : undefined;
  const connue = memoire?.resolutions.get(variable)?.[profondeur];
  if (connue && !croise(vus, connue.visitees)) {
    if (appelant) for (const cle of connue.visitees) appelant.visitees.add(cle);
    return connue.valeurs as ValeursParMode | undefined;
  }
  const parcours: Parcours = { visitees: new Set([variable.cle]), coupee: false };
  const suivis = new Set(vus).add(variable.cle);
  const resultat: ValeursParMode = {};
  for (const [mode, entree] of Object.entries(variable.valeurs ?? {})) {
    yield;
    if ('valeur' in entree) { resultat[mode] = typeof entree.valeur === 'number' ? entree.valeur : undefined; continue; }
    const cible = variableDuCatalogue(catalogue, entree.alias);
    const valeursCibles = cible === undefined || cible === 'absente' ? undefined : yield* valeursParMode(cible, catalogue, profondeur + 1, suivis, parcours);
    // Un alias se lit dans son mode source quand la collection visée a un mode qui lui répond ; sinon (ou si la cible n'a aucune valeur dans ce mode) la cible doit valoir pareil dans tous ses modes.
    const nomDuMode = collectionParCle(catalogue, variable.collection)?.modes.find((candidat) => candidat.id === mode)?.nom ?? mode;
    const modeCible = cible === undefined || cible === 'absente' ? undefined : modeDeLaCible(catalogue, cible, mode, nomDuMode);
    resultat[mode] = modeCible && valeursCibles && modeCible.id in valeursCibles ? valeursCibles[modeCible.id] : yield* valeurCommune(valeursCibles);
  }
  if (appelant) {
    for (const cle of parcours.visitees) appelant.visitees.add(cle);
    if (parcours.coupee) appelant.coupee = true;
  }
  if (memoire && !parcours.coupee) {
    const parProfondeur = memoire.resolutions.get(variable) ?? [];
    parProfondeur[profondeur] = { valeurs: Object.freeze(resultat), visitees: parcours.visitees };
    memoire.resolutions.set(variable, parProfondeur);
  }
  return resultat;
}

function* valeurCommune(parMode: Record<string, number | undefined> | undefined): Generator<void, number | undefined> {
  const valeurs = Object.values(parMode ?? {});
  if (valeurs.length === 0) return undefined;
  for (const valeur of valeurs) {
    yield;
    if (valeur === undefined || valeurs[0] === undefined || !memeLongueur(valeur, valeurs[0])) return undefined;
  }
  return valeurs[0];
}

/** Les valeurs d'une variable dans chaque mode, alias suivis ; la valeur commune seulement si tous les modes la partagent. */
export function candidatDeLongueur(catalogue: CatalogueDeReference, variable: VariableDuCatalogue): CandidatDeLongueur {
  const calcul = candidatDeLongueurParEtapes(catalogue, variable);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède entre les modes et les recherches d'alias ; la borne de profondeur reste la même. */
export function* candidatDeLongueurParEtapes(catalogue: CatalogueDeReference, variable: VariableDuCatalogue): Generator<void, CandidatDeLongueur> {
  const parMode = (yield* valeursParMode(variable, catalogue, 0, new Set())) ?? {};
  const exacte = yield* valeurCommune(parMode);
  return { variable, parMode, exacte };
}

/**
 * Par famille (`sizing`, `radius`, `stroke`, `icon`…), les variables `FLOAT` présentes des collections de rôle `layout`.
 * La famille est le premier segment du chemin dans la collection, lu par `formeReconnue`.
 */
export function indexDeLongueurs(catalogue: CatalogueDeReference): IndexDeLongueurs {
  const connu = indexParCatalogue.get(catalogue);
  if (connu) return connu;
  const cles = new Set(catalogue.collections.filter((collection) => collection.role === 'layout').map((collection) => collection.cle));
  const index = new Map<string, CandidatDeLongueur[]>();
  for (const variable of catalogue.variables) {
    if (variable.etat !== 'presente' || variable.type !== 'FLOAT' || !cles.has(variable.collection)) continue;
    const famille = formeReconnue(cheminDansLaCollection(variable, catalogue)[0] ?? '');
    index.set(famille, [...(index.get(famille) ?? []), candidatDeLongueur(catalogue, variable)]);
  }
  indexParCatalogue.set(catalogue, index);
  return index;
}

/**
 * Une famille de `layout` est lisible en entier : chacune de ses variables `FLOAT` est chargée et chaque mode de chacune se résout en nombre.
 * Une échelle dont un cran ne se lit pas ne prouve pas qu'une valeur lui est étrangère. Une famille sans variable n'est pas lisible.
 * Une collection `layout` inaccessible ou lue en partie (`lectureEnPartie`) peut porter un cran que le catalogue n'a pas : la famille n'est
 * alors pas lue en entier, même si chaque variable présente se résout.
 */
export function familleLueEnEntier(catalogue: CatalogueDeReference, famille: string): boolean {
  const layout = catalogue.collections.filter((collection) => collection.role === 'layout');
  if (layout.some((collection) => collection.etat === 'inaccessible' || collection.lectureEnPartie)) return false;
  const cles = new Set(layout.map((collection) => collection.cle));
  const duGroupe = catalogue.variables.filter((variable) => variable.type === 'FLOAT' && cles.has(variable.collection)
    && formeReconnue(cheminDansLaCollection(variable, catalogue)[0] ?? '') === famille);
  if (duGroupe.length === 0 || duGroupe.some((variable) => variable.etat !== 'presente')) return false;
  return (indexDeLongueurs(catalogue).get(famille) ?? []).every(({ parMode }) => {
    const valeurs = Object.values(parMode);
    return valeurs.length > 0 && valeurs.every((valeur) => valeur !== undefined);
  });
}

/** Un token proche change le rendu : l'écart doit rester petit, en pixels et relativement à la valeur lue. */
const ECART_MAX_EN_PIXELS = 2;
const ECART_MAX_RELATIF = 0.1;

/** Les plus proches d'un côté de la valeur ; à égalité de distance, tous, dans l'ordre des noms. */
function* prochesDuCote(candidats: readonly CandidatDeLongueur[], valeur: number, cote: 'dessous' | 'dessus'): Generator<void, CandidatProche[]> {
  const borne = Math.min(ECART_MAX_EN_PIXELS, ECART_MAX_RELATIF * Math.max(Math.abs(valeur), 1)) + TOLERANCE;
  let retenus: CandidatProche[] = [];
  for (const { variable, exacte } of candidats) {
    yield;
    if (exacte === undefined || memeLongueur(exacte, valeur) || (cote === 'dessous') !== (exacte < valeur)) continue;
    const ecart = Math.abs(exacte - valeur);
    if (!(ecart <= borne)) continue;
    const meilleur = retenus[0]?.ecart;
    if (meilleur !== undefined && ecart > meilleur && !memeLongueur(ecart, meilleur)) continue;
    const candidat = { variable, valeur: exacte, ecart };
    if (meilleur === undefined || (ecart < meilleur && !memeLongueur(ecart, meilleur))) retenus = [candidat];
    else retenus.push(candidat);
  }
  return retenus.sort((a, b) => (a.variable.nom < b.variable.nom ? -1 : a.variable.nom > b.variable.nom ? 1 : 0));
}

/**
 * Les candidats de `layout` pour une valeur en pixels, dans une famille. Sans exact, les proches : les variables dont la valeur
 * commune à tous les modes est écartée d'au plus `min(2, 0,1 × max(|v|, 1))` px, jamais pour une valeur nulle. Un exact est un
 * candidat dont la valeur est égale à 1e-6 px près.
 */
export function candidatsDeLongueur(catalogue: CatalogueDeReference, famille: string, valeur: number): CandidatsDeLongueur {
  return classerLesCandidats(indexDeLongueurs(catalogue).get(famille) ?? [], valeur);
}

/** Le classement exact ou proche de `candidatsDeLongueur`, pour des candidats que l'appelant a déjà choisis. */
export function classerLesCandidats(candidats: readonly CandidatDeLongueur[], valeur: number): CandidatsDeLongueur {
  const calcul = classerLesCandidatsParEtapes(candidats, valeur);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède entre candidats ; les exacts gardent leur ordre et chaque côté garde ses meilleurs proches, tous s'ils sont à égalité. */
export function* classerLesCandidatsParEtapes(candidats: readonly CandidatDeLongueur[], valeur: number): Generator<void, CandidatsDeLongueur> {
  const exacts: VariableDuCatalogue[] = [];
  for (const { variable, exacte } of candidats) {
    yield;
    if (exacte !== undefined && memeLongueur(exacte, valeur)) exacts.push(variable);
  }
  if (exacts.length > 0 || valeur === 0) return { exacts, proches: [] };
  const dessous = yield* prochesDuCote(candidats, valeur, 'dessous');
  const dessus = yield* prochesDuCote(candidats, valeur, 'dessus');
  return { exacts, proches: [...dessous, ...dessus] };
}
