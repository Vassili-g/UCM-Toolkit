/**
 * Les règles d'alias entre collections d'un fichier en structure libre (P46, 5.7-C) : « chaque couleur de X est un alias d'une
 * variable de Y ». Le designer en coche dans la Configuration ; sans règle cochée, rien ne se juge.
 *
 * `reglesDAliasProposees` lit un couple de collections là où une variable de la première est un alias d'une variable de la seconde.
 * `controlerLesAliasAttendus` juge les règles cochées : chaque variable visée qui, dans un mode, porte une valeur saisie ou un alias
 * hors des cibles cochées reçoit un constat C63 de genre `alias-attendu`. Les associations du designer précèdent les autres modes,
 * les paires déclarées, les collections sautées, puis la valeur et les usages de la source. Les types absents des cibles ne sont pas jugés.
 * Dans chaque mode, les candidats qui ne citent aucune collection cible sont retenus dès qu'il en existe un.
 * Sans candidat de cet étage, la liste reste entière. Un alias hors des collections cibles reste à cet étage. Une candidate de la
 * collection qui cite, saisie dans ce mode, enfreint la même règle : elle passe après celles qui la respectent.
 * Les alias transitifs sont admis, sauf à rebours des règles cochées, et les propositions qui formeraient une boucle sont retirées. Quand plusieurs candidates restent possibles dans chaque
 * mode jugé, les indices du fichier (`indicesDAlias.ts`) désignent la cible ; sans indice, le constat pose la question « laquelle viser »,
 * que `corrigerLaQuestionDAlias` tire en corrections, ou dit seulement leur nombre au-delà de 12 candidates. Une règle dont une collection
 * n'est plus lue ne juge rien.
 */
