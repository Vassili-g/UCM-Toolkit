/**
 * Ce que le tableau de l'explorateur montre pour un ou plusieurs constats du mode Tokens (P60, recherche, section 4) : des variables avec
 * leurs modes, ou un dossier. Une collection entière est un dossier de `groupe` vide. Les identifiants rendus sont ceux du relevé.
 *
 * Rien ne se devine. Une clé que le relevé ne connaît plus ne se remplace par aucun nom. Une variable absente ne se nomme que si le constat
 * ou le dossier qui la recevrait en donne l'écriture ; sinon la désignation est le dossier existant le plus proche, ou `introuvable`.
 *
 * Un mélange de variables et de dossiers garde les variables. Aucune carte de `lireLesConstats` n'en réunit : ses cartes à plusieurs
 * constats (paire de groupes, alias attendus, couches) ne désignent que des variables.
 */
import { GENRE_HORS_DU_GROUPE, canoniqueDuSegment, cheminDeLaVariable } from '@ucm-kit/core/controles';
import { DESTINATION_DES_PALETTES, FAMILLES_PRIMITIVES, collectionUcmReconnue, termeReconnu } from '@ucm-kit/core/referentiel';
import { identifiantDe, type Index } from '../../indexation';
import type { Constat } from '../../messages/commun';
import { ciblesDeLaValeur, type TypeDeVariable } from '../../modele';
import { genreDe, type GenreDeConstat } from '../structure/lecture';

export interface VariableDesignee {
  /** `null` : la variable n'existe pas. */
  readonly id: string | null;
  readonly collection: string;
  /** Le nom Figma, sans la collection. */
  readonly nom: string;
  readonly modes: readonly string[];
  /** Le type d'une variable absente, quand la création ou le genre du constat le donne ; celui d'une présente se lit sur elle. */
  readonly type?: TypeDeVariable;
}

export type Designation =
  /** Au moins une variable, sans doublon. */
  | { readonly sorte: 'variables'; readonly variables: readonly VariableDesignee[] }
  | { readonly sorte: 'dossier'; readonly collection: string; readonly groupe: readonly string[]; readonly modes: readonly string[] };

export type RaisonSansVue = 'style-sans-variable' | 'introuvable' | 'sans-carte';

export type Issue = Designation | { readonly sorte: 'aucune'; readonly raison: RaisonSansVue };

export const INTROUVABLE: Issue = { sorte: 'aucune', raison: 'introuvable' };
export const SANS_CARTE: Issue = { sorte: 'aucune', raison: 'sans-carte' };
export const STYLE_SANS_VARIABLE: Issue = { sorte: 'aucune', raison: 'style-sans-variable' };

// ---------- Les repères de l'index ----------

interface Dossier {
  /** Les segments que Figma écrit. */
  readonly segments: readonly string[];
  /** Les mêmes sans la collection que le nom redit (`theme/primary` dans `theme`) : le chemin que les constats citent. */
  readonly chemin: readonly string[];
}

interface ReperesDeCollection {
  readonly parNom: ReadonlyMap<string, string>;
  /** Par chemin canonique d'une variable dans la collection. */
  readonly parChemin: ReadonlyMap<string, readonly string[]>;
  /** Par chemin canonique d'un dossier. */
  readonly dossiers: ReadonlyMap<string, readonly Dossier[]>;
  /** Les variables d'un dossier et de ses sous-dossiers, par le chemin que Figma écrit. */
  readonly sousDossier: ReadonlyMap<string, readonly string[]>;
  /** `null` : deux modes portent ce nom. */
  readonly modeParNom: ReadonlyMap<string, string | null>;
}

interface Reperes {
  /** Le rang de chaque variable : les collections dans l'ordre du relevé, puis leurs variables dans l'ordre de Figma. */
  readonly rang: ReadonlyMap<string, number>;
  readonly rangDeCollection: ReadonlyMap<string, number>;
  readonly parNom: ReadonlyMap<string, readonly string[]>;
  /** Bâtis à la première demande de chaque collection. */
  readonly collections: Map<string, ReperesDeCollection>;
}

const reperesDesIndex = new WeakMap<Index, Reperes>();

function ajouter<V>(table: Map<string, V[]>, cle: string, valeur: V): void {
  const liste = table.get(cle);
  if (liste) liste.push(valeur);
  else table.set(cle, [valeur]);
}

