/** Les variables de référence et leur état de lecture, indépendamment de Figma. */
import { collectionUcmReconnue } from '../referentiel/normalisation.js';
import { formeDuChemin } from '../referentiel/reconnaissance.js';
import type { Collection } from '../referentiel/architecture.js';
import { PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
import { fractionDOpaciteSelonVersion } from '../format/tokens.js';

export interface CollectionDuCatalogue {
  cle: string;
  nom: string;
  role: Collection | null;
  modes: { id: string; nom: string }[];
  /** Le mode par défaut lu dans Figma ; absent des anciens catalogues, qui prennent le premier mode. */
  modeParDefaut?: string;
  etat: 'lue' | 'inaccessible';
  /**
   * Posé par la lecture : un membre de la collection manque aux variables du catalogue (Figma a refusé sa lecture, ou la collection est
   * distante et la lecture n'a demandé que les cibles d'alias). Une collection `layout` ainsi marquée ne prouve pas qu'une valeur est hors
   * de son échelle (`familleLueEnEntier`).
   */
  lectureEnPartie?: true;
}

export interface VariableDuCatalogue {
  cle: string;
  nom: string;
  collection: string;
  type: 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
  etat: 'presente' | 'non-chargee' | 'inaccessible';
  /** Vrai pour une variable de library : une écriture locale ne la trouve pas. */
  distante?: true;
  scopes?: string[];
  valeurs?: Record<string, ValeurDeMode>;
}

/**
 * L'opacité d'une couleur composée de Figma (`{ color, opacity }`) : `fraction` va de 0 à 1 ; `alias` est la clé d'une variable
 * FLOAT du catalogue, en pourcentage pour Figma et les formats 1 et 2, en fraction pour le format 3. Elle s'ajoute à `alias` (couleur aliasée) ou à `valeur` (couleur brute) et
 * se multiplie à l'alpha de la couleur finale.
 */
export type OpaciteDeValeur = { fraction: number } | { alias: string };

export type ValeurDeMode = ({ alias: string } | { valeur: unknown }) & { opacite?: OpaciteDeValeur };

/** Une couleur résolue, composantes de 0 à 1 ; `a` vaut 1 quand il manque. */
export interface CouleurResolue { r: number; g: number; b: number; a?: number }

/**
 * Ce que `teamLibrary` rend des libraries activées dans le fichier : leurs collections et leurs variables, par nom, clé et type.
 * `lue` est vrai seulement quand la liste des variables a été lue en entier. Une liste refusée ou incomplète ne prouve aucun retrait.
 */
export interface LibrariesActives {
  collections: { cle: string; nom: string; library: string; lue: boolean }[];
  /** `collection` est la clé de la collection de la library. */
  variables: { cle: string; nom: string; type: VariableDuCatalogue['type']; collection: string }[];
}

interface InventaireDeLibrary {
  collections: LibrariesActives['collections'];
  variables: LibrariesActives['variables'];
  nombreDeCollections: number;
  nombreDeVariables: number;
  lues: ReadonlySet<string>;
  cles: ReadonlyMap<string, ReadonlySet<string>>;
}

const inventairesDeLibrary = new WeakMap<LibrariesActives, InventaireDeLibrary>();

/** Une absence ne prouve un retrait que dans la liste complète de la collection activée de cette variable. */
export function variableRetireeDeLibrary(actives: LibrariesActives | undefined, variable: { cle: string; collection: string }): boolean {
  if (!actives) return false;
  let inventaire = inventairesDeLibrary.get(actives);
  if (!inventaire || inventaire.collections !== actives.collections || inventaire.variables !== actives.variables
    || inventaire.nombreDeCollections !== actives.collections.length || inventaire.nombreDeVariables !== actives.variables.length) {
    const cles = new Map<string, Set<string>>();
    for (const entree of actives.variables) {
      const presentes = cles.get(entree.collection) ?? new Set<string>();
      presentes.add(entree.cle);
      cles.set(entree.collection, presentes);
    }
    inventaire = {
      collections: actives.collections, variables: actives.variables,
      nombreDeCollections: actives.collections.length, nombreDeVariables: actives.variables.length,
      lues: new Set(actives.collections.filter((collection) => collection.lue).map((collection) => collection.cle)), cles,
    };
    inventairesDeLibrary.set(actives, inventaire);
  }
  return inventaire.lues.has(variable.collection) && !inventaire.cles.get(variable.collection)?.has(variable.cle);
}

/**
 * Ce qu'un export filtré a écarté, lu dans `com.ucm.selection` de `tokens.json` : seule la projection de `tokens.json` l'écrit, un
 * catalogue lu dans Figma n'en a pas. Il sert à taire l'absence que l'exclusion explique, pas à juger la sélection. Les chemins sont
 * ceux du fichier, séparés par des points. Une entrée `exportee: false` d'une collection ou d'une library donne `collections` ;
 * `dossiers` écrit le chemin complet de chaque dossier exclu (`collection.dossier`) ; `modes` donne, par préfixe d'une collection
 * exportée, les noms normalisés de ses modes exclus.
 */
export interface ExclusionsDeLExport {
  collections: string[];
  dossiers: string[];
  modes: Record<string, string[]>;
}

export type CouleurDeLaPiece = 'composant' | 'sienne';

/**
 * Ce que le designer a dit d'une valeur de variant : un mot, une liste de mots quand plusieurs réponses désignent la même valeur, ou `null`
 * pour « Aucun token ». Un mot de la liste vaut la valeur, comme un mot seul ; le premier est celui que la Configuration montre et remplace.
 */
export type MotDeValeur = string | readonly string[] | null;

export type MotsDesVariants = Readonly<Record<string, Readonly<Record<string, MotDeValeur>>>>;

/** Les mots d'une valeur, dans l'ordre rangé, sans mot vide ni doublon ; aucun pour `null` (« Aucun token ») ou une valeur sans réponse. */
export function motsDeLaValeur(reponse: MotDeValeur | undefined): readonly string[] {
  if (reponse === null || reponse === undefined) return [];
  return [...new Set(typeof reponse === 'string' ? [reponse] : reponse)].filter((mot) => mot !== '');
}

/** La forme rangée de ces mots : une chaîne pour un seul (un choix à un mot garde sa forme), une liste à partir de deux ; `undefined` sans mot. */
export function reponseDesMots(mots: readonly string[]): string | readonly string[] | undefined {
  const sansDoublon = motsDeLaValeur(mots);
  return sansDoublon.length === 0 ? undefined : sansDoublon.length === 1 ? sansDoublon[0] : sansDoublon;
}

/** La réponse d'une valeur avec ce mot en plus, sans doublon. `null` (« Aucun token ») cède la place : le designer dit que la valeur a ce mot. */
export function avecLeMotDeLaValeur(reponse: MotDeValeur | undefined, mot: string): string | readonly string[] {
  return reponseDesMots([...motsDeLaValeur(reponse), mot])!;
}

/** La réponse d'une valeur dont le premier mot devient `mot` ; les autres mots restent, sans doublon. */
export function avecLePremierMotDeLaValeur(reponse: MotDeValeur | undefined, mot: string): string | readonly string[] {
  return reponseDesMots([mot, ...motsDeLaValeur(reponse).slice(1)])!;
}

/**
 * Ce que le designer déclare de la fonction du composant en structure libre (P46, 5.15). Un champ absent est « À choisir » et ne juge
 * rien ; `null` est « Aucune » (ou « Aucun anneau »). `valeurDuFocus` et `valeurDesactivee` sont des valeurs de `proprieteDesEtats`,
 * `anneauDuFocus` est le nom d'un calque des variantes du focus. `lireLaFonction` garde seulement les champs dont le parent a une réponse.
 */
export interface FonctionDuComposant {
  /** Le designer clique sur le composant : `true` pour « Oui », `false` pour « Non ». */
  interactif?: boolean;
  /**
   * La couleur des icônes et pièces placées dans le composant (5.15-F2), par ligne : le nom du layer d'une icône, le nom du composant d'une pièce.
   * `composant` : elle prend un token du composant analysé ; `sienne` : elle garde la sienne. Une ligne absente est « À choisir » et ne juge rien.
   */
  couleursDesPieces?: Readonly<Record<string, CouleurDeLaPiece>>;
  proprieteDesEtats?: string | null;
  valeurDuFocus?: string | null;
  valeurDesactivee?: string | null;
  anneauDuFocus?: string | null;
}

export interface CatalogueDeReference {
  version: 1;
  /** Présente pour un catalogue de tokens marqués ; absente pour les valeurs Figma en pourcentage. */
  versionDuFormatDeTokens?: number;
  library: { nom: string; cle: string } | null;
  /**
   * `libre` : le fichier est hors UCM (sans déclaration, ou déclaré en structure libre). Les tokens du composant se trouvent alors par
   * son nom et les valeurs de ses variants, jamais par la grammaire UCM (P46). Absent : structure UCM.
   */
  architecture?: 'libre';
  /**
   * Les unités Collection ou Collection/groupe choisies en structure libre. Posé seulement avec `architecture: 'libre'`, et
   * seulement quand un choix est rangé ; absent, vide ou sans nom qui désigne une collection du catalogue (`choixDeCollectionsApplicable`), la détection par le nom du jeu reste seule. `variablesDuComposantLibre` lit la règle.
   */
  collectionsDuComposant?: readonly string[];
  /** En structure libre, mots choisis par propriété et valeur du composant analysé ; `null` déclare une valeur sans token propre. */
  motsDesVariants?: MotsDesVariants;
  /** Mots du nom d'un token que le designer a déclarés sans valeur de variante : ni demandés ni contrôlés (P55). */
  motsDecoratifs?: readonly string[];
  /** En structure libre, la fonction que le designer a déclarée pour le composant analysé (clic, focus, désactivé) ; la structure UCM ne la lit pas. */
  fonctionDuComposant?: FonctionDuComposant;
  collections: CollectionDuCatalogue[];
  variables: VariableDuCatalogue[];
  /** Absent : l'inventaire des libraries n'a pas été lu (permission, refus), et aucun contrôle ne conclut qu'une library n'est plus activée. */
  librariesActives?: LibrariesActives;
  /**
   * Les fonds d'élévation du thème (`elevation/page`, `elevation/raised`), par identifiant de mode de la collection `theme`.
   * Sans lui, ou sans entrée pour le mode mesuré, un layer sans fond opaque se mesure sur `fondDeLaPageFigma`.
   */
  fondsDElevation?: Record<string, { page: CouleurResolue; carte: CouleurResolue }>;
  /** Le fond de la page Figma (`figma.currentPage.backgrounds`) : une seule valeur, sans mode ; repli sans thème UCM. */
  fondDeLaPageFigma?: CouleurResolue;
  /** Absent : le fichier ne porte aucune sélection, ou elle n'écarte rien. */
  exclusions?: ExclusionsDeLExport;
}

/** Déduit le rôle des collections du nom seulement si le fichier est déclaré UCM. */
export function collectionsDeReference(
  collections: readonly Omit<CollectionDuCatalogue, 'role'>[],
  architecture: 'ucm' | 'libre',
): CollectionDuCatalogue[] {
  return collections.map((collection) => ({
    ...collection,
    role: architecture === 'ucm' ? collectionUcmReconnue(collection.nom) ?? null : null,
  }));
}

interface IndexDesVariables {
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombre: number;
  readonly parCle: Map<string, VariableDuCatalogue>;
  readonly parNom: Map<string, VariableDuCatalogue[]>;
}

const indexMemorises = new WeakMap<CatalogueDeReference, IndexDesVariables>();

/**
 * Construit une fois par catalogue, comme la mémoire de `tokensDuComposant` : la clé de validité est le tableau `variables` et sa
 * longueur. Une variable modifiée en place sans changer le tableau n'est pas vue. Chaque liste garde l'ordre du catalogue, donc le
 * premier doublon gagne.
 */
function indexDesVariables(catalogue: CatalogueDeReference): IndexDesVariables {
  const { variables } = catalogue;
  const connu = indexMemorises.get(catalogue);
  if (connu && connu.variables === variables && connu.nombre === variables.length) return connu;
  const parCle = new Map<string, VariableDuCatalogue>();
  const parNom = new Map<string, VariableDuCatalogue[]>();
  for (const variable of variables) {
    const { cle, nom } = variable;
    if (!parCle.has(cle)) parCle.set(cle, variable);
    const memes = parNom.get(nom);
    if (memes) memes.push(variable); else parNom.set(nom, [variable]);
  }
  const index = { variables, nombre: variables.length, parCle, parNom };
  indexMemorises.set(catalogue, index);
  return index;
}

/** La première variable de cette clé, sans repli sur le nom. */
export function variableParCle(catalogue: CatalogueDeReference, cle: string): VariableDuCatalogue | undefined {
  return indexDesVariables(catalogue).parCle.get(cle);
}

interface IndexDesVisees {
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombre: number;
  /** Par clé de variable visée : les variables qui la visent par un alias de couleur ou d'opacité, dans au moins un mode, sans doublon. */
  readonly parCible: Map<string, VariableDuCatalogue[]>;
}

const indexDesViseesMemorises = new WeakMap<CatalogueDeReference, IndexDesVisees>();

/** Construit à la première demande seulement : lire les valeurs de chaque variable coûte, et la plupart des contrôles n'en ont pas besoin. */
function indexDesVisees(catalogue: CatalogueDeReference): IndexDesVisees {
  const { variables } = catalogue;
  const connu = indexDesViseesMemorises.get(catalogue);
  if (connu && connu.variables === variables && connu.nombre === variables.length) return connu;
  const parCible = new Map<string, VariableDuCatalogue[]>();
  for (const variable of variables) {
    for (const valeur of Object.values(variable.valeurs ?? {})) {
      // L'opacité aliasée d'une couleur composée vise aussi sa variable FLOAT.
      const cibles = [...('alias' in valeur ? [valeur.alias] : []), ...(valeur.opacite && 'alias' in valeur.opacite ? [valeur.opacite.alias] : [])];
      for (const cible of cibles) {
        const deja = parCible.get(cible);
        if (!deja) parCible.set(cible, [variable]);
        else if (!deja.includes(variable)) deja.push(variable);
      }
    }
  }
  const index = { variables, nombre: variables.length, parCible };
  indexDesViseesMemorises.set(catalogue, index);
  return index;
}

/**
 * Les variables qui en visent une autre par un alias, dans au moins un mode, rangées par nom de collection puis par nom : l'ordre ne
 * dépend pas de celui du catalogue. Une seule source pour « qui vise cette variable ».
 */
export function variablesQuiVisent(catalogue: CatalogueDeReference, cle: string): VariableDuCatalogue[] {
  const nomDeCollection = (variable: VariableDuCatalogue): string => collectionParCle(catalogue, variable.collection)?.nom ?? variable.collection;
  const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return [...(indexDesVisees(catalogue).parCible.get(cle) ?? [])]
    .sort((a, b) => compare(nomDeCollection(a), nomDeCollection(b)) || compare(a.nom, b.nom) || compare(a.cle, b.cle));
}

/**
 * Une clé désigne toujours une variable ; un nom se cherche dans sa collection si elle est précisée. Un nom que plusieurs clés portent (dans le
 * catalogue, ou dans la collection précisée) ne désigne aucune variable : `'absente'`, jamais la première lue (P31, 3.32).
 */
export function variableDuCatalogue(
  catalogue: CatalogueDeReference,
  cleOuNom: string,
  collection?: string,
): VariableDuCatalogue | 'absente' {
  const index = indexDesVariables(catalogue);
  const parCle = index.parCle.get(cleOuNom);
  if (parCle) return parCle;
  const memes = index.parNom.get(cleOuNom) ?? [];
  const retenues = collection === undefined ? memes : memes.filter((variable) => variable.collection === collection);
  return retenues.length === 1 ? retenues[0] : 'absente';
}

/**
 * La fraction (0 à 1) d'une opacité, ou `null` quand sa cible ne se lit pas : variable absente, non chargée, hors FLOAT, valeur
 * qui n'est pas un nombre (lue sans version, une valeur hors de [0, 100] se borne comme dans Figma ; lue avec une version, elle reste
 * `null`) ou chaîne de plus de `PROFONDEUR_D_ALIAS` renvois, l'alias de l'opacité compris. Une opacité aliasée se lit dans le mode que `modeDe` donne à la collection de la
 * variable, sinon dans le premier mode de cette collection. Seule règle de lecture d'une opacité : chaque résolution de couleur
 * l'appelle.
 */
export function fractionDeLOpacite(
  catalogue: CatalogueDeReference, opacite: OpaciteDeValeur, modeDe: (collection: CollectionDuCatalogue) => string | undefined, profondeur = 1,
): number | null {
  if ('fraction' in opacite) return Number.isFinite(opacite.fraction) && opacite.fraction >= 0 && opacite.fraction <= 1 ? opacite.fraction : null;
  if (profondeur > PROFONDEUR_D_ALIAS) return null;
  const variable = variableDuCatalogue(catalogue, opacite.alias);
  if (variable === 'absente' || variable.type !== 'FLOAT' || variable.etat !== 'presente' || !variable.valeurs) return null;
  const collection = collectionDuCatalogue(catalogue, variable.collection);
  const mode = collection === 'absente' ? undefined : modeDe(collection);
  const premier = collection === 'absente' ? undefined : collection.modes[0]?.id;
  const lue = (mode !== undefined ? variable.valeurs[mode] : undefined) ?? (premier !== undefined ? variable.valeurs[premier] : undefined);
  if (!lue) return null;
  if ('alias' in lue) return fractionDeLOpacite(catalogue, { alias: lue.alias }, modeDe, profondeur + 1);
  return fractionDOpaciteSelonVersion(lue.valeur, catalogue.versionDuFormatDeTokens);
}

interface IndexDesCollections {
  readonly collections: readonly CollectionDuCatalogue[];
  readonly nombre: number;
  readonly parCle: Map<string, CollectionDuCatalogue>;
  readonly parCleOuNom: Map<string, CollectionDuCatalogue>;
}

const indexDesCollectionsMemorises = new WeakMap<object, IndexDesCollections>();

/**
 * Même règle de validité que l'index des variables. Une collection entre dans `parCleOuNom` sous sa clé et sous son nom, sans
 * remplacer une entrée déjà là : la première collection de la liste dont la clé ou le nom égale la requête l'emporte.
 */
function indexDesCollections(catalogue: Pick<CatalogueDeReference, 'collections'>): IndexDesCollections {
  const { collections } = catalogue;
  const connu = indexDesCollectionsMemorises.get(catalogue);
  if (connu && connu.collections === collections && connu.nombre === collections.length) return connu;
  const parCle = new Map<string, CollectionDuCatalogue>();
  const parCleOuNom = new Map<string, CollectionDuCatalogue>();
  for (const collection of collections) {
    const { cle, nom } = collection;
    if (!parCle.has(cle)) parCle.set(cle, collection);
    if (!parCleOuNom.has(cle)) parCleOuNom.set(cle, collection);
    if (!parCleOuNom.has(nom)) parCleOuNom.set(nom, collection);
  }
  const index = { collections, nombre: collections.length, parCle, parCleOuNom };
  indexDesCollectionsMemorises.set(catalogue, index);
  return index;
}

/** La première collection de cette clé, sans repli sur le nom. */
export function collectionParCle(catalogue: Pick<CatalogueDeReference, 'collections'>, cle: string): CollectionDuCatalogue | undefined {
  return indexDesCollections(catalogue).parCle.get(cle);
}

export function collectionDuCatalogue(catalogue: CatalogueDeReference, cleOuNom: string): CollectionDuCatalogue | 'absente' {
  return indexDesCollections(catalogue).parCleOuNom.get(cleOuNom) ?? 'absente';
}

/**
 * Les segments d'une variable dans sa collection. Figma nomme une variable sans sa collection (`radius/md` dans `layout`) ; un
 * premier segment qui redit la collection (`layout/radius/md`, `layouts/radius/md`) est retiré, pour lire les deux écritures.
 * Seul le rôle de la collection le décide : hors UCM, `collection.role` est `null` (`collectionsDeReference`) et aucun segment ne se retire,
 * car aucun nom ne désigne une collection UCM (P58, Q1).
 */
export function cheminDeLaVariable(nom: string, collection: Pick<CollectionDuCatalogue, 'nom' | 'role'> | undefined): string[] {
  const segments = nom.split('/');
  if (segments.length < 2 || collection === undefined) return segments;
  const redit = collectionUcmReconnue(segments[0]);
  return redit !== undefined && redit === collection.role ? segments.slice(1) : segments;
}

export function cheminDansLaCollection(variable: Pick<VariableDuCatalogue, 'nom' | 'collection'>, catalogue: Pick<CatalogueDeReference, 'collections'>): string[] {
  return cheminDeLaVariable(variable.nom, collectionParCle(catalogue, variable.collection));
}

/**
 * Le chemin complet d'une variable, sa collection en tête : `theme/primary/solid`, `components/Button/color/background`. La
 * collection est celle que son rôle désigne (`theme` pour une collection UCM nommée `Theme`), sinon son nom : hors UCM le rôle est `null`,
 * donc `Layouts` reste `Layouts` (P58, 3.8). C'est le chemin que le plugin montre et qu'une préparation échange ; Figma ne l'écrit pas dans
 * le nom d'une variable (`primary/solid`).
 */
export function cheminComplet(nom: string, collection: Pick<CollectionDuCatalogue, 'nom' | 'role'>): string {
  return [collection.role ?? collection.nom, ...cheminDeLaVariable(nom, collection)].join('/');
}

/** Le nom à écrire dans Figma pour un chemin complet : sans sa collection. */
export function nomDansFigma(chemin: string): string {
  return chemin.split('/').slice(1).join('/');
}

interface IndexDesChemins {
  readonly variables: readonly VariableDuCatalogue[];
  readonly collections: readonly CollectionDuCatalogue[];
  readonly nombre: number;
  readonly parChemin: Map<string, VariableDuCatalogue[]>;
}

const indexDesCheminsMemorises = new WeakMap<object, IndexDesChemins>();

function indexDesChemins(catalogue: CatalogueDeReference): IndexDesChemins {
  const { variables, collections } = catalogue;
  const connu = indexDesCheminsMemorises.get(catalogue);
  if (connu && connu.variables === variables && connu.collections === collections && connu.nombre === variables.length) return connu;
  const parChemin = new Map<string, VariableDuCatalogue[]>();
  for (const variable of variables) {
    const collection = collectionParCle(catalogue, variable.collection);
    if (!collection) continue;
    // La forme du chemin, pas son écriture : `theme/Primary/Solid` et `theme/primary/solid` sont le même chemin (P31, 3.32).
    const chemin = formeDuChemin(cheminComplet(variable.nom, collection));
    const memes = parChemin.get(chemin);
    if (memes) memes.push(variable); else parChemin.set(chemin, [variable]);
  }
  const index = { variables, collections, nombre: variables.length, parChemin };
  indexDesCheminsMemorises.set(catalogue, index);
  return index;
}

/**
 * Toutes les variables de ce chemin complet, dans l'ordre du catalogue, dans la collection `collection` (une clé) si elle est précisée.
 * Lit les deux écritures du nom et ignore la casse (`formeDuChemin`). Plusieurs variables sous un chemin sont plusieurs clés candidates, même si
 * seule la casse les distingue : l'appelant les garde toutes et pose une question, il n'en retient pas une par son rang. Le nom réel de chaque
 * candidate se relit par `cheminComplet`.
 */
export function variablesParCheminComplet(catalogue: CatalogueDeReference, chemin: string, collection?: string): readonly VariableDuCatalogue[] {
  const memes = indexDesChemins(catalogue).parChemin.get(formeDuChemin(chemin)) ?? [];
  return collection === undefined ? memes : memes.filter((variable) => variable.collection === collection);
}

/** La variable de ce chemin complet quand elle est seule ; `undefined` quand le chemin est absent ou que plusieurs clés le portent (`variablesParCheminComplet` les distingue). */
export function variableParCheminComplet(catalogue: CatalogueDeReference, chemin: string, collection?: string): VariableDuCatalogue | undefined {
  const memes = variablesParCheminComplet(catalogue, chemin, collection);
  return memes.length === 1 ? memes[0] : undefined;
}
