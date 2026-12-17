/**
 * Les règles d'alias entre collections d'un fichier en structure libre (P46, 5.7-C) : « chaque couleur de X est un alias d'une
 * variable de Y ». Le designer en coche dans la Configuration ; sans règle cochée, rien ne se juge.
 *
 * `reglesDAliasProposees` lit un couple de collections là où une variable de la première est un alias d'une variable de la seconde.
 * `controlerLesAliasAttendus` juge les règles cochées : chaque variable visée qui, dans un mode, porte une valeur saisie ou un alias
 * hors de Y reçoit un constat C63 de genre `alias-attendu`, avec une correction par mode à valeur saisie quand une seule variable de Y,
 * de même type, a exactement la même valeur dans son mode par défaut. Une règle dont une collection n'est plus lue ne juge rien.
 */
import { memeCouleur } from './gardeDuDessin.js';
import { candidatDeLongueur } from './candidatsDeLongueur.js';
import { cheminComplet, collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction, ValeurSaisie } from './constat.js';
import { lireUneCouleur, valeursParMode } from './styles.js';

/** Une règle cochée, avec les noms des deux collections et le type des variables visées (`null` pour toutes). */
export interface RegleDAlias {
  readonly source: string;
  readonly cible: string;
  readonly type: 'COLOR' | null;
}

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

