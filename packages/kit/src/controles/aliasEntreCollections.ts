/**
 * Les règles d'alias entre collections d'un fichier en structure libre (P46, 5.7-C) : « chaque couleur de X est un alias d'une
 * variable de Y ». Le designer en coche dans la Configuration ; sans règle cochée, rien ne se juge.
 *
 * `reglesDAliasProposees` lit un couple de collections là où une variable de la première est un alias d'une variable de la seconde.
 * `controlerLesAliasAttendus` juge les règles cochées : chaque variable visée qui, dans un mode, porte une valeur saisie ou un alias
 * hors des cibles cochées reçoit un constat C63 de genre `alias-attendu`, avec une correction par mode à valeur saisie quand une seule variable des cibles cochées,
 * de même type, a exactement la même valeur dans le même mode pour une cible interne, sinon dans son mode par défaut. Les types absents des cibles ne sont pas jugés.
 * Dans chaque mode, les candidats qui ne citent aucune collection cible sont retenus dès qu'il en existe un.
 * Sans candidat de cet étage, la liste reste entière. Un alias hors des collections cibles reste à cet étage. Une candidate de la
 * collection qui cite, saisie dans ce mode, enfreint la même règle : elle passe après celles qui la respectent.
 * Les alias transitifs sont admis et les propositions qui formeraient une boucle sont retirées. Quand au moins deux candidats retenus ont la valeur saisie dans chaque
 * mode saisi, le constat pose la question « laquelle viser » ; `corrigerLaQuestionDAlias` en tire les corrections. Une règle dont une
 * collection n'est plus lue ne juge rien.
 */