function reperesDe(index: Index): Reperes {
  const connus = reperesDesIndex.get(index);
  if (connus) return connus;
  const rang = new Map<string, number>();
  for (const collection of index.releve.collections) {
    for (const id of collection.variables) if (!rang.has(id)) rang.set(id, rang.size);
  }
  const parNom = new Map<string, string[]>();
  for (const variable of index.variables.values()) ajouter(parNom, variable.nom, variable.id);
  const rangDeCollection = new Map(index.releve.collections.map((collection, place) => [collection.id, place] as const));
  const reperes: Reperes = { rang, rangDeCollection, parNom, collections: new Map() };
  reperesDesIndex.set(index, reperes);
  return reperes;
}

/** La comparaison des contrôles de liens du kit : un chemin qu'ils citent se retrouve de la même façon. */
const cleDuChemin = (chemin: readonly string[]): string => chemin.map(canoniqueDuSegment).join('/');

export function reperesDeCollection(index: Index, collection: string): ReperesDeCollection {
  const { collections } = reperesDe(index);
  const connus = collections.get(collection);
  if (connus) return connus;
  const relevee = index.collections.get(collection);
  const role = (relevee && collectionUcmReconnue(relevee.nom)) ?? null;
  const parNom = new Map<string, string>();
  const parChemin = new Map<string, string[]>();
  const dossiers = new Map<string, Dossier[]>();
  const sousDossier = new Map<string, string[]>();
  for (const id of relevee?.variables ?? []) {
    const variable = index.variables.get(id);
    if (!variable) continue;
    parNom.set(variable.nom, id);
    const segments = variable.nom.split('/');
    const chemin = cheminDeLaVariable(variable.nom, { nom: relevee!.nom, role });
    ajouter(parChemin, cleDuChemin(chemin), id);
    const redits = segments.length - chemin.length;
    for (let profondeur = 1; profondeur < segments.length; profondeur += 1) {
      const ecrit = segments.slice(0, profondeur).join('/');
      if (!sousDossier.has(ecrit) && profondeur > redits) {
        const dossier: Dossier = { segments: segments.slice(0, profondeur), chemin: chemin.slice(0, profondeur - redits) };
        ajouter(dossiers, cleDuChemin(dossier.chemin), dossier);
      }
      ajouter(sousDossier, ecrit, id);
    }
  }
  const modeParNom = new Map<string, string | null>();
  for (const mode of relevee?.modes ?? []) modeParNom.set(mode.nom, modeParNom.has(mode.nom) ? null : mode.id);
  const reperes: ReperesDeCollection = { parNom, parChemin, dossiers, sousDossier, modeParNom };
  collections.set(collection, reperes);
  return reperes;
}

/** Le dossier de ce chemin ; entre deux écritures, celle du constat l'emporte. `undefined` sans un seul. */
function dossierDe(index: Index, collection: string, chemin: readonly string[]): Dossier | undefined {
  const candidats = reperesDeCollection(index, collection).dossiers.get(cleDuChemin(chemin)) ?? [];
  if (candidats.length < 2) return candidats[0];
  const exacts = candidats.filter((candidat) => candidat.chemin.join('/') === chemin.join('/'));
  return exacts.length === 1 ? exacts[0] : undefined;
}

/** La variable qui occupe ce chemin de la collection, quand elle est seule : créée depuis l'analyse, elle n'est plus absente. */
function variableAuChemin(index: Index, collection: string, chemin: readonly string[]): string | undefined {
  const trouvees = reperesDeCollection(index, collection).parChemin.get(cleDuChemin(chemin));
  return trouvees?.length === 1 ? trouvees[0] : undefined;
}

// ---------- Ce qu'un constat dit ----------

const texteDuFait = (constat: Constat, cle: string): string | undefined => {
  const valeur = constat.faits[cle];
  return typeof valeur === 'string' && valeur !== '' ? valeur : undefined;
};

const lignesDuFait = (constat: Constat, cle: string): string[] => texteDuFait(constat, cle)?.split('\n') ?? [];

/** Les modes du constat que la collection déclare encore. Un nom de mode sans identifiant ne désigne un mode que s'il est seul à le porter. */
export function modesDuConstat(index: Index, constat: Constat, collection: string): string[] {
  const identifiants = [...lignesDuFait(constat, 'idDuMode'), ...lignesDuFait(constat, 'idsDesModes')];
  if (identifiants.length > 0) return identifiants.filter((id) => index.collections.get(collection)?.modes.some((mode) => mode.id === id));
  const nom = texteDuFait(constat, 'mode');
  const seul = nom === undefined ? undefined : reperesDeCollection(index, collection).modeParNom.get(nom);
  return seul ? [seul] : [];
}

