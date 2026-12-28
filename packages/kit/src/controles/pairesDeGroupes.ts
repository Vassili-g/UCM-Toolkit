/**
 * Les paires de groupes d'une même collection en structure libre (P46, 5.7-D) : `Mode/clair` et `Mode/sombre` portent deux versions d'un
 * thème sans utiliser les modes Figma. Le designer choisit « Comparer » ou « Indépendants » pour chaque paire que le kit propose ; sans
 * choix, rien ne se juge.
 *
 * `pairesDeGroupesAProposer` applique les trois seuils et le filtre des emplois déclarés ci-dessous. `controlerLesPairesDeGroupes` juge les
 * paires à « Comparer » : un C63 `alias-entre-groupes` par variable qui est un alias d'une variable de l'autre groupe, un C63
 * `dossier-d-un-seul-cote` par ensemble de dossiers absents de l'autre groupe, puis `nom-d-un-seul-cote` par variable restante dont le nom manque à l'autre groupe, avec le nom le plus proche (même dossier, plus petite distance
 * d'édition sur le dernier segment, puis ordre alphabétique). Une exception rangée retire la carte. Un alias entre groupes reçoit une
 * correction par mode vers le même chemin de son propre groupe, de même type, si sa chaîne d'alias ne revient pas à la variable corrigée.
 */
import { cheminDansLaCollection, collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type ValeurDeMode, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction } from './constat.js';
import { porteeCompatible } from './portees.js';
import { SCOPES_DE_FIGMA } from './textesDesConstats.js';
import { valeursParMode, lireUneCouleur, type CouleurDeStyle } from './styles.js';
import { memeCouleur } from './gardeDuDessin.js';

/** Deux groupes se proposent quand leurs noms communs font au moins cette part de l'union de leurs noms. */
export const RECOUVREMENT_MINIMUM = 0.8;
/** Chaque groupe d'une paire proposée compte au moins ce nombre de noms de variables. */
export const VARIABLES_MINIMUM_PAR_GROUPE = 20;
/** La grappe d'un groupe, lui compris, compte au plus ce nombre de groupes frères qui atteignent le recouvrement minimum entre eux : au-delà, ce sont des composants qui partagent `background`, `border`, `foreground`, non les branches d'un thème. */
export const GRAPPE_MAXIMALE = 4;

/**
 * Filtre des emplois déclarés : deux familles de propriétés déclarent des emplois différents sur chaque chemin commun.
 * Une liste absente, vide ou universelle ne prouve aucune différence. ALL_FILLS vaut ses trois remplissages.
 */
function emploisTousDifferents(a: NomsDuGroupe, b: NomsDuGroupe): boolean {
  for (const [nom, variable] of a) {
    const autre = b.get(nom);
    if (!autre) continue;
    const x = variable.scopes, y = autre.scopes;
    if (!x?.length || !y?.length || x.includes('ALL_SCOPES') || y.includes('ALL_SCOPES')) return false;
    const champs = new Set([...SCOPES_DE_FIGMA.map(([scope]) => scope), ...x, ...y]);
    champs.delete('ALL_FILLS');
    if ([...champs].every(champ => porteeCompatible(x, champ) === porteeCompatible(y, champ))) return false;
  }
  return true;
}

export type ChoixDeLaPaire = 'comparer' | 'independants';

/** Le choix rangé à la racine du document pour une paire ; `a` et `b` sont les chemins des deux groupes dans la collection, triés. */
export interface ChoixDePaire {
  readonly collection: string;
  readonly a: string;
  readonly b: string;
  readonly choix: ChoixDeLaPaire;
  /** `alias:<chemin dans la collection>` ou `nom:<chemin dans la collection>` : l'écart que le designer garde. */
  readonly exceptions: readonly string[];
}

/** Une paire que l'écran montre : ses noms en commun sur l'union des noms des deux groupes. */
export interface PaireProposee {
  readonly collection: string;
  readonly a: string;
  readonly b: string;
  readonly communs: number;
  readonly union: number;
}

/** Les noms d'un groupe, relatifs au groupe, avec la variable qui porte chacun. */
type NomsDuGroupe = Map<string, VariableDuCatalogue>;

const segmentsDuChemin = (chemin: string): string[] => (chemin === '' ? [] : chemin.split('/'));

/** Les collections lues d'un nom : le catalogue peut porter une collection locale et une collection de library de même nom. */
const collectionsLues = (catalogue: CatalogueDeReference, nom: string): CollectionDuCatalogue[] =>
  catalogue.collections.filter((collection) => collection.nom === nom && collection.etat === 'lue');

const presentes = (catalogue: CatalogueDeReference, cles: ReadonlySet<string>): VariableDuCatalogue[] =>
  catalogue.variables.filter((variable) => variable.etat === 'presente' && cles.has(variable.collection));

/** Le chemin d'une variable dans sa collection, segment par segment. */
const segmentsDe = (catalogue: CatalogueDeReference, variable: VariableDuCatalogue): string[] => cheminDansLaCollection(variable, catalogue);

/** Les noms du groupe `chemin` : ce que ses variables portent sous lui. Un groupe sans variable est vide. */
function nomsDuGroupe(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[], chemin: string): NomsDuGroupe {
  const tete = segmentsDuChemin(chemin);
  const noms: NomsDuGroupe = new Map();
  for (const variable of variables) {
    const segments = segmentsDe(catalogue, variable);
    if (segments.length > tete.length && tete.every((segment, rang) => segments[rang] === segment)) {
      const nom = segments.slice(tete.length).join('/');
      if (!noms.has(nom)) noms.set(nom, variable);
    }
  }
  return noms;
}