import { memeCouleur } from './gardeDuDessin.js';
import { hexaDeFigma, versRgb8, versOctet } from '../emplois/couleur.js';
import { PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
import { candidatDeLongueur } from './candidatsDeLongueur.js';
import { cheminComplet, collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import { constatPorteUneProposition, ecrireLesNoms, lireLesNoms, type Constat, type Correction, type ValeurSaisie } from './constat.js';
import { lireUneCouleur, valeursParMode } from './styles.js';
import { indexerPourLesIndices, indiceDuMode, type ContexteDesIndices, type IndexDesIndices } from './indicesDAlias.js';
import { modeDuDossier } from './modeDuDossier.js';
import { appliquerLOpaciteDAlias, candidatDeLaPaire, fermeraitUneBoucle, memeRenduDAlias, memeNombreDAlias, type ChoixDePaire } from './pairesDeGroupes.js';
import { dossierDeLaVariable, releverLesDossiers, regrouperLesReglesDAlias, type RegleDAlias, type VariableJugee } from './reglesDAlias.js';
export { choisirUnDossier, lireLesReglesDAlias, regrouperLesReglesDAlias, texteDesReglesDAlias, type RegleDAlias } from './reglesDAlias.js';

/** Une règle que les alias du fichier proposent : `alias` variables de la source sur `sur` visées sont un alias de la cible dans chaque mode. */
export interface RegleProposee extends RegleDAlias {
  readonly alias: number;
  readonly sur: number;
}

/** Les clés de collection d'un nom : le catalogue peut porter une collection locale et une collection de library de même nom. */
const collectionsLues = (catalogue: CatalogueDeReference, nom: string): CollectionDuCatalogue[] =>
  catalogue.collections.filter((collection) => collection.nom === nom && collection.etat === 'lue');

const presentes = (catalogue: CatalogueDeReference, cles: ReadonlySet<string>): VariableDuCatalogue[] =>
  catalogue.variables.filter((variable) => variable.etat === 'presente' && cles.has(variable.collection));

const AUCUNE_COLLECTION: ReadonlySet<string> = new Set();

/**
 * Vrai quand la valeur du mode est un alias d'une variable que `cibles` contient. Avec `suivre`, un alias transitif compte aussi, sauf s'il
 * traverse une collection de `enAval` : les règles demandent à celle-ci de citer la source, donc l'alias va à rebours.
 */
function visee(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: ReadonlySet<string>, suivre = false, enAval = AUCUNE_COLLECTION): boolean {
  const vus = new Set<string>([variable.cle]);
  for (let profondeur = 0; profondeur < PROFONDEUR_D_ALIAS; profondeur++) {
    const valeur = variable.valeurs?.[mode];
    if (!valeur || !('alias' in valeur)) return false;
    const cible = variableParCle(catalogue, valeur.alias);
    if (!cible || vus.has(cible.cle)) return false;
    if (cibles.has(cible.collection)) return true;
    if (!suivre || enAval.has(cible.collection)) return false;
    vus.add(cible.cle);
    if (cible.collection !== variable.collection) {
      const collection = collectionParCle(catalogue, cible.collection);
      mode = collection?.modeParDefaut ?? collection?.modes[0]?.id ?? '';
    }
    variable = cible;
  }
  return false;
}

/**
 * Les règles que les alias du fichier proposent, du couple le mieux suivi au moins suivi. `noms` limite les collections lues (le fichier et la
 * library retenue) ; absent, toutes celles du catalogue.
 */
export function reglesDAliasProposees(catalogue: CatalogueDeReference, noms?: ReadonlySet<string>): RegleProposee[] {
  const lues = catalogue.collections.filter((collection) => collection.etat === 'lue' && (noms === undefined || noms.has(collection.nom)));
  const nomsLus = [...new Set(lues.map(({ nom }) => nom))];
  const regles: RegleProposee[] = [];
  for (const source of nomsLus) {
    const clesDeLaSource = new Set(collectionsLues(catalogue, source).map(({ cle }) => cle));
    const variables = presentes(catalogue, clesDeLaSource);
    for (const cible of nomsLus) {
      const clesDeLaCible = new Set(collectionsLues(catalogue, cible).map(({ cle }) => cle));
      const citent = variables.filter((variable) => {
        const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
        return modes.some((mode) => visee(catalogue, variable, mode.id, clesDeLaCible));
      });
      if (citent.length === 0) continue;
      const type = citent.every(({ type: genre }) => genre === 'COLOR') ? 'COLOR' : null;
      const visees = type === null ? variables : variables.filter((variable) => variable.type === 'COLOR');
      const alias = visees.filter((variable) => {
        const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
        return modes.length > 0 && modes.every((mode) => visee(catalogue, variable, mode.id, clesDeLaCible));
      }).length;
      regles.push({ source, cible, type, alias, sur: visees.length });
    }
  }
  return regles.sort((a, b) => b.alias / b.sur - a.alias / a.sur || a.source.localeCompare(b.source) || a.cible.localeCompare(b.cible));
}

type ValeurComparee = NonNullable<ReturnType<typeof lireUneCouleur>> | number | string | boolean;
type ChercherLesCandidats = (variable: VariableDuCatalogue, mode: string) => VariableDuCatalogue[] | null;

function modeDeComparaison(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, cible: VariableDuCatalogue, mode: string): string | undefined {
  if (cible.collection === variable.collection) return mode;
  const collection = collectionParCle(catalogue, cible.collection);
  return collection?.modeParDefaut ?? collection?.modes[0]?.id;
}

function candidatsDuBas(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: ReadonlySet<string>, candidats: VariableDuCatalogue[] | null): VariableDuCatalogue[] | null {
  if (candidats === null) return null;
  const duBas = candidats.filter(candidat => {
    const choisi = modeDeComparaison(catalogue, variable, candidat, mode);
    return choisi !== undefined && !visee(catalogue, candidat, choisi, cibles);
  });
  const retenus = duBas.length > 0 ? duBas : candidats;
  // Une variable de la collection qui cite, saisie dans ce mode, enfreint la même règle et reçoit son propre constat : elle passe après une candidate qui la respecte.
  const enRegle = retenus.filter(candidat => candidat.collection !== variable.collection || !('valeur' in (candidat.valeurs?.[mode] ?? {})));
  return enRegle.length > 0 ? enRegle : retenus;
}

/** Chaque cible est résolue une fois. Les tables gardent l'ordre des cibles de la règle. */
function indexerLesCandidats(catalogue: CatalogueDeReference, cibles: readonly VariableDuCatalogue[]): ChercherLesCandidats {
  const cleDeValeur = (valeur: ValeurComparee): string => typeof valeur === 'object'
    ? JSON.stringify([...versRgb8(valeur), versOctet(valeur.a ?? 1)])
    : typeof valeur === 'number' ? String(Math.floor(valeur / 1e-9)) : JSON.stringify(valeur);
  const resolues = cibles.map(cible => ({ cible, valeurs: valeursResolues(catalogue, cible) }));
  const tables = new Map<string, Map<string, { cible: VariableDuCatalogue; valeur: ValeurComparee; rang: number }[]>>();
  return (variable, mode) => {
    const entree = variable.valeurs?.[mode];
    if (!entree || !('valeur' in entree)) return null;
    const valeur = variable.type === 'COLOR' ? entree.opacite === undefined ? lireUneCouleur(entree.valeur, 1) : undefined
      : variable.type === 'FLOAT' ? typeof entree.valeur === 'number' ? entree.valeur : undefined
      : typeof entree.valeur === 'string' || typeof entree.valeur === 'boolean' ? entree.valeur : undefined;
    if (valeur === undefined) return null;
    const contexte = JSON.stringify([variable.collection, mode, variable.type]);
    let table = tables.get(contexte);
    if (!table) {
      table = new Map();
      resolues.forEach(({ cible, valeurs }, rang) => {
        if (cible.type !== variable.type) return;
        const choisi = modeDeComparaison(catalogue, variable, cible, mode);
        const lue = choisi === undefined ? undefined : valeurs[choisi];
        if (lue === undefined) return;
        const cle = cleDeValeur(lue);
        const liste = table!.get(cle) ?? [];
        liste.push({ cible, valeur: lue, rang });
        table!.set(cle, liste);
      });
      tables.set(contexte, table);
    }
    const cle = cleDeValeur(valeur);
    const cles = typeof valeur === 'number' ? [...new Set([String(Number(cle) - 1), cle, String(Number(cle) + 1)])] : [cle];
    return cles.flatMap(cle => table!.get(cle) ?? []).filter(entree => entree.cible.cle !== variable.cle &&
      (typeof valeur === 'number' ? memeNombreDAlias(entree.valeur as number, valeur) : typeof valeur === 'object' ? memeCouleur(entree.valeur as typeof valeur, valeur) : entree.valeur === valeur))
      .sort((a, b) => a.rang - b.rang).map(({ cible }) => cible);
  };
}

function valeursResolues(catalogue: CatalogueDeReference, cible: VariableDuCatalogue): Readonly<Record<string, ValeurComparee | undefined>> {
  return cible.type === 'COLOR' ? valeursParMode(catalogue, cible, lireUneCouleur, memeCouleur, 0, new Set(), appliquerLOpaciteDAlias)
    : cible.type === 'FLOAT' ? candidatDeLongueur(catalogue, cible).parMode
    : valeursParMode<string | boolean>(catalogue, cible, valeur => typeof valeur === 'string' || typeof valeur === 'boolean' ? valeur : undefined, (a, b) => a === b);
}

/** Les variables que toutes les listes ont en commun, dans l'ordre de la première. */
function candidatesCommunes(listes: readonly (readonly VariableDuCatalogue[])[]): VariableDuCatalogue[] {
  const [premiere = [], ...suite] = listes;
  return premiere.filter((cible) => suite.every((liste) => liste.some(({ cle }) => cle === cible.cle)));
}

/**
 * Une correction `alias-de-mode` par mode retenu. La valeur ou l'alias d'avant se relit avant l'écriture et permet son annulation.
 */
function correctionsVers(
  catalogue: CatalogueDeReference, constat: Constat, variable: VariableDuCatalogue, saisis: readonly { id: string; nom: string }[], cibles: ReadonlyMap<string, VariableDuCatalogue>,
  parIndice: ReadonlySet<string> = new Set(),
): Correction[] {
  const valeursComparees = new Map<string, boolean>();
  constat.faits.renduIdentique = [...cibles].every(([mode, cible]) => {
    const cle = JSON.stringify([cible.cle, cible.collection === variable.collection ? mode : null, variable.valeurs?.[mode]]);
    // Une cible de la même collection se lit dans le mode écrit : les autres modes ne comptent pas pour elle quand un autre mode ou un indice la désigne.
    if (!valeursComparees.has(cle)) valeursComparees.set(cle, memeRenduDAlias(catalogue, variable, mode, cible, { modeSourceSeulement: constat.faits.memeQueLesAutresModes === 'oui' || parIndice.has(mode) }));
    return valeursComparees.get(cle);
  }) ? 'oui' : 'non';
  const clesDesCibles = new Set(lireLesCiblesDAlias(constat).flatMap(nom => collectionsLues(catalogue, nom).map(c => c.cle)));
  if (variable.type === 'FLOAT' && usageNonProuve(variable, [...cibles.values()]) && !aUneVoisineEnRegle(catalogue, variable, clesDesCibles)) constat.faits.sansVoisineEnRegle = 'oui';
  else delete constat.faits.sansVoisineEnRegle;
  return saisis.flatMap(({ id: mode, nom: nomDuMode }): Correction[] => {
    const cible = cibles.get(mode);
    const entree = variable.valeurs?.[mode];
    if (!cible || !entree) return [];
    const avant = 'alias' in entree ? entree.alias : null;
    const collectionDeLaCible = collectionParCle(catalogue, cible.collection)!;
    return [{
      id: `${constat.id}:${mode}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode }, avant,
      apres: { cle: cible.cle, nom: cheminComplet(cible.nom, collectionDeLaCible), collection: collectionDeLaCible.nom },
      aRelire: { axes: { mode: nomDuMode }, regle: 'Citer la variable désignée par la règle d’alias.', avant, ...('valeur' in entree ? { valeurSaisie: entree.valeur as ValeurSaisie } : {}) },
    }];
  });
}

/** Lit les modes jugés une fois, avec le même suivi des alias pour le contrôle et les dossiers. */
function modesDeLaRegle(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, cibles: ReadonlySet<string>, enAval: ReadonlySet<string>): VariableJugee {
  const collection = collectionParCle(catalogue, variable.collection);
  const saisis: { id: string; nom: string }[] = [];
  const ailleurs: { id: string; nom: string }[] = [];
  let avecAlias = false;
  for (const mode of collection?.modes ?? []) {
    const entree = variable.valeurs?.[mode.id];
    if (!entree) continue;
    if ('valeur' in entree) {
      if (entree.valeur !== null) saisis.push({ id: mode.id, nom: mode.nom });
    } else if (visee(catalogue, variable, mode.id, cibles, true, enAval)) avecAlias = true;
    else if (variableParCle(catalogue, entree.alias) !== undefined) ailleurs.push({ id: mode.id, nom: mode.nom });
  }
  return { variable, saisis, ailleurs, avecAlias };
}

type RegleRegroupee = ReturnType<typeof regrouperLesReglesDAlias>[number];

/** Au-delà, une question sans indice ne liste plus ses candidates : la carte dit la valeur et le geste. */
export const CANDIDATES_LISTEES_AU_PLUS = 12;

/**
 * Les collections que les règles rangent après `source` pour ce type : elles la citent, directement ou par une autre collection. Une collection
 * que la source doit aussi citer n'en fait pas partie, car les règles ne donnent alors aucun ordre.
 */
function collectionsEnAval(catalogue: CatalogueDeReference, regles: readonly RegleRegroupee[], source: string, type: VariableDuCatalogue['type']): ReadonlySet<string> {
  const liens = regles.filter(r => r.type === null || r.type === type).flatMap(r => r.cibles.map(cible => ({ de: r.source, vers: cible })));
  const atteintes = (suivantes: (nom: string) => string[]): Set<string> => {
    const vues = new Set<string>();
    const aLire = suivantes(source);
    for (let nom = aLire.pop(); nom !== undefined; nom = aLire.pop()) {
      if (vues.has(nom)) continue;
      vues.add(nom);
      aLire.push(...suivantes(nom));
    }
    return vues;
  };
  const enAmont = atteintes(nom => liens.filter(l => l.de === nom).map(l => l.vers));
  const enAval = atteintes(nom => liens.filter(l => l.vers === nom).map(l => l.de));
  return new Set([...enAval].filter(nom => nom !== source && !enAmont.has(nom)).flatMap(nom => collectionsLues(catalogue, nom).map(c => c.cle)));
}

/** Les mêmes variables et modes servent au contrôle, aux dossiers et au compte, sans recherche de valeur égale. `regles` porte toutes les règles cochées. */
function preparerLaRegle(catalogue: CatalogueDeReference, regle: RegleRegroupee, regles: readonly RegleRegroupee[]) {
  const cibles = new Set(regle.cibles.flatMap(nom => collectionsLues(catalogue, nom).map(c => c.cle)));
  const variablesDeLaCible = presentes(catalogue, cibles);
  const types = new Set(variablesDeLaCible.map(v => v.type));
  // Une library lue en partie ne prouve pas l'absence d'une autre candidate de même valeur.
  const partielle = variablesDeLaCible.some(v => collectionParCle(catalogue, v.collection)?.lectureEnPartie === true);
  const sources = new Set(collectionsLues(catalogue, regle.source).map(c => c.cle));
  const enAval = new Map([...types].map(type => [type, collectionsEnAval(catalogue, regles, regle.source, type)]));
  const variables = catalogue.architecture !== 'libre' ? [] : presentes(catalogue, sources)
    .filter(v => (regle.type === null || v.type === regle.type) && types.has(v.type))
    .map(v => modesDeLaRegle(catalogue, v, cibles, enAval.get(v.type)!));
  return { cibles, variablesDeLaCible, variables, partielle, dossiers: releverLesDossiers(variables, regle.dossiers) };
}

/** Un seul mode saisi peut suivre les deux autres modes au moins, quand ils visent tous la même variable cible. */
function cibleDesAutresModes(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, saisis: VariableJugee['saisis'], mode: string, cibles: ReadonlySet<string>): VariableDuCatalogue | undefined {
  const entree = variable.valeurs?.[mode];
  if (saisis.length !== 1 || !entree || !('valeur' in entree) || entree.opacite !== undefined) return undefined;
  const autres = collectionParCle(catalogue, variable.collection)!.modes.filter(m => m.id !== mode).map(m => variable.valeurs?.[m.id]);
  const cles = autres.flatMap(e => e && 'alias' in e && e.opacite === undefined ? [e.alias] : []);
  if (cles.length < 2 || cles.length !== autres.length || new Set(cles).size !== 1) return undefined;
  const commune = variableParCle(catalogue, cles[0]);
  return commune?.type === variable.type && commune.etat === 'presente' && cibles.has(commune.collection) ? commune : undefined;
}

/** La collection cible rétablit l'étage sauté seulement par un alias direct de même type dans le mode comparé. */
function intermediaires(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: ReadonlySet<string>): VariableDuCatalogue[] {
  const entree = variable.valeurs?.[mode];
  if (!entree || !('alias' in entree)) return [];
  return presentes(catalogue, cibles).filter(v => v.type === variable.type && v.cle !== variable.cle).filter(v => {
    const id = modeDeComparaison(catalogue, variable, v, mode);
    const valeur = id === undefined ? undefined : v.valeurs?.[id];
    return valeur && 'alias' in valeur && valeur.alias === entree.alias;
  });
}

/** Ce qu'un contrôle lit de tout le catalogue pour juger une variable : chaque index se construit une fois, pas une fois par variable. */
interface PreuvesDUsage {
  readonly variables: readonly VariableDuCatalogue[];
  readonly nombre: number;
  /** Par collection puis par variable visée : les variables de la collection qui la citent dans un mode. */
  readonly citations: Map<string, Map<string, Set<string>>>;
  /** Par collections cibles puis par dossier : les variables dont chaque mode vise une cible. */
  readonly enRegle: Map<string, Map<string, Set<string>>>;
}
const preuvesMemorisees = new WeakMap<CatalogueDeReference, PreuvesDUsage>();

function preuvesDUsage(catalogue: CatalogueDeReference): PreuvesDUsage {
  const { variables } = catalogue;
  const connues = preuvesMemorisees.get(catalogue);
  if (connues && connues.variables === variables && connues.nombre === variables.length) return connues;
  const preuves: PreuvesDUsage = { variables, nombre: variables.length, citations: new Map(), enRegle: new Map() };
  preuvesMemorisees.set(catalogue, preuves);
  return preuves;
}

function ranger(index: Map<string, Set<string>>, cle: string, variable: string): void {
  const rangees = index.get(cle);
  if (rangees) rangees.add(variable); else index.set(cle, new Set([variable]));
}

/** Vrai quand une autre variable que `cle` est rangée. */
const uneAutre = (rangees: ReadonlySet<string> | undefined, cle: string): boolean => rangees !== undefined && (rangees.size > 1 || !rangees.has(cle));

/** Les alias du constat et ceux des autres collections ne prouvent aucun usage dans la source. */
function candidatesDejaCitees(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, candidats: readonly VariableDuCatalogue[]): VariableDuCatalogue[] {
  const { citations } = preuvesDUsage(catalogue);
  let deLaCollection = citations.get(variable.collection);
  if (!deLaCollection) {
    deLaCollection = new Map();
    for (const v of catalogue.variables) {
      if (v.etat !== 'presente' || v.collection !== variable.collection) continue;
      for (const e of Object.values(v.valeurs ?? {})) if ('alias' in e) ranger(deLaCollection, e.alias, v.cle);
    }
    citations.set(variable.collection, deLaCollection);
  }
  const lues = deLaCollection;
  return candidats.filter(c => uneAutre(lues.get(c.cle), variable.cle));
}

/**
 * Aucun scope ne dit à quoi sert la cible : elle est ouverte à tout, ou elle n'en a aucun et la variable n'en dit pas plus. Une voisine en
 * règle est alors la seule preuve de l'usage.
 */
function usageNonProuve(variable: VariableDuCatalogue, cibles: readonly VariableDuCatalogue[]): boolean {
  const sansUsage = !variable.scopes?.length || variable.scopes.includes('ALL_SCOPES');
  return cibles.some(({ scopes }) => scopes?.includes('ALL_SCOPES') || (sansUsage && scopes?.length === 0));
}

/** Le dossier est le parent complet de la variable ; une voisine sans valeur dans un mode ne prouve pas la règle. */
function aUneVoisineEnRegle(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, cibles: ReadonlySet<string>): boolean {
  const dossier = (v: VariableDuCatalogue) => JSON.stringify([v.collection, ...v.nom.split('/').slice(0, -1)]);
  const { enRegle } = preuvesDUsage(catalogue);
  const cle = JSON.stringify([variable.collection, ...[...cibles].sort()]);
  let parDossier = enRegle.get(cle);
  if (!parDossier) {
    parDossier = new Map();
    const { modes } = collectionParCle(catalogue, variable.collection)!;
    for (const v of catalogue.variables) {
      if (v.etat === 'presente' && v.collection === variable.collection && modes.every(m => visee(catalogue, v, m.id, cibles))) ranger(parDossier, dossier(v), v.cle);
    }
    enRegle.set(cle, parDossier);
  }
  return uneAutre(parDossier.get(dossier(variable)), variable.cle);
}

/** Les collections des variables que ces modes citent, une par ligne. */
function collectionsCitees(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, modes: VariableJugee['ailleurs']): string {
  return [...new Set(modes.flatMap(({ id }) => {
    const entree = variable.valeurs?.[id];
    const citee = entree && 'alias' in entree ? variableParCle(catalogue, entree.alias) : undefined;
    return (citee && collectionParCle(catalogue, citee.collection)?.nom) ?? [];
  }))].join('\n');
}

/** Le détail du constat partage la lecture des modes avec le compte et conserve les candidats du premier passage. */
function constatDeLaRegle(catalogue: CatalogueDeReference, regle: RegleRegroupee, { variable, saisis, ailleurs }: VariableJugee, indices: () => IndexDesIndices, cibles: ReadonlySet<string>, partielle: boolean, chercher: ChercherLesCandidats, paires: readonly ChoixDePaire[]) {
  if (saisis.length === 0 && ailleurs.length === 0) return null;
  const collection = collectionParCle(catalogue, variable.collection)!;
  const id = `C63:${variable.cle}:alias-attendu:${JSON.stringify([regle.source, regle.type])}`;
  const constat: Constat = {
    id, code: 'C63', type: 'corriger', famille: 'liaisons', variants: [], layers: [],
    faits: {
      genre: 'alias-attendu', variable: variable.nom, cle: variable.cle, collection: regle.source, cibles: ecrireLesNoms(regle.cibles), nombreDeCibles: regle.cibles.length, ordreDesModes: ecrireLesNoms(collection.modes.map(({ nom }) => nom)), sorte: regle.type === 'COLOR' ? 'couleur' : 'variable',
      modes: ecrireLesNoms(saisis.map(({ nom }) => nom)), nombreDeModes: saisis.length,
      idsDesModes: [...saisis, ...ailleurs].map(({ id }) => id).join('\n'),
      ...(ailleurs.length === 0 ? {} : { modesAilleurs: ecrireLesNoms(ailleurs.map(({ nom }) => nom)), nombreAilleurs: ailleurs.length, collectionsCitees: collectionsCitees(catalogue, variable, ailleurs) }),
    },
  };
  const trouvees = saisis.map(({ id: mode }) => candidatsDuBas(catalogue, variable, mode, cibles, chercher(variable, mode)));
  const causesEcartees = saisis.flatMap(({ id: mode }) => (chercher(variable, mode) ?? []).flatMap(c => {
    const cause = fermeraitUneBoucle(catalogue, variable, c, mode) ? 'boucle' : c.collection === variable.collection && 'valeur' in (c.valeurs?.[mode] ?? {}) ? 'saisie-aussi' : undefined;
    return cause ? [{ variable: cheminComplet(c.nom, collectionParCle(catalogue, c.collection)!), cause }] : [];
  }));
  if (causesEcartees.length) constat.faits.causesEcartees = JSON.stringify([...new Map(causesEcartees.map(c => [JSON.stringify(c), c])).values()]);
  const listes = trouvees.filter((trouves): trouves is VariableDuCatalogue[] => trouves !== null);
  const dossiers = [...new Map(listes.flatMap(trouves => dossiersDistinctifs(trouves).map(dossier => ({
    cible: collectionParCle(catalogue, trouves[0].collection)!.nom, dossier,
  }))).map(d => [JSON.stringify(d), d])).values()];
  if (dossiers.length) constat.faits.dossiersDesCandidats = JSON.stringify(dossiers);
  if (listes.some((trouves) => trouves.length > 1)) constat.faits.candidats = Math.max(...listes.map((trouves) => trouves.length));
  const conflits: { mode: string; groupe: string }[] = [];
  return {
    ecartees: [...new Set(listes.flat())].map(v => cheminComplet(v.nom, collectionParCle(catalogue, v.collection)!)),
    constat, dossiers, conflits, sansCandidate: partielle ? 'lecture-partielle' : causesEcartees.length || listes.some(liste => liste.length > 0) ? 'ecartee' : 'aucune',
    terminer(associations: NonNullable<RegleRegroupee['associations']>, accepterIndiceDans: ReadonlySet<string> = new Set()): void {
      conflits.length = 0;
      delete constat.question;
      delete constat.faits.modesDeLaQuestion;
      const duDossier = (candidats: readonly VariableDuCatalogue[], mode: string) => candidats.filter(c => associations.some(a =>
        a.mode === mode && c.nom.startsWith(`${a.dossier}/`) && collectionParCle(catalogue, c.collection)?.nom === a.cible));
      const associationsCompletes = trouvees.every((candidats, rang) => candidats !== null &&
        (candidats.length === 1 || duDossier(candidats, saisis[rang].id).length === 1));
      const modes = collection.modes.filter(m => [...saisis, ...ailleurs].some(s => s.id === m.id));
      const contexte: ContexteDesIndices = {
        catalogue, variable, cibles, partielle, associations, index: indices(),
        memeValeur: (cible, mode) => memeRenduDAlias(catalogue, variable, mode, cible, { modeSourceSeulement: cible.collection === variable.collection }),
      };
      // Une library lue en partie ne porte aucune autre preuve qu'un indice de même valeur : ni valeur égale seule, ni question.
      const lus = modes.map(mode => {
        const entree = variable.valeurs![mode.id];
        let candidats: VariableDuCatalogue[] = [];
        let raison: 'dossier' | 'commune' | 'paire' | 'sautee' | undefined;
        if (!partielle) {
          candidats = 'valeur' in entree ? candidatsDuBas(catalogue, variable, mode.id, cibles, chercher(variable, mode.id)) ?? [] : [];
          const parLeDossier = duDossier(candidats, mode.id);
          const commune = cibleDesAutresModes(catalogue, variable, saisis, mode.id, cibles);
          if (associationsCompletes && candidats.length > 1 && parLeDossier.length === 1) {
            candidats = parLeDossier;
            raison = 'dossier';
          } else if (commune && 'valeur' in entree) {
            candidats = [commune];
            raison = 'commune';
          } else {
            const paire = candidatDeLaPaire(catalogue, variable, mode.id, paires);
            if (paire && cibles.has(paire.collection)) { candidats = [paire]; raison = 'paire'; }
            else if ('alias' in entree) {
              candidats = intermediaires(catalogue, variable, mode.id, cibles);
              if (candidats.length) raison = 'sautee';
            }
          }
        }
        if (candidats.length > 1) candidats = candidats.filter(c => !fermeraitUneBoucle(catalogue, variable, c, mode.id) && !(c.collection === variable.collection && 'valeur' in (c.valeurs?.[mode.id] ?? {})));
        return { mode: mode.id, entree, candidats, raison };
      });
      // Les indices répondent aux questions du fichier : ils départagent, complètent les modes sans candidate d'une variable qui a une question,
      // ou remplacent une homonyme de même valeur par la variable que les autres modes citent. Les choix du designer restent.
      const uneQuestion = lus.some(lu => lu.candidats.length > 1);
      const resolus = lus.map(lu => {
        const { candidats, raison, entree } = lu;
        if (raison === 'dossier' || raison === 'paire') return lu;
        const sansCandidate = candidats.length === 0 && (partielle || (uneQuestion && 'valeur' in entree));
        if (candidats.length !== 1 && candidats.length < 2 && !sansCandidate) return lu;
        const indice = indiceDuMode(contexte, lu.mode);
        const pris = indice !== undefined && (candidats.length !== 1 || (indice.egale && indice.citee && candidats[0].cle !== indice.cible.cle));
        return pris ? { ...lu, candidats: [indice.cible], raison: undefined, parIndice: true } : lu;
      });
      const retenusParIndice = resolus.every(lu => lu.candidats.length === 1);
      if (partielle && !retenusParIndice) return;
      // Un indice d'une autre couleur ne s'impose pas devant une variable de la couleur actuelle : le designer choisit.
      const choixParMode = (retenusParIndice ? resolus : lus).map(lu => {
        const cible = lu.candidats.length === 1 ? lu.candidats[0] : undefined;
        const valeurDeLaCible = cible && valeursResolues(catalogue, cible)[modeDeComparaison(catalogue, variable, cible, lu.mode)!];
        const egales = !partielle && 'valeur' in lu.entree ? candidatsDuBas(catalogue, variable, lu.mode, cibles, chercher(variable, lu.mode))?.filter(candidate => !fermeraitUneBoucle(catalogue, variable, candidate, lu.mode) && !(candidate.collection === variable.collection && 'valeur' in (candidate.valeurs?.[lu.mode] ?? {}))) ?? [] : [];
        const conflit = cible !== undefined && valeurDeLaCible !== undefined && (lu.raison === 'commune' || 'parIndice' in lu) && egales.length > 0 && egales.length <= CANDIDATES_LISTEES_AU_PLUS
          && !egales.some(candidate => candidate.cle === cible.cle) && !contexte.memeValeur(cible, lu.mode);
        if (conflit) conflits.push({ mode: lu.mode, groupe: JSON.stringify([variable.collection, lu.mode, lu.entree]) });
        return conflit && !accepterIndiceDans.has(lu.mode) ? { ...lu, candidats: [...egales, cible], conflit: true } : { ...lu, conflit: false };
      });
      const retenues = new Map<string, VariableDuCatalogue>();
      const questions: { mode: string; candidats: VariableDuCatalogue[] }[] = [];
      const parMode: VariableDuCatalogue[][] = [];
      const parIndice = new Set<string>();
      for (const lu of choixParMode) {
        const { mode, entree, raison } = lu;
        if ('parIndice' in lu) parIndice.add(mode);
        let candidats = lu.candidats;
        if (raison === 'dossier') constat.faits.parDossierDeMode = 'oui';
        if (raison === 'paire') constat.faits.paireDeGroupes = 'oui';
        if (raison === 'sautee') constat.faits.collectionSautee = 'oui';
        if (raison === 'commune' && 'valeur' in entree) {
          constat.faits.memeQueLesAutresModes = 'oui';
          constat.faits.valeurAvant = JSON.stringify(entree.valeur);
          constat.faits.valeurApres = JSON.stringify(valeursResolues(catalogue, candidats[0])[modeDeComparaison(catalogue, variable, candidats[0], mode)!] ?? null);
        }
        if (candidats.length > 1 && !lu.conflit) {
          const citees = candidatesDejaCitees(catalogue, variable, candidats);
          if (citees.length === 1) { candidats = citees; constat.faits.dejaCitee = 'oui'; }
        }
        if (candidats.length === 1) retenues.set(mode, candidats[0]);
        else questions.push({ mode, candidats });
        parMode.push(candidats);
      }
      const partiellePermise = constat.faits.collectionSautee === 'oui' || constat.faits.paireDeGroupes === 'oui';
      if (choixParMode.some(lu => lu.conflit) || !partiellePermise && retenues.size !== modes.length) retenues.clear();
      constat.corrections = correctionsVers(catalogue, constat, variable, modes, retenues, parIndice);
      if (constat.corrections.length === 0) delete constat.corrections;
      const communes = candidatesCommunes(partiellePermise ? questions.map(q => q.candidats) : parMode);
      if (communes.length > CANDIDATES_LISTEES_AU_PLUS && !choixParMode.some(lu => lu.conflit)) {
        constat.faits.sansListe = communes.length;
        const valeurs = new Set(modes.map(mode => JSON.stringify(valeursResolues(catalogue, variable)[mode.id] ?? null)));
        if (valeurs.size === 1) constat.faits.valeurPartagee = [...valeurs][0];
      } else if (communes.length > 1) {
        constat.faits.modesDeLaQuestion = questions.map(q => q.mode).join('\n');
        const mode = questions[0].mode;
        constat.question = { id, candidats: communes.map(cible => {
          const valeur = valeursResolues(catalogue, cible)[modeDeComparaison(catalogue, variable, cible, mode)!];
          return { cle: cible.cle, nom: cheminComplet(cible.nom, collectionParCle(catalogue, cible.collection)!),
            raison: chercher(variable, mode)?.some(candidate => candidate.cle === cible.cle) ? 'meme-valeur' as const : 'autres-modes' as const,
            ...(valeur === undefined ? {} : { valeur: typeof valeur === 'object' ? hexaDeFigma(valeur, { alpha: true }) : valeur }) };
        }) };
      }
    },
  };
}

/** Propose les modes pour tous les dossiers découverts. Une liste rangée, même vide, garde l'autorité sur sa cible. */
function associationsDeLaRegle(catalogue: CatalogueDeReference, regle: RegleRegroupee, dossiers: readonly { cible: string; dossier: string }[]) {
  return [...regle.associations ?? [], ...collectionsLues(catalogue, regle.source).flatMap(collection => dossiers.flatMap(({ cible, dossier }) => {
    const mode = regle.ciblesAutomatiques?.includes(cible) ? modeAssocieAuDossier(collection.modes, dossier) : undefined;
    return mode ? [{ cible, dossier, mode: mode.id }] : [];
  }))];
}

const modeAssocieAuDossier = (modes: CollectionDuCatalogue['modes'], dossier: string) => modeDuDossier(modes, dossier.split('/').at(-1)!);

/**
 * Les constats des règles cochées, dans l'ordre des règles puis du catalogue. Hors structure libre, aucune règle ne s'applique ; une
 * règle dont une collection n'est pas lue, ou qui ne porte aucune variable, ne juge rien.
 */
export function controlerLesAliasAttendus(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[], paires: readonly ChoixDePaire[] = []): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  // Les valeurs du catalogue ont pu changer depuis le dernier contrôle : les preuves d'usage se relisent.
  preuvesMemorisees.delete(catalogue);
  const constats: Constat[] = [];
  const absences = new Map<Constat, string>();
  const ecartees = new Map<Constat, string[]>();
  const regroupees = regrouperLesReglesDAlias(regles);
  for (const regle of regroupees) {
    const { cibles, variablesDeLaCible, variables, partielle, dossiers } = preparerLaRegle(catalogue, regle, regroupees);
    const chercher = indexerLesCandidats(catalogue, variablesDeLaCible);
    // Les index des indices se construisent à la première variable qui les demande.
    let index: IndexDesIndices | undefined;
    const indices = (): IndexDesIndices => index ??= indexerPourLesIndices(catalogue, variablesDeLaCible);
    for (const dossier of dossiers.filter(d => d.choix === undefined && uneVariableALier(catalogue, variables, d.cles, cibles, chercher))) constats.push({
      id: `C63:dossier-hors-regle:${JSON.stringify([regle.source, regle.type, dossier.dossier])}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
      faits: { genre: 'dossier-hors-regle', collection: regle.source, cibles: ecrireLesNoms(regle.cibles), nombreDeCibles: regle.cibles.length,
        sorte: regle.type === 'COLOR' ? 'couleur' : 'variable', dossier: dossier.dossier, nombre: dossier.nombre, cles: dossier.cles.join('\n'), ailleurs: dossier.ailleurs, ailleursSur: dossier.ailleursSur },
    });
    const analyses = variables.flatMap(entree => {
      const dossier = dossierDeLaVariable(entree.variable, dossiers);
      if (dossier && dossier.choix !== 'signaler') return [];
      const analyse = constatDeLaRegle(catalogue, regle, entree, indices, cibles, partielle, chercher, paires);
      return analyse ? [analyse] : [];
    });
    const associations = associationsDeLaRegle(catalogue, regle, analyses.flatMap(a => a.dossiers));
    for (const analyse of analyses) analyse.terminer(associations);
    const uniformes = new Map<string, Set<string>>();
    for (const analyse of analyses) for (const { groupe } of analyse.conflits) {
      const cles = uniformes.get(groupe) ?? new Set<string>();
      cles.add(String(analyse.constat.faits.cle));
      uniformes.set(groupe, cles);
    }
    for (const analyse of analyses) {
      const modes = new Set(analyse.conflits.filter(({ groupe }) => uniformes.get(groupe)!.size >= 3).map(({ mode }) => mode));
      if (modes.size > 0) analyse.terminer(associations, modes);
      absences.set(analyse.constat, analyse.sansCandidate);
      ecartees.set(analyse.constat, analyse.ecartees);
      constats.push(analyse.constat);
    }
  }
  retirerLesBoucles(catalogue, constats);
  for (const constat of constats) {
    if (constat.faits.genre !== 'alias-attendu' || constat.corrections?.length) continue;
    if (constat.faits.sansListe !== undefined) { constat.faits.sansCandidate = 'liste-trop-longue'; continue; }
    if (!constat.question && absences.get(constat) === 'ecartee' && ecartees.get(constat)?.length) constat.faits.variablesEcartees = ecartees.get(constat)!.join('\n');
    constat.faits.sansCandidate = constat.question && absences.get(constat) === 'ecartee' ? 'aucune' : absences.get(constat)!;
  }
  return constats;
}

/** Vrai quand une variable du dossier peut suivre la règle dans tous ses modes, par une variable de même valeur ou de même alias dans la collection visée. Sans elle, la question du dossier n'a pas de suite, et la Configuration garde le dossier (P58, 11.6). */
const uneVariableALier = (catalogue: CatalogueDeReference, variables: readonly VariableJugee[], cles: readonly string[], cibles: ReadonlySet<string>, chercher: ChercherLesCandidats): boolean =>
  variables.some(({ variable, saisis, ailleurs }) => cles.includes(variable.cle) && saisis.length + ailleurs.length > 0
    && saisis.every(({ id }) => (chercher(variable, id)?.length ?? 0) > 0) && ailleurs.every(({ id }) => intermediaires(catalogue, variable, id, cibles).length > 0));

/** Les dossiers candidats et déjà répondus par source et type, sans chercher de variable de même valeur. */
export function dossiersHorsRegle(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]) {
  if (catalogue.architecture !== 'libre') return [];
  return regrouperLesReglesDAlias(regles).flatMap((regle, _rang, toutes) => preparerLaRegle(catalogue, regle, toutes).dossiers
    .map(({ cles: _cles, ...dossier }) => ({ source: regle.source, type: regle.type, ...dossier })));
}

/** Compte les variables qui recevront `alias-attendu`, sans chercher de candidat ni compter les questions de dossier. */
export function compterLesVariablesSignalees(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]): number {
  return regrouperLesReglesDAlias(regles).reduce((nombre, regle, _rang, toutes) => {
    const { variables, dossiers } = preparerLaRegle(catalogue, regle, toutes);
    return nombre + variables.filter(v => {
      const dossier = dossierDeLaVariable(v.variable, dossiers);
      return (!dossier || dossier.choix === 'signaler') && (v.saisis.length > 0 || v.ailleurs.length > 0);
    }).length;
  }, 0);
}

/** Une correction retirée rétablit son ancien alias dans le graphe du passage suivant. */
function retirerLesBoucles(catalogue: CatalogueDeReference, constats: Constat[]): void {
  while (retirerLesBouclesDuGraphe(catalogue, constats)) { /* Le nombre de propositions diminue à chaque passage. */ }
}

/** Le graphe réunit les alias conservés et tous les choix proposés, pour refuser aussi leurs cycles combinés. */
function retirerLesBouclesDuGraphe(catalogue: CatalogueDeReference, constats: Constat[]): boolean {
  const graphe = new Map<string, Set<string>>();
  const ajouter = (source: string, cible: string): void => {
    const suivants = graphe.get(source) ?? new Set<string>();
    suivants.add(cible);
    graphe.set(source, suivants);
  };
  const remplaces = new Set(constats.flatMap(c => (c.corrections ?? []).map(k => `${k.cible.variable}\n${k.cible.mode}`)));
  for (const constat of constats) if (constat.question && typeof constat.faits.modesDeLaQuestion === 'string') {
    for (const mode of constat.faits.modesDeLaQuestion.split('\n')) remplaces.add(`${constat.faits.cle}\n${mode}`);
  }
  for (const variable of catalogue.variables) {
    for (const [mode, entree] of Object.entries(variable.valeurs ?? {})) {
      if (remplaces.has(`${variable.cle}\n${mode}`)) continue;
      if ('alias' in entree) ajouter(variable.cle, entree.alias);
    }
  }
  for (const constat of constats) {
    const source = String(constat.faits.cle);
    for (const correction of constat.corrections ?? []) ajouter(source, String(correction.apres.cle));
    for (const candidat of constat.question?.candidats ?? []) if (candidat.cle !== undefined) ajouter(source, candidat.cle);
  }
  const inverse = new Map<string, string[]>();
  const vus = new Set<string>();
  const ordre: string[] = [];
  for (const [source, suivants] of graphe) for (const cible of suivants) {
    const precedents = inverse.get(cible) ?? [];
    precedents.push(source);
    inverse.set(cible, precedents);
  }
  for (const depart of graphe.keys()) {
    if (vus.has(depart)) continue;
    const pile: [string, boolean][] = [[depart, false]];
    while (pile.length) {
      const [cle, sortie] = pile.pop()!;
      if (sortie) { ordre.push(cle); continue; }
      if (vus.has(cle)) continue;
      vus.add(cle);
      pile.push([cle, true]);
      for (const suivant of graphe.get(cle) ?? []) if (!vus.has(suivant)) pile.push([suivant, false]);
    }
  }
  const composantes = new Map<string, number>();
  for (const depart of ordre.reverse()) {
    if (composantes.has(depart)) continue;
    const numero = composantes.size;
    const pile = [depart];
    while (pile.length) {
      const cle = pile.pop()!;
      if (composantes.has(cle)) continue;
      composantes.set(cle, numero);
      pile.push(...inverse.get(cle) ?? []);
    }
  }
  const atteint = (depart: string, cible: string): boolean => composantes.get(depart) === composantes.get(cible);
  let retirees = false;
  for (const constat of constats) {
    const source = String(constat.faits.cle);
    if (constat.corrections) {
      const nombre = constat.corrections.length;
      constat.corrections = constat.corrections.filter(correction => !atteint(String(correction.apres.cle), source));
      retirees ||= nombre !== constat.corrections.length;
      if (!constat.corrections.length) delete constat.corrections;
    }
    if (constat.question) {
      const nombre = constat.question.candidats.length;
      constat.question.candidats = constat.question.candidats.filter((candidat) => candidat.cle !== undefined && !atteint(candidat.cle, source));
      retirees ||= nombre !== constat.question.candidats.length;
      if (constat.question.candidats.length === 0) delete constat.question;
    }
  }
  return retirees;
}

/**
 * Les corrections que la réponse du designer rend exactes pour une carte `alias-attendu` qui pose la question : `choix` est la clé d'une
 * variable que la question propose. Chaque mode à valeur saisie prend un alias vers elle, avec la forme de la correction à une candidate.
 * Un autre constat, un choix hors de la question ou une règle qui ne juge plus rien ne rend rien.
 */
export function corrigerLaQuestionDAlias(catalogue: CatalogueDeReference, constat: Constat, choix: string, paires: readonly ChoixDePaire[] = []): Correction[] {
  if (constat.faits.genre !== 'alias-attendu' || !constat.question?.candidats.some(({ cle }) => cle === choix)) return [];
  const source = typeof constat.faits.collection === 'string' ? constat.faits.collection : '';
  const variable = variableParCle(catalogue, String(constat.faits.cle));
  const visee = variableParCle(catalogue, choix);
  if (!variable || !visee || variable.etat !== 'presente' || visee.etat !== 'presente') return [];
  // La réponse choisit une variable pour tous les modes. Le rejeu conserve cette question malgré les choix automatiques de dossier ou de mode.
  const dossier = variable.nom.includes('/') ? variable.nom.split('/')[0] : null;
  const regles: RegleDAlias[] = lireLesCiblesDAlias(constat).map((cible) => ({ source, cible, type: constat.faits.sorte === 'couleur' ? 'COLOR' : null,
    modesDesDossiers: [], ...(dossier === null ? {} : { dossiers: [{ dossier, choix: 'signaler' }] }),
  }));
  const refait = controlerLesAliasAttendus(catalogue, regles, paires).find(({ id }) => id === constat.id);
  if (!refait?.question?.candidats.some(({ cle }) => cle === choix)) return [];
  const modesDeLaQuestion = typeof constat.faits.modesDeLaQuestion === 'string' ? constat.faits.modesDeLaQuestion.split('\n') : [];
  const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
  const retenues = new Map((refait.corrections ?? []).flatMap(c => {
    const cible = variableParCle(catalogue, String(c.apres.cle));
    return cible && c.cible.mode ? [[c.cible.mode, cible] as const] : [];
  }));
  for (const { id } of modes) {
    const entree = variable.valeurs?.[id];
    if (entree !== undefined && (modesDeLaQuestion.length ? modesDeLaQuestion.includes(id) : 'valeur' in entree && entree.valeur !== null)) retenues.set(id, visee);
  }
  return correctionsVers(catalogue, constat, variable, modes, retenues);
}

/**
 * Les corrections vers une variable que le designer cherche lui-même, depuis une ligne sans correction ou dont la correction garde le rendu : `choix` est la clé d'une variable
 * du même type, dans une collection que la règle demande. Chaque mode en écart prend l'alias. Un constat qui porte une question ou une
 * correction qui change le rendu, une variable d'une autre collection ou un alias qui fermerait une boucle ne rend rien.
 */
export function corrigerVersUneVariable(catalogue: CatalogueDeReference, constat: Constat, choix: string): Correction[] {
  if (constat.faits.genre !== 'alias-attendu' || constat.question !== undefined || constatPorteUneProposition(constat) && constat.faits.renduIdentique !== 'oui') return [];
  const variable = variableParCle(catalogue, String(constat.faits.cle));
  const visee = variableParCle(catalogue, choix);
  if (!variable || !visee || variable.etat !== 'presente' || visee.etat !== 'presente' || visee.type !== variable.type || visee.cle === variable.cle) return [];
  if (!lireLesCiblesDAlias(constat).some((nom) => collectionsLues(catalogue, nom).some(({ cle }) => cle === visee.collection))) return [];
  const enEcart = new Set(String(constat.faits.idsDesModes).split('\n'));
  const modes = (collectionParCle(catalogue, variable.collection)?.modes ?? []).filter(({ id }) => enEcart.has(id));
  if (modes.some(({ id }) => fermeraitUneBoucle(catalogue, variable, visee, id))) return [];
  // La copie reçoit les faits que `correctionsVers` écrit : le constat envoyé à l'écran ne change pas.
  return correctionsVers(catalogue, { ...constat, faits: { ...constat.faits } }, variable, modes, new Map(modes.map(({ id }) => [id, visee])));
}



/** Les collections admises par le constat, dans l'ordre que la règle regroupée a rangé. */
export function lireLesCiblesDAlias({ faits }: Constat): readonly string[] {
  return lireLesNoms(faits.cibles, faits.nombreDeCibles);
}

/**
 * Le dossier qui sépare chaque candidat d'une question des autres : ses segments jusqu'au premier où les chemins diffèrent. Aucun dossier quand
 * les chemins ne diffèrent que par leur dernier segment, ou quand les candidats sont dans plusieurs collections. Seule la structure des chemins compte.
 */
function dossiersDistinctifs(candidats: readonly VariableDuCatalogue[]): string[] {
  if (candidats.length < 2 || new Set(candidats.map(({ collection }) => collection)).size > 1) return [];
  const chemins = candidats.map(({ nom }) => nom.split('/'));
  const rang = chemins[0].findIndex((segment, i) => chemins.some((autre) => autre[i] !== segment));
  if (rang < 0 || chemins.some((chemin) => rang >= chemin.length - 1)) return [];
  return chemins.map((chemin) => chemin.slice(0, rang + 1).join('/'));
}

/**
 * Par règle rangée, les dossiers distinctifs des candidats conservés dans les constats et les associations effectives, même après départage.
 * Les anciens constats livrent les candidats de leur question. La Configuration ne relance aucune recherche de candidats.
 */
export function dossiersDesQuestionsDAlias(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[], constats: readonly Constat[]): { source: string; cible: string; type: RegleDAlias['type']; dossiers: string[]; associations: { dossier: string; mode: string | null }[] }[] {
  const parCouple = new Map<string, Set<string>>();
  for (const constat of constats) {
    if (constat.faits.genre !== 'alias-attendu') continue;
    if (typeof constat.faits.dossiersDesCandidats === 'string') {
      try {
        const gardes: unknown = JSON.parse(constat.faits.dossiersDesCandidats);
        if (Array.isArray(gardes)) for (const d of gardes) {
          if (!d || typeof d.cible !== 'string' || typeof d.dossier !== 'string') continue;
          const cle = JSON.stringify([String(constat.faits.collection), d.cible, constat.faits.sorte === 'couleur' ? 'COLOR' : null]);
          parCouple.set(cle, new Set([...(parCouple.get(cle) ?? []), d.dossier]));
        }
      } catch { /* Un ancien constat sans dossiers lisibles garde les candidats de sa question. */ }
    }
    const candidats = (constat.question?.candidats ?? []).flatMap(({ cle }) => { const variable = cle ? variableParCle(catalogue, cle) : undefined; return variable ? [variable] : []; });
    const collection = candidats[0] && collectionParCle(catalogue, candidats[0].collection);
    const distinctifs = dossiersDistinctifs(candidats);
    if (!collection || distinctifs.length === 0) continue;
    const couple = JSON.stringify([String(constat.faits.collection), collection.nom, constat.faits.sorte === 'couleur' ? 'COLOR' : null]);
    parCouple.set(couple, new Set([...(parCouple.get(couple) ?? []), ...distinctifs]));
  }
  return regles.map(({ source, cible, type, modesDesDossiers }) => {
    const dossiers = [...new Set([...(parCouple.get(JSON.stringify([source, cible, type])) ?? []), ...(modesDesDossiers ?? []).map(({ dossier }) => dossier)])].sort();
    const modes = collectionsLues(catalogue, source).flatMap(c => c.modes);
    return { source, cible, type, dossiers, associations: dossiers.map(dossier => ({ dossier,
      mode: modesDesDossiers === undefined ? modeAssocieAuDossier(modes, dossier)?.id ?? null : modesDesDossiers.find(a => a.dossier === dossier)?.mode ?? null,
    })) };
  });
}