/** La variable du constat : par sa clé quand il la publie, sinon par son nom quand une seule variable le porte. */
function variableDuConstat(index: Index, constat: Constat): string | undefined {
  const cle = texteDuFait(constat, 'cle');
  if (cle !== undefined) return identifiantDe(index, cle);
  const nom = texteDuFait(constat, 'variable');
  if (nom === undefined) return undefined;
  const collection = texteDuFait(constat, 'collection');
  const trouvees = (reperesDe(index).parNom.get(nom) ?? [])
    .filter((id) => collection === undefined || index.collections.get(index.variables.get(id)!.collection)?.nom === collection);
  return trouvees.length === 1 ? trouvees[0] : undefined;
}

export function presente(index: Index, id: string, modes: readonly string[] = []): VariableDesignee {
  const variable = index.variables.get(id)!;
  return { id, collection: variable.collection, nom: variable.nom, modes };
}

export const desVariables = (variables: readonly VariableDesignee[]): Issue => (variables.length === 0 ? INTROUVABLE : { sorte: 'variables', variables });

export const unDossier = (collection: string, groupe: readonly string[], modes: readonly string[] = []): Issue => ({ sorte: 'dossier', collection, groupe, modes });

export const absente = (collection: string, nom: string, type: TypeDeVariable): Issue => desVariables([{ id: null, collection, nom, modes: [], type }]);

/** La collection que l'identifiant d'un constat C82 nomme après son genre. Deux collections peuvent porter le nom que les faits disent. */
function collectionDeLIdentifiant(index: Index, constat: Constat): string | undefined {
  const debut = `C82:${String(constat.faits.genre)}:`;
  if (!constat.id.startsWith(debut)) return undefined;
  const reste = constat.id.slice(debut.length);
  return index.releve.collections.find(({ id }) => reste === id || reste.startsWith(`${id}:`))?.id;
}

/** La collection d'un constat de `brands` ou de `utility`, quand le relevé la porte encore. */
function collectionDesFaits(index: Index, constat: Constat): string | undefined {
  const collection = texteDuFait(constat, 'cleDeCollection');
  return collection !== undefined && index.collections.has(collection) ? collection : undefined;
}

/** Le dossier existant le plus proche de `chemin` ; la collection quand aucun de ses préfixes n'est un dossier. */
export function dossierLePlusProche(index: Index, collection: string, chemin: readonly string[], constat?: Constat): Issue {
  const modes = constat ? modesDuConstat(index, constat, collection) : [];
  for (let profondeur = chemin.length; profondeur > 0; profondeur -= 1) {
    const dossier = dossierDe(index, collection, chemin.slice(0, profondeur));
    if (dossier) return unDossier(collection, dossier.segments, modes);
  }
  return unDossier(collection, [], modes);
}

// ---------- Une désignation par genre ----------

type Designateur = (constat: Constat, index: Index) => Issue;

const laVariableEtSesModes: Designateur = (constat, index) => {
  const id = variableDuConstat(index, constat);
  return id === undefined ? INTROUVABLE : desVariables([presente(index, id, modesDuConstat(index, constat, index.variables.get(id)!.collection))]);
};

const laVariable: Designateur = (constat, index) => {
  const id = variableDuConstat(index, constat);
  return id === undefined ? INTROUVABLE : desVariables([presente(index, id)]);
};

/** La variable dans les modes que ses corrections écrivent ; sans correction, la variable seule. */
const laVariableAuxModesCorriges: Designateur = (constat, index) => {
  const id = variableDuConstat(index, constat);
  const modes = new Set((constat.corrections ?? []).flatMap(({ cible }) => (cible.mode === undefined ? [] : [cible.mode])));
  return id === undefined ? INTROUVABLE : desVariables([presente(index, id, modesDansLOrdre(index, index.variables.get(id)!.collection, modes))]);
};

/** Les variables que ces clés nomment, chacune avec les modes que `modesDe` lui donne ; une variable supprimée depuis n'y est pas. */
export function desCles(index: Index, cles: readonly string[], modesDe: (id: string) => readonly string[] = () => []): Issue {
  return desVariables(cles.flatMap((cle) => {
    const id = identifiantDe(index, cle);
    return id === undefined ? [] : [presente(index, id, modesDe(id))];
  }));
}

