/**
 * La lecture des variables Figma. Aucune variable ni collection locale n'est
 * créée ni modifiée.
 *
 * Le sandbox passe un port qui n'expose que des lectures asynchrones et
 * l'import d'une variable par sa clé : les tests le remplacent par un double
 * qui lève à tout setter et à toute création. Les variables locales se lisent
 * d'un appel ; chaque cible d'alias absente du lot local se lit par
 * identifiant, au plus `CONCURRENCE` à la fois, et une lecture déjà faite ne
 * se refait pas pendant l'analyse.
 *
 * Figma ne rend pas toujours par son identifiant une variable de bibliothèque
 * qu'un alias vise. Cet identifiant porte la clé publiée de la variable :
 * quand la lecture échoue, la variable s'importe par cette clé. L'import
 * abonne le fichier à la variable de la bibliothèque, sans créer de variable
 * locale. Il sert à deux lectures, toutes deux dans ce fichier : la cible d'un
 * alias (celui d'une variable du fichier, ou d'une variable liée à un calque
 * du composant lu), et les valeurs d'un groupe d'une library que le mode
 * Tokens affiche depuis un autre fichier (`importerLesValeurs`).
 *
 * Une cible que ni la lecture ni l'import ne rendent reste « introuvable »,
 * ou « refusée » quand la lecture a levé : elle n'est pas déclarée supprimée.
 * Seule une variable que Figma rend encore, parce qu'un alias ou un calque la
 * cite, est « supprimée » : elle n'est ni distante ni parmi les variables
 * locales du fichier (`estSupprimee`).
 */
