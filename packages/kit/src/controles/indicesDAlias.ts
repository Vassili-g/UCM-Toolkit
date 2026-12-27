/**
 * Les indices qui désignent la cible d'un alias attendu avec ce que le fichier dit déjà (P58, 9.4), dans l'ordre :
 *
 * 1. le chemin relatif que les autres modes de la variable citent, cherché dans le dossier de ce mode ;
 * 2. le même chemin que la variable, dans le dossier de ce mode ;
 * 3. la variable que tous les modes en règle citent ;
 * 4. le dossier que les variables voisines citent, pour le même dernier segment et la même valeur.
 *
 * Le premier indice qui donne une seule variable l'emporte. Un indice qui en donne plusieurs limite les suivants à celles-ci. Une variable
 * d'une autre valeur n'est retenue que par le chemin relatif que deux modes citent au moins, par le même chemin dans le dossier du mode ou
 * par la citation de deux modes au moins ; jamais quand la collection visée n'est lue qu'en partie. Le dossier d'un mode est celui que la
 * Configuration lui associe, sinon celui qui porte son nom (`modeDuDossier.ts`).
 */
import { collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import { modeDuDossier } from './modeDuDossier.js';

export interface ContexteDesIndices {
  readonly catalogue: CatalogueDeReference;
  readonly variable: VariableDuCatalogue;
  /** Les clés des collections que la règle vise. */
  readonly cibles: ReadonlySet<string>;
  /** Les variables visées et celles du fichier, indexées une fois par contrôle (`indexerPourLesIndices`). */
  readonly index: IndexDesIndices;
  readonly associations: readonly { readonly cible: string; readonly dossier: string; readonly mode: string }[];
  /** Vrai quand la variable rend la même valeur avec cette cible dans ce mode. */
  readonly memeValeur: (cible: VariableDuCatalogue, mode: string) => boolean;
  /** La collection visée n'est lue qu'en partie : seule une variable de même valeur est un fait. */
  readonly partielle: boolean;
}

export interface Indice {
  readonly cible: VariableDuCatalogue;
  readonly egale: boolean;
  /** Vrai quand plus de la moitié des autres modes qui citent une variable visée citent cette cible ou son chemin : elle passe devant une homonyme de même valeur. */
  readonly citee: boolean;
}

/** Ce qu'un indice propose : les variables qu'il désigne, et si leur citation par les autres modes les porte. */
interface Proposition {
  readonly variables: readonly VariableDuCatalogue[];
  readonly citee?: true;
}

const dossierDe = (nom: string): string => nom.split('/').slice(0, -1).join('/');
const dernierDe = (nom: string): string => nom.slice(nom.lastIndexOf('/') + 1);
const cleDeNom = (collection: string, nom: string): string => `${collection}\n${nom.toLowerCase()}`;

const ranger = <T>(table: Map<string, T[]>, cle: string, valeur: T): void => {
  const liste = table.get(cle);
  if (liste) liste.push(valeur); else table.set(cle, [valeur]);
};

/** Ce que les indices cherchent sans reparcourir le fichier à chaque variable. */
export interface IndexDesIndices {
  /** Les variables visées, par collection et par nom sans la casse. */
  readonly parNom: ReadonlyMap<string, readonly VariableDuCatalogue[]>;
  /** Les variables visées, par dernier segment. */
  readonly parDernierSegment: ReadonlyMap<string, readonly VariableDuCatalogue[]>;
  /** Les variables présentes du fichier, par collection et par dossier. */
  readonly parDossier: ReadonlyMap<string, readonly VariableDuCatalogue[]>;
  readonly parCle: ReadonlyMap<string, VariableDuCatalogue>;
  /** Les dossiers cités par les variables d'un dossier dans un mode, comptés à la première demande. */
  readonly votes: Map<string, ReadonlyMap<string, number>>;
}

export function indexerPourLesIndices(catalogue: CatalogueDeReference, visees: readonly VariableDuCatalogue[]): IndexDesIndices {
  const parNom = new Map<string, VariableDuCatalogue[]>();
  const parDernierSegment = new Map<string, VariableDuCatalogue[]>();
  const parDossier = new Map<string, VariableDuCatalogue[]>();
  for (const visee of visees) {
    ranger(parNom, cleDeNom(visee.collection, visee.nom), visee);
    ranger(parDernierSegment, dernierDe(visee.nom), visee);
  }
  for (const variable of catalogue.variables) if (variable.etat === 'presente') ranger(parDossier, `${variable.collection}\n${dossierDe(variable.nom)}`, variable);
  return { parNom, parDernierSegment, parDossier, parCle: new Map(visees.map((visee) => [visee.cle, visee] as const)), votes: new Map() };
}

/** Une variable visée est admise quand elle a le type de la variable et n'est pas elle. */
const admise = (contexte: ContexteDesIndices, candidate: VariableDuCatalogue): boolean =>
  candidate.type === contexte.variable.type && candidate.cle !== contexte.variable.cle;

const visee = (contexte: ContexteDesIndices, cle: string): VariableDuCatalogue | undefined => {
  const trouvee = contexte.index.parCle.get(cle);
  return trouvee && admise(contexte, trouvee) ? trouvee : undefined;
};

const visees = (contexte: ContexteDesIndices, collection: string, nom: string): VariableDuCatalogue[] =>
  (contexte.index.parNom.get(cleDeNom(collection, nom)) ?? []).filter((candidate) => admise(contexte, candidate));

const modesDeLaSource = (contexte: ContexteDesIndices): CollectionDuCatalogue['modes'] =>
  collectionParCle(contexte.catalogue, contexte.variable.collection)?.modes ?? [];

/** Vrai quand le dossier de ces segments, jusqu'au rang `rang`, est celui du mode. */
function estLeDossierDuMode(contexte: ContexteDesIndices, segments: readonly string[], rang: number, mode: string): boolean {
  const chemin = segments.slice(0, rang + 1).join('/');
  if (contexte.associations.some((association) => association.mode === mode && association.dossier === chemin)) return true;
  return modeDuDossier(modesDeLaSource(contexte), segments[rang])?.id === mode;
}

/** La cible du mode `mode` au chemin relatif de `citee`, que le mode `autre` vise ; `citee` elle-même hors d'un dossier de mode. */
function auMemeCheminRelatif(contexte: ContexteDesIndices, citee: VariableDuCatalogue, autre: string, mode: string): VariableDuCatalogue | undefined {
  const segments = citee.nom.split('/');
  const rang = segments.slice(0, -1).findIndex((_, i) => estLeDossierDuMode(contexte, segments, i, autre));
  if (rang < 0) return visee(contexte, citee.cle);
  const nom = modesDeLaSource(contexte).find(({ id }) => id === mode)?.nom;
  const associes = contexte.associations.filter((association) => association.mode === mode).map(({ dossier }) => dernierDe(dossier));
  const trouvees = [...new Set([...(nom === undefined ? [] : [nom.trim()]), ...associes].flatMap((dossier) =>
    visees(contexte, citee.collection, [...segments.slice(0, rang), dossier, ...segments.slice(rang + 1)].join('/'))))]
    .filter((candidate) => {
      const autres = candidate.nom.split('/');
      return autres.every((segment, i) => i === rang || segment === segments[i]) && estLeDossierDuMode(contexte, autres, rang, mode);
    });
  return trouvees.length === 1 ? trouvees[0] : undefined;
}

/** Les modes de la variable qui ont un alias vers une collection visée, avec leur cible. */
function citations(contexte: ContexteDesIndices, mode: string): { mode: string; cible: VariableDuCatalogue }[] {
  return modesDeLaSource(contexte).flatMap(({ id }) => {
    if (id === mode) return [];
    const entree = contexte.variable.valeurs?.[id];
    const cible = entree && 'alias' in entree ? variableParCle(contexte.catalogue, entree.alias) : undefined;
    return cible && contexte.cibles.has(cible.collection) ? [{ mode: id, cible }] : [];
  });
}

/** Les variables les plus citées, avec leur nombre de citations. */
function lesPlusCitees(votes: ReadonlyMap<VariableDuCatalogue, number>, admise: (variable: VariableDuCatalogue, nombre: number) => boolean): VariableDuCatalogue[] {
  const admises = [...votes].filter(([variable, nombre]) => admise(variable, nombre));
  const maximum = Math.max(0, ...admises.map(([, nombre]) => nombre));
  return admises.filter(([, nombre]) => nombre === maximum).map(([variable]) => variable);
}

function parLeCheminDesAutresModes(contexte: ContexteDesIndices, mode: string): Proposition {
  const votes = new Map<VariableDuCatalogue, number>();
  const autres = citations(contexte, mode);
  for (const autre of autres) {
    const cible = auMemeCheminRelatif(contexte, autre.cible, autre.mode, mode);
    if (cible) votes.set(cible, (votes.get(cible) ?? 0) + 1);
  }
  const egales = lesPlusCitees(votes, (variable) => contexte.memeValeur(variable, mode));
  if (egales.length > 0) return { variables: egales, ...(votes.get(egales[0])! * 2 > autres.length ? { citee: true as const } : {}) };
  return { variables: contexte.partielle ? [] : lesPlusCitees(votes, (_, nombre) => nombre >= 2), citee: true };
}

function parLeMemeChemin(contexte: ContexteDesIndices, mode: string): Proposition {
  const fin = `/${contexte.variable.nom}`;
  return { variables: (contexte.index.parDernierSegment.get(dernierDe(contexte.variable.nom)) ?? []).filter((candidate) => {
    if (!admise(contexte, candidate) || !candidate.nom.endsWith(fin)) return false;
    const segments = candidate.nom.slice(0, -fin.length).split('/');
    return estLeDossierDuMode(contexte, segments, segments.length - 1, mode) && (!contexte.partielle || contexte.memeValeur(candidate, mode));
  }) };
}

function parLaVariableDesModesEnRegle(contexte: ContexteDesIndices, mode: string): Proposition {
  const lues = citations(contexte, mode);
  const [premiere] = lues;
  if (!premiere || lues.some(({ cible }) => cible.cle !== premiere.cible.cle)) return { variables: [] };
  const cible = visee(contexte, premiere.cible.cle);
  const retenue = cible && (contexte.memeValeur(cible, mode) || (!contexte.partielle && lues.length >= 2));
  return { variables: retenue ? [cible] : [], citee: true };
}

/** Le dossier visé que la citation d'une voisine désigne : celui de sa cible de même dernier segment, dans une collection visée. */
function dossierCite(contexte: ContexteDesIndices, voisine: VariableDuCatalogue, mode: string): string | undefined {
  const entree = voisine.valeurs?.[mode];
  const cible = entree && 'alias' in entree ? variableParCle(contexte.catalogue, entree.alias) : undefined;
  if (!cible || !contexte.cibles.has(cible.collection) || dernierDe(cible.nom) !== dernierDe(voisine.nom)) return undefined;
  const dossier = dossierDe(cible.nom);
  return cleDeNom(cible.collection, dossier === '' ? '' : `${dossier}/`);
}

/** Les dossiers que les variables d'un dossier citent dans ce mode, avec leur nombre de citations. */
function dossiersCites(contexte: ContexteDesIndices, dossier: string, mode: string): ReadonlyMap<string, number> {
  const cle = `${contexte.variable.collection}\n${dossier}\n${mode}`;
  let votes = contexte.index.votes.get(cle);
  if (!votes) {
    const comptes = new Map<string, number>();
    for (const voisine of contexte.index.parDossier.get(`${contexte.variable.collection}\n${dossier}`) ?? []) {
      const cite = dossierCite(contexte, voisine, mode);
      if (cite !== undefined) comptes.set(cite, (comptes.get(cite) ?? 0) + 1);
    }
    contexte.index.votes.set(cle, votes = comptes);
  }
  return votes;
}

function parLeDossierDesVoisines(contexte: ContexteDesIndices, mode: string): Proposition {
  // La variable jugée ne vote pas pour elle-même.
  const sienne = dossierCite(contexte, contexte.variable, mode);
  let dossiers: string[] = [];
  let maximum = 2;
  for (const [cite, nombre] of dossiersCites(contexte, dossierDe(contexte.variable.nom), mode)) {
    const voix = cite === sienne ? nombre - 1 : nombre;
    if (voix < maximum) continue;
    if (voix > maximum) dossiers = [];
    maximum = voix;
    dossiers.push(cite);
  }
  if (dossiers.length !== 1) return { variables: [] };
  const variables = contexte.index.parNom.get(`${dossiers[0]}${dernierDe(contexte.variable.nom).toLowerCase()}`) ?? [];
  return { variables: variables.filter((candidate) => admise(contexte, candidate) && contexte.memeValeur(candidate, mode)) };
}

/** La variable que les indices désignent pour ce mode ; `undefined` quand aucun n'en donne une seule. */
export function indiceDuMode(contexte: ContexteDesIndices, mode: string): Indice | undefined {
  let restantes: Set<string> | undefined;
  for (const chercher of [parLeCheminDesAutresModes, parLeMemeChemin, parLaVariableDesModesEnRegle, parLeDossierDesVoisines]) {
    const proposition = chercher(contexte, mode);
    const variables = proposition.variables.filter(({ cle }) => restantes === undefined || restantes.has(cle));
    if (variables.length === 1) return { cible: variables[0], egale: contexte.memeValeur(variables[0], mode), citee: proposition.citee === true };
    if (variables.length > 1) restantes = new Set(variables.map(({ cle }) => cle));
  }
  return undefined;
}