const lesCandidats: Designateur = (constat, index) => desCles(
  index,
  (constat.question?.candidats ?? []).flatMap(({ cle }) => (cle === undefined ? [] : [cle])),
  (id) => modesDuConstat(index, constat, index.variables.get(id)!.collection),
);

/** Le constat ne dit pas les modes : ceux dont l'alias vise sa collection, ou une cible que la lecture n'a pas obtenue sans la savoir supprimée. */
const lesAliasIllisibles: Designateur = (constat, index) => {
  const collection = constat.id.slice(`${constat.code}:`.length, -':cible-inaccessible'.length);
  const illisible = (cible: string): boolean => {
    const variable = index.variables.get(cible);
    if (variable) return variable.collection === collection;
    const manquee = index.manquees.get(cible);
    return manquee !== undefined && manquee.issue !== 'supprimee';
  };
  return desCles(index, lignesDuFait(constat, 'cles'), (id) => {
    const variable = index.variables.get(id)!;
    return (index.collections.get(variable.collection)?.modes ?? []).flatMap((mode) => {
      const valeur = variable.valeurs[mode.id];
      return valeur && ciblesDeLaValeur(valeur).some(illisible) ? [mode.id] : [];
    });
  });
};

/** `liee` est l'identifiant Figma de la variable que le style lie ; le premier candidat est son homologue dans le groupe des autres champs. */
const leChampEtSonHomologue: Designateur = (constat, index) => desCles(
  index,
  [texteDuFait(constat, 'liee'), constat.question?.candidats[0]?.cle].flatMap((cle) => cle ?? []),
);

/** Chaque ligne du fait `dossiers` est le nom d'une collection suivi d'un dossier ; le kit réunit les collections de même nom. */
const lesVariablesDesDossiers: Designateur = (constat, index) => desVariables(lignesDuFait(constat, 'dossiers').flatMap((chemin) =>
  index.releve.collections.filter(({ nom }) => chemin.startsWith(`${nom}/`)).flatMap(({ id, nom }) =>
    (reperesDeCollection(index, id).sousDossier.get(chemin.slice(nom.length + 1)) ?? []).map((variable) => presente(index, variable)))));

const laCollection: Designateur = (constat, index) => {
  const collection = collectionDeLIdentifiant(index, constat);
  return collection === undefined ? INTROUVABLE : unDossier(collection, []);
};

/** Le rôle absent d'un groupe du thème. Sans écriture choisie, le constat ne donne pas le nom : le dossier qui le recevrait. */
const leRoleAbsent: Designateur = (constat, index) => {
  const collection = collectionDeLIdentifiant(index, constat);
  const role = texteDuFait(constat, 'variable');
  if (collection === undefined || role === undefined) return INTROUVABLE;
  const chemin = [...(texteDuFait(constat, 'groupe')?.split('/') ?? []), ...role.split('/')];
  const nom = texteDuFait(constat, 'nom');
  const creee = nom === undefined ? variableAuChemin(index, collection, chemin) : reperesDeCollection(index, collection).parNom.get(nom);
  if (creee !== undefined) return desVariables([presente(index, creee)]);
  // Un rôle du thème est une couleur : le kit le crée avec ce type, et juge en C82 `type` celui qui en porte un autre.
  return nom === undefined ? dossierLePlusProche(index, collection, chemin.slice(0, -1)) : absente(collection, nom, 'COLOR');
};

/**
 * La nuance absente d'une rampe de `brands` ou de `utility`. Sans la collection de la rampe dans le constat, une seule des deux doit la porter.
 * Son nom reprend le dossier tel que Figma l'écrit.
 */
const laNuanceAbsente: Designateur = (constat, index) => {
  const rampe = texteDuFait(constat, 'rampe')?.split('/');
  const cran = constat.faits.cran;
  if (rampe === undefined || cran === undefined) return INTROUVABLE;
  const dite = texteDuFait(constat, 'cleDeCollection');
  const porteuses = index.releve.collections.flatMap(({ id, nom }) => {
    const role = collectionUcmReconnue(nom);
    const retenue = dite === undefined ? role === 'brands' || role === 'utility' : id === dite;
    const dossier = retenue ? dossierDe(index, id, rampe) : undefined;
    return dossier ? [{ id, dossier }] : [];
  });
  if (porteuses.length !== 1) return INTROUVABLE;
  const [{ id, dossier }] = porteuses;
  const creee = variableAuChemin(index, id, [...rampe, String(cran)]);
  return creee === undefined ? absente(id, [...dossier.segments, cran].join('/'), 'COLOR') : desVariables([presente(index, creee)]);
};