function recouvrement(a: NomsDuGroupe, b: NomsDuGroupe): { communs: number; union: number } {
  let communs = 0;
  for (const nom of a.keys()) if (b.has(nom)) communs += 1;
  return { communs, union: a.size + b.size - communs };
}

/** Les groupes d'une collection à toute profondeur, rangés par parent : `parent` donne `groupe` donne ses noms. */
function groupesParParent(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[]): Map<string, Map<string, Set<string>>> {
  const parents = new Map<string, Map<string, Set<string>>>();
  for (const variable of variables) {
    const segments = segmentsDe(catalogue, variable);
    for (let profondeur = 1; profondeur < segments.length; profondeur += 1) {
      const parent = segments.slice(0, profondeur - 1).join('/');
      const groupe = segments.slice(0, profondeur).join('/');
      const freres = parents.get(parent) ?? new Map<string, Set<string>>();
      parents.set(parent, freres);
      const noms = freres.get(groupe) ?? new Set<string>();
      freres.set(groupe, noms);
      noms.add(segments.slice(profondeur).join('/'));
    }
  }
  return parents;
}

/**
 * Les paires à proposer, de la plus proche à la moins proche. `noms` limite les collections lues (le fichier et la library retenue) ;
 * absent, toutes celles du catalogue. Un choix déjà rangé dont les deux groupes existent reste dans la liste, même quand la règle ne
 * le propose plus : le designer le voit et le change.
 */