/** Vrai quand la valeur du mode est un alias d'une variable que `cibles` contient. */
function visee(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: ReadonlySet<string>): boolean {
  const valeur = variable.valeurs?.[mode];
  if (!valeur || !('alias' in valeur)) return false;
  const cible = variableParCle(catalogue, valeur.alias);
  return cible !== undefined && cibles.has(cible.collection);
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
      if (cible === source) continue;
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

/** Lit des règles rangées en JSON ; ce qui n'a pas la forme d'une règle est écarté, deux règles de mêmes noms et de même type ne font qu'une. */
export function lireLesReglesDAlias(brut: unknown): RegleDAlias[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  return brut.flatMap((entree: unknown) => {
    if (!entree || typeof entree !== 'object') return [];
    const { source, cible, type } = entree as Record<string, unknown>;
    if (typeof source !== 'string' || source === '' || typeof cible !== 'string' || cible === '' || source === cible || (type !== 'COLOR' && type !== null)) return [];
    const cle = JSON.stringify([source, cible, type]);
    if (vues.has(cle)) return [];
    vues.add(cle);
    return [{ source, cible, type: type as RegleDAlias['type'] }];
  }).sort((a, b) => a.source.localeCompare(b.source) || a.cible.localeCompare(b.cible) || String(a.type).localeCompare(String(b.type)));
}

/** La forme que la Configuration range à la racine du document : un tableau JSON trié, vide quand aucune règle n'est cochée. */
export const texteDesReglesDAlias = (regles: readonly RegleDAlias[]): string => {
  const lues = lireLesReglesDAlias(regles);
  return lues.length === 0 ? '' : JSON.stringify(lues);
};

const memeNombre = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9;

/** Les variables de Y de même type qui ont exactement la valeur saisie dans leur mode par défaut ; `null` quand la valeur ne se compare pas. */
function candidatsDeLaValeur(
  catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: readonly VariableDuCatalogue[],
): VariableDuCatalogue[] | null {
  const entree = variable.valeurs?.[mode];
  if (!entree || !('valeur' in entree)) return null;
  const memeType = cibles.filter((cible) => cible.type === variable.type);
  const dansSonMode = <T>(cible: VariableDuCatalogue, parMode: Readonly<Record<string, T | undefined>>): T | undefined => {
    const collection = collectionParCle(catalogue, cible.collection);
    const defaut = collection?.modeParDefaut ?? collection?.modes[0]?.id;
    return defaut === undefined ? undefined : parMode[defaut];
  };
  if (variable.type === 'COLOR') {
    // Une couleur à opacité propre est une valeur composée : la corriger demanderait de poser aussi l'opacité.
    const couleur = entree.opacite === undefined ? lireUneCouleur(entree.valeur, 1) : undefined;
    if (couleur === undefined) return null;
    return memeType.filter((cible) => {
      const lue = dansSonMode(cible, valeursParMode(catalogue, cible, lireUneCouleur, memeCouleur));
      return lue !== undefined && memeCouleur(lue, couleur);
    });
  }
  if (variable.type === 'FLOAT') {
    if (typeof entree.valeur !== 'number') return null;
    const nombre = entree.valeur;
    return memeType.filter((cible) => {
      const lue = dansSonMode(cible, candidatDeLongueur(catalogue, cible).parMode);
      return lue !== undefined && memeNombre(lue, nombre);
    });
  }
  if (typeof entree.valeur !== 'string' && typeof entree.valeur !== 'boolean') return null;
  const brute = entree.valeur;
  return memeType.filter((cible) => {
    const lue = dansSonMode(cible, valeursParMode<string | boolean>(catalogue, cible, (valeur) => (typeof valeur === 'string' || typeof valeur === 'boolean' ? valeur : undefined), (a, b) => a === b));
    return lue === brute;
  });
}

/** Le détail du constat : ce qui reste à faire dans chaque mode, du premier au dernier mode de la collection. */
function constatDeLaRegle(catalogue: CatalogueDeReference, regle: RegleDAlias, variable: VariableDuCatalogue, cibles: ReadonlySet<string>, variablesDeLaCible: readonly VariableDuCatalogue[]): Constat | null {
  const collection = collectionParCle(catalogue, variable.collection);
  if (!collection) return null;
  const saisis: { id: string; nom: string }[] = [];
  const ailleurs: string[] = [];
  for (const mode of collection.modes) {
    const entree = variable.valeurs?.[mode.id];
    if (!entree) continue;
    if ('valeur' in entree) {
      if (entree.valeur !== null) saisis.push({ id: mode.id, nom: mode.nom });
    } else if (!visee(catalogue, variable, mode.id, cibles) && variableParCle(catalogue, entree.alias) !== undefined) ailleurs.push(mode.nom);
  }
  if (saisis.length === 0 && ailleurs.length === 0) return null;
  const id = `C63:${variable.cle}:alias-attendu:${JSON.stringify([regle.source, regle.cible, regle.type])}`;
  const constat: Constat = {
    id, code: 'C63', type: 'corriger', famille: 'liaisons', variants: [], layers: [],
    faits: {
      genre: 'alias-attendu', variable: variable.nom, cle: variable.cle, collection: regle.source, cible: regle.cible, sorte: regle.type === 'COLOR' ? 'couleur' : 'variable',
      modes: saisis.map(({ nom }) => nom).join(', '), nombreDeModes: saisis.length,
      ...(ailleurs.length === 0 ? {} : { modesAilleurs: ailleurs.join(', '), nombreAilleurs: ailleurs.length }),
    },
  };
  const corrections: Correction[] = [];
  for (const { id: mode, nom: nomDuMode } of saisis) {
    const trouves = candidatsDeLaValeur(catalogue, variable, mode, variablesDeLaCible);
    // Une collection lue en partie (une library dont seules les cibles d'alias sont lues) ne prouve pas qu'une autre variable n'a pas la même valeur.
    const partielle = variablesDeLaCible.some((cible) => collectionParCle(catalogue, cible.collection)?.lectureEnPartie === true);
    if (trouves === null) continue;
    if (trouves.length > 1) { constat.faits.candidats = trouves.length; continue; }
    if (trouves.length === 0 || partielle) continue;
    const [cible] = trouves;
    const collectionDeLaCible = collectionParCle(catalogue, cible.collection)!;
    corrections.push({
      id: `${id}:${mode}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode }, avant: null,
      apres: { cle: cible.cle, nom: cheminComplet(cible.nom, collectionDeLaCible), collection: collectionDeLaCible.nom },
      aRelire: { axes: { mode: nomDuMode }, regle: `La valeur saisie de ${variable.nom} dans ce mode est celle de ${cible.nom}.`, avant: null, valeurSaisie: (variable.valeurs![mode] as { valeur: ValeurSaisie }).valeur },
    });
  }
  // Une correction ne se propose que pour tous les modes à valeur saisie : un seul mode corrigé laisserait la carte à moitié faite.
  if (corrections.length > 0 && corrections.length === saisis.length && ailleurs.length === 0) constat.corrections = corrections;
  return constat;
}

/**
 * Les constats des règles cochées, dans l'ordre des règles puis du catalogue. Hors structure libre, aucune règle ne s'applique ; une
 * règle dont une collection n'est pas lue, ou qui ne porte aucune variable, ne juge rien.
 */
export function controlerLesAliasAttendus(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const constats: Constat[] = [];
  for (const regle of regles) {
    const sources = collectionsLues(catalogue, regle.source);
    const cibles = collectionsLues(catalogue, regle.cible);
    if (sources.length === 0 || cibles.length === 0 || regle.source === regle.cible) continue;
    const clesDesCibles = new Set(cibles.map(({ cle }) => cle));
    const variablesDeLaCible = presentes(catalogue, clesDesCibles);
    for (const variable of presentes(catalogue, new Set(sources.map(({ cle }) => cle)))) {
      if (regle.type === 'COLOR' && variable.type !== 'COLOR') continue;
      const constat = constatDeLaRegle(catalogue, regle, variable, clesDesCibles, variablesDeLaCible);
      if (constat) constats.push(constat);
    }
  }
  return constats;
}