/** Le lien d'un mode d'une variable qui existe, ou la variable à créer : seul le second n'a pas de clé. */
const leLienManquant: Designateur = (constat, index) => {
  if (texteDuFait(constat, 'cle') !== undefined) return laVariableEtSesModes(constat, index);
  const collection = collectionDeLIdentifiant(index, constat);
  const chemin = texteDuFait(constat, 'variable')?.split('/');
  if (collection === undefined || chemin === undefined) return INTROUVABLE;
  const nom = texteDuFait(constat, 'nom');
  const creee = nom === undefined ? variableAuChemin(index, collection, chemin) : reperesDeCollection(index, collection).parNom.get(nom);
  if (creee !== undefined) return desVariables([presente(index, creee)]);
  return nom === undefined ? dossierLePlusProche(index, collection, chemin.slice(0, -1)) : absente(collection, nom, 'COLOR');
};

/** La couleur de charte : la variable et son mode. Absente, le constat n'en donne pas l'écriture. */
const laCouleurDeCharte: Designateur = (constat, index) => {
  if (texteDuFait(constat, 'cle') !== undefined) return laVariableEtSesModes(constat, index);
  const collection = collectionDesFaits(index, constat);
  const chemin = texteDuFait(constat, 'variable')?.split('/');
  if (collection === undefined || chemin === undefined) return INTROUVABLE;
  const creee = variableAuChemin(index, collection, chemin);
  return creee === undefined
    ? dossierLePlusProche(index, collection, chemin.slice(0, -1), constat)
    : desVariables([presente(index, creee, modesDuConstat(index, constat, collection))]);
};

const leDossierDuSensPartage: Designateur = (constat, index) => {
  const collection = collectionDeLIdentifiant(index, constat);
  const groupe = texteDuFait(constat, 'groupe')?.split('/');
  return collection === undefined || groupe === undefined ? INTROUVABLE : dossierLePlusProche(index, collection, groupe, constat);
};

const leDossierDeLaBranche: Designateur = (constat, index) => {
  const collection = collectionDesFaits(index, constat);
  const groupe = texteDuFait(constat, 'groupe');
  return collection === undefined || groupe === undefined ? INTROUVABLE : dossierLePlusProche(index, collection, [groupe], constat);
};

/**
 * Le dossier des palettes tel que la collection l'écrit (`Colors`) : le kit le reconnaît par `FAMILLES_PRIMITIVES`, un registre que
 * `canoniqueDuSegment` ne lit pas.
 */
function dossierDesCouleurs(index: Index, collection: string): string {
  const ecrit = [...reperesDeCollection(index, collection).dossiers.values()].flat()
    .find(({ chemin }) => chemin.length === 1 && termeReconnu(FAMILLES_PRIMITIVES, chemin[0]!)?.id === DESTINATION_DES_PALETTES.groupe);
  return ecrit?.chemin[0] ?? DESTINATION_DES_PALETTES.groupe;
}

/** La palette de `primitives` à compléter ; sans palette, le dossier de la branche qui l'attend. */
const laPaletteACompleter: Designateur = (constat, index) => {
  const palette = texteDuFait(constat, 'palette');
  if (palette === undefined) return leDossierDeLaBranche(constat, index);
  const primitives = index.releve.collections.filter(({ nom }) => collectionUcmReconnue(nom) === DESTINATION_DES_PALETTES.collection);
  const porteuses = primitives.filter(({ id }) => dossierDe(index, id, [dossierDesCouleurs(index, id), palette]) !== undefined);
  const [collection, ...autres] = porteuses.length > 0 ? porteuses : primitives;
  return collection === undefined || autres.length > 0 ? INTROUVABLE : dossierLePlusProche(index, collection.id, [dossierDesCouleurs(index, collection.id), palette]);
};

const lesVariablesDuFait: Designateur = (constat, index) => desCles(index, lignesDuFait(constat, 'cles'));

const aucunStyle: Designateur = () => STYLE_SANS_VARIABLE;