import { memeCouleur } from './gardeDuDessin.js';
import { versRgb8, versOctet } from '../emplois/couleur.js';
import { PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
import { candidatDeLongueur } from './candidatsDeLongueur.js';
import { cheminComplet, collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction, ValeurSaisie } from './constat.js';
import { lireUneCouleur, valeursParMode } from './styles.js';

/** Une règle cochée, avec les noms des deux collections et le type des variables visées (`null` pour toutes). */
export interface RegleDAlias {
  readonly modesDesDossiers?: readonly { dossier: string; mode: string }[];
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
function visee(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cibles: ReadonlySet<string>, suivre = false): boolean {
  const vus = new Set<string>([variable.cle]);
  for (let profondeur = 0; profondeur < PROFONDEUR_D_ALIAS; profondeur++) {
    const valeur = variable.valeurs?.[mode];
    if (!valeur || !('alias' in valeur)) return false;
    const cible = variableParCle(catalogue, valeur.alias);
    if (!cible || vus.has(cible.cle)) return false;
    if (cibles.has(cible.collection)) return true;
    if (!suivre) return false;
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

/** Lit des règles rangées en JSON ; ce qui n'a pas la forme d'une règle est écarté, deux règles de mêmes noms et de même type ne font qu'une. */
export function lireLesReglesDAlias(brut: unknown): RegleDAlias[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  return brut.flatMap((entree: unknown) => {
    if (!entree || typeof entree !== 'object') return [];
    const { source, cible, type, modesDesDossiers } = entree as Record<string, unknown>;
    if (typeof source !== 'string' || source === '' || typeof cible !== 'string' || cible === '' || (type !== 'COLOR' && type !== null)) return [];
    const cle = JSON.stringify([source, cible, type]);
    if (vues.has(cle)) return [];
    vues.add(cle);
    const associations = Array.isArray(modesDesDossiers) ? modesDesDossiers.flatMap(a => a && typeof a === 'object' && typeof a.dossier === 'string' && a.dossier !== '' && typeof a.mode === 'string' && a.mode !== '' ? [{ dossier: a.dossier, mode: a.mode }] : []) : [];
    return [{ source, cible, type: type as RegleDAlias['type'], ...(Array.isArray(modesDesDossiers) ? { modesDesDossiers: associations } : {}) }];
  }).sort((a, b) => a.source.localeCompare(b.source) || a.cible.localeCompare(b.cible) || String(a.type).localeCompare(String(b.type)));
}

/** La forme que la Configuration range à la racine du document : un tableau JSON trié, vide quand aucune règle n'est cochée. */
export const texteDesReglesDAlias = (regles: readonly RegleDAlias[]): string => {
  const lues = lireLesReglesDAlias(regles);
  return lues.length === 0 ? '' : JSON.stringify(lues);
};

const memeNombre = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9;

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
  const resolues = cibles.map(cible => ({ cible, valeurs: cible.type === 'COLOR'
    ? valeursParMode(catalogue, cible, lireUneCouleur, memeCouleur)
    : cible.type === 'FLOAT' ? candidatDeLongueur(catalogue, cible).parMode
    : valeursParMode<string | boolean>(catalogue, cible, valeur => typeof valeur === 'string' || typeof valeur === 'boolean' ? valeur : undefined, (a, b) => a === b) }));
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
      (typeof valeur === 'number' ? memeNombre(entree.valeur as number, valeur) : typeof valeur === 'object' ? memeCouleur(entree.valeur as typeof valeur, valeur) : entree.valeur === valeur))
      .sort((a, b) => a.rang - b.rang).map(({ cible }) => cible);
  };
}

/** Les variables que toutes les listes ont en commun, dans l'ordre de la première. */
/** Les variables que toutes les listes ont en commun, dans l'ordre de la première. */
function candidatesCommunes(listes: readonly (readonly VariableDuCatalogue[])[]): VariableDuCatalogue[] {
  const [premiere = [], ...suite] = listes;
  return premiere.filter((cible) => suite.every((liste) => liste.some(({ cle }) => cle === cible.cle)));
}

/**
 * Une correction `alias-de-mode` par mode à valeur saisie, vers la variable que `cibles` donne pour ce mode. Un mode sans cible, ou dont la
 * valeur n'est plus saisie, ne reçoit rien. C'est la seule forme de la correction : la carte à une candidate et la réponse du designer s'en servent.
 */
function correctionsVers(
  catalogue: CatalogueDeReference, constat: Constat, variable: VariableDuCatalogue, saisis: readonly { id: string; nom: string }[], cibles: ReadonlyMap<string, VariableDuCatalogue>,
): Correction[] {
  return saisis.flatMap(({ id: mode, nom: nomDuMode }): Correction[] => {
    const cible = cibles.get(mode);
    const entree = variable.valeurs?.[mode];
    if (!cible || !entree || !('valeur' in entree)) return [];
    const collectionDeLaCible = collectionParCle(catalogue, cible.collection)!;
    return [{
      id: `${constat.id}:${mode}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode }, avant: null,
      apres: { cle: cible.cle, nom: cheminComplet(cible.nom, collectionDeLaCible), collection: collectionDeLaCible.nom },
      aRelire: { axes: { mode: nomDuMode }, regle: `La valeur saisie de ${variable.nom} dans ce mode est celle de ${cible.nom}.`, avant: null, valeurSaisie: entree.valeur as ValeurSaisie },
    }];
  });
}

/** Le détail du constat : ce qui reste à faire dans chaque mode, du premier au dernier mode de la collection. */
function constatDeLaRegle(catalogue: CatalogueDeReference, regle: { source: string; cibles: string[]; type: RegleDAlias['type']; associations?: readonly { cible: string; dossier: string; mode: string }[] }, variable: VariableDuCatalogue, cibles: ReadonlySet<string>, variablesDeLaCible: readonly VariableDuCatalogue[], chercher: ChercherLesCandidats): Constat | null {
  const collection = collectionParCle(catalogue, variable.collection);
  if (!collection) return null;
  const saisis: { id: string; nom: string }[] = [];
  const ailleurs: { id: string; nom: string }[] = [];
  for (const mode of collection.modes) {
    const entree = variable.valeurs?.[mode.id];
    if (!entree) continue;
    if ('valeur' in entree) {
      if (entree.valeur !== null) saisis.push({ id: mode.id, nom: mode.nom });
    } else if (!visee(catalogue, variable, mode.id, cibles, true) && variableParCle(catalogue, entree.alias) !== undefined) ailleurs.push({ id: mode.id, nom: mode.nom });
  }
  if (saisis.length === 0 && ailleurs.length === 0) return null;
  const id = `C63:${variable.cle}:alias-attendu:${JSON.stringify([regle.source, regle.type])}`;
  const constat: Constat = {
    id, code: 'C63', type: 'corriger', famille: 'liaisons', variants: [], layers: [],
    faits: {
      genre: 'alias-attendu', variable: variable.nom, cle: variable.cle, collection: regle.source, cibles: regle.cibles.join(', '), nombreDeCibles: regle.cibles.length, ordreDesModes: collection.modes.map(({ nom }) => nom).join(', '), sorte: regle.type === 'COLOR' ? 'couleur' : 'variable',
      modes: saisis.map(({ nom }) => nom).join(', '), nombreDeModes: saisis.length,
      idsDesModes: [...saisis, ...ailleurs].map(({ id }) => id).join('\n'),
      ...(ailleurs.length === 0 ? {} : { modesAilleurs: ailleurs.map(({ nom }) => nom).join(', '), nombreAilleurs: ailleurs.length }),
    },
  };
  // Une collection lue en partie (une library dont seules les cibles d'alias sont lues) ne prouve pas qu'une autre variable n'a pas la même valeur.
  const partielle = variablesDeLaCible.some((cible) => collectionParCle(catalogue, cible.collection)?.lectureEnPartie === true);
  const trouvees = saisis.map(({ id: mode }) => candidatsDuBas(catalogue, variable, mode, cibles, chercher(variable, mode)));
  const listes = trouvees.filter((trouves): trouves is VariableDuCatalogue[] => trouves !== null);
  if (listes.some((trouves) => trouves.length > 1)) constat.faits.candidats = Math.max(...listes.map((trouves) => trouves.length));
  if (partielle || ailleurs.length > 0 || listes.length !== saisis.length) return constat;
  // Le dossier que le designer associe au mode départage les candidats de ce mode (R11) : un candidat rangé sous ce dossier, à toute profondeur.
  // L'association ne sert que si elle laisse un candidat par mode.
  const parLeDossier = listes.map((trouves, rang) => trouves.length < 2 ? trouves : trouves.filter((candidat) => regle.associations?.some((a) =>
    a.mode === saisis[rang].id && candidat.nom.startsWith(`${a.dossier}/`) && collectionParCle(catalogue, candidat.collection)?.nom === a.cible)));
  const departagees = !listes.every((trouves) => trouves.length === 1) && parLeDossier.every((trouves) => trouves.length === 1);
  // Une correction ne se propose que pour tous les modes à valeur saisie : un seul mode corrigé laisserait la carte à moitié faite.
  if (listes.every((trouves) => trouves.length === 1) || departagees) {
    const retenues = departagees ? parLeDossier : listes;
    if (departagees) constat.faits.parDossierDeMode = 'oui';
    constat.corrections = correctionsVers(catalogue, constat, variable, saisis, new Map(saisis.map(({ id: mode }, rang) => [mode, retenues[rang][0]])));
    return constat;
  }
  const communes = candidatesCommunes(listes);
  if (communes.length > 1) constat.question = { id, candidats: communes.map((cible) => ({ cle: cible.cle, nom: cheminComplet(cible.nom, collectionParCle(catalogue, cible.collection)!) })) };
  return constat;
}

/**
 * Les constats des règles cochées, dans l'ordre des règles puis du catalogue. Hors structure libre, aucune règle ne s'applique ; une
 * règle dont une collection n'est pas lue, ou qui ne porte aucune variable, ne juge rien.
 */
export function controlerLesAliasAttendus(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const constats: Constat[] = [];
  for (const regle of regrouperLesReglesDAlias(regles)) {
    const sources = collectionsLues(catalogue, regle.source);
    const cibles = regle.cibles.flatMap((nom) => collectionsLues(catalogue, nom));
    if (sources.length === 0 || cibles.length === 0) continue;
    const clesDesCibles = new Set(cibles.map(({ cle }) => cle));
    const variablesDeLaCible = presentes(catalogue, clesDesCibles);
    const chercher = indexerLesCandidats(catalogue, variablesDeLaCible);
    for (const variable of presentes(catalogue, new Set(sources.map(({ cle }) => cle)))) {
      if (regle.type === 'COLOR' && variable.type !== 'COLOR') continue;
      if (!variablesDeLaCible.some((cible) => cible.type === variable.type)) continue;
      const constat = constatDeLaRegle(catalogue, regle, variable, clesDesCibles, variablesDeLaCible, chercher);
      if (constat) constats.push(constat);
    }
  }
  retirerLesBoucles(catalogue, constats);
  return constats;
}

/** Le graphe réunit les alias existants et tous les choix proposés, pour refuser aussi leurs cycles combinés. */
function retirerLesBoucles(catalogue: CatalogueDeReference, constats: Constat[]): void {
  const graphe = new Map<string, Set<string>>();
  const ajouter = (source: string, cible: string): void => {
    const suivants = graphe.get(source) ?? new Set<string>();
    suivants.add(cible);
    graphe.set(source, suivants);
  };
  for (const variable of catalogue.variables) {
    for (const entree of Object.values(variable.valeurs ?? {})) {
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
  for (const constat of constats) {
    const source = String(constat.faits.cle);
    if (constat.corrections?.some((correction) => atteint(String(correction.apres.cle), source))) delete constat.corrections;
    if (constat.question) {
      constat.question.candidats = constat.question.candidats.filter((candidat) => candidat.cle !== undefined && !atteint(candidat.cle, source));
      if (constat.question.candidats.length === 0) delete constat.question;
    }
  }
}

/**
 * Les corrections que la réponse du designer rend exactes pour une carte `alias-attendu` qui pose la question : `choix` est la clé d'une
 * variable que la question propose. Chaque mode à valeur saisie prend un alias vers elle, avec la forme de la correction à une candidate.
 * Un autre constat, un choix hors de la question ou une règle qui ne juge plus rien ne rend rien.
 */
export function corrigerLaQuestionDAlias(catalogue: CatalogueDeReference, constat: Constat, choix: string): Correction[] {
  if (constat.faits.genre !== 'alias-attendu' || !constat.question?.candidats.some(({ cle }) => cle === choix)) return [];
  const source = typeof constat.faits.collection === 'string' ? constat.faits.collection : '';
  const regles: RegleDAlias[] = lireLesCiblesDAlias(constat).map((cible) => ({ source, cible, type: constat.faits.sorte === 'couleur' ? 'COLOR' : null }));
  const variable = variableParCle(catalogue, String(constat.faits.cle));
  const visee = variableParCle(catalogue, choix);
  if (!variable || !visee || variable.etat !== 'presente' || visee.etat !== 'presente') return [];
  const refait = controlerLesAliasAttendus(catalogue, regles).find(({ id }) => id === constat.id);
  if (!refait?.question?.candidats.some(({ cle }) => cle === choix)) return [];
  const saisis = (collectionParCle(catalogue, variable.collection)?.modes ?? []).filter(({ id }) => {
    const entree = variable.valeurs?.[id];
    return entree !== undefined && 'valeur' in entree && entree.valeur !== null;
  });
  return correctionsVers(catalogue, constat, variable, saisis, new Map(saisis.map(({ id }) => [id, visee])));
}


/** Les cibles d'une source et d'un type, dans l'ordre des noms rangés. */
export function regrouperLesReglesDAlias(regles: readonly RegleDAlias[]): { source: string; type: RegleDAlias['type']; cibles: string[]; associations?: { cible: string; dossier: string; mode: string }[] }[] {
  const groupes = new Map<string, { source: string; type: RegleDAlias['type']; cibles: string[]; associations?: { cible: string; dossier: string; mode: string }[] }>();
  for (const { source, cible, type, modesDesDossiers } of lireLesReglesDAlias(regles)) {
    const cle = JSON.stringify([source, type]);
    const groupe = groupes.get(cle) ?? { source, type, cibles: [] };
    groupe.cibles.push(cible);
    if (modesDesDossiers?.length) { groupe.associations ??= []; groupe.associations.push(...modesDesDossiers.map(a => ({ ...a, cible }))); }
    groupes.set(cle, groupe);
  }
  return [...groupes.values()];
}

/** Le compte d'une règle cochée, avec l'union des cibles admises dans chaque mode. */
export function compterLaRegleDAlias(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[]): { alias: number; sur: number } {
  const [regle] = regrouperLesReglesDAlias(regles);
  if (!regle) return { alias: 0, sur: 0 };
  const cibles = new Set(regle.cibles.flatMap((nom) => collectionsLues(catalogue, nom).map(({ cle }) => cle)));
  const variables = presentes(catalogue, new Set(collectionsLues(catalogue, regle.source).map(({ cle }) => cle))).filter((variable) => regle.type === null || variable.type === regle.type);
  return { alias: variables.filter((variable) => {
    const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
    return modes.length > 0 && modes.every(({ id }) => visee(catalogue, variable, id, cibles));
  }).length, sur: variables.length };
}


/** Les collections admises par le constat, dans l'ordre que la règle regroupée a rangé. */
export const lireLesCiblesDAlias = (constat: Constat): readonly string[] => typeof constat.faits.cibles === 'string' ? constat.faits.cibles.split(', ').filter(Boolean) : [];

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
 * Par règle rangée, les dossiers à associer à un mode : les dossiers distinctifs des candidats des questions `alias-attendu` de `constats`, puis
 * ceux que la règle associe déjà. `constats` vient de la dernière analyse : la Configuration l'appelle dans le sandbox, sans refaire le contrôle.
 */
export function dossiersDesQuestionsDAlias(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[], constats: readonly Constat[]): { source: string; cible: string; type: RegleDAlias['type']; dossiers: string[] }[] {
  const parCouple = new Map<string, Set<string>>();
  for (const constat of constats) {
    if (constat.faits.genre !== 'alias-attendu') continue;
    const candidats = (constat.question?.candidats ?? []).flatMap(({ cle }) => { const variable = cle ? variableParCle(catalogue, cle) : undefined; return variable ? [variable] : []; });
    const collection = candidats[0] && collectionParCle(catalogue, candidats[0].collection);
    const distinctifs = dossiersDistinctifs(candidats);
    if (!collection || distinctifs.length === 0) continue;
    const couple = JSON.stringify([String(constat.faits.collection), collection.nom, constat.faits.sorte === 'couleur' ? 'COLOR' : null]);
    parCouple.set(couple, new Set([...(parCouple.get(couple) ?? []), ...distinctifs]));
  }
  return regles.map(({ source, cible, type, modesDesDossiers }) => ({
    source, cible, type,
    dossiers: [...new Set([...(parCouple.get(JSON.stringify([source, cible, type])) ?? []), ...(modesDesDossiers ?? []).map(({ dossier }) => dossier)])].sort(),
  }));
}