import { couleurComposee } from 'ucm-plugin-socle/src/composant/variables';
import { BUDGET_DE_COPIE_MS, executerAuPlus, REQUETES_EN_VOL } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { attendrePourLaMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { creerContexteCooperatif } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';
import { cleDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';

import { ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import { estCleDeNommage, lireReglesDeNommage } from '@ucm-kit/core/protocoles';

import {
  ciblesDeLaValeur,
  FORMAT_DU_RELEVE,
  TYPES_DE_VARIABLE,
  type CollectionRelevee,
  type EspaceDuReleve,
  type LectureManquee,
  type Mode,
  type Releve,
  type TypeDeVariable,
  type ValeurSource,
  type VariableRelevee,
  type VocabulaireDuReleve,
} from './modele';
import type { ModeDeCalque } from './resolution';

/** Le nombre de lectures par identifiant en vol au même moment. */
export const CONCURRENCE = REQUETES_EN_VOL;

/** Le nombre d'imports par clé en vol : dans Figma, le temps par import passe de 10,7 ms à 8 en vol à 7,9 ms à 16 (E1, lot 16). */
export const IMPORTS_EN_VOL = 16;

/** Ce que la lecture lit d'une variable Figma. */
export interface VariableFigma {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly key: string;
  readonly remote: boolean;
  readonly hiddenFromPublishing: boolean;
  readonly variableCollectionId: string;
  readonly resolvedType: string;
  readonly scopes: readonly string[];
  readonly codeSyntax: Readonly<Record<string, string>>;
  readonly valuesByMode: Readonly<Record<string, unknown>>;
  /** La valeur que Figma rend sur un calque ; la vue composant la compare à sa chaîne. */
  resolveForConsumer?(consommateur: never): { value: unknown };
}

/** Une variable est supprimée quand elle n'est pas distante et que son identifiant n'est pas parmi les variables locales. */
export function estSupprimee(variable: { readonly id: string; readonly remote?: boolean }, idsLocaux: ReadonlySet<string>): boolean {
  return !variable.remote && !idsLocaux.has(variable.id);
}

/** Les identifiants des variables locales que l'appelant vient de lire, au format que `lireLesVariables` demande. */
export function idsDesLocales(locales: readonly { readonly id: string }[]): () => Promise<ReadonlySet<string>> {
  return async () => new Set(locales.map((variable) => variable.id));
}

/** Ce que la lecture lit d'une collection Figma, étendue ou non. */
export interface CollectionFigma {
  readonly id: string;
  readonly name: string;
  readonly key: string;
  readonly remote: boolean;
  readonly hiddenFromPublishing: boolean;
  readonly isExtension?: boolean;
  readonly modes: ReadonlyArray<{ readonly modeId: string; readonly name: string; readonly parentModeId?: string }>;
  readonly defaultModeId: string;
  readonly variableIds: readonly string[];
  readonly parentVariableCollectionId?: string;
  readonly rootVariableCollectionId?: string;
  readonly variableOverrides?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}

/** Le port de lecture : les seules méthodes de `figma.variables` que l'explorateur appelle. */
export interface PortDeLecture {
  getLocalVariableCollectionsAsync(): Promise<readonly CollectionFigma[]>;
  getLocalVariablesAsync(): Promise<readonly VariableFigma[]>;
  getVariableByIdAsync(id: string): Promise<VariableFigma | null>;
  getVariableCollectionByIdAsync(id: string): Promise<CollectionFigma | null>;
  /** Lève quand la bibliothèque ne publie plus la clé, ou que le designer n'y a pas accès. */
  importVariableByKeyAsync(cle: string): Promise<VariableFigma>;
}

/** Le même port sans import par clé : l'import abonne le fichier à la variable, ce qu'une lecture que le designer n'a pas demandée ne fait pas. */
export function portSansImportParCle(port: PortDeLecture): PortDeLecture {
  return {
    getLocalVariableCollectionsAsync: () => port.getLocalVariableCollectionsAsync(),
    getLocalVariablesAsync: () => port.getLocalVariablesAsync(),
    getVariableByIdAsync: (id) => port.getVariableByIdAsync(id),
    getVariableCollectionByIdAsync: (id) => port.getVariableCollectionByIdAsync(id),
    importVariableByKeyAsync: () => Promise.reject(new Error('Cette lecture n’importe aucune variable de library.')),
  };
}

export type PhaseDeLecture = 'collections' | 'variables' | 'references';

export interface SuiviDeLecture {
  /** Appelée entre deux lots : vrai arrête la lecture sans publier de résultat. */
  readonly annulee: () => boolean;
  readonly progression?: (phase: PhaseDeLecture, fait: number, total: number) => void;
}

export type IssueDeLecture = { readonly statut: 'lu'; readonly releve: Releve } | { readonly statut: 'annule' };

/**
 * Convertit une valeur rangée par Figma. Une forme inconnue garde son JSON,
 * sans coercition vers un type voisin.
 */
export function convertirValeur(brute: unknown): ValeurSource {
  if (typeof brute === 'boolean') return { nature: 'booleen', booleen: brute };
  if (typeof brute === 'number') return Number.isFinite(brute) ? { nature: 'nombre', nombre: brute } : { nature: 'non-prise-en-charge', brut: String(brute) };
  if (typeof brute === 'string') return { nature: 'texte', texte: brute };
  if (brute && typeof brute === 'object') {
    const objet = brute as Record<string, unknown>;
    if (objet.type === 'VARIABLE_ALIAS' && typeof objet.id === 'string' && Object.keys(objet).every((cle) => cle === 'type' || cle === 'id')) {
      return { nature: 'alias', cible: objet.id };
    }
    // Une couleur composée : la clé en plus d'`opacity` et de `color` fait une forme inconnue.
    const composee = Object.keys(objet).every((cle) => cle === 'color' || cle === 'opacity') ? couleurComposee(brute) : null;
    if (composee) {
      const { couleur, opacite } = composee;
      // Une couleur brute n'est composée qu'avec une opacité aliasée : `couleurComposee` écarte le reste.
      if ('rgba' in couleur) return 'alias' in opacite ? { nature: 'couleur', couleur: couleur.rgba, opaciteAlias: opacite.alias.id } : { nature: 'non-prise-en-charge', brut: JSON.stringify(brute) };
      return { nature: 'alias', cible: couleur.alias.id, ...('alias' in opacite ? { opaciteAlias: opacite.alias.id } : { opacite: opacite.fraction }) };
    }
    const composantes = ['r', 'g', 'b'].map((cle) => objet[cle]);
    if (composantes.every((composante) => typeof composante === 'number') && (objet.a === undefined || typeof objet.a === 'number')) {
      const [r, g, b] = composantes as number[];
      return { nature: 'couleur', couleur: { r, g, b, a: (objet.a as number | undefined) ?? 1 } };
    }
    if (typeof objet.type === 'string' && /^(EASE|LINEAR|CUSTOM)/.test(objet.type)) return { nature: 'courbe', courbe: JSON.stringify(brute) };
  }
  let brut: string;
  try {
    brut = JSON.stringify(brute) ?? String(brute);
  } catch {
    brut = String(brute);
  }
  return { nature: 'non-prise-en-charge', brut };
}

function typeDeVariable(brut: string): TypeDeVariable | null {
  return (TYPES_DE_VARIABLE as readonly string[]).includes(brut) ? (brut as TypeDeVariable) : null;
}

function convertirValeurs(valeurs: Readonly<Record<string, unknown>>): Record<string, ValeurSource> {
  return Object.fromEntries(Object.entries(valeurs).map(([mode, valeur]) => [mode, convertirValeur(valeur)]));
}

export function convertirVariable(variable: VariableFigma): VariableRelevee | null {
  const type = typeDeVariable(variable.resolvedType);
  if (!type) return null;
  return {
    id: variable.id,
    nom: variable.name,
    description: variable.description ?? '',
    cle: variable.key || null,
    distante: variable.remote,
    masqueeALaPublication: variable.hiddenFromPublishing,
    collection: variable.variableCollectionId,
    type,
    portees: [...(variable.scopes ?? [])],
    syntaxe: { ...(variable.codeSyntax ?? {}) },
    valeurs: convertirValeurs(variable.valuesByMode ?? {}),
  };
}

export function convertirCollection(collection: CollectionFigma): CollectionRelevee {
  const modes: Mode[] = collection.modes.map((mode) => ({ id: mode.modeId, nom: mode.name, ...(mode.parentModeId ? { parent: mode.parentModeId } : {}) }));
  const etendue = collection.isExtension === true && typeof collection.parentVariableCollectionId === 'string';
  return {
    id: collection.id,
    nom: collection.name,
    cle: collection.key || null,
    distante: collection.remote,
    masqueeALaPublication: collection.hiddenFromPublishing,
    modes,
    modeParDefaut: collection.defaultModeId,
    variables: [...collection.variableIds],
    extension: etendue
      ? {
          parent: collection.parentVariableCollectionId as string,
          racine: collection.rootVariableCollectionId ?? (collection.parentVariableCollectionId as string),
          surcharges: Object.fromEntries(Object.entries(collection.variableOverrides ?? {}).map(([variable, valeurs]) => [variable, convertirValeurs(valeurs)])),
        }
      : null,
  };
}

/** Par collection, l'identifiant que `separerLesModes` a donné à chaque mode renommé. */
export type TableDesModes = ReadonlyMap<string, ReadonlyMap<string, string>>;

/**
 * Les modes d'un calque, par collection, avec les identifiants du relevé. Un
 * mode que la table ne renomme pas garde le sien.
 */
export function traduireLesModes(table: TableDesModes, modes: Readonly<Record<string, ModeDeCalque>>): Record<string, ModeDeCalque> {
  return Object.fromEntries(Object.entries(modes).map(([collection, mode]) => [collection, { ...mode, mode: table.get(collection)?.get(mode.mode) ?? mode.mode }]));
}

/**
 * Rend unique l'identifiant de chaque mode du relevé.
 *
 * Figma numérote les modes par fichier : le mode d'une bibliothèque peut
 * porter l'identifiant d'un mode local, ou celui d'une autre bibliothèque. Le
 * relevé désigne un mode par ce seul identifiant. Quand plusieurs collections
 * déclarent le même, la collection locale le garde, et chaque collection
 * distante le reçoit préfixé de son propre identifiant, dans ses modes, son
 * défaut, ses surcharges et les valeurs de ses variables.
 *
 * La table rendue donne, par collection, le nouvel identifiant de chaque mode
 * renommé. Les modes qu'un calque porte se lisent avec les identifiants de
 * Figma : `traduireLesModes` leur applique cette table avant toute résolution.
 */
export function separerLesModes(collections: Map<string, CollectionRelevee>, variables: Map<string, VariableRelevee>): TableDesModes {
  const declarantes = new Map<string, string[]>();
  for (const collection of collections.values()) {
    for (const mode of collection.modes) declarantes.set(mode.id, [...(declarantes.get(mode.id) ?? []), collection.id]);
  }
  const renommes = new Map<string, Map<string, string>>();
  for (const [mode, ids] of declarantes) {
    if (ids.length < 2) continue;
    for (const id of ids) {
      if (!collections.get(id)?.distante) continue;
      const table = renommes.get(id) ?? new Map<string, string>();
      table.set(mode, `${id}/${mode}`);
      renommes.set(id, table);
    }
  }
  if (renommes.size === 0) return renommes;

  const renommer = <V>(parMode: Readonly<Record<string, V>>, table: ReadonlyMap<string, string>): Record<string, V> =>
    Object.fromEntries(Object.entries(parMode).map(([mode, valeur]) => [table.get(mode) ?? mode, valeur]));

  for (const collection of [...collections.values()]) {
    const propres = renommes.get(collection.id);
    const duParent = collection.extension ? renommes.get(collection.extension.parent) : undefined;
    if (!propres && !duParent) continue;
    collections.set(collection.id, {
      ...collection,
      modes: collection.modes.map((mode) => ({
        id: propres?.get(mode.id) ?? mode.id,
        nom: mode.nom,
        ...(mode.parent === undefined ? {} : { parent: duParent?.get(mode.parent) ?? mode.parent }),
      })),
      modeParDefaut: propres?.get(collection.modeParDefaut) ?? collection.modeParDefaut,
      extension:
        collection.extension && propres
          ? { ...collection.extension, surcharges: Object.fromEntries(Object.entries(collection.extension.surcharges).map(([variable, parMode]) => [variable, renommer(parMode, propres)])) }
          : collection.extension,
    });
  }
  for (const variable of [...variables.values()]) {
    const table = renommes.get(variable.collection);
    if (table) variables.set(variable.id, { ...variable, valeurs: renommer(variable.valeurs, table) });
  }
  return renommes;
}

/** Exécute `tache` au plus `limite` à la fois, en vérifiant l'annulation entre chaque tâche. Rend faux si l'annulation a arrêté la liste. */
async function parLots<T>(elements: readonly T[], limite: number, tache: (element: T) => Promise<void>, annulee: () => boolean): Promise<boolean> {
  const { complet } = await executerAuPlus(elements, tache, { limite, avant: () => !annulee() });
  return complet && !annulee();
}

/** Le message d'une lecture qui lève, sans pile ni détail interne. */
function messageDErreur(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur);
}

/** Ce qu'une lecture accumule, par identifiant. */
export interface VariablesLues {
  readonly collections: Map<string, CollectionRelevee>;
  readonly variables: Map<string, VariableRelevee>;
  readonly manquees: Map<string, LectureManquee>;
  /** Les variables d'un type que ce plugin ne connaît pas : écartées une fois, sans relecture. */
  readonly ecartees: Set<string>;
}

export interface OptionsDeLecture {
  /** Ce qu'une lecture précédente a déjà rangé, et que celle-ci complète. */
  readonly lues?: VariablesLues;
  /** Vrai pour lire aussi les membres de chaque collection absents du lot, et non les seules cibles d'alias. */
  readonly membres?: boolean;
  /** Reçoit chaque variable de départ telle que Figma la rend, avant sa conversion. */
  readonly auDepart?: (id: string, variable: VariableFigma) => void;
  /** Aucune cible d'alias ne s'importe par sa clé (prélecture) : elle reste manquante, et `importEvite` compte chaque import qui aurait eu lieu. */
  readonly sansImport?: boolean;
  readonly importEvite?: () => void;
}

/**
 * Lit les variables de `departs`, puis, par vagues, les cibles de leurs alias
 * et leurs collections. Un départ se lit par `getVariableByIdAsync` seul :
 * une variable liée à un calque ne s'importe jamais. Une cible d'alias que
 * cette lecture ne rend pas s'importe par la clé de son identifiant.
 *
 * `idsLocaux` rend les identifiants des variables locales du fichier. Il est appelé au plus une fois par lecture, et seulement
 * quand une variable que `getVariableByIdAsync` rend n'est pas distante : une telle variable absente des locales est supprimée.
 * Elle entre dans `manquees` avec l'issue `supprimee`, jamais dans `variables`.
 *
 * Rend `null` quand la lecture est annulée.
 */
export async function lireLesVariables(
  port: PortDeLecture,
  departs: readonly string[],
  suivi: SuiviDeLecture,
  idsLocaux: () => Promise<ReadonlySet<string>>,
  options: OptionsDeLecture = {},
): Promise<VariablesLues | null> {
  const lues: VariablesLues = options.lues ?? { collections: new Map(), variables: new Map(), manquees: new Map(), ecartees: new Set() };
  const { collections, variables, manquees, ecartees } = lues;
  let locaux: Promise<ReadonlySet<string>> | null = null;
  const locauxDeLaLecture = (): Promise<ReadonlySet<string>> => (locaux ??= idsLocaux());

  // Les identifiants à lire : cibles d'alias absentes du lot, et membres de collection quand ils sont demandés.
  const demandes = new Set<string>();
  const origine = new Map<string, string>();
  const connue = (id: string): boolean => variables.has(id) || demandes.has(id) || ecartees.has(id);
  const aLire = (): string[] => {
    const manquants = new Set<string>();
    if (options.membres) for (const collection of collections.values()) for (const id of collection.variables) if (!connue(id)) manquants.add(id);
    const cibles = (valeurs: Readonly<Record<string, ValeurSource>>, depuis: string) => {
      for (const valeur of Object.values(valeurs)) {
        for (const cible of ciblesDeLaValeur(valeur)) {
          if (connue(cible)) continue;
          manquants.add(cible);
          if (!origine.has(cible)) origine.set(cible, depuis);
        }
      }
    };
    for (const variable of variables.values()) cibles(variable.valeurs, variable.id);
    for (const collection of collections.values()) for (const [id, valeurs] of Object.entries(collection.extension?.surcharges ?? {})) cibles(valeurs, id);
    return [...manquants];
  };

  // Une promesse par identifiant : les variables en vol qui demandent la même collection avant sa première réponse l'attendent ensemble.
  const collectionsEnCours = new Map<string, Promise<void>>();
  const lireCollection = (id: string, depuis: string): Promise<void> => {
    if (collections.has(id) || manquees.has(id)) return Promise.resolve();
    const enCours = collectionsEnCours.get(id);
    if (enCours) return enCours;
    const lecture = (async () => {
      try {
        const collection = await port.getVariableCollectionByIdAsync(id);
        if (collection) collections.set(id, convertirCollection(collection));
        else manquees.set(id, { id, genre: 'collection', issue: 'introuvable', message: '', depuis });
      } catch (erreur) {
        manquees.set(id, { id, genre: 'collection', issue: 'refusee', message: messageDErreur(erreur), depuis });
      }
    })();
    collectionsEnCours.set(id, lecture);
    return lecture;
  };

  /** La variable importée par la clé de son identifiant, ou `null` sans clé ou quand l'import lève. */
  const importer = async (id: string): Promise<VariableFigma | null> => {
    const cle = cleDeBibliotheque(id);
    if (cle === null) return null;
    try {
      return await port.importVariableByKeyAsync(cle);
    } catch {
      return null;
    }
  };

  const lireVariable = async (id: string, importable: boolean): Promise<void> => {
    const depuis = origine.get(id);
    let variable: VariableFigma | null = null;
    let refus: string | null = null;
    try {
      variable = await port.getVariableByIdAsync(id);
    } catch (erreur) {
      refus = messageDErreur(erreur);
    }
    if (variable && !variable.remote && estSupprimee(variable, await locauxDeLaLecture())) {
      manquees.set(id, { id, genre: 'variable', issue: 'supprimee', message: '', ...(depuis ? { depuis } : {}) });
      return;
    }
    if (importable) {
      if (variable === null) {
        if (options.sansImport && cleDeBibliotheque(id) !== null) options.importEvite?.();
        else variable = await importer(id);
      }
    } else if (variable) options.auDepart?.(id, variable);
    if (!variable) {
      manquees.set(id, { id, genre: 'variable', issue: refus === null ? 'introuvable' : 'refusee', message: refus ?? '', ...(depuis ? { depuis } : {}) });
      return;
    }
    const convertie = convertirVariable(variable);
    if (!convertie) {
      ecartees.add(id);
      return;
    }
    // L'alias vise `id` : la variable se range sous cet identifiant, même si l'import en rend un autre.
    variables.set(id, { ...convertie, id });
    if (!collections.has(convertie.collection)) await lireCollection(convertie.collection, id);
  };

  let faites = 0;
  const lireLaVague = async (vague: readonly string[], importable: boolean): Promise<boolean> => {
    for (const id of vague) demandes.add(id);
    const total = faites + vague.length;
    return parLots(vague, CONCURRENCE, async (id) => {
      await lireVariable(id, importable);
      faites += 1;
      suivi.progression?.('references', faites, total);
    }, suivi.annulee);
  };

  const premiers = [...new Set(departs)].filter((id) => !connue(id));
  if (premiers.length > 0 && !(await lireLaVague(premiers, false))) return null;
  for (let vague = aLire(); vague.length > 0; vague = aLire()) {
    if (!(await lireLaVague(vague, true))) return null;
  }
  return lues;
}

/** La variable d'une library importée par sa clé, ou le motif pour lequel elle ne se lit pas. */
export type ValeurDeLibrary = VariableRelevee | { readonly illisible: string };

/**
 * Importe les variables de `cles` par lots de `IMPORTS_EN_VOL` et les convertit comme le relevé. Une clé que Figma refuse, ou dont
 * le type est inconnu, rend son motif sans arrêter les autres. L'import abonne le fichier à la variable, sans créer de variable locale.
 */
export async function importerLesValeurs(port: Pick<PortDeLecture, 'importVariableByKeyAsync'>, cles: readonly string[], annulee: () => boolean = () => false): Promise<Record<string, ValeurDeLibrary>> {
  const rendues: Record<string, ValeurDeLibrary> = {};
  await parLots([...new Set(cles)], IMPORTS_EN_VOL, async (cle) => {
    try {
      const convertie = convertirVariable(await port.importVariableByKeyAsync(cle));
      rendues[cle] = convertie ?? { illisible: 'Le type de cette variable n’est pas pris en charge.' };
    } catch (erreur) {
      rendues[cle] = { illisible: messageDErreur(erreur) };
    }
  }, annulee);
  return rendues;
}

/**
 * Lit la collection de base d'une extension quand elle manque au lot : elle peut être distante. Les bases distinctes se lisent
 * ensemble, `CONCURRENCE` à la fois ; le lot les range ensuite dans l'ordre des collections qui les demandent, l'ordre séquentiel
 * d'avant. Une base partagée par plusieurs extensions se lit une fois, située par la première.
 */
async function lireLesBasesDesExtensions(port: PortDeLecture, { collections, manquees }: VariablesLues): Promise<void> {
  const demandees = new Map<string, string>();
  for (const collection of collections.values()) {
    const parent = collection.extension?.parent;
    if (parent === undefined || collections.has(parent) || manquees.has(parent) || demandees.has(parent)) continue;
    demandees.set(parent, collection.id);
  }
  const bases = [...demandees];
  const { resultats } = await executerAuPlus(bases, async ([parent]): Promise<{ readonly lue: CollectionFigma | null } | { readonly refus: string }> => {
    try {
      return { lue: await port.getVariableCollectionByIdAsync(parent) };
    } catch (erreur) {
      return { refus: messageDErreur(erreur) };
    }
  }, { limite: CONCURRENCE });
  for (const [rang, [parent, depuis]] of bases.entries()) {
    const resultat = resultats[rang];
    if ('refus' in resultat) manquees.set(parent, { id: parent, genre: 'collection', issue: 'refusee', message: resultat.refus, depuis });
    else if (resultat.lue) collections.set(parent, convertirCollection(resultat.lue));
    else manquees.set(parent, { id: parent, genre: 'collection', issue: 'introuvable', message: '', depuis });
  }
}

/** Ce que la lecture des règles de nommage demande au document : deux lectures de la donnée partagée. */
export interface RacineDeNommage {
  getSharedPluginDataKeys(espace: string): string[];
  getSharedPluginData(espace: string, cle: string): string;
}

/**
 * Les termes personnalisés et les termes UCM écartés que Nomenclature a rangés dans `ESPACE_ARCHITECT`.
 * `undefined` quand aucune écriture n'est rangée en v2 : le fichier se lit sans règle. Ne fait que lire.
 */
export function lireLeVocabulaire(racine: RacineDeNommage): VocabulaireDuReleve | undefined {
  const couples = racine.getSharedPluginDataKeys(ESPACE_ARCHITECT).filter(estCleDeNommage).map((cle) => [cle, racine.getSharedPluginData(ESPACE_ARCHITECT, cle)] as const);
  return lireReglesDeNommage(couples)?.vocabulaire;
}

/** Les collections et variables locales telles que Figma les a rendues, avant toute conversion. */
export interface LocalesLues {
  readonly collections: readonly CollectionFigma[];
  readonly variables: readonly VariableFigma[];
}

/**
 * Ce que le relevé a lu, et ce que la lecture des variables du mode Tokens peut reprendre sans relire Figma : `lues` est l'état
 * avant `separerLesModes` (les modes distants gardent l'identifiant de Figma), `idsLocaux` les variables locales dans l'ordre de Figma.
 */
export type IssueDeLectureAcquise =
  | { readonly statut: 'lu'; readonly releve: Releve; readonly lues: VariablesLues; readonly idsLocaux: readonly string[] }
  | { readonly statut: 'annule' };

export interface OptionsDuReleve {
  /**
   * Reçoit les objets locaux dès qu'ils sont lus, avant la lecture de leurs cibles : un autre lecteur du même moment peut les reprendre
   * sans appeler `getLocalVariablesAsync` de nouveau.
   */
  readonly apresLesLocales?: (locales: LocalesLues) => void;
  /** Reçoit le relevé des seules variables du fichier, quand il reste plus de `CONCURRENCE` cibles à lire : moins, le relevé entier suit aussitôt. */
  readonly provisoire?: (releve: Releve) => void;
  /** Rend la main à Figma pendant la conversion des variables ; sans elle, la conversion ne s'interrompt pas. */
  readonly respirer?: () => Promise<void>;
}

/** Vrai quand les variables du fichier visent plus de `seuil` variables que la lecture n'a pas encore. */
function restePlusDeCibles({ collections, variables, ecartees }: VariablesLues, seuil: number): boolean {
  const manquantes = new Set<string>();
  const noter = (id: string): boolean => {
    if (!variables.has(id) && !ecartees.has(id)) manquantes.add(id);
    return manquantes.size > seuil;
  };
  const viseesPar = (valeurs: Readonly<Record<string, ValeurSource>>): boolean => Object.values(valeurs).some((valeur) => ciblesDeLaValeur(valeur).some(noter));
  for (const variable of variables.values()) if (viseesPar(variable.valeurs)) return true;
  for (const collection of collections.values()) {
    if (collection.variables.some(noter) || Object.values(collection.extension?.surcharges ?? {}).some(viseesPar)) return true;
  }
  return false;
}

/**
 * Lit toutes les variables accessibles et les cibles de leurs alias. `espace` est celui du profil du document, que
 * l'appelant lit (`espaceDuProfil` du kit) : le relevé le porte pour le contraste et les copies de couleur.
 */
export async function lireLeReleveAcquis(
  port: PortDeLecture, fichier: string, revision: number, suivi: SuiviDeLecture, horloge: () => number, espace: EspaceDuReleve = 'srgb',
  { apresLesLocales, provisoire, respirer }: OptionsDuReleve = {},
): Promise<IssueDeLectureAcquise> {
  const { cederSiBesoin } = creerContexteCooperatif({ respirer, budgetDeCalculMs: BUDGET_DE_COPIE_MS });
  const lues: VariablesLues = { collections: new Map(), variables: new Map(), manquees: new Map(), ecartees: new Set() };
  const { collections, variables, manquees, ecartees } = lues;
  let collectionsEtendues = false;

  // Les deux lectures locales partent ensemble ; leurs résultats se rangent dans le même ordre qu'en séquence.
  suivi.progression?.('collections', 0, 1);
  const lectureDesCollections = port.getLocalVariableCollectionsAsync();
  const lectureDesVariables = port.getLocalVariablesAsync();
  lectureDesVariables.catch(() => undefined);
  const collectionsLocales = await lectureDesCollections;
  for (const collection of collectionsLocales) {
    const convertie = convertirCollection(collection);
    if (convertie.extension) collectionsEtendues = true;
    collections.set(convertie.id, convertie);
  }
  if (suivi.annulee()) return { statut: 'annule' };

  suivi.progression?.('variables', 0, 0);
  const locales = await lectureDesVariables;
  let converties = 0;
  for (const variable of locales) {
    const convertie = convertirVariable(variable);
    if (convertie) variables.set(convertie.id, convertie);
    else ecartees.add(variable.id);
    converties += 1;
    const cession = cederSiBesoin();
    if (!cession) continue;
    suivi.progression?.('variables', converties, locales.length);
    await cession;
    if (suivi.annulee()) return { statut: 'annule' };
  }
  apresLesLocales?.({ collections: collectionsLocales, variables: locales });
  if (suivi.annulee()) return { statut: 'annule' };

  // `separerLesModes` remplace des entrées de ses tables : le relevé travaille sur des copies, `lues` garde l'état d'avant.
  const composer = (): Releve => {
    const collectionsDuReleve = new Map(collections);
    const variablesDuReleve = new Map(variables);
    separerLesModes(collectionsDuReleve, variablesDuReleve);
    return {
      format: FORMAT_DU_RELEVE,
      revision,
      fichier,
      luA: horloge(),
      collections: [...collectionsDuReleve.values()],
      variables: [...variablesDuReleve.values()],
      manquees: [...manquees.values()],
      capacites: { collectionsEtendues, variablesDistantes: [...variablesDuReleve.values()].some((variable) => variable.distante) },
      espace,
    };
  };
  if (provisoire && variables.size > 0 && restePlusDeCibles(lues, CONCURRENCE)) provisoire(composer());

  if (!(await lireLesVariables(port, [], suivi, idsDesLocales(locales), { lues, membres: true }))) return { statut: 'annule' };
  await lireLesBasesDesExtensions(port, lues);
  if (suivi.annulee()) return { statut: 'annule' };

  return { statut: 'lu', releve: composer(), lues, idsLocaux: locales.map((variable) => variable.id) };
}

/** Le relevé seul : `lireLeReleveAcquis` sans ce que le mode Tokens reprend. */
export async function lireLeReleve(port: PortDeLecture, fichier: string, revision: number, suivi: SuiviDeLecture, horloge: () => number, espace: EspaceDuReleve = 'srgb'): Promise<IssueDeLecture> {
  const issue = await lireLeReleveAcquis(port, fichier, revision, suivi, horloge, espace);
  return issue.statut === 'lu' ? { statut: 'lu', releve: issue.releve } : issue;
}

/** Un import que l'analyse a fait : la variable rendue, ou l'erreur levée. */
export type ImportsEnregistres = Map<string, { readonly valeur: unknown } | { readonly erreur: unknown }>;

let importsEnregistres: ImportsEnregistres | null = null;

/**
 * Le build de capture demande, avant l'analyse, l'enregistrement des imports que le port de lecture fait : la capture les lit
 * après coup au lieu d'en faire elle-même, un import abonnant le fichier à la variable. `false` éteint l'enregistrement.
 */
export function enregistrerLesImports(actif: boolean): ImportsEnregistres | null {
  importsEnregistres = actif ? new Map() : null;
  return importsEnregistres;
}

/** Compte les appels du port pendant une trace, en conservant le destinataire des méthodes Figma. */
export function mesurerLePortDeLecture(variables: PortDeLecture): PortDeLecture {
  return {
    getLocalVariableCollectionsAsync: () => attendrePourLaMesure(() => variables.getLocalVariableCollectionsAsync(), 'api', undefined, 'getLocalVariableCollectionsAsync'),
    getLocalVariablesAsync: () => attendrePourLaMesure(() => variables.getLocalVariablesAsync(), 'api', undefined, 'getLocalVariablesAsync'),
    getVariableByIdAsync: (id) => attendrePourLaMesure(() => variables.getVariableByIdAsync(id), 'api', undefined, 'getVariableByIdAsync'),
    getVariableCollectionByIdAsync: (id) => attendrePourLaMesure(() => variables.getVariableCollectionByIdAsync(id), 'api', undefined, 'getVariableCollectionByIdAsync'),
    importVariableByKeyAsync: (cle) => {
      const appel = attendrePourLaMesure(() => variables.importVariableByKeyAsync(cle), 'api', undefined, 'importVariableByKeyAsync');
      const enregistrement = importsEnregistres;
      if (!enregistrement) return appel;
      return appel.then((valeur) => { enregistrement.set(cle, { valeur }); return valeur; }, (erreur: unknown) => { enregistrement.set(cle, { erreur }); throw erreur; });
    },
  };
}

/**
 * Les phases que le mode Tokens mesure. Une phase englobante (`PHASES_ENGLOBANTES`) contient d'autres phases du journal : additionner
 * leurs durées compterait deux fois le même travail. `controler-le-catalogue` et `controler-l-integrite` sont les contrôles de structure d'un
 * fichier UCM ; hors UCM, `structure-genres`, `structure-alias`, `structure-jeux`, `structure-paires` et `structure-styles` notent les étapes des contrôles
 * (menées par le Worker ou le sandbox, avec `voie`), `structure-catalogue` et la lecture des styles sont des lectures de Figma.
 */
export type PhaseDeTokens =
  | 'structure-catalogue' | 'structure-styles' | 'structure-jeux' | 'structure-paires' | 'structure-alias' | 'structure-genres'
  | 'lire-releve' | 'lire-structure' | 'lire-le-catalogue' | 'controler-le-catalogue' | 'controler-l-integrite' | 'rafraichir'
  | 'appels-locaux' | 'cibles-et-imports' | 'inventaire' | 'calcul-des-noms' | 'lexique' | 'renommages' | 'questions' | 'bilan'
  | 'worker-transfert' | 'worker-demarrage' | 'worker-calcul' | 'worker-retour';

/**
 * Qui a mené le calcul des noms d'une demande : le Worker de l'interface ou le sandbox. `repli` dit pourquoi le sandbox l'a mené quand le
 * Worker avait été tenté (`indisponible`, `demarrage`, `echec`, `delai`), ou `relecture` quand il a refait un calcul que le Worker avait rendu,
 * pour répondre à une lecture ou à un geste.
 */
export type VoieDuCalcul = 'worker' | 'sandbox';

/** Les phases qui contiennent d'autres phases du journal. */
export const PHASES_ENGLOBANTES: ReadonlySet<PhaseDeTokens> = new Set<PhaseDeTokens>(['lire-releve', 'lire-structure', 'rafraichir', 'inventaire', 'calcul-des-noms']);

/** Les deux sortes d'appels à l'API Figma dont le journal garde le début du premier et la fin du dernier. */
export type CategorieDAppels = 'appels-locaux' | 'cibles-et-imports';
const CATEGORIE_DE_LA_METHODE: Readonly<Record<string, CategorieDAppels>> = {
  getLocalVariableCollectionsAsync: 'appels-locaux',
  getLocalVariablesAsync: 'appels-locaux',
  getVariableByIdAsync: 'cibles-et-imports',
  getVariableCollectionByIdAsync: 'cibles-et-imports',
  importVariableByKeyAsync: 'cibles-et-imports',
};

/**
 * Un passage dans une phase. `debut` et `fin` sont des heures en millisecondes depuis 1970, comparables à celles que l'interface note ;
 * `demande` est le numéro de la demande de l'écran, ou `null` quand le sandbox ne l'a pas reçu. Les champs facultatifs décrivent un
 * calcul mené par tranches : cessions, attente des pauses, plus long pas synchrone, temps passé à calculer ; `voie` et `repli` disent qui a mené
 * le calcul des noms. Les phases `worker-*` partagent l'horloge du sandbox, de l'interface et du Worker. Ni nom de variable ni identifiant.
 */
export interface PassageDeTokens {
  readonly phase: PhaseDeTokens;
  readonly ms: number;
  readonly debut: number;
  readonly fin: number;
  readonly demande: number | null;
  readonly englobante: boolean;
  readonly appels: Readonly<Record<string, number>>;
  readonly cessions?: number;
  readonly attenteMs?: number;
  readonly pasMaxMs?: number;
  readonly actifMs?: number;
  readonly voie?: VoieDuCalcul;
  readonly repli?: string;
}

/** Les appels d'une phase, par méthode de l'API Figma. */
export type AppelsDePhase = Record<string, number>;

/** Le journal garde les derniers passages : chaque analyse en ajoute une douzaine, Ignorer et Appliquer quelques-uns. */
export const PASSAGES_RETENUS = 400;
const journalDeTokens: PassageDeTokens[] = [];

/** Les derniers passages du mode Tokens, du plus ancien au plus récent. */
export const passagesDuModeTokens = (): readonly PassageDeTokens[] => journalDeTokens.slice();

/** La demande que le sandbox est en train de recevoir : `code.ts` la pose juste avant d'aiguiller le message. */
let demandeCourante: number | null = null;
export function poserLaDemandeDeTokens(demande: number | null): void {
  demandeCourante = demande;
}

/** Les phases ouvertes, pour qu'une sous-phase lancée après une attente retrouve la demande de son parent. */
const ouvertes: Array<{ readonly phase: PhaseDeTokens; readonly demande: number | null }> = [];
const PARENT_DE_LA_PHASE: Partial<Record<PhaseDeTokens, PhaseDeTokens>> = {
  'lire-le-catalogue': 'lire-structure', 'controler-le-catalogue': 'lire-structure', 'controler-l-integrite': 'lire-structure',
};

/** Vide le journal ; les tests l'appellent entre deux cas. */
export function oublierLesPassagesDuModeTokens(): void {
  journalDeTokens.length = 0;
  ouvertes.length = 0;
  demandeCourante = null;
}

export interface PassageANoter {
  readonly phase: PhaseDeTokens;
  readonly debut: number;
  readonly fin: number;
  readonly demande?: number | null;
  readonly appels?: Readonly<Record<string, number>>;
  readonly cessions?: number;
  readonly attenteMs?: number;
  readonly pasMaxMs?: number;
  readonly actifMs?: number;
  readonly voie?: VoieDuCalcul;
  readonly repli?: string;
}

/** Range un passage que la phase n'a pas chronométré elle-même : un calcul mené par tranches. */
export function noterUnPassageDeTokens(passage: PassageANoter): void {
  const { phase, debut, fin, demande, appels, ...mesures } = passage;
  journalDeTokens.push({ phase, ms: fin - debut, debut, fin, demande: demande ?? null, englobante: PHASES_ENGLOBANTES.has(phase), appels: { ...appels }, ...mesures });
  if (journalDeTokens.length > PASSAGES_RETENUS) journalDeTokens.splice(0, journalDeTokens.length - PASSAGES_RETENUS);
}

interface SuiviDePhase {
  readonly horloge: () => number;
  readonly categories: Map<CategorieDAppels, { debut: number; fin: number; appels: number }>;
}
const suivis = new WeakMap<AppelsDePhase, SuiviDePhase>();

/**
 * Chronomètre `travail` et range son passage dans le journal, qu'il rende une valeur ou une promesse, et qu'il lève ou non.
 * `travail` reçoit le compteur d'appels de la phase ; le comportement et la valeur rendue ne changent pas. Les appels locaux, les cibles et
 * les imports que `compterLesAppelsDuPort` ou `chronometrerUnAppel` voient passer par ce compteur deviennent leurs propres passages :
 * le début du premier, la fin du dernier, le nombre d'appels. `demande` est le numéro de la demande de l'écran ; sans lui, le passage
 * prend celui de sa phase parente, puis celui que `poserLaDemandeDeTokens` a posé.
 */
export function mesurerUnePhaseDeTokens<T>(phase: PhaseDeTokens, travail: (appels: AppelsDePhase) => T, horloge: () => number = Date.now, demande?: number | null): T {
  const appels: AppelsDePhase = {};
  const parent = PARENT_DE_LA_PHASE[phase];
  const rattachee = parent === undefined ? undefined : [...ouvertes].reverse().find((ouverte) => ouverte.phase === parent)?.demande;
  const numero = demande ?? rattachee ?? demandeCourante;
  const suivi: SuiviDePhase = { horloge, categories: new Map() };
  suivis.set(appels, suivi);
  const ouverte = { phase, demande: numero };
  ouvertes.push(ouverte);
  const debut = horloge();
  const noter = (): void => {
    const fin = horloge();
    const place = ouvertes.indexOf(ouverte);
    if (place >= 0) ouvertes.splice(place, 1);
    noterUnPassageDeTokens({ phase, debut, fin, demande: numero, appels });
    for (const [categorie, { debut: premier, fin: dernier, appels: nombre }] of suivi.categories) {
      noterUnPassageDeTokens({ phase: categorie, debut: premier, fin: dernier, demande: numero, appels: { appels: nombre } });
    }
  };
  let rendu: T;
  try { rendu = travail(appels); } catch (erreur) { noter(); throw erreur; }
  if (rendu instanceof Promise) return rendu.finally(noter) as T;
  noter();
  return rendu;
}

/** Appelle `appel` et retient dans `appels` le début du premier appel de sa catégorie et la fin du dernier ; hors d'une phase mesurée, l'appel passe tel quel. */
export function chronometrerUnAppel<T>(appels: AppelsDePhase, categorie: CategorieDAppels, appel: () => Promise<T>): Promise<T> {
  const suivi = suivis.get(appels);
  if (!suivi) return appel();
  const debut = suivi.horloge();
  const clore = (): void => {
    const fin = suivi.horloge();
    const retenue = suivi.categories.get(categorie);
    if (retenue) { retenue.appels += 1; retenue.fin = Math.max(retenue.fin, fin); } else suivi.categories.set(categorie, { debut, fin, appels: 1 });
  };
  return appel().then((valeur) => { clore(); return valeur; }, (erreur: unknown) => { clore(); throw erreur; });
}

/** Le port de lecture, avec un compte des appels par méthode dans `appels` ; les appels passent tels quels. */
export function compterLesAppelsDuPort(port: PortDeLecture, appels: AppelsDePhase): PortDeLecture {
  const compte = <A extends unknown[], R>(nom: string, appel: (...arguments_: A) => Promise<R>) => (...arguments_: A): Promise<R> => {
    appels[nom] = (appels[nom] ?? 0) + 1;
    const categorie = CATEGORIE_DE_LA_METHODE[nom];
    return categorie ? chronometrerUnAppel(appels, categorie, () => appel(...arguments_)) : appel(...arguments_);
  };
  return {
    getLocalVariableCollectionsAsync: compte('getLocalVariableCollectionsAsync', () => port.getLocalVariableCollectionsAsync()),
    getLocalVariablesAsync: compte('getLocalVariablesAsync', () => port.getLocalVariablesAsync()),
    getVariableByIdAsync: compte('getVariableByIdAsync', (id: string) => port.getVariableByIdAsync(id)),
    getVariableCollectionByIdAsync: compte('getVariableCollectionByIdAsync', (id: string) => port.getVariableCollectionByIdAsync(id)),
    importVariableByKeyAsync: compte('importVariableByKeyAsync', (cle: string) => port.importVariableByKeyAsync(cle)),
  };
}