const DESIGNATIONS: Readonly<Record<GenreDeConstat, Designateur>> = {
  'jeux-identiques': aucunStyle,
  [GENRE_HORS_DU_GROUPE]: leChampEtSonHomologue,
  'style-hors-du-jeu': aucunStyle,
  'alias-supprime': laVariableEtSesModes,
  'library-inactive': laVariableEtSesModes,
  'sans-valeur-en-mode': laVariableEtSesModes,
  'valeur-vide': laVariableEtSesModes,
  'couleur-sans-alias': laVariableEtSesModes,
  'valeur-directe': laVariableEtSesModes,
  couche: laVariableEtSesModes,
  cran: laVariableEtSesModes,
  'rampe-autre-palette': laVariableEtSesModes,
  'branche-de-mode': laVariableEtSesModes,
  'alias-de-composant': laVariableEtSesModes,
  'lien-a-corriger': laVariableEtSesModes,
  'alias-attendu': laVariableEtSesModes,
  'mode-croise': laVariableEtSesModes,
  'texte-avec-espace': laVariableEtSesModes,
  scopes: laVariable,
  type: laVariable,
  'mal-rangee': laVariable,
  'variable-inconnue': laVariable,
  'vocabulaire-du-nom': laVariable,
  'couleur-transparente': laVariable,
  'nom-d-un-seul-cote': laVariable,
  'alias-entre-groupes': laVariableAuxModesCorriges,
  doublons: lesCandidats,
  'role-en-double': lesCandidats,
  'cible-inaccessible': lesAliasIllisibles,
  'dossier-hors-regle': lesVariablesDuFait,
  'couleurs-confondues': lesVariablesDuFait,
  'dossier-d-un-seul-cote': lesVariablesDesDossiers,
  'variable-absente': leRoleAbsent,
  'cran-absent': laNuanceAbsente,
  'lien-manquant': leLienManquant,
  'charte-a-choisir': laCouleurDeCharte,
  'palette-a-choisir': leDossierDeLaBranche,
  'sens-partage': leDossierDuSensPartage,
  'rampe-a-completer': laPaletteACompleter,
  'mode-du-theme': laCollection,
  'theme-en-double': laCollection,
  'theme-non-reconnu': () => SANS_CARTE,
};

// ---------- La réunion ----------

/** Une entrée par variable, avec l'union de ses modes ; dans l'ordre du relevé, les absentes après les présentes de leur collection. */
export function reunirLesVariables(index: Index, designees: readonly VariableDesignee[]): VariableDesignee[] {
  const { rang, rangDeCollection } = reperesDe(index);
  const parVariable = new Map<string, { variable: VariableDesignee; modes: Set<string> }>();
  for (const variable of designees) {
    const cle = variable.id ?? JSON.stringify([variable.collection, variable.nom]);
    const entree = parVariable.get(cle) ?? { variable, modes: new Set<string>() };
    for (const mode of variable.modes) entree.modes.add(mode);
    parVariable.set(cle, entree);
  }
  const place = ({ id }: VariableDesignee): number => (id === null ? rang.size : rang.get(id) ?? rang.size);
  return [...parVariable.values()]
    .map(({ variable, modes }) => ({ ...variable, modes: modesDansLOrdre(index, variable.collection, modes) }))
    .sort((a, b) => (rangDeCollection.get(a.collection) ?? 0) - (rangDeCollection.get(b.collection) ?? 0) || place(a) - place(b));
}

export const modesDansLOrdre = (index: Index, collection: string, modes: ReadonlySet<string>): string[] =>
  (index.collections.get(collection)?.modes ?? []).flatMap(({ id }) => (modes.has(id) ? [id] : []));

/**
 * La désignation d'une carte : l'union de celles de ses constats. Un constat sans désignation s'efface devant les autres ; deux dossiers
 * différents, sans variable, n'en désignent aucun.
 */
export function designationDesConstats(constats: readonly Constat[], index: Index): Issue {
  const issues = constats.map((constat) => {
    const genre = genreDe(constat);
    return genre === null ? SANS_CARTE : DESIGNATIONS[genre](constat, index);
  });
  const variables = issues.flatMap((issue) => (issue.sorte === 'variables' ? issue.variables : []));
  if (variables.length > 0) return { sorte: 'variables', variables: reunirLesVariables(index, variables) };
  const dossiers = issues.flatMap((issue) => (issue.sorte === 'dossier' ? [issue] : []));
  if (dossiers.length === 0) return issues[0] ?? SANS_CARTE;
  const [premier] = dossiers;
  const lieu = ({ collection, groupe }: typeof premier): string => JSON.stringify([collection, ...groupe]);
  if (dossiers.some((dossier) => lieu(dossier) !== lieu(premier))) return INTROUVABLE;
  return { ...premier, modes: modesDansLOrdre(index, premier.collection, new Set(dossiers.flatMap(({ modes }) => modes))) };
}