export function pairesDeGroupesAProposer(catalogue: CatalogueDeReference, noms?: ReadonlySet<string>, rangees: readonly ChoixDePaire[] = []): PaireProposee[] {
  if (catalogue.architecture !== 'libre') return [];
  const nomsLus = [...new Set(catalogue.collections.filter((c) => c.etat === 'lue' && (noms === undefined || noms.has(c.nom))).map(({ nom }) => nom))];
  const trouvees = new Map<string, PaireProposee>();
  // Un groupe plus petit que ce plancher ne peut atteindre le recouvrement minimum avec un groupe de la taille minimale : il ne change aucune grappe.
  const plancher = Math.ceil(RECOUVREMENT_MINIMUM * VARIABLES_MINIMUM_PAR_GROUPE);
  for (const nom of nomsLus) {
    const variables = presentes(catalogue, new Set(collectionsLues(catalogue, nom).map(({ cle }) => cle)));
    for (const freres of groupesParParent(catalogue, variables).values()) {
      const groupes = [...freres].filter(([, ensemble]) => ensemble.size >= plancher).sort(([a], [b]) => a.localeCompare(b));
      const voisins = new Map<string, number>();
      const atteintes: { a: string; b: string; communs: number; union: number }[] = [];
      for (let i = 0; i < groupes.length; i += 1) {
        for (let j = i + 1; j < groupes.length; j += 1) {
          const [a, ensembleA] = groupes[i];
          const [b, ensembleB] = groupes[j];
          if (Math.min(ensembleA.size, ensembleB.size) / Math.max(ensembleA.size, ensembleB.size) < RECOUVREMENT_MINIMUM) continue;
          let communs = 0;
          for (const element of ensembleA) if (ensembleB.has(element)) communs += 1;
          const union = ensembleA.size + ensembleB.size - communs;
          if (communs / union < RECOUVREMENT_MINIMUM) continue;
          voisins.set(a, (voisins.get(a) ?? 0) + 1);
          voisins.set(b, (voisins.get(b) ?? 0) + 1);
          atteintes.push({ a, b, communs, union });
        }
      }
      for (const { a, b, communs, union } of atteintes) {
        const grappe = 1 + Math.max(voisins.get(a) ?? 0, voisins.get(b) ?? 0);
        const taille = Math.min(freres.get(a)!.size, freres.get(b)!.size);
        if (grappe <= GRAPPE_MAXIMALE && taille >= VARIABLES_MINIMUM_PAR_GROUPE
          && !emploisTousDifferents(nomsDuGroupe(catalogue, variables, a), nomsDuGroupe(catalogue, variables, b))) {
          trouvees.set(JSON.stringify([nom, a, b]), { collection: nom, a, b, communs, union });
        }
      }
    }
    const proposees = [...trouvees.values()].filter(paire => paire.collection === nom);
    for (const paire of proposees) {
      if (proposees.some(autre => autre !== paire && [autre.a, autre.b].some(groupe => paire.a.startsWith(`${groupe}/`) && paire.b.startsWith(`${groupe}/`)))) {
        trouvees.delete(JSON.stringify([nom, paire.a, paire.b]));
      }
    }
    for (const choix of rangees) {
      const cle = JSON.stringify([choix.collection, choix.a, choix.b]);
      if (choix.collection !== nom || trouvees.has(cle)) continue;
      const a = nomsDuGroupe(catalogue, variables, choix.a);
      const b = nomsDuGroupe(catalogue, variables, choix.b);
      if (a.size === 0 || b.size === 0) continue;
      trouvees.set(cle, { collection: nom, a: choix.a, b: choix.b, ...recouvrement(a, b) });
    }
  }
  return [...trouvees.values()].sort((x, y) => y.communs / y.union - x.communs / x.union || x.collection.localeCompare(y.collection) || x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
}

/** Lit des choix rangés en JSON : une forme invalide est écartée, une paire est triée (`a` avant `b`), le premier choix d'une paire reste, les exceptions sont uniques et triées. */
export function lireLesChoixDePaires(brut: unknown): ChoixDePaire[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  return brut.flatMap((entree: unknown) => {
    if (!entree || typeof entree !== 'object') return [];
    const { collection, a, b, choix, exceptions } = entree as Record<string, unknown>;
    if (typeof collection !== 'string' || collection === '' || typeof a !== 'string' || a === '' || typeof b !== 'string' || b === '' || a === b) return [];
    if (choix !== 'comparer' && choix !== 'independants') return [];
    const [premier, second] = a < b ? [a, b] : [b, a];
    const cle = JSON.stringify([collection, premier, second]);
    if (vues.has(cle)) return [];
    vues.add(cle);
    const gardees = Array.isArray(exceptions) ? [...new Set(exceptions.filter((exception): exception is string => typeof exception === 'string' && exception !== ''))].sort() : [];
    return [{ collection, a: premier, b: second, choix: choix as ChoixDeLaPaire, exceptions: gardees }];
  }).sort((x, y) => x.collection.localeCompare(y.collection) || x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
}

/** La forme que la Configuration range à la racine du document : un tableau JSON trié, vide quand aucun choix n'est rangé. */
export const texteDesChoixDePaires = (choix: readonly ChoixDePaire[]): string => {
  const lus = lireLesChoixDePaires(choix);
  return lus.length === 0 ? '' : JSON.stringify(lus);
};

/** Le choix rangé pour une paire, avec une paire triée : `a` et `b` se donnent dans n'importe quel ordre. */
export function choisirPourUnePaire(rangees: readonly ChoixDePaire[], collection: string, a: string, b: string, choix: ChoixDeLaPaire): ChoixDePaire[] {
  const [premier, second] = a < b ? [a, b] : [b, a];
  const existant = rangees.find((rangee) => rangee.collection === collection && rangee.a === premier && rangee.b === second);
  const autres = rangees.filter((rangee) => rangee !== existant);
  return lireLesChoixDePaires([...autres, { collection, a: premier, b: second, choix, exceptions: existant?.exceptions ?? [] }]);
}

/** Range une exception dans la paire ; une paire absente ou non comparée ne change pas. */
export function ajouterUneException(rangees: readonly ChoixDePaire[], collection: string, a: string, b: string, exception: string): ChoixDePaire[] {
  const [premier, second] = a < b ? [a, b] : [b, a];
  return lireLesChoixDePaires(rangees.map((rangee) => (
    rangee.collection === collection && rangee.a === premier && rangee.b === second && rangee.choix === 'comparer'
      ? { ...rangee, exceptions: [...rangee.exceptions, exception] } : rangee
  )));
}

/** Retire une exception de la paire : la carte de l'écart revient. Une paire absente ou une exception inconnue ne change rien. */
export function retirerUneException(rangees: readonly ChoixDePaire[], collection: string, a: string, b: string, exception: string): ChoixDePaire[] {
  const [premier, second] = a < b ? [a, b] : [b, a];
  return lireLesChoixDePaires(rangees.map((rangee) => (
    rangee.collection === collection && rangee.a === premier && rangee.b === second
      ? { ...rangee, exceptions: rangee.exceptions.filter((autre) => autre !== exception) } : rangee
  )));
}

/** La distance d'édition de Levenshtein entre deux textes. */
function distance(a: string, b: string): number {
  let precedente = Array.from({ length: b.length + 1 }, (_, rang) => rang);
  for (let i = 1; i <= a.length; i += 1) {
    const courante = [i];
    for (let j = 1; j <= b.length; j += 1) courante[j] = Math.min(precedente[j] + 1, courante[j - 1] + 1, precedente[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    precedente = courante;
  }
  return precedente[b.length];
}

/**
 * Le nom de l'autre groupe le plus proche d'un nom qu'il n'a pas, parmi les noms que seul l'autre groupe porte. D'abord dans le même dossier
 * (tous les segments sauf le dernier) : celui dont le dernier segment a la plus petite distance d'édition, puis l'ordre alphabétique. Sinon,
 * pour un dossier renommé : le seul nom de même dernier segment qui ne diffère que d'un segment du dossier. Deux tels noms n'en donnent
 * aucun, car la distance d'édition ne départage pas deux renommages (`unselected` est plus près de `selected-true` que de `selected-false`).
 */
function nomLePlusProche(nom: string, seulsDeLAutre: readonly string[]): string | null {
  const segments = nom.split('/');
  const dossier = segments.slice(0, -1).join('/');
  const dernier = segments[segments.length - 1];
  const candidats = seulsDeLAutre.filter((candidat) => candidat.split('/').slice(0, -1).join('/') === dossier);
  const classes = candidats.map((candidat) => ({ candidat, ecart: distance(dernier, candidat.split('/').at(-1)!) })).sort((x, y) => x.ecart - y.ecart || x.candidat.localeCompare(y.candidat));
  if (classes.length > 0) return classes[0].candidat;
  const renommes = seulsDeLAutre.filter((candidat) => {
    const autres = candidat.split('/');
    return autres.length === segments.length && autres.at(-1) === dernier && autres.filter((segment, rang) => segment !== segments[rang]).length === 1;
  });
  return renommes.length === 1 ? renommes[0] : null;
}

/** Le chemin que le plugin montre pour une variable hors UCM : sa collection, puis son chemin dans la collection. */
export const cheminDe = (catalogue: CatalogueDeReference, variable: VariableDuCatalogue): string =>
  [collectionParCle(catalogue, variable.collection)?.nom ?? '', ...segmentsDe(catalogue, variable)].join('/');

const dernierSegment = (chemin: string): string => chemin.split('/').at(-1)!;

/** Reconnaît dans l'écriture et l'Historique le renommage déclaré d'un dossier de paire. */
export const REGLE_DU_RENOMMAGE_DE_DOSSIER = 'C63:renommage-de-dossier';

interface CoupleDeDossiers {
  cle: string;
  source: string;
  cible: string;
  corrections: Correction[];
}

/** Un couple couvre tous les parents de la carte ; une collision écarte le dossier entier. */
function couplesDeDossiers(catalogue: CatalogueDeReference, constat: Constat): CoupleDeDossiers[] {
  const dossiers = String(constat.faits.dossiers ?? '').split('\n').filter(Boolean);
  const candidats = String(constat.faits.candidats ?? '').split('\n').filter(Boolean);
  const groupeSource = String(constat.faits.groupeA);
  const groupeCible = String(constat.faits.groupeB);
  const prefixe = (chemin: string, groupe: string): string => {
    const collection = String(constat.faits.collection);
    return chemin.slice(`${collection}/${groupe}/`.length).split('/').slice(0, -1).join('/');
  };
  const sourceEstA = dossiers[0]?.startsWith(`${constat.faits.collection}/${groupeSource}/`);
  const groupe = sourceEstA ? groupeSource : groupeCible;
  const autre = sourceEstA ? groupeCible : groupeSource;
  const resultat: CoupleDeDossiers[] = [];
  for (const source of [...new Set(dossiers.map(dernierSegment))]) {
    for (const cible of [...new Set(candidats.map(dernierSegment))]) {
      const corrections: Correction[] = [];
      let valide = true;
      for (const dossier of dossiers.filter(d => dernierSegment(d) === source)) {
        const candidat = candidats.find(c => dernierSegment(c) === cible && prefixe(c, autre) === prefixe(dossier, groupe));
        if (!candidat) { valide = false; break; }
        const feuilles = catalogue.variables.filter(v => v.etat === 'presente' && cheminDe(catalogue, v).startsWith(`${dossier}/`));
        const opposees = catalogue.variables.filter(v => v.etat === 'presente' && cheminDe(catalogue, v).startsWith(`${candidat}/`));
        if (!feuilles.some(v => opposees.some(w => w.type === v.type && cheminDe(catalogue, w).slice(candidat.length) === cheminDe(catalogue, v).slice(dossier.length)))) { valide = false; break; }
        for (const variable of feuilles) {
          const relatif = cheminDe(catalogue, variable).slice(dossier.length + 1);
          const segments = variable.nom.split('/');
          segments[segments.length - relatif.split('/').length - 1] = cible;
          const nom = segments.join('/');
          if (catalogue.variables.some(v => v.collection === variable.collection && v.cle !== variable.cle && v.nom === nom)) { valide = false; break; }
          corrections.push({ id: `${constat.id}:${variable.cle}`, sorte: 'variable', cible: { variable: variable.cle }, avant: variable.nom,
            apres: { nom }, aRelire: { avant: variable.nom, regle: REGLE_DU_RENOMMAGE_DE_DOSSIER } });
        }
        if (!valide) break;
      }
      if (valide && corrections.length) resultat.push({ cle: JSON.stringify([source, cible]), source, cible, corrections });
    }
  }
  return resultat;
}

/** La réponse désigne un couple stable ; le dernier couple restant se résout seulement s'il est unique. */
export function corrigerLaQuestionDeDossier(catalogue: CatalogueDeReference, constat: Constat, choix: string): Correction[] {
  if (constat.faits.genre !== 'dossier-d-un-seul-cote' || estUnEcartGarde(constat) || !constat.question?.candidats.some(c => c.cle === choix)) return [];
  const couples = couplesDeDossiers(catalogue, constat);
  const choisi = couples.find(c => c.cle === choix);
  if (!choisi) return [];
  const sources = new Set(String(constat.faits.dossiers).split('\n').map(dernierSegment));
  const cibles = new Set(String(constat.faits.candidats).split('\n').map(dernierSegment));
  const restants = couples.filter(c => c.source !== choisi.source && c.cible !== choisi.cible);
  return [...choisi.corrections, ...(sources.size === 2 && cibles.size === 2 && restants.length === 1 ? restants[0].corrections : [])];
}

/** Le nombre de dossiers de même rang qui portent ce nom : même profondeur et même dossier parent, hors des dossiers de la carte. */
function dossiersDuMemeRang(catalogue: CatalogueDeReference, dossiers: readonly string[], nom: string, deLaCarte: ReadonlySet<string>): number {
  const trouves = new Set<string>();
  for (const dossier of dossiers) {
    const segments = dossier.split('/');
    for (const variable of catalogue.variables) {
      if (variable.etat !== 'presente') continue;
      const chemin = cheminDe(catalogue, variable).split('/');
      // Le dossier de la variable couvre au moins la profondeur du dossier comparé.
      if (chemin.length <= segments.length || chemin[0] !== segments[0]) continue;
      if (chemin[segments.length - 1] !== nom || chemin[segments.length - 2] !== segments[segments.length - 2]) continue;
      const frere = chemin.slice(0, segments.length).join('/');
      if (!deLaCarte.has(frere)) trouves.add(frere);
    }
  }
  return trouves.size;
}

/**
 * Le renommage va vers le nom le plus fréquent parmi les dossiers de même rang (P58, 9.1) : quand le nom du dossier absent l'est plus que
 * celui de son vis-à-vis, la carte se retourne et renomme le vis-à-vis. À égalité, elle garde son sens ; aucune case n'arrive cochée.
 */
function orienterVersLeNomLePlusFrequent(catalogue: CatalogueDeReference, constat: Constat): void {
  const lignes = (cle: string): string[] => String(constat.faits[cle]).split('\n').filter(Boolean);
  const dossiers = lignes('dossiers');
  const candidats = lignes('candidats');
  const noms = [...new Set(dossiers.map(dernierSegment))];
  const autres = [...new Set(candidats.map(dernierSegment))];
  if (noms.length !== 1 || autres.length !== 1) return;
  const deLaCarte = new Set([...dossiers, ...candidats]);
  if (dossiersDuMemeRang(catalogue, dossiers, noms[0], deLaCarte) <= dossiersDuMemeRang(catalogue, candidats, autres[0], deLaCarte)) return;
  const { groupe, autreGroupe } = constat.faits;
  Object.assign(constat.faits, { dossiers: candidats.join('\n'), candidats: dossiers.join('\n'), groupe: autreGroupe, autreGroupe: groupe });
}

function proposerLeRenommage(catalogue: CatalogueDeReference, constat: Constat): void {
  if (estUnEcartGarde(constat)) return;
  orienterVersLeNomLePlusFrequent(catalogue, constat);
  const couples = couplesDeDossiers(catalogue, constat);
  const sources = new Set(String(constat.faits.dossiers).split('\n').map(dernierSegment));
  const cibles = new Set(String(constat.faits.candidats).split('\n').map(dernierSegment));
  if (couples.length === 1 && sources.size === 1 && cibles.size === 1) constat.corrections = couples[0].corrections;
  else if (couples.length >= 2 && couples.length <= 12) constat.question = { id: constat.id, candidats: couples.map(c => ({ cle: c.cle, nom: `${c.source} en ${c.cible}` })) };
}

interface CoteDeLaPaire {
  readonly groupe: string;
  readonly noms: NomsDuGroupe;
}

/** Les noms comparés regroupent les homonymes ; une correction exige une seule variable dans la collection source. */
function jumeauUnique(catalogue: CatalogueDeReference, source: VariableDuCatalogue, groupe: string, nom: string): VariableDuCatalogue | undefined {
  const candidats = presentesParChemin(catalogue).get(cleDeChemin(source.collection, `${groupe}/${nom}`));
  return candidats?.length === 1 ? candidats[0] : undefined;
}

const cleDeChemin = (collection: string, chemin: string): string => JSON.stringify([collection, chemin]);
const cheminsMemorises = new WeakMap<CatalogueDeReference, { readonly variables: readonly VariableDuCatalogue[]; readonly nombre: number; readonly index: ReadonlyMap<string, VariableDuCatalogue[]> }>();

/** Les variables présentes par collection et par chemin écrit. Un passage par catalogue : chaque alias entre deux groupes y cherche son jumeau. */
function presentesParChemin(catalogue: CatalogueDeReference): ReadonlyMap<string, VariableDuCatalogue[]> {
  const { variables } = catalogue;
  const connu = cheminsMemorises.get(catalogue);
  if (connu && connu.variables === variables && connu.nombre === variables.length) return connu.index;
  const index = new Map<string, VariableDuCatalogue[]>();
  for (const variable of variables) {
    if (variable.etat !== 'presente') continue;
    const cle = cleDeChemin(variable.collection, segmentsDe(catalogue, variable).join('/'));
    const memes = index.get(cle);
    if (memes) memes.push(variable); else index.set(cle, [variable]);
  }
  cheminsMemorises.set(catalogue, { variables, nombre: variables.length, index });
  return index;
}

/** Les autres variables de la même collection associent seules les modes aux deux groupes déclarés comparables. */
export function candidatDeLaPaire(catalogue: CatalogueDeReference, source: VariableDuCatalogue, mode: string, paires: readonly ChoixDePaire[]): VariableDuCatalogue | undefined {
  const candidats = new Map<string, VariableDuCatalogue>();
  for (const paire of paires) {
    if (paire.choix !== 'comparer') continue;
    const cles = new Set(collectionsLues(catalogue, paire.collection).map(c => c.cle));
    const groupeDe = (entree: ValeurDeMode | undefined) => {
      const cible = entree && 'alias' in entree ? variableParCle(catalogue, entree.alias) : undefined;
      if (!cible || !cles.has(cible.collection)) return undefined;
      return [paire.a, paire.b].find(groupe => segmentsDe(catalogue, cible).join('/').startsWith(`${groupe}/`));
    };
    if (groupeDe(source.valeurs?.[mode])) continue;
    const groupeDuMode = (mode: string): string | undefined => {
      const groupes = catalogue.variables.filter(v => v.etat === 'presente' && v.cle !== source.cle && v.collection === source.collection)
        .flatMap(v => groupeDe(v.valeurs?.[mode]) ?? []);
      return groupes.length ? [paire.a, paire.b].find(groupe => groupes.filter(g => g === groupe).length / groupes.length >= 0.75) : undefined;
    };
    const groupe = groupeDuMode(mode);
    if (!groupe) continue;
    for (const [autreMode, entree] of Object.entries(source.valeurs ?? {})) {
      const autreGroupe = groupeDe(entree);
      if (autreMode === mode || !autreGroupe || groupe === autreGroupe || groupeDuMode(autreMode) !== autreGroupe || !('alias' in entree)) continue;
      const cible = variableParCle(catalogue, entree.alias)!;
      const relatif = segmentsDe(catalogue, cible).join('/').slice(autreGroupe.length + 1);
      const jumeaux = presentes(catalogue, cles).filter(v => v.type === source.type && segmentsDe(catalogue, v).join('/') === `${groupe}/${relatif}`);
      for (const jumeau of jumeaux) candidats.set(jumeau.cle, jumeau);
    }
  }
  return candidats.size === 1 ? [...candidats.values()][0] : undefined;
}

/** Les alias que les corrections déjà proposées écrivent, par variable et mode : le designer en applique une partie ou la totalité. */
export type AliasProposes = Map<string, string>;
const cleDAliasPropose = (variable: string, mode: string): string => JSON.stringify([variable, mode]);

/** Range l'alias qu'une correction écrit, pour que les propositions suivantes ne ferment pas de boucle avec elle. */
export function noterLAliasPropose(proposes: AliasProposes, { sorte, cible, apres }: Correction): void {
  if (sorte === 'alias-de-mode' && cible.variable !== undefined && cible.mode !== undefined && apres.cle != null) proposes.set(cleDAliasPropose(cible.variable, cible.mode), apres.cle);
}

/**
 * Une cible en boucle ne reçoit pas de nouvel alias. Hors de la collection source, Figma lit le mode par défaut. `proposes` porte les
 * alias des corrections déjà proposées : la cible est refusée quand elle revient à la source par l'alias rangé ou par l'alias proposé.
 */
export function fermeraitUneBoucle(catalogue: CatalogueDeReference, source: VariableDuCatalogue, cible: VariableDuCatalogue, mode: string, proposes: AliasProposes = new Map()): boolean {
  const modeLu = (variable: VariableDuCatalogue): string | undefined => {
    const collection = collectionParCle(catalogue, variable.collection);
    return variable.collection === source.collection ? mode : collection?.modeParDefaut ?? collection?.modes[0]?.id;
  };
  const aVoir = [cible.cle];
  const vues = new Set<string>();
  while (aVoir.length > 0) {
    const cle = aVoir.pop()!;
    if (cle === source.cle) return true;
    const variable = vues.has(cle) ? undefined : variableParCle(catalogue, cle);
    vues.add(cle);
    const id = variable && modeLu(variable);
    if (variable === undefined || id === undefined) continue;
    const entree = variable.valeurs?.[id];
    if (entree && 'alias' in entree) aVoir.push(entree.alias);
    const propose = proposes.get(cleDAliasPropose(cle, id));
    if (propose !== undefined) aVoir.push(propose);
  }
  const visites = new Set<string>();
  let courante: VariableDuCatalogue | undefined = cible;
  while (courante !== undefined) {
    if (visites.has(courante.cle)) return true;
    visites.add(courante.cle);
    const id = modeLu(courante);
    const valeur: ValeurDeMode | undefined = id === undefined ? undefined : courante.valeurs?.[id];
    courante = valeur && 'alias' in valeur ? variableParCle(catalogue, valeur.alias) : undefined;
  }
  return false;
}

/** Le fait que porte un constat dont l'exception est rangée, quand le contrôle rend aussi les écarts gardés. */
export const FAIT_GARDE = { garde: 'oui' } as const;

/** Vrai quand le constat rend un écart dont l'exception est rangée (paires de groupes, jeux de styles, espaces). */
export const estUnEcartGarde = (constat: Pick<Constat, 'faits'>): boolean => constat.faits.garde === FAIT_GARDE.garde;

/** Les dossiers les plus hauts absents de l'autre groupe, dans l'ordre du catalogue. */
function dossiersSeuls(ici: NomsDuGroupe, la: NomsDuGroupe): string[] {
  const dossiers = (noms: NomsDuGroupe): Set<string> => {
    const resultat = new Set<string>();
    for (const nom of noms.keys()) {
      const segments = segmentsDuChemin(nom);
      for (let n = 1; n < segments.length; n += 1) resultat.add(segments.slice(0, n).join('/'));
    }
    return resultat;
  };
  const locaux = dossiers(ici);
  const autres = dossiers(la);
  return [...locaux].filter(dossier => {
    const parent = segmentsDuChemin(dossier).slice(0, -1).join('/');
    return !autres.has(dossier) && (parent === '' || autres.has(parent));
  });
}

function constatsDuCote(
  catalogue: CatalogueDeReference, choix: ChoixDePaire, ici: CoteDeLaPaire, la: CoteDeLaPaire, clesDeLaCollection: ReadonlySet<string>, avecLesGardes: boolean, dossiers: readonly string[], autresDossiers: readonly string[], dejaCandidats: Set<string>, second: boolean, proposes: AliasProposes,
): Constat[] {
  const constats: Constat[] = [];
  const identite = JSON.stringify([choix.collection, choix.a, choix.b]);
  const enTete = { collection: choix.collection, groupeA: choix.a, groupeB: choix.b, groupe: dernierSegment(ici.groupe), autreGroupe: dernierSegment(la.groupe) };
  const tete = segmentsDuChemin(la.groupe);
  const seulsDeLAutre = [...la.noms.keys()].filter((nom) => !ici.noms.has(nom));
  const cartesParParent = new Map<string, { dossiers: string[]; candidats: string[] }>();
  for (const dossier of dossiers) {
    const parent = segmentsDuChemin(dossier).slice(0, -1).join('/');
    const candidats = autresDossiers.filter(autre => segmentsDuChemin(autre).slice(0, -1).join('/') === parent).sort((a, b) => a.localeCompare(b));
    if (!second) for (const candidat of candidats) dejaCandidats.add(candidat);
    if (second && dejaCandidats.has(dossier)) continue;
    const carte = cartesParParent.get(parent) ?? { dossiers: [], candidats };
    carte.dossiers.push(dossier);
    cartesParParent.set(parent, carte);
  }
  const cartes = new Map<string, { dossiers: string[]; candidats: string[] }>();
  for (const carte of cartesParParent.values()) {
    const signature = JSON.stringify([carte.dossiers.map(dernierSegment).sort(), carte.candidats.map(dernierSegment).sort()]);
    const existante = cartes.get(signature);
    if (existante) {
      existante.dossiers.push(...carte.dossiers);
      existante.candidats.push(...carte.candidats);
    } else cartes.set(signature, carte);
  }
  for (const carte of cartes.values()) {
    carte.dossiers.sort((a, b) => dossiers.indexOf(a) - dossiers.indexOf(b));
    const dossier = carte.dossiers[0];
    const variables = [...ici.noms].filter(([nom]) => carte.dossiers.some(dossier => nom.startsWith(`${dossier}/`)));
    const variable = variables[0][1];
    const chemin = [...segmentsDuChemin(ici.groupe), ...segmentsDuChemin(dossier)].join('/');
    const exception = `dossiers:${carte.dossiers.map(dossier => `${ici.groupe}/${dossier}`).sort().join('|')}`;
    const gardee = choix.exceptions.includes(exception);
    if (gardee && !avecLesGardes) continue;
    const montre = (cote: CoteDeLaPaire, relatif: string): string => {
      const [nom, feuille] = [...cote.noms].find(([nom]) => nom.startsWith(`${relatif}/`))!;
      return cheminDe(catalogue, feuille).slice(0, -(nom.length - relatif.length));
    };
    const constat: Constat = {
      id: `C63:${variable.collection}|${chemin}:dossier-d-un-seul-cote:${identite}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
      faits: { genre: 'dossier-d-un-seul-cote', dossiers: carte.dossiers.map(dossier => montre(ici, dossier)).join('\n'), nombre: variables.filter(([nom]) => !la.noms.has(nom)).length,
        candidats: [...new Set(carte.candidats)].map(candidat => montre(la, candidat)).join('\n'), exception, ...enTete, ...(gardee ? FAIT_GARDE : {}) },
    };
    proposerLeRenommage(catalogue, constat);
    constats.push(constat);
  }
  for (const [nom, variable] of ici.noms) {
    const chemin = segmentsDe(catalogue, variable).join('/');
    const collection = collectionParCle(catalogue, variable.collection);
    let constatDAlias: Constat | undefined;
    for (const { id: mode, nom: nomDuMode } of collection?.modes ?? []) {
      const valeur = variable.valeurs?.[mode];
      if (!valeur || !('alias' in valeur)) continue;
      const cible = variableParCle(catalogue, valeur.alias);
      if (!cible || !clesDeLaCollection.has(cible.collection)) continue;
      const segments = segmentsDe(catalogue, cible);
      if (segments.length <= tete.length || !tete.every((segment, rang) => segments[rang] === segment)) continue;
      const exception = `alias:${chemin}`;
      const gardee = choix.exceptions.includes(exception);
      if (!gardee || avecLesGardes) {
        const constat = constatDAlias ??= {
          id: `C63:${variable.cle}:alias-entre-groupes:${identite}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
          faits: { genre: 'alias-entre-groupes', sorte: variable.type === 'COLOR' ? 'couleur' : 'variable', variable: cheminDe(catalogue, variable), cle: variable.cle, cible: cheminDe(catalogue, cible), exception, ...enTete, ...(gardee ? FAIT_GARDE : {}) },
        } satisfies Constat;
        constat.faits.idsDesModes = [constat.faits.idsDesModes, mode].filter(Boolean).join('\n');
        const jumeau = jumeauUnique(catalogue, variable, ici.groupe, segments.slice(tete.length).join('/'));
        if (!gardee && jumeau?.collection === variable.collection && jumeau.type === variable.type && !fermeraitUneBoucle(catalogue, variable, jumeau, mode, proposes)) {
          const correction: Correction = {
            id: `${constat.id}:${mode}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode }, avant: cible.cle,
            apres: { cle: jumeau.cle, nom: cheminDe(catalogue, jumeau), collection: choix.collection },
            aRelire: { axes: { mode: nomDuMode }, regle: 'Citer le même chemin dans son groupe.', avant: cible.cle },
          };
          (constat.corrections ??= []).push(correction);
          noterLAliasPropose(proposes, correction);
        }
      }
    }
    if (constatDAlias) {
      constatDAlias.faits.renduIdentique = constatDAlias.corrections?.length && constatDAlias.corrections.every(c => {
        const cible = variableParCle(catalogue, String(c.apres.cle));
        return cible !== undefined && memeRenduDAlias(catalogue, variable, c.cible.mode!, cible);
      }) ? 'oui' : 'non';
      constats.push(constatDAlias);
    }
    if (la.noms.has(nom) || dossiers.some(dossier => nom.startsWith(`${dossier}/`))) continue;
    const exception = `nom:${chemin}`;
    const gardee = choix.exceptions.includes(exception);
    if (gardee && !avecLesGardes) continue;
    const proche = nomLePlusProche(nom, seulsDeLAutre);
    constats.push({
      id: `C63:${variable.cle}:nom-d-un-seul-cote:${identite}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
      faits: {
        genre: 'nom-d-un-seul-cote', variable: cheminDe(catalogue, variable), cle: variable.cle, nom, exception, ...enTete,
        ...(proche === null ? {} : { proche: cheminDe(catalogue, la.noms.get(proche)!) }), ...(gardee ? FAIT_GARDE : {}),
      },
    });
  }
  return constats;
}

/**
 * Les constats des paires à « Comparer », dans l'ordre des choix rangés puis du catalogue : d'abord ceux du groupe `a`, puis ceux du groupe
 * `b`. Hors structure libre, aucun choix ne s'applique ; une paire dont un groupe n'a plus de variable ne juge rien. Avec `gardes`, un écart
 * dont l'exception est rangée est rendu aussi, marqué `garde: 'oui'` ; sans lui, une exception retire la carte.
 */
export function controlerLesPairesDeGroupes(catalogue: CatalogueDeReference, choix: readonly ChoixDePaire[], options: { readonly gardes?: boolean } = {}): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const constats: Constat[] = [];
  const proposes: AliasProposes = new Map();
  for (const paire of choix) {
    if (paire.choix !== 'comparer') continue;
    const collections = collectionsLues(catalogue, paire.collection);
    if (collections.length === 0) continue;
    const cles = new Set(collections.map(({ cle }) => cle));
    const variables = presentes(catalogue, cles);
    const a: CoteDeLaPaire = { groupe: paire.a, noms: nomsDuGroupe(catalogue, variables, paire.a) };
    const b: CoteDeLaPaire = { groupe: paire.b, noms: nomsDuGroupe(catalogue, variables, paire.b) };
    if (a.noms.size === 0 || b.noms.size === 0) continue;
    const dossiersA = dossiersSeuls(a.noms, b.noms);
    const dossiersB = dossiersSeuls(b.noms, a.noms);
    const candidats = new Set<string>();
    constats.push(...constatsDuCote(catalogue, paire, a, b, cles, options.gardes === true, dossiersA, dossiersB, candidats, false, proposes), ...constatsDuCote(catalogue, paire, b, a, cles, options.gardes === true, dossiersB, dossiersA, candidats, true, proposes));
  }
  return constats;
}

/** L'index des candidates et la preuve de rendu comparent les nombres à la même précision. */
export const memeNombreDAlias = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9;

/** La recherche et la preuve de rendu gardent la même opacité des alias de couleur. */
export const appliquerLOpaciteDAlias = (couleur: CouleurDeStyle, opacite: number): CouleurDeStyle => opacite === 1 ? couleur : ({ ...couleur, a: (couleur.a ?? 1) * opacite });

/** A peut limiter la preuve au mode écrit d'une cible interne, car tous les autres modes citent déjà cette même cible. */
export function memeRenduDAlias(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, cible: VariableDuCatalogue, options: { readonly modeSourceSeulement?: boolean } = {}): boolean {
  const entree = variable.valeurs?.[mode];
  const collection = collectionParCle(catalogue, cible.collection);
  if (!entree || !collection?.modes.length || variable.type !== cible.type) return false;
  const modes = options.modeSourceSeulement && cible.collection === variable.collection ? collection.modes.filter(m => m.id === mode) : collection.modes;
  if (!modes.length) return false;
  const comparer = <T>(lire: (valeur: unknown, opacite: number) => T | undefined, egal: (a: T, b: T) => boolean, appliquer?: (valeur: T, opacite: number) => T): boolean => {
    // Les deux projections lisent le même mode cible, même quand les collections n'ont aucun nom de mode en commun.
    const projection = (entree: ValeurDeMode) => ({ ...variable, cle: `${variable.cle}:rendu`, collection: cible.collection,
      valeurs: Object.fromEntries(modes.map(({ id }) => [id, entree])) });
    const avant = valeursParMode(catalogue, projection(entree), lire, egal, 0, new Set(), appliquer);
    const apres = valeursParMode(catalogue, projection({ alias: cible.cle, ...('alias' in entree && entree.opacite ? { opacite: entree.opacite } : {}) }), lire, egal, 0, new Set(), appliquer);
    return modes.every(({ id }) => avant[id] !== undefined && apres[id] !== undefined && egal(avant[id]!, apres[id]!));
  };
  if (variable.type === 'COLOR') return comparer(lireUneCouleur, memeCouleur, appliquerLOpaciteDAlias);
  return comparer((valeur) => typeof valeur === 'number' || typeof valeur === 'string' || typeof valeur === 'boolean' ? valeur : undefined,
    (a, b) => typeof a === 'number' && typeof b === 'number' ? memeNombreDAlias(a, b) : a === b);
}
