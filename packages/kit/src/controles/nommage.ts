/** Reconnaissance des tokens du composant et comparaison de leurs noms avec ses axes, en structures UCM et libre. */
import { normalizeName, normalizePropValue } from '../format/names.js';
import { estUneDependance, PREFIXES_DE_PIECE_INTERNE, sorteDeLImbrique } from '../referentiel/composition.js';
import { reconnaitreLeChemin, type SegmentReconnu } from '../referentiel/grammaire.js';
import { estLAxeDEtats, formeReconnue, termeLu, termeReconnu } from '../referentiel/reconnaissance.js';
import type { NomANormaliser } from '../referentiel/conventions.js';
import { categorieDuSegment, ecritureDuVariant, segmentDeToken, type RoleDeValeur } from '../referentiel/ecriture-des-mots.js';
import { variableDuThemeReconnue } from '../referentiel/theme.js';
import { termePourCategorie, type Registre, type Terme } from '../referentiel/termes.js';
import {
  FAMILLES_PRIMITIVES, FORMES_DES_CHEMINS, INTERRUPTEURS, NOMS_D_AXES, NOMS_D_AXES_FRANCAIS, NOMS_D_AXES_GENERIQUES, REGISTRE_PALETTES_COMPOSANT, REGISTRE_PROPRIETES_COMPOSANT, REGISTRE_STYLES_COMPOSANT, type RoleDAxe,
} from '../referentiel/architecture.js';
import { REGISTRE_ETATS, REGISTRE_GROUPES, REGISTRE_ROLES, REGISTRE_TAILLES } from '../referentiel/vocabulaire.js';
import { cheminDansLaCollection, collectionParCle, motsDeLaValeur, variableDuCatalogue, type CatalogueDeReference, type MotDeValeur, type MotsDesVariants, type VariableDuCatalogue } from './catalogue.js';
import type { CodeDeConstat } from './codes.js';
import { ecrireLesNoms, type Constat } from './constat.js';
import type { LayerLu, LiaisonLue, ReleveDeComposant } from './releve.js';

export type AxeDuComposant = RoleDAxe;
export type ProprieteDAxe = ReleveDeComposant['proprietes'][number];

/** Les propriétés de variante d'un hôte ou d'un wrapper, avec les valeurs déclarées puis celles que ses variants portent. */
export function proprietesDeVariantsLibres(releve: Pick<ReleveDeComposant, 'proprietes'> & { readonly variants: readonly { readonly valeurs: Readonly<Record<string, string>> }[] }) {
  // Un relevé fabriqué (pièce interne, fixture) peut omettre ses propriétés ou ses variants : sans eux, aucune valeur ne se lit.
  const variants = releve.variants ?? [];
  return (releve.proprietes ?? []).filter((p) => p.type === 'VARIANT').map((p) => ({ nom: p.nom, valeurs: [...new Set([...(p.valeurs ?? []), ...variants.flatMap((v) => v.valeurs[p.nom] ? [v.valeurs[p.nom]] : [])])] }));
}

/** Une pièce que l'hôte pose : le nom de son jeu, sa forme sans préfixe de pièce (`.Cellule` donne `cellule`) et ses propriétés de variante, nommées `<jeu>/<propriété>`. */
export interface PieceDeLHote {
  readonly nom: string;
  readonly forme: string;
  readonly proprietes: readonly { readonly nom: string; readonly valeurs: readonly string[] }[];
}

/** Le nom de la pièce sans préfixe de pièce (`.`, `_`), à la forme reconnue : le segment qui la nomme dans un token. */
export const formeDeLaPiece = (nom: string): string => formeReconnue(PREFIXES_DE_PIECE_INTERNE.some((prefixe) => nom.startsWith(prefixe)) ? nom.slice(1) : nom);

const piecesMemorisees = new WeakMap<object, readonly PieceDeLHote[]>();

/** Les pièces que le relevé lit (ses wrappers), une fois par jeu de pièce ; leurs propriétés se lisent comme celles de l'hôte (`proprietesDeVariantsLibres`). */
export function piecesDeLHote(releve: Pick<ReleveDeComposant, 'wrappers'>): readonly PieceDeLHote[] {
  const connues = piecesMemorisees.get(releve);
  if (connues) return connues;
  const pieces = new Map<string, PieceDeLHote>();
  for (const wrapper of releve.wrappers ?? []) {
    if (pieces.has(wrapper.nom)) continue;
    pieces.set(wrapper.nom, {
      nom: wrapper.nom, forme: formeDeLaPiece(wrapper.nom),
      proprietes: proprietesDeVariantsLibres(wrapper).map((propriete) => ({ nom: `${wrapper.nom}/${propriete.nom}`, valeurs: propriete.valeurs })),
    });
  }
  const lues = [...pieces.values()];
  piecesMemorisees.set(releve, lues);
  return lues;
}

/** Vrai quand la propriété qualifiée (`.Cellule/Selected`) est celle d'une pièce de l'hôte. */
export const estUneProprieteDePiece = (releve: Pick<ReleveDeComposant, 'wrappers'>, nom: string): boolean => piecesDeLHote(releve).some((piece) => nom.startsWith(`${piece.nom}/`));

/** Les propriétés dont un segment de nom peut écrire une valeur : celles de l'hôte, puis celles de ses pièces sous leur nom qualifié. */
export function proprietesDesValeursLibres(releve: ReleveDeComposant) {
  return [...proprietesDeVariantsLibres(releve), ...piecesDeLHote(releve).flatMap((piece) => piece.proprietes)];
}

const vuesMemorisees = new WeakMap<object, { readonly valeurs: Readonly<Record<string, string>> }>();

/**
 * Les valeurs qu'un calque donne aux propriétés qu'un nom de token peut lire (D2) : celles du variant de l'hôte, et, quand le calque est l'instance
 * d'une pièce de l'hôte, celles que cette instance donne à la pièce (`instanceDe.valeurs`), sous `<jeu de la pièce>/<propriété>`. Une valeur de
 * pièce se juge sur l'instance, jamais sur le variant de l'hôte ; une instance sans `instanceDe.valeurs` n'en donne aucune, donc ne se juge pas.
 */
export function variantDuCalque<V extends { readonly valeurs: Readonly<Record<string, string>> }>(
  releve: Pick<ReleveDeComposant, 'wrappers'>, variant: V, layer: Pick<LayerLu, 'instanceDe'> | undefined,
): V | { readonly valeurs: Readonly<Record<string, string>> } {
  const instance = layer?.instanceDe;
  if (!layer || !instance?.valeurs) return variant;
  const piece = (releve.wrappers ?? []).find((wrapper) => wrapper.cle === instance.cle);
  if (!piece) return variant;
  const connue = vuesMemorisees.get(layer);
  if (connue) return connue;
  const vue = { valeurs: { ...variant.valeurs, ...Object.fromEntries(Object.entries(instance.valeurs).map(([nom, valeur]) => [`${piece.nom}/${nom}`, valeur])) } };
  vuesMemorisees.set(layer, vue);
  return vue;
}

/** Vrai quand le token lit une valeur dans une pièce que le calque ne donne pas : sans elle, le calque ne se juge pas sur ce token. */
export function laPieceNEstPasLue(releve: Pick<ReleveDeComposant, 'wrappers'>, token: Pick<TokenDuComposant, 'valeursLibres'>, vue: { readonly valeurs: Readonly<Record<string, string>> }): boolean {
  return (token.valeursLibres ?? []).some(({ proprietes }) => proprietes.every((nom) => vue.valeurs[nom] === undefined) && proprietes.some((nom) => estUneProprieteDePiece(releve, nom)));
}
export interface TokenDuComposant {
  variable: VariableDuCatalogue;
  /** Les segments du nom, sans un premier segment qui redit la collection (`cheminDansLaCollection`). */
  segments: string[];
  lecture: readonly SegmentReconnu[];
  valeursLibres?: readonly { rang: number; proprietes: readonly string[] }[];
  motsLibres?: MotsDesVariants;
}

/** `null` retire les tokens propres de la valeur ; chaque mot déclaré complète sa forme reconnue. */
function formesDeValeurLibre(valeur: string, reponse: MotDeValeur | undefined): string[] {
  return reponse === null ? [] : [...new Set([valeur, ...motsDeLaValeur(reponse)].map(formeReconnue))];
}

export function segmentDeValeurLibre(segment: string, propriete: string, valeur: string, mots?: MotsDesVariants): boolean {
  return formesDeValeurLibre(valeur, mots?.[propriete]?.[valeur]).includes(formeReconnue(segment));
}

/** Une valeur sans token propre ne reçoit aucune proposition et ne sert pas de modèle. */
export function varianteSansTokenLibre(variant: { readonly valeurs: Readonly<Record<string, string>> }, mots?: MotsDesVariants): boolean {
  return Object.entries(variant.valeurs).some(([nom, valeur]) => mots?.[nom]?.[valeur] === null);
}

/** Chaque segment de valeur libre doit correspondre à au moins une des propriétés qu'il désigne. */
export function convientALaVariante(token: TokenDuComposant, variant: { readonly valeurs: Readonly<Record<string, string>> }): boolean {
  if (varianteSansTokenLibre(variant, token.motsLibres)) return false;
  return (token.valeursLibres ?? []).every(({ rang, proprietes }) => proprietes.some((nom) => {
    const valeur = variant.valeurs[nom];
    return valeur !== undefined && segmentDeValeurLibre(token.segments[rang], nom, valeur, token.motsLibres);
  }));
}

/** Les tokens libres du type demandé qui conviennent à la variante, sans lecture UCM ni filtre sur les autres segments. */
export function* candidatsLibresParEtapes(tokens: readonly TokenDuComposant[], type: VariableDuCatalogue['type'], variant: { readonly valeurs: Readonly<Record<string, string>> } | undefined): Generator<void, TokenDuComposant[]> {
  const retenus: TokenDuComposant[] = [];
  let parcourus = 0;
  for (const token of tokens) {
    if (++parcourus % 256 === 0) yield;
    if (token.valeursLibres && token.variable.type === type && variant && convientALaVariante(token, variant)) retenus.push(token);
  }
  return retenus;
}

/** Le nom Figma du token avec ces segments : un premier segment qui redit la collection reste en tête. */
export function nomDuTokenAvec({ variable, segments: lus }: Pick<TokenDuComposant, 'variable' | 'segments'>, segments: readonly string[]): string {
  const ecrits = variable.nom.split('/');
  return [...ecrits.slice(0, ecrits.length - lus.length), ...segments].join('/');
}

/** Remplace les valeurs libres par celles de la variante visée, avec l'écriture d'un token du composant au même rang quand elle existe. */
export function nomLibrePourLaVariante(token: TokenDuComposant, variant: { readonly valeurs: Readonly<Record<string, string>> }, tokens: readonly TokenDuComposant[], propriete?: string): string {
  const segments = [...token.segments];
  for (const { rang, proprietes } of token.valeursLibres ?? []) {
    const nom = proprietes.find((nom) => (propriete === undefined || nom === propriete) && variant.valeurs[nom] !== undefined);
    const valeur = nom === undefined ? undefined : variant.valeurs[nom];
    if (valeur === undefined) continue;
    const mots = motsDeLaValeur(token.motsLibres?.[nom!]?.[valeur]);
    const possibles = tokens.filter((autre) => autre.valeursLibres && autre.variable.collection === token.variable.collection && autre.variable.type === token.variable.type && autre.segments[rang] !== undefined);
    const ecriture = (mots.length ? possibles.find((autre) => mots.some((mot) => segmentDeValeurLibre(autre.segments[rang], nom!, mot))) : undefined)
      ?? possibles.find((autre) => segmentDeValeurLibre(autre.segments[rang], nom!, valeur, token.motsLibres));
    segments[rang] = ecriture?.segments[rang] ?? mots[0] ?? valeur;
  }
  return nomDuTokenAvec(token, segments);
}

/** Un segment du nom ou le nom de collection vaut celui du jeu par `formeReconnue`. */
export function estUnTokenDuComposantLibre(nom: string, collection: string, nomDuJeu: string): boolean {
  const jeu = formeReconnue(nomDuJeu);
  return nom.split('/').some((segment) => formeReconnue(segment) === jeu) || formeReconnue(collection) === jeu;
}

/**
 * La collection que désigne une unité cochée, « Brand » ou « Brand/groupe ». Un nom de collection peut contenir « / » : l'unité « Brand/Dark »
 * désigne d'abord la collection de ce nom, puis le groupe « Dark » de la plus longue collection qui la commence. Seule lecture d'une unité.
 */
export function collectionDeLUnite(unite: string, collections: Iterable<string>): string | undefined {
  let trouvee: string | undefined;
  for (const nom of collections) {
    if (unite === nom) return nom;
    if (unite.startsWith(`${nom}/`) && nom.length > (trouvee?.length ?? -1)) trouvee = nom;
  }
  return trouvee;
}

/**
 * Le choix de collections qui vaut pour ces collections lues : `undefined` quand il est absent, vide, ou qu'aucun nom coché ne désigne une
 * collection lue (collection renommée ou supprimée depuis le choix). La règle 1 vaut alors seule. Seule définition du choix périmé.
 */
export function choixDeCollectionsApplicable(choix: readonly string[] | undefined, collections: Iterable<string>): readonly string[] | undefined {
  if (!choix?.length) return undefined;
  const lues = [...new Set(collections)];
  return choix.some((unite) => collectionDeLUnite(unite, lues) !== undefined) ? choix : undefined;
}

/** Comment une collection se lit pour un jeu : par la règle 1 (`regle`), toutes ses variables sont des tokens du composant (`toutes`), aucune ne l'est (`aucune`). */
export type LectureLibreDeLaCollection = 'regle' | 'toutes' | 'aucune';

/**
 * Le choix du designer (P46, 3.3) change la lecture d'une collection. Sans choix (absent ou vide) : la règle 1 seule. Avec un choix :
 * une collection non cochée est écartée ; une collection cochée garde les variables qui passent la règle 1, et toutes ses variables
 * quand aucune ne la passe (collection nommée autrement que le composant, noms à plat). C'est la seule définition de ce choix.
 */
export function lectureLibreDeLaCollection(collection: string, noms: Iterable<string>, nomDuJeu: string, choix?: readonly string[]): LectureLibreDeLaCollection {
  if (!choix?.length) return 'regle';
  if (!choix.includes(collection)) return 'aucune';
  for (const nom of noms) if (estUnTokenDuComposantLibre(nom, collection, nomDuJeu)) return 'regle';
  return 'toutes';
}

/**
 * Les variables d'une collection qui sont des tokens du composant en structure libre, dans leur ordre, selon le choix éventuel du designer.
 * `collections` nomme les collections lues : sans elles, « Brand/Dark » se lit comme un groupe de « Brand » même si une collection porte ce nom.
 */
export function variablesDuComposantLibre<V extends { readonly nom: string }>(collection: string, variables: readonly V[], nomDuJeu: string, choix?: readonly string[], collections: readonly string[] = [collection]): V[] {
  if (!choix?.length) return variables.filter(({ nom }) => estUnTokenDuComposantLibre(nom, collection, nomDuJeu));
  const retenues = new Set<V>();
  for (const unite of choix) {
    if (collectionDeLUnite(unite, collections) !== collection) continue;
    const groupe = unite === collection ? null : `${unite.slice(collection.length + 1)}/`;
    const membres = groupe === null ? variables : variables.filter(({ nom }) => nom.startsWith(groupe));
    const lecture = lectureLibreDeLaCollection(collection, membres.map(({ nom }) => nom), nomDuJeu, [collection]);
    for (const variable of membres) {
      if (lecture === 'toutes' || estUnTokenDuComposantLibre(variable.nom, collection, nomDuJeu)) retenues.add(variable);
    }
  }
  return variables.filter((variable) => retenues.has(variable));
}

/** La lecture de chaque collection du catalogue pour le jeu ; vide sans choix applicable, où la règle 1 vaut partout. */
function lecturesDesCollectionsLibres(catalogue: CatalogueDeReference, nomDuJeu: string): ReadonlyMap<string, ReadonlySet<VariableDuCatalogue>> {
  const choix = choixDeCollectionsApplicable(catalogue.collectionsDuComposant, catalogue.collections.map(({ nom }) => nom));
  if (!choix) return new Map();
  const noms = catalogue.collections.map(({ nom }) => nom);
  const variables = new Map<string, VariableDuCatalogue[]>();
  for (const variable of catalogue.variables) {
    const liste = variables.get(variable.collection);
    if (liste) liste.push(variable); else variables.set(variable.collection, [variable]);
  }
  return new Map(catalogue.collections.map((collection) => [collection.cle, new Set(variablesDuComposantLibre(collection.nom, variables.get(collection.cle) ?? [], nomDuJeu, choix, noms))] as const));
}

/**
 * La lecture libre d'un nom (P46, P55), seule définition : chaque segment qui vaut une valeur de variant du relevé, mots déclarés compris, à
 * n'importe quel rang, sauf le segment du nom du jeu. La structure libre l'applique à tous ses tokens ; la structure UCM, aux tokens que la
 * grammaire ne lit pas (`sansLeDernier` : leur dernier segment est le rôle, jamais une valeur). La table des valeurs se construit au premier nom.
 * Deux lectures ne valent qu'en structure UCM (P55) : un segment qui nomme une pièce de l'hôte ouvre la lecture des valeurs de cette pièce dans les
 * segments qui le suivent (D2, propriété qualifiée `<jeu de la pièce>/<propriété>`), et dans un nom qui porte deux valeurs d'une même propriété,
 * seule la première se lit (D4) : la seconde est un mot inconnu.
 */
function lecteurDeValeursLibres(releve: ReleveDeComposant, catalogue: CatalogueDeReference, nomDuJeu: string): (segments: readonly string[], sansLeDernier?: boolean) => Pick<TokenDuComposant, 'valeursLibres' | 'motsLibres'> {
  const jeu = formeReconnue(nomDuJeu);
  const mots = catalogue.motsDesVariants;
  const ucm = catalogue.architecture !== 'libre';
  const tableDe = (proprietes: readonly { readonly nom: string; readonly valeurs: readonly string[] }[]): Map<string, Set<string>> => {
    const valeurs = new Map<string, Set<string>>();
    for (const propriete of proprietes) {
      for (const valeur of propriete.valeurs) {
        for (const forme of formesDeValeurLibre(valeur, mots?.[propriete.nom]?.[valeur])) {
          const noms = valeurs.get(forme) ?? new Set<string>();
          noms.add(propriete.nom);
          valeurs.set(forme, noms);
        }
      }
    }
    return valeurs;
  };
  let valeurs: Map<string, Set<string>> | undefined;
  const tableDesValeurs = (): Map<string, Set<string>> => (valeurs ??= tableDe(proprietesDeVariantsLibres(releve)));
  const tablesDesPieces = new Map<PieceDeLHote, Map<string, Set<string>>>();
  const tableDeLaPiece = (piece: PieceDeLHote): Map<string, Set<string>> => {
    let table = tablesDesPieces.get(piece);
    if (!table) tablesDesPieces.set(piece, table = tableDe(piece.proprietes));
    return table;
  };
  const pieces = ucm ? piecesDeLHote(releve) : [];
  return (segments, sansLeDernier = false) => {
    const prises = new Set<string>();
    const ouvertes: PieceDeLHote[] = [];
    const valeursLibres: { rang: number; proprietes: readonly string[] }[] = [];
    segments.forEach((segment, rang) => {
      const forme = formeReconnue(segment);
      if (!(sansLeDernier && rang === segments.length - 1) && forme !== jeu) {
        const lues = [...(tableDesValeurs().get(forme) ?? []), ...ouvertes.flatMap((piece) => [...(tableDeLaPiece(piece).get(forme) ?? [])])];
        const proprietes = ucm ? lues.filter((nom) => !prises.has(nom)) : lues;
        if (proprietes.length > 0) {
          valeursLibres.push({ rang, proprietes });
          for (const nom of proprietes) prises.add(nom);
        }
      }
      const piece = pieces.find((autre) => autre.forme === forme);
      if (piece && !ouvertes.includes(piece)) ouvertes.push(piece);
    });
    return { valeursLibres, ...(mots ? { motsLibres: mots } : {}) };
  };
}

function* tokensLibresParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference, nomDuJeu: string, types?: readonly VariableDuCatalogue['type'][]): Generator<void, TokenDuComposant[]> {
  const lectures = lecturesDesCollectionsLibres(catalogue, nomDuJeu);
  const lireLesValeurs = lecteurDeValeursLibres(releve, catalogue, nomDuJeu);
  const tokens: TokenDuComposant[] = [];
  let parcourues = 0;
  for (const variable of catalogue.variables) {
    if (++parcourues % 256 === 0) yield;
    if (types && !types.includes(variable.type)) continue;
    const segments = variable.nom.split('/');
    if (lectures.size > 0 ? !lectures.get(variable.collection)?.has(variable) : !estUnTokenDuComposantLibre(variable.nom, collectionParCle(catalogue, variable.collection)?.nom ?? '', nomDuJeu)) continue;
    tokens.push({ variable, segments, lecture: [], ...lireLesValeurs(segments) });
    yield;
  }
  return tokens;
}

/**
 * Les segments d'un token lu librement en structure UCM qui ne désignent aucune valeur de variante (P55, D3 à D5) : ni le premier ni le dernier, ni
 * le nom du jeu, ni un segment de famille de tokens, ni le nom d'une pièce de l'hôte, ni une valeur lue (`valeursLibres` : hôte ou pièce, mots
 * déclarés compris), ni un mot que le designer a déclaré décoratif. Le nom d'une propriété n'est pas une valeur, et la seconde valeur d'une
 * même propriété dans le nom n'est pas lue (`lecteurDeValeursLibres`) : l'une et l'autre restent des mots inconnus. Un token que la grammaire lit,
 * et tout token de la structure libre, n'en ont aucun.
 */
export function motsInconnusDuToken(releve: ReleveDeComposant, catalogue: CatalogueDeReference, token: TokenDuComposant): { rang: number; mot: string }[] {
  if (catalogue.architecture === 'libre' || token.valeursLibres === undefined) return [];
  const jeu = formeReconnue(releve.jeu.nom);
  const lus = new Set(token.valeursLibres.map(({ rang }) => rang));
  const decoratifs = new Set((catalogue.motsDecoratifs ?? []).map(formeReconnue));
  const pieces = piecesDeLHote(releve);
  // Le mot placé juste avant le segment `Color` ou `Size` nomme un élément du composant (`Info/Divider/Size/height`), comme la position `element`
  // de la grammaire. Il n'est pas un mot inconnu.
  const famille = token.segments.findIndex((mot, rang) => rang > 0 && (estLaFamilleCouleur(mot) || estLaFamilleTaille(mot)));
  const inconnus: { rang: number; mot: string }[] = [];
  token.segments.forEach((mot, rang) => {
    if (rang === 0 || rang === token.segments.length - 1 || rang === famille - 1 || lus.has(rang)) return;
    const forme = formeReconnue(mot);
    if (forme === jeu || decoratifs.has(forme) || estLaFamilleCouleur(mot) || estLaFamilleTaille(mot) || pieces.some((piece) => piece.forme === forme)) return;
    inconnus.push({ rang, mot });
  });
  return inconnus;
}

/** Les listes de Configuration reprennent la reconnaissance libre, sans attribuer un mot au designer. */
export function variantesLibresAConfigurer(releve: ReleveDeComposant, collections: readonly { readonly nom: string; readonly variables: readonly { readonly nom: string }[] }[], choix?: readonly string[], mots?: MotsDesVariants) {
  const noms = collections.map(({ nom }) => nom);
  const applicable = choixDeCollectionsApplicable(choix, noms);
  const tokens = collections.flatMap((c) => variablesDuComposantLibre(c.nom, c.variables, releve.jeu.nom, applicable, noms)).map(({ nom }) => nom.split('/'));
  const proprietes = proprietesDeVariantsLibres(releve);
  const reconnu = (segment: string) => proprietes.some((p) => p.valeurs.some((v) => segmentDeValeurLibre(segment, p.nom, v, mots)));
  return proprietes.map((p) => {
    const rangs = new Set<number>();
    for (const segments of tokens) segments.forEach((s, rang) => { if (p.valeurs.some((v) => segmentDeValeurLibre(s, p.nom, v))) rangs.add(rang); });
    if (rangs.size === 0) {
      // Deux frères ne diffèrent que par ce segment : un préfixe partagé ou une feuille constante ne devient pas un choix.
      for (const segments of tokens) segments.forEach((s, rang) => {
        if (!reconnu(s) && tokens.some((autre) => autre.length === segments.length && autre[rang] !== s && autre.every((a, i) => i === rang || a === segments[i]))) rangs.add(rang);
      });
    }
    return { nom: p.nom, valeurs: p.valeurs.map((valeur) => {
      const memeNom = tokens.some((segments) => segments.some((s) => segmentDeValeurLibre(s, p.nom, valeur)));
      const pris = new Set(proprietes.flatMap((autre) => autre.valeurs.flatMap((v) => autre.nom === p.nom && v === valeur ? [] : formesDeValeurLibre(v, mots?.[autre.nom]?.[v]))));
      const candidats = memeNom ? [] : [...new Set(tokens.flatMap((segments) => segments.filter((s, rang) => rangs.has(rang) && !pris.has(formeReconnue(s)) && !proprietes.some((autre) => autre.valeurs.some((v) => segmentDeValeurLibre(s, autre.nom, v))))))];
      return { nom: valeur, memeNom, mots: candidats };
    }) };
  });
}

const ROLE_PAR_NOM = new Map((Object.entries(NOMS_D_AXES) as [Exclude<AxeDuComposant, 'etat'>, readonly string[]][])
  .flatMap(([role, noms]) => noms.map((nom) => [nom, role] as const)));

function anglaisDuNomFrancais(forme: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(NOMS_D_AXES_FRANCAIS, forme) ? NOMS_D_AXES_FRANCAIS[forme] : undefined;
}

/** Le rôle que le nom seul donne : un nom explicite de `NOMS_D_AXES`, ou l'axe d'états ; `undefined` pour un nom générique, un nom inconnu et un interrupteur. Un nom français a le rôle de son équivalent anglais. */
function roleDuNom(nom: string): AxeDuComposant | undefined {
  if (estLAxeDEtats(nom)) return 'etat';
  const forme = formeReconnue(nom);
  const anglais = anglaisDuNomFrancais(forme);
  return ROLE_PAR_NOM.get(anglais ? formeReconnue(anglais) : forme);
}

const estGenerique = (nom: string): boolean => NOMS_D_AXES_GENERIQUES.includes(formeReconnue(nom));

/** Le registre dont les termes nomment les valeurs d'un axe de palette, de taille ou d'états (formes tolérées comprises). */
const REGISTRES_DES_ROLES: readonly (readonly [AxeDuComposant, Registre])[] = [
  ['taille', REGISTRE_TAILLES], ['palette', REGISTRE_PALETTES_COMPOSANT], ['etat', REGISTRE_ETATS],
];

/** Le rôle que des valeurs donnent quand toutes appartiennent à un seul registre ; `undefined` sans valeur, ou pour des valeurs mêlées. */
function roleDesValeurs(valeurs: readonly string[]): AxeDuComposant | undefined {
  if (!valeurs.length) return undefined;
  const roles = REGISTRES_DES_ROLES.filter(([, registre]) => valeurs.every((valeur) => termeReconnu(registre, valeur)));
  return roles.length === 1 ? roles[0][0] : undefined;
}

/** Le rôle que les valeurs réclament pour une propriété sans nom explicite : `undefined` pour un interrupteur, sans valeur ou avec des valeurs mêlées. */
function roleReclameParLesValeurs(nom: string, valeurs: readonly string[] | undefined): AxeDuComposant | undefined {
  return estUnInterrupteur(nom) || !valeurs ? undefined : roleDesValeurs(valeurs);
}

/** Le rôle de repli d'une propriété que ni son nom, ni ses valeurs, ni la position des tokens ne placent : le style pour un nom générique. */
function roleDeRepli(nom: string): AxeDuComposant | undefined {
  return !estUnInterrupteur(nom) && estGenerique(nom) ? 'style' : undefined;
}

/**
 * Le rôle d'une propriété de variant ; `undefined` pour un nom qui ne pilote aucun segment, interrupteur compris.
 * Un nom explicite décide. Un nom générique (`Type`, `Kind`) ou inconnu prend, quand les valeurs sont données, le rôle que toutes
 * leurs valeurs ont dans un seul registre. Sans valeur ou avec des valeurs mêlées, un nom générique garde le style (D9).
 * La position des tokens (`axesDuReleve` avec un catalogue) et les autres propriétés n'entrent que dans `lireLesAxes`, qui lit le même
 * nom, les mêmes valeurs et le même repli par les trois fonctions ci-dessus.
 */
export function axeDePropriete(nom: string, valeurs?: readonly string[]): AxeDuComposant | undefined {
  return roleDuNom(nom) ?? roleReclameParLesValeurs(nom, valeurs) ?? roleDeRepli(nom);
}

/** L'équivalent anglais d'un nom d'axe français, à la casse de son initiale (`Couleur` donne `Color`) ; `undefined` pour tout autre nom. */
export function nomDAxeEnAnglais(nom: string): string | undefined {
  const anglais = anglaisDuNomFrancais(formeReconnue(nom));
  if (!anglais) return undefined;
  return /^\p{Ll}/u.test(nom) ? anglais.charAt(0).toLowerCase() + anglais.slice(1) : anglais;
}

/** Vrai pour un interrupteur oui ou non (`Destructive`, `High contrast`) : il garde son nom et ne pilote aucun segment de token. */
export function estUnInterrupteur(nom: string): boolean {
  return INTERRUPTEURS.includes(formeReconnue(nom));
}

type AxesDuReleve = Partial<Record<AxeDuComposant, ProprieteDAxe>>;

/** Ce que la lecture des propriétés donne : un axe par rôle, et le rôle de chaque propriété de variant (`undefined` : aucun segment). */
interface AxesLus {
  readonly axes: AxesDuReleve;
  readonly roles: ReadonlyMap<ProprieteDAxe, AxeDuComposant | undefined>;
}

/** Le catalogue et le relevé que la position des tokens interroge ; un wrapper n'en a pas. Le nom du jeu ne se lit que si la position sert. */
interface ContexteDesAxes {
  readonly catalogue: CatalogueDeReference;
  readonly releve: ReleveDeComposant;
}

/**
 * Les deux mémoires ci-dessous partagent un résultat entre les contrôles, les corrections et la propagation d'une même
 * analyse. Leur clé est un tableau du relevé ou du catalogue, qu'une analyse ne modifie pas : un relevé copié par
 * `{ ...releve }` garde le même tableau `proprietes` et retrouve donc l'entrée. Un tableau remplacé ou dont la longueur
 * change écarte l'entrée. Les résultats rendus sont gelés, parce que tous les lecteurs les partagent. Les axes lus sans catalogue
 * (un wrapper, ou un appel sans catalogue) et ceux lus avec un catalogue ne partagent pas leur mémoire : la position des tokens
 * peut changer un rôle. Un tableau `proprietes` appartient à un seul jeu.
 */
type EntreeDesAxes = { longueur: number; lus: AxesLus };
const axesMemorises = new WeakMap<ReleveDeComposant['proprietes'], EntreeDesAxes>();

export function axesDuReleve(releve: ReleveDeComposant, catalogue?: CatalogueDeReference): AxesDuReleve {
  return epuiser(axesDuReleveParEtapes(releve, catalogue));
}

/** Le rôle de chaque propriété de variant du relevé, tel que `axesDuReleve` le lit. */
export function rolesDesProprietes(releve: ReleveDeComposant, catalogue?: CatalogueDeReference): ReadonlyMap<ProprieteDAxe, AxeDuComposant | undefined> {
  return epuiser(lireLesAxesDuReleveParEtapes(releve, catalogue)).roles;
}

/** Les axes d'un tableau de propriétés qui n'a pas de jeu : celui d'un wrapper de dimensions. */
export function axesDesProprietes(proprietes: ReleveDeComposant['proprietes']): AxesDuReleve {
  return epuiser(lireLesAxes(proprietes)).axes;
}

export function* axesDuReleveParEtapes(releve: ReleveDeComposant, catalogue?: CatalogueDeReference): Generator<void, AxesDuReleve> {
  return (yield* lireLesAxesDuReleveParEtapes(releve, catalogue)).axes;
}

function lireLesAxesDuReleveParEtapes(releve: ReleveDeComposant, catalogue?: CatalogueDeReference): Generator<void, AxesLus> {
  return lireLesAxes(releve.proprietes, catalogue ? { catalogue, releve } : undefined);
}

/** Les segments d'un token comme la grammaire les lit : les familles `colors` et `sizes` reprennent le nom du registre. */
function segmentsPourLaGrammaire(segments: readonly string[]): string[] {
  const pourLaGrammaire = [...segments];
  if (segments.length > 1 && estLaFamilleCouleur(segments[1])) pourLaGrammaire[1] = 'color';
  else if (segments.length > 1 && estLaFamilleTaille(segments[1])) {
    pourLaGrammaire[1] = 'size';
    if (estLaProprieteArrondi(segments[segments.length - 1])) pourLaGrammaire[segments.length - 1] = 'radius';
  }
  return pourLaGrammaire;
}

/**
 * La propriété d'un token comme la grammaire la lit sans la lecture du composant : son dernier segment, sous la forme que
 * `segmentsPourLaGrammaire` lui donne (`border-radius` sous la famille `Size` donne `radius`). Le mode Tokens et l'analyse partagent ainsi
 * une reconnaissance de la propriété explicite.
 */
export function proprieteDuNom(nom: string): string {
  const segments = nom.split('/');
  return (segments.length > 2 ? segmentsPourLaGrammaire(segments) : segments).at(-1) ?? '';
}

/**
 * Le token est une longueur du composant, de la forme `Composant/Size/<cran>`. Avec sa lecture, son dernier segment est une taille. Sans elle (mode
 * Tokens, chargement des valeurs), la grammaire lit le nom seul : un suffixe qu'aucun registre ne reconnaît (`dense`) n'en fait pas une taille.
 * Un terme de propriété à la place du cran (`Size/radius`) donne la forme de la propriété : une propriété explicite garde la priorité.
 */
export function estUneTailleDuComposant(nom: string, lecture?: readonly SegmentReconnu[]): boolean {
  if (lecture?.length) return lecture.at(-1)?.role === 'taille' && lecture.length === 3;
  const lu = reconnaitreLeChemin('components', segmentsPourLaGrammaire(nom.split('/')), { themes: 'chemin' });
  return lu.conforme && lu.forme === 'components:size-du-composant';
}

/**
 * Le rôle que la position des tokens donne à des valeurs : celui, parmi les rôles libres, où la grammaire lit chacune de ces valeurs
 * dans au moins un token du jeu. `undefined` quand une valeur n'est écrite nulle part, ou que plusieurs rôles conviennent.
 * Une valeur compte entre le deuxième segment et le dernier : le dernier segment est un rôle de couleur ou une propriété. Il compte aussi
 * quand la grammaire y lit une taille (`Composant/Size/<cran>`), et pour le rôle taille seul.
 */
function roleDeLaPosition(valeurs: readonly string[], contexte: ContexteDesAxes, pris: ReadonlyMap<AxeDuComposant, readonly string[]>): AxeDuComposant | undefined {
  const { catalogue, releve } = contexte;
  const nomDuJeu = releve.jeu.nom;
  const tokens = catalogue.variables
    .filter((variable) => collectionParCle(catalogue, variable.collection)?.role === 'components')
    .map((variable) => cheminDansLaCollection(variable, catalogue))
    .filter((segments) => estDuComposant(segments.join('/'), nomDuJeu));
  // Les axes déjà lus ancrent la lecture : une valeur qu'ils reconnaissent ne se lit pas à la place de celle qu'on cherche.
  const axesPris = Object.fromEntries([...pris].map(([role, valeursPrises]) => [role, valeursPrises.flatMap((valeur) => [valeur, segmentDeToken(valeur, undefined)])]));
  const ecrites = valeurs.flatMap((valeur) => [valeur, segmentDeToken(valeur, undefined)]);
  let libres = (['palette', 'style', 'taille', 'etat'] as const).filter((role) => !pris.has(role));
  for (const valeur of valeurs) {
    const formes = new Set([formeReconnue(valeur), formeReconnue(segmentDeToken(valeur, undefined))]);
    const pourLaValeur = libres.filter((role) => tokens.some((segments) => {
      const grammaire = segmentsPourLaGrammaire(segments);
      return segments.some((segment, rang) => {
        // Le dernier segment ne désigne que la taille : la grammaire n'y lit sinon qu'un rôle de couleur ou une propriété.
        if (rang < 2 || (rang >= segments.length - 1 && role !== 'taille') || !formes.has(formeReconnue(segment))) return false;
        const lu = reconnaitreLeChemin('components', grammaire, { themes: 'chemin', axes: { ...axesPris, [role]: ecrites } });
        if (lu.conforme) return lu.segments[rang].role === role;
        return lu.raison === 'ambigu' && lu.lectures.every((lecture) => lecture.segments[rang]?.role === role);
      });
    }));
    libres = pourLaValeur;
    if (!libres.length) return undefined;
  }
  return libres.length === 1 ? libres[0] : undefined;
}

/**
 * Le rôle que la grammaire donne, dans les tokens du composant, à toutes les valeurs d'une propriété de variant, quand ce rôle n'est pas
 * celui que la propriété a (C84) ; `undefined` sans rôle, sans valeur, ou quand la position donne le rôle de la propriété. C'est la
 * lecture de `roleDeLaPosition`, avec pour rôles pris ceux des autres propriétés : le rôle de celle-ci reste candidat.
 */
export function roleDesTokensPourLesValeurs(releve: ReleveDeComposant, catalogue: CatalogueDeReference, propriete: ProprieteDAxe): AxeDuComposant | undefined {
  const roles = rolesDesProprietes(releve, catalogue);
  const propre = roles.get(propriete);
  const valeurs = propriete.valeurs ?? [];
  if (!propre || !valeurs.length) return undefined;
  const pris = new Map<AxeDuComposant, readonly string[]>();
  for (const [autre, role] of roles) {
    if (autre === propriete || !role) continue;
    pris.set(role, [...(pris.get(role) ?? []), ...(autre.valeurs ?? [])]);
  }
  const role = roleDeLaPosition(valeurs, { catalogue, releve }, pris);
  return role && role !== propre ? role : undefined;
}

/** Cède entre les propriétés et ne range le résultat qu'une fois le calcul fini. */
function* lireLesAxes(proprietes: ReleveDeComposant['proprietes'], contexte?: ContexteDesAxes): Generator<void, AxesLus> {
  const memoire = contexte ? memoireDuCatalogue(contexte.catalogue).axes : axesMemorises;
  const connus = memoire.get(proprietes);
  if (connus && connus.longueur === proprietes.length) return connus.lus;
  const variants: ProprieteDAxe[] = [];
  for (const propriete of proprietes) if (propriete.type === 'VARIANT') variants.push(propriete);
  const roles = new Map<ProprieteDAxe, AxeDuComposant | undefined>();
  const pris = new Map<AxeDuComposant, readonly string[]>();
  const prendre = (propriete: ProprieteDAxe, role: AxeDuComposant): void => {
    roles.set(propriete, role);
    pris.set(role, [...(pris.get(role) ?? []), ...(propriete.valeurs ?? [])]);
  };
  // Un nom explicite décide d'abord, et son rôle ne se donne pas une seconde fois à un nom générique ou inconnu (D9).
  for (const propriete of variants) {
    yield;
    const role = roleDuNom(propriete.nom);
    if (role) prendre(propriete, role);
  }
  // Le résultat ne dépend pas de l'ordre des propriétés. Chaque lecture ci-dessous se fait sur les rôles déjà pris, jamais sur ceux que
  // les propriétés voisines de la même passe viennent de prendre ; deux propriétés qui prétendent au même rôle ne le prennent pas, sauf si
  // la position des tokens en désigne une seule.
  const restantes = variants.filter((propriete) => !roles.has(propriete));
  const parLesValeurs = new Map<AxeDuComposant, ProprieteDAxe[]>();
  for (const propriete of restantes) {
    yield;
    const role = roleReclameParLesValeurs(propriete.nom, propriete.valeurs);
    if (role && !pris.has(role)) parLesValeurs.set(role, [...(parLesValeurs.get(role) ?? []), propriete]);
  }
  const gagnantes = new Map<ProprieteDAxe, AxeDuComposant>();
  for (const [role, pretendantes] of parLesValeurs) {
    yield;
    if (pretendantes.length === 1) { gagnantes.set(pretendantes[0], role); continue; }
    if (!contexte) continue;
    const designees = pretendantes.filter((propriete) => roleDeLaPosition(propriete.valeurs ?? [], contexte, pris) === role);
    if (designees.length === 1) gagnantes.set(designees[0], role);
  }
  for (const [propriete, role] of gagnantes) prendre(propriete, role);
  // Les autres suivent leur repli : la position des tokens, puis le style d'un nom générique. Deux propriétés que la position place au même
  // rôle ne le prennent ni l'une ni l'autre.
  const parLaPosition = new Map<ProprieteDAxe, AxeDuComposant>();
  const placees = new Map<AxeDuComposant, number>();
  const sansRole = restantes.filter((propriete) => !gagnantes.has(propriete));
  for (const propriete of sansRole) {
    if (estUnInterrupteur(propriete.nom)) continue;
    const valeurs = propriete.valeurs ?? [];
    if (!contexte || !valeurs.length) continue;
    const role = roleDeLaPosition(valeurs, contexte, pris);
    yield;
    if (!role) continue;
    parLaPosition.set(propriete, role);
    placees.set(role, (placees.get(role) ?? 0) + 1);
  }
  for (const propriete of sansRole) {
    const placee = parLaPosition.get(propriete);
    const role = placee && placees.get(placee) === 1 ? placee : roleDeRepli(propriete.nom);
    if (role) prendre(propriete, role);
    else roles.set(propriete, undefined);
  }
  const axes: AxesDuReleve = {};
  for (const propriete of variants) {
    const axe = roles.get(propriete);
    if (axe && !axes[axe]) axes[axe] = propriete;
  }
  Object.freeze(axes);
  const lus = { axes, roles };
  memoire.set(proprietes, { longueur: proprietes.length, lus });
  return lus;
}

function epuiser<T>(calcul: Generator<void, T>): T {
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

interface TokensMemorises {
  readonly architecture: CatalogueDeReference['architecture'];
  readonly variables: CatalogueDeReference['variables'];
  readonly nombreDeVariables: number;
  readonly collections: CatalogueDeReference['collections'];
  readonly nombreDeCollections: number;
  /** Par tableau `proprietes`, puis par nom du jeu. */
  readonly parProprietes: WeakMap<ReleveDeComposant['proprietes'], { longueur: number; parNom: Map<string, TokenDuComposant[]> }>;
  /** Les axes lus avec ce catalogue, par tableau `proprietes`. */
  readonly axes: WeakMap<ReleveDeComposant['proprietes'], EntreeDesAxes>;
}

const tokensMemorises = new WeakMap<CatalogueDeReference, TokensMemorises>();

/** La mémoire d'un catalogue ; elle est remplacée quand ses variables ou ses collections ont changé. */
function memoireDuCatalogue(catalogue: CatalogueDeReference): TokensMemorises {
  const { variables, collections } = catalogue;
  let memoire = tokensMemorises.get(catalogue);
  if (!memoire || memoire.architecture !== catalogue.architecture || memoire.variables !== variables || memoire.nombreDeVariables !== variables.length
    || memoire.collections !== collections || memoire.nombreDeCollections !== collections.length) {
    memoire = { architecture: catalogue.architecture, variables, nombreDeVariables: variables.length, collections, nombreDeCollections: collections.length, parProprietes: new WeakMap(), axes: new WeakMap() };
    tokensMemorises.set(catalogue, memoire);
  }
  return memoire;
}

/** Les résultats complets du couple relevé et catalogue ; une entrée périmée est remplacée. */
function resultatsMemorises(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Map<string, TokenDuComposant[]> {
  const memoire = memoireDuCatalogue(catalogue);
  let parJeu = memoire.parProprietes.get(releve.proprietes);
  if (!parJeu || parJeu.longueur !== releve.proprietes.length) {
    parJeu = { longueur: releve.proprietes.length, parNom: new Map() };
    memoire.parProprietes.set(releve.proprietes, parJeu);
  }
  return parJeu.parNom;
}

/**
 * `types` écarte une variable dont le type n'est pas listé avant tout calcul sur son nom. Le résultat est alors un sous-ensemble de
 * l'appel sans filtre, dans le même ordre ; il n'entre pas dans la mémoire, qui ne garde que des résultats complets.
 */
export function tokensDuComposant(releve: ReleveDeComposant, catalogue: CatalogueDeReference, options: { readonly types?: readonly VariableDuCatalogue['type'][] } = {}): TokenDuComposant[] {
  if (options.types) return figer(epuiser(calculerLesTokensParEtapes(releve, catalogue, releve.jeu.nom, options.types)));
  return epuiser(tokensDuComposantParEtapes(releve, catalogue));
}

/**
 * Rend le résultat mémorisé s'il existe. Sinon le calcul cède par variable retenue et toutes les 256 variables parcourues ;
 * le résultat n'entre dans la mémoire qu'à la fin, donc une annulation n'y laisse aucune entrée.
 */
export function* tokensDuComposantParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, TokenDuComposant[]> {
  const nomDuJeu = releve.jeu.nom;
  // La structure UCM ne lit les valeurs de variant que dans les noms que la grammaire ne lit pas : sa clé ne parcourt pas les variants, que la voie coopérative lit par étapes.
  const cle = catalogue.architecture === 'libre'
    ? JSON.stringify([nomDuJeu, releve.variants.map(({ valeurs }) => valeurs), catalogue.collectionsDuComposant ?? null, catalogue.motsDesVariants ?? null])
    : JSON.stringify([nomDuJeu, catalogue.motsDesVariants ?? null]);
  const connus = resultatsMemorises(releve, catalogue).get(cle);
  if (connus) return connus;
  const tokens = figer(yield* calculerLesTokensParEtapes(releve, catalogue, nomDuJeu));
  resultatsMemorises(releve, catalogue).set(cle, tokens);
  return tokens;
}

function figer(tokens: TokenDuComposant[]): TokenDuComposant[] {
  for (const token of tokens) Object.freeze(token.segments);
  return Object.freeze(tokens) as TokenDuComposant[];
}

/**
 * Un passage sur les variables du catalogue : ce qui ne dépend pas d'une variable se calcule avant la boucle, et le
 * découpage du nom, la copie pour la grammaire et la lecture ne concernent que les variables retenues.
 */
function* calculerLesTokensParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference, nomDuJeu: string, types?: readonly VariableDuCatalogue['type'][]): Generator<void, TokenDuComposant[]> {
  const libre = catalogue.architecture === 'libre';
  if (libre) return yield* tokensLibresParEtapes(releve, catalogue, nomDuJeu, types);
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  // Un token écrit une valeur de variant par son segment (`Small` donne `sm`, `1.5` donne `1-5`) : la grammaire accepte les deux écritures.
  const valeursDAxes = Object.fromEntries((Object.entries(axes) as [AxeDuComposant, ProprieteDAxe][]).map(([axe, propriete]) => [
    axe, (propriete.valeurs ?? []).flatMap((valeur) => [valeur, segmentDeToken(valeur, roleDeValeur(axe))]),
  ]));
  const reclameParLAxe = (role: string, segment: string): boolean => (valeursDAxes[role] ?? []).some((valeur) => formeReconnue(valeur) === formeReconnue(segment));
  const lireLesValeurs = lecteurDeValeursLibres(releve, catalogue, nomDuJeu);
  const tokens: TokenDuComposant[] = [];
  let parcourues = 0;
  for (const variable of catalogue.variables) {
    parcourues += 1;
    if (parcourues % 256 === 0) yield;
    if (types && !types.includes(variable.type)) continue;
    if (collectionParCle(catalogue, variable.collection)?.role !== 'components') continue;
    const segments = cheminDansLaCollection(variable, catalogue);
    if (!estDuComposant(segments.join('/'), nomDuJeu)) continue;
    yield;
    const pourLaGrammaire = segmentsPourLaGrammaire(segments);
    const lire = (axesSupplementaires: Record<string, readonly string[]> = {}) => reconnaitreLeChemin('components', pourLaGrammaire, {
      themes: 'chemin',
      axes: { ...valeursDAxes, ...axesSupplementaires },
    });
    let reconnu = lire();
    // Le nom de l'axe décide (Q-F5-2) : une valeur de l'axe est lue à la position de cet axe avant tout terme d'un autre registre.
    if (!reconnu.conforme && reconnu.raison === 'ambigu') {
      const reclames = reconnu.lectures.map((lecture) => lecture.segments.filter((lu) => reclameParLAxe(lu.role, lu.segment)).length);
      const meilleur = Math.max(...reclames);
      const retenues = reconnu.lectures.filter((_, rang) => reclames[rang] === meilleur);
      if (retenues.length === 1) reconnu = { conforme: true, forme: retenues[0].forme, segments: retenues[0].segments };
    }
    if (!reconnu.conforme && axes.style) {
      for (const segment of segments.slice(2)) {
        reconnu = lire({ style: [...(axes.style.valeurs ?? []), segment] });
        if (reconnu.conforme) break;
      }
    }
    // D1 : un nom que la grammaire ne lit pas et qui finit par un rôle se lit comme en structure libre ; le rôle n'est jamais une valeur.
    // Après un segment de famille de tokens, un dernier segment qui vaut une valeur de variant n'est pas un rôle : le nom reste illisible.
    const fin = reconnu.conforme ? undefined : termeFinalReconnu(variable, segments);
    const libre = fin === 'terme' || (fin === 'famille' && !lireLesValeurs(segments.slice(-1)).valeursLibres?.length);
    tokens.push(reconnu.conforme ? { variable, segments, lecture: reconnu.segments }
      : { variable, segments, lecture: [], ...(libre ? lireLesValeurs(segments, true) : {}) });
  }
  return tokens;
}

/** Les dossiers d'une variable sont de catégorie `groupes`, son dernier segment `variables` : la lecture de Nomenclature. */
/** Un nom de variable : ses dossiers sont des groupes, son dernier segment garde la catégorie de la variable. */
const categoriesDesSegments = (segments: readonly string[]): ('groupes' | null)[] => segments.map((_, rang) => (rang < segments.length - 1 ? 'groupes' : null));

function nomDeVariable(variable: VariableDuCatalogue, segments: readonly string[]): NomANormaliser {
  return {
    id: variable.cle, categorie: 'variables', portee: variable.collection, nom: variable.nom,
    categoriesDesSegments: categoriesDesSegments(segments),
  };
}

/** Le mot de dossier prend la majuscule initiale quand les autres dossiers du nom l'ont tous ; le registre ne porte pas la casse du fichier. */
function ecritureAttendue(attendu: string, segments: readonly string[], rang: number, categorie: string): string {
  if (categorie !== 'groupes') return attendu;
  const autres = segments.slice(0, -1).filter((_, i) => i !== rang);
  return autres.length && autres.every((autre) => /^\p{Lu}/u.test(autre)) ? attendu.charAt(0).toUpperCase() + attendu.slice(1) : attendu;
}

/**
 * Le terme validé d'un segment de nom de variable à sa position : un dossier l'écrit par l'écriture de sa catégorie (`Display/Large/font-size`,
 * `Size/Large/radius`), le dernier segment par son identifiant (`radius/lg`), à la casse des autres dossiers. C32 et C94 le lisent ici.
 */
export function termeValideALaPosition(terme: Terme, segments: readonly string[], rang: number): string {
  const categorie = categorieDuSegment({ id: '', categorie: 'variables', portee: '', nom: segments.join('/'), categoriesDesSegments: categoriesDesSegments(segments) }, rang);
  return ecritureAttendue(termePourCategorie(terme, categorie).id, segments, rang, categorie);
}

const registresDuComposant = new Map(FORMES_DES_CHEMINS.components.flatMap((forme) => forme.positions.map(({ registre }) => [registre.id, registre] as const)));

/** Les formes tolérées lues dans leur registre, avec le nom proposé à la casse des dossiers du fichier. Les écritures seulement lues (`base`) restent intactes. */
export function formesARemplacerDuToken(token: TokenDuComposant): { segment: string; terme: string; nomPropose: string }[] {
  return token.lecture.flatMap((lu, rang) => {
    const registre = registresDuComposant.get(lu.registre);
    if (!registre || !lu.terme) return [];
    const segment = token.segments[rang];
    if (formeReconnue(segment) === formeReconnue(lu.terme)) return [];
    // La lecture normalise déjà les familles (`Colors`) et l'arrondi (`border-radius`) avant la grammaire.
    const terme = termeReconnu(registre, segment) ?? (formeReconnue(segment) !== formeReconnue(lu.segment) ? termeReconnu(registre, lu.segment) : undefined);
    if (!terme || terme.id !== lu.terme) return [];
    const attendu = termeValideALaPosition(terme, token.segments, rang);
    if (formeReconnue(segment) === formeReconnue(attendu)) return [];
    const nom = [...token.segments];
    nom[rang] = attendu;
    return [{ segment, terme: lu.terme, nomPropose: nomDuTokenAvec(token, nom) }];
  });
}

export function segmentDAxe(token: TokenDuComposant, axe: AxeDuComposant, axes?: AxesDuReleve): string | undefined {
  const rang = rangDuSegmentDAxe(token, axe, axes);
  return rang < 0 ? undefined : token.segments[rang];
}

/**
 * Le rang du segment d'axe du token, ou -1 : celui que la grammaire lit. Avec les axes du jeu, un token lu librement donne aussi le rang
 * de sa valeur de la propriété que l'axe porte, quand son nom n'en écrit qu'une seule. Les contrôles des liaisons (C15, C21) et leurs
 * corrections passent les axes ; les contrôles du nommage lisent seulement la grammaire.
 */
export function rangDuSegmentDAxe(token: TokenDuComposant, axe: AxeDuComposant, axes?: AxesDuReleve): number {
  const rang = token.lecture.findIndex((segment) => segment.role === axe);
  const propriete = axes?.[axe]?.nom;
  if (rang >= 0 || propriete === undefined || token.lecture.length > 0) return rang;
  const portes = (token.valeursLibres ?? []).filter(({ proprietes }) => proprietes.includes(propriete));
  return portes.length === 1 ? portes[0].rang : -1;
}

/**
 * Vrai quand le nom se termine comme un token de composant (D1) : son dernier segment est un rôle (`background`) pour une couleur, une propriété
 * du composant (`gap`, `padding-x`) pour une longueur (`'terme'`), ou il suit directement un segment de famille de tokens de son type
 * (`Color/tile`, `Size/gap-rows`, `'famille'`), comme la forme groupée par variant à cinq segments l'acceptait avec n'importe quel dernier mot.
 * Dans le second cas, l'appelant écarte un dernier segment qui est une valeur de variant.
 */
function termeFinalReconnu(variable: VariableDuCatalogue, segments: readonly string[]): 'terme' | 'famille' | undefined {
  const dernier = segments[segments.length - 1] ?? '';
  if ((variable.type === 'COLOR' && termeReconnu(REGISTRE_ROLES, dernier) !== undefined) || (variable.type === 'FLOAT' && termeReconnu(REGISTRE_PROPRIETES_COMPOSANT, dernier) !== undefined)) return 'terme';
  const famille = variable.type === 'COLOR' ? estLaFamilleCouleur : variable.type === 'FLOAT' ? estLaFamilleTaille : undefined;
  return segments.length > 2 && famille?.(segments[segments.length - 2]) ? 'famille' : undefined;
}

/** La propriété de longueur que le dernier segment d'un token lu librement écrit (`gap`, `padding-x`), sous son identifiant du registre. */
export function proprieteDuTokenLibre(token: TokenDuComposant): string | undefined {
  return token.variable.type === 'FLOAT' ? termeReconnu(REGISTRE_PROPRIETES_COMPOSANT, token.segments[token.segments.length - 1] ?? '')?.id : undefined;
}

/** Le rôle du token (`foreground`, `icon`, `background`…) : celui que la grammaire lit, sinon le terme que son dernier segment écrit. */
export function roleDuToken(token: TokenDuComposant): string | undefined {
  return token.lecture.find((segment) => segment.role === 'role')?.terme ?? termeReconnu(REGISTRE_ROLES, token.segments.at(-1) ?? '')?.id;
}

/**
 * Le token vaut pour ce layer de ce variant quand chaque segment d'axe vaut la valeur du variant et que son élément éventuel nomme le
 * layer. Un axe que le jeu n'a pas, ou un variant qui n'en a pas la valeur, ne se compare à rien. Les candidats de C25 et de C66 se
 * départagent par cette règle.
 */
export function tokenVautPourLeLayer(
  token: TokenDuComposant, axes: Partial<Record<AxeDuComposant, ProprieteDAxe>>, variant: { readonly valeurs: Readonly<Record<string, string>> }, nomDuLayer: string,
): boolean {
  for (const segment of token.lecture) {
    if (segment.role === 'element') {
      if (formeReconnue(segment.segment) !== formeReconnue(nomDuLayer)) return false;
      continue;
    }
    if (segment.role !== 'palette' && segment.role !== 'style' && segment.role !== 'taille' && segment.role !== 'etat') continue;
    const axe = axes[segment.role];
    if (!axe) continue;
    const valeur = variant.valeurs[axe.nom];
    if (!valeur || !memeValeurDAxe(segment.role, segment.segment, valeur)) return false;
  }
  return true;
}

/** Le registre dont les termes nomment les valeurs de l'axe ; les styles n'ont aucun terme canonique. */
export function registreDeLAxe(axe: AxeDuComposant): Registre | undefined {
  if (axe === 'etat') return REGISTRE_ETATS;
  if (axe === 'taille') return REGISTRE_TAILLES;
  if (axe === 'palette') return REGISTRE_PALETTES_COMPOSANT;
  return REGISTRE_STYLES_COMPOSANT;
}

/** Le rôle dont une valeur de variant a une écriture décidée ; `undefined` pour un style, que le registre ne nomme pas. */
const roleDeValeur = (axe: AxeDuComposant): RoleDeValeur | undefined => (axe === 'style' ? undefined : axe);

/** Les comparaisons déjà faites : un contrôle oppose chaque segment de token à chaque valeur de chaque variant. Les registres sont fixes. */
const COMPARAISONS_MEMORISEES_MAX = 20_000;
const comparaisons = new Map<string, boolean>();

/**
 * Égalité de forme, puis le segment que le token écrit pour la valeur (`16/9` donne `16-9`, `Small` donne `sm`), puis même terme lu
 * des deux côtés (`termeLu` : `Extra Large` et `xl`, `base` et `Medium`) ; deux valeurs inconnues ne sont pas égales.
 */
export function memeValeurDAxe(axe: AxeDuComposant, segment: string, valeur: string): boolean {
  const cle = `${axe}\0${segment}\0${valeur}`;
  const connue = comparaisons.get(cle);
  if (connue !== undefined) return connue;
  const egales = comparerLesValeursDAxe(axe, segment, valeur);
  if (comparaisons.size >= COMPARAISONS_MEMORISEES_MAX) comparaisons.clear();
  comparaisons.set(cle, egales);
  return egales;
}

function comparerLesValeursDAxe(axe: AxeDuComposant, segment: string, valeur: string): boolean {
  if (formeReconnue(segment) === formeReconnue(valeur)) return true;
  if (formeReconnue(segmentDeToken(valeur, roleDeValeur(axe))) === formeReconnue(segment)) return true;
  const registre = registreDeLAxe(axe);
  const terme = registre && termeLu(registre, segment)?.id;
  return !!terme && terme === termeLu(registre, valeur)?.id;
}

/** L'identifiant du terme d'état que la valeur écrit (`Hovered` donne `hover`), ou `undefined` si elle n'en écrit aucun. */
export function etatReconnu(valeur: string): string | undefined {
  return termeReconnu(REGISTRE_ETATS, valeur)?.id;
}

/** L'identifiant du terme de taille que la valeur écrit (`Medium` donne `md`), ou `undefined` si elle n'en écrit aucun. */
export function tailleReconnue(valeur: string): string | undefined {
  return termeReconnu(REGISTRE_TAILLES, valeur)?.id;
}

/** Vrai quand le segment écrit la famille `color`, sous l'une de ses formes tolérées (`Colors`, `colour`). */
export function estLaFamilleCouleur(segment: string): boolean {
  return termeReconnu(FAMILLES_PRIMITIVES, segment)?.id === 'color';
}

/** Vrai quand le segment écrit la famille `size` du composant, sous l'une de ses formes tolérées (`Sizes`). */
export function estLaFamilleTaille(segment: string): boolean {
  return termeReconnu(REGISTRE_GROUPES, segment)?.id === 'size';
}

/** Vrai quand le segment écrit la propriété `radius`, sous l'une de ses formes tolérées (`border-radius`). */
export function estLaProprieteArrondi(segment: string): boolean {
  return termeReconnu(REGISTRE_GROUPES, segment)?.id === 'radius';
}

/**
 * Un segment de chemin porte le nom d'un composant (ou d'un dossier) : c'est la seule comparaison de ce genre. Le segment s'écrit comme
 * le nom de la variable (`StressTest`, forme reconnue : le camelCase se coupe) ou comme le chemin publié (`stresstest`, forme de
 * `normalizeName` : le camelCase reste soudé). Le nom du composant passe par les deux formes, sans copie de la règle de publication.
 */
function estLeNomDuComposant(segment: string, nom: string): boolean {
  return formeReconnue(segment) === formeReconnue(nom) || normalizeName(segment) === normalizeName(nom);
}

/** Un token appartient au jeu quand son premier segment porte le nom du jeu (`estLeNomDuComposant`), écrit en nom de variable ou en chemin publié. */
export function estDuComposant(nom: string, jeu: string): boolean {
  const fin = nom.indexOf('/');
  return estLeNomDuComposant(fin < 0 ? nom : nom.slice(0, fin), jeu);
}

/**
 * Un token est « du composant hôte » quand son chemin, relatif au dossier des composants, commence par le nom de l'hôte (F13) : c'est
 * la seule définition, que l'Exporter et Architect appellent. `chemin` s'écrit avec `.` (token publié, `components.stresstest.…`) ou `/`
 * (nom de variable, `components/StressTest/…`), dossier compris. L'hôte et le dossier se comparent par `estLeNomDuComposant`, sous leurs
 * deux écritures. `dossier` est le chemin du dossier des composants, `components` dans un fichier UCM, la collection et le dossier que le
 * designer désigne dans un fichier libre. Sans dossier désigné, aucun token n'est du composant (F17). Un nom d'hôte qui contient un point
 * (`Card v1.2`) occupe autant de segments que le découpage en fait.
 */
export function estUnTokenDuComposantHote(chemin: string, hote: string, dossier: string | undefined): boolean {
  if (dossier === undefined || hote === '') return false;
  const segments = chemin.split(/[./]/);
  const dossiers = dossier.split(/[./]/);
  if (segments.length <= dossiers.length || dossiers.some((segment, rang) => !estLeNomDuComposant(segments[rang], segment))) return false;
  const segmentsDeLHote = hote.split('.').length;
  return estLeNomDuComposant(segments.slice(dossiers.length, dossiers.length + segmentsDeLHote).join('.'), hote);
}

/**
 * Une liaison sans homologue dans le maître d'une dépendance posée, liée à un token de cette dépendance, vient de la dépendance et non
 * de l'hôte : C19, C20 et C59 la traitent comme une liaison `composant-principal`. Une surcharge prouvée (`instance`) reste jugée.
 */
export function tenueParLaDependance(layer: Pick<LayerLu, 'sorte' | 'instanceDe'>, liaison: Pick<LiaisonLue, 'provenance'>, token: string): boolean {
  return liaison.provenance === 'homologue-introuvable' && estUneDependance(layer.sorte)
    && layer.instanceDe !== undefined && estDuComposant(token, layer.instanceDe.nom);
}

/**
 * Le sujet est une pièce interne (D22) : `sorteDeLImbrique` la reconnaît à son préfixe, sans règles ni dimensions liées. Une pièce
 * interne n'a ni contrat ni collection, et ses tokens sont ceux du composant qui l'utilise : analysée seule, elle n'a pas de propriétaire
 * de tokens.
 *
 * Deux règles en découlent, que les contrôles tiennent chacun à leur tête :
 * - le nommage, le mapping, les couches, les oublis, C86 et C93 se taisent toujours sur une pièce, avec ou sans hôte ; les oublis rendent
 *   C85 à leur place ;
 * - les branches de couleur (mesure de C49 et de C50, C66 `couleur-sans-variable` et `couleur-hors-premier-plan`, C87 sur une sous-pièce,
 *   C88, C92) se taisent tant qu'aucun contexte d'hôte n'est établi (`contexteEtabli`), et jugent avec les tokens de l'hôte ensuite.
 *   Restent actifs sans contexte : C49 d'un texte sous 12 px, C50 `sans-anneau`, C51, C52, C30, C34, C66 `pas-une-instance` et
 *   `autre-composant`, et C67.
 */
export function estUnePieceInterne(releve: Pick<ReleveDeComposant, 'jeu'>): boolean {
  return sorteDeLImbrique({ nom: releve.jeu.nom, reglesTrouvees: false }) === 'piece-interne';
}

export function constatDuComposant(
  code: CodeDeConstat, famille: Constat['famille'], type: Constat['type'],
  identifiant: string, faits: Constat['faits'], variants: string[] = [], layers: string[] = [],
): Constat {
  return { id: `${code}:${identifiant}`, code, type, famille, variants, layers, faits };
}

export function controlerNommage(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Constat[] {
  const calcul = controlerNommageParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède dans les tokens, les variants et les recherches de noms ; les groupes gardent leur ordre. */
export function* controlerNommageParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  if (estUnePieceInterne(releve)) return [];
  const tokens = yield* tokensDuComposantParEtapes(releve, catalogue);
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  const constats: Constat[] = [];
  /** Les axes dont une valeur n'a aucun token : deux axes ouverts à la fois ne posent aucune question (Q-F5-4). */
  const axesOuverts = new Set<AxeDuComposant>();

  for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, ProprieteDAxe][]) {
    yield;
    const segments: string[] = [];
    for (const token of tokens) {
      yield;
      const segment = segmentDAxe(token, axe);
      if (segment) segments.push(segment);
    }
    if (!segments.length) continue;
    // Une valeur que porte un token lu librement (D1) est couverte : le token existe, la grammaire ne le lit pas.
    const segmentsLibres: string[] = [];
    for (const token of tokens) {
      yield;
      for (const { rang, proprietes } of token.valeursLibres ?? []) if (proprietes.includes(propriete.nom)) segmentsLibres.push(token.segments[rang]);
    }
    for (const valeur of propriete.valeurs ?? []) {
      yield;
      if (yield* contientUnSegment(segments, (segment) => memeValeurDAxe(axe, segment, valeur))) continue;
      if (yield* contientUnSegment(segmentsLibres, (segment) => segmentDeValeurLibre(segment, propriete.nom, valeur, catalogue.motsDesVariants))) continue;
      axesOuverts.add(axe);
      constats.push(constatDuComposant('C7', 'variants', 'verifier', `${axe}:${valeur}`, { axe: propriete.nom, valeur }));
    }
  }

  // C8, C9 et C10 : un constat par segment à renommer, qui compte ses tokens ; `token` en nomme le premier.
  const formes = new Map<string, Constat>();
  const grouper = (code: 'C8' | 'C9' | 'C10', segment: string, faits: Record<string, string>, nom: string): void => {
    const identifiant = `${segment}:${Object.values(faits).join(':')}`;
    const connu = formes.get(`${code}:${identifiant}`);
    if (connu) {
      connu.faits.tokens = Number(connu.faits.tokens) + 1;
      return;
    }
    const famille = code === 'C10' ? 'tailles' : 'tokens';
    formes.set(`${code}:${identifiant}`, constatDuComposant(code, famille, code === 'C9' ? 'verifier' : 'corriger', identifiant, { token: nom, segment, ...faits, tokens: 1 }));
  };
  const formeToleree = (code: 'C8' | 'C10', segment: string, attendu: string, nom: string): void => grouper(code, segment, { attendu }, nom);
  for (const token of tokens) {
    yield;
    const { segments, lecture, variable } = token;
    if (segments.length > 1 && estLaFamilleCouleur(segments[1]) && formeReconnue(segments[1]) !== 'color') {
      formeToleree('C8', segments[1], 'color', variable.nom);
    }
    // Les tailles se lisent comme les couleurs : la famille `sizes` et la propriété `border-radius` sont lues, et C8 demande l'harmonisation (Q-F3-13).
    if (segments.length > 1 && estLaFamilleTaille(segments[1])) {
      if (formeReconnue(segments[1]) !== 'size') formeToleree('C8', segments[1], 'size', variable.nom);
      const derniere = segments[segments.length - 1];
      if (segments.length > 2 && estLaProprieteArrondi(derniere) && formeReconnue(derniere) !== 'radius') formeToleree('C8', derniere, 'radius', variable.nom);
    }
    for (const [rang, reconnu] of lecture.entries()) {
      yield;
      const axe = reconnu.role;
      if (axe !== 'etat' && axe !== 'taille' && axe !== 'palette' && axe !== 'style') continue;
      const segment = segments[rang];
      const registre = axe === 'etat' ? REGISTRE_ETATS : axe === 'taille' ? REGISTRE_TAILLES : axe === 'palette' ? REGISTRE_PALETTES_COMPOSANT : null;
      const terme = registre ? termeReconnu(registre, segment) : undefined;
      const categorie = categorieDuSegment(nomDeVariable(variable, segments), rang);
      // Un dossier écrit la taille en toutes lettres (`Size/Large/radius`), la variable par son identifiant (`radius/lg`) : `TAILLES_RETENUES`.
      const ecrit = terme ? termePourCategorie(terme, categorie).id : undefined;
      if (terme && ecrit !== undefined && formeReconnue(segment) !== formeReconnue(ecrit)) {
        formeToleree(axe === 'taille' ? 'C10' : 'C8', segment, ecritureAttendue(ecrit, segments, rang, categorie), variable.nom);
        continue;
      }
      let valeur: string | undefined;
      for (const candidate of axes[axe]?.valeurs ?? []) {
        yield;
        if (formeReconnue(candidate) === formeReconnue(segment)) { valeur = candidate; break; }
      }
      if (valeur && valeur !== segment && !terme) grouper('C9', segment, { valeur }, variable.nom);
    }
  }
  constats.push(...formes.values());
  constats.push(...(yield* controlerLEcritureDesValeurs(releve, axes)));
  constats.push(...(yield* controlerLesAxesDeStyle(releve, catalogue, tokens, rolesDesProprietes(releve, catalogue))));
  // Deux axes ouverts : les tokens des autres axes ne disent plus quels noms sont les bons, C7 reste seul (Q-F5-4).
  if (axesOuverts.size > 1) return constats;
  for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, ProprieteDAxe][]) {
    yield;
    const anciennes = new Set<string>();
    for (const variant of releve.variants) {
      yield;
      const valeur = variant.valeurs[propriete.nom];
      if (valeur && (yield* contientUnSegment(propriete.valeurs ?? [], (candidate) => candidate === valeur))) anciennes.add(valeur);
    }
    for (const ancienne of anciennes) {
      yield;
      const variants: ReleveDeComposant['variants'] = [];
      for (const variant of releve.variants) {
        yield;
        if (variant.valeurs[propriete.nom] === ancienne) variants.push(variant);
      }
      const candidatsParFamille = new Map<string, Set<string>>();
      let dejaCouverte = false;
      for (const variant of variants) {
        yield;
        const tokensCorrespondants = new Map<string, TokenDuComposant[]>();
        for (const token of tokens) {
          yield;
          if (!segmentDAxe(token, axe) || !correspondAuxAutresAxes(token, variant, axes, axe)) continue;
          const famille = token.lecture.find((segment) => segment.role === 'famille')?.terme;
          if (!famille) continue;
          const groupe = tokensCorrespondants.get(famille) ?? [];
          groupe.push(token);
          tokensCorrespondants.set(famille, groupe);
        }
        for (const [famille, groupe] of tokensCorrespondants) {
          yield;
          let couverte = false;
          for (const token of groupe) {
            yield;
            const segment = segmentDAxe(token, axe)!;
            if (memeValeurDAxe(axe, segment, ancienne)) {
              couverte = true;
              break;
            }
          }
          // Une valeur couverte par une famille n'a ni C12 ni C13 : les autres variants n'y changent rien.
          if (couverte) {
            dejaCouverte = true;
            break;
          }
          const noms = candidatsParFamille.get(famille) ?? new Set<string>();
          for (const token of groupe) {
            yield;
            // Une valeur que l'axe porte déjà n'est pas un nom à rendre à la valeur renommée (N-35), ni une valeur d'un autre axe du jeu (D14).
            const segment = segmentDAxe(token, axe)!;
            if (!(propriete.valeurs ?? []).some((presente) => memeValeurDAxe(axe, segment, presente)) && !estUneValeurDUnAutreAxe(releve, propriete, segment)) noms.add(segment);
          }
          if (noms.size) candidatsParFamille.set(famille, noms);
        }
        if (dejaCouverte) break;
      }
      if (dejaCouverte) continue;
      if (!candidatsParFamille.size) continue;
      const nomsUniques = new Set<string>();
      for (const noms of candidatsParFamille.values()) {
        yield;
        for (const nom of noms) {
          yield;
          nomsUniques.add(nom);
        }
      }
      const uniques = [...nomsUniques];
      if (!uniques.length) continue;
      const candidatUnique = uniques.length === 1;
      const code = candidatUnique ? 'C12' : 'C13';
      const identifiant = `${releve.jeu.cle}:${propriete.nom}:${ancienne}`;
      const id = `${code}:${identifiant}`;
      const identifiants: string[] = [];
      for (const variant of variants) {
        yield;
        identifiants.push(variant.id);
      }
      const candidats: { nom: string }[] = [];
      for (const nom of uniques) {
        yield;
        candidats.push({ nom });
      }
      const constat = constatDuComposant(code, 'variants', 'verifier', identifiant,
        { jeu: releve.jeu.nom, propriete: propriete.nom, avant: ancienne }, identifiants);
      constat.question = { id, candidats };
      constats.push(constat);
    }
  }
  return constats;
}

function* contientUnSegment(segments: readonly string[], predicat: (segment: string) => boolean): Generator<void, boolean> {
  for (const segment of segments) {
    yield;
    if (predicat(segment)) return true;
  }
  return false;
}

function correspondAuxAutresAxes(
  token: TokenDuComposant, variant: ReleveDeComposant['variants'][number],
  axes: Partial<Record<AxeDuComposant, ProprieteDAxe>>, axeCible: AxeDuComposant,
): boolean {
  return (Object.entries(axes) as [AxeDuComposant, ProprieteDAxe][]).every(([axe, propriete]) => {
    if (axe === axeCible) return true;
    const valeur = variant.valeurs[propriete.nom];
    if (!valeur) return false;
    const segment = segmentDAxe(token, axe);
    return !!segment && memeValeurDAxe(axe, segment, valeur);
  });
}

/**
 * Le segment que les tokens du composant écrivent à ce rang pour cette valeur d'axe : `Medium` donne `md` quand un token l'écrit ainsi
 * (Q-F5-6), `1.5` donne `1-5` (Q-F5-10). Quand aucun token, ou plusieurs écritures distinctes, la désignent, la valeur reste telle quelle.
 */
export function segmentEcritPourLaValeur(tokens: readonly TokenDuComposant[], rang: number, axe: AxeDuComposant, valeur: string): string {
  const ecritures = new Set<string>();
  for (const token of tokens) {
    if (token.lecture[rang]?.role !== axe) continue;
    const segment = token.segments[rang];
    if (memeValeurDAxe(axe, segment, valeur)) ecritures.add(segment);
  }
  return ecritures.size === 1 ? [...ecritures][0] : valeur;
}

/** Vrai quand le segment écrit une valeur d'une autre propriété de variant du jeu : un renommage ne l'a jamais pour candidat (D14). */
function estUneValeurDUnAutreAxe(releve: ReleveDeComposant, propriete: ProprieteDAxe, segment: string): boolean {
  const forme = formeReconnue(segment);
  return releve.proprietes.some((autre) => autre.type === 'VARIANT' && autre !== propriete
    && (autre.valeurs ?? []).some((valeur) => formeReconnue(valeur) === forme || formeReconnue(segmentDeToken(valeur, undefined)) === forme));
}

/** Les ids des variants qui portent cette valeur de cette propriété, dans l'ordre du relevé. */
function variantsDeLaValeur(releve: ReleveDeComposant, propriete: string, valeur: string): string[] {
  return releve.variants.filter((variant) => variant.valeurs[propriete] === valeur).map(({ id }) => id);
}

/**
 * Une taille ou une palette de variant s'écrit en toutes lettres, une majuscule à chaque mot (`Small`, `Extra Large`, `Danger`) ; `S`,
 * `sm`, `Middle` et `Error` se corrigent vers ce mot (Q-F5-5, Q-F5-6). C10 pour la taille, C8 pour la palette. La correction renomme la
 * valeur dans le jeu ; elle manque quand le mot entier est déjà une valeur de la propriété, à la casse et aux espaces près, car le contrat confondrait les deux variants, ou d'une autre propriété du jeu (D14).
 * Un terme inconnu, une casse seule (`small`) et un état ne donnent rien.
 */
function* controlerLEcritureDesValeurs(releve: ReleveDeComposant, axes: Partial<Record<AxeDuComposant, ProprieteDAxe>>): Generator<void, Constat[]> {
  const constats: Constat[] = [];
  for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, ProprieteDAxe][]) {
    yield;
    if (axe !== 'taille' && axe !== 'palette') continue;
    for (const valeur of propriete.valeurs ?? []) {
      yield;
      const ecriture = ecritureDuVariant(axe, valeur);
      if (!ecriture?.correction) continue;
      const variants = variantsDeLaValeur(releve, propriete.nom, valeur);
      const identifiant = `${releve.jeu.cle}:${propriete.nom}:${valeur}`;
      const constat = constatDuComposant(axe === 'taille' ? 'C10' : 'C8', axe === 'taille' ? 'tailles' : 'variants', 'corriger',
        `valeur:${identifiant}`, { jeu: releve.jeu.nom, propriete: propriete.nom, valeur, attendu: ecriture.variant, cote: 'variant' }, variants);
      const dejaPresente = (propriete.valeurs ?? []).some((autre) => autre !== valeur && normalizePropValue(autre) === normalizePropValue(ecriture.variant)) || estUneValeurDUnAutreAxe(releve, propriete, ecriture.variant);
      if (releve.jeu.id && variants.length && !dejaPresente) {
        constat.correction = {
          id: constat.id, sorte: 'nom-de-valeur', cible: { layer: releve.jeu.id, champ: propriete.nom }, avant: valeur,
          apres: { nom: ecriture.variant },
          aRelire: { regle: `Une ${axe === 'taille' ? 'taille' : 'palette'} de variant s'écrit en toutes lettres (${ecriture.variant}).`, avant: valeur },
        };
      }
      constats.push(constat);
    }
  }
  return constats;
}

/** Les dossiers du thème que le style fixe : `subtle` vise `surface`, `solid` vise `solid` (Q-F5-3). */
const DOSSIER_DU_STYLE: Readonly<Record<string, string>> = { subtle: 'surface', solid: 'solid' };

/**
 * Deux axes de style (Q-F5-3) : un constat à faire demande de les réunir en un seul axe (`Variant=Solid, Subtle, Outline`), sans fusion,
 * puisque le designer choisit les combinaisons qui gardent un style. Puis les tokens des styles `subtle` et `solid` : une couleur du
 * style `subtle` qui vise un rôle de `solid`, ou l'inverse, est un écart ; les autres dossiers (`disabled`, `ring`) ne se jugent pas.
 */
function* controlerLesAxesDeStyle(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference, tokens: readonly TokenDuComposant[],
  roles: ReadonlyMap<ProprieteDAxe, AxeDuComposant | undefined>,
): Generator<void, Constat[]> {
  const constats: Constat[] = [];
  const styles = releve.proprietes.filter((propriete) => roles.get(propriete) === 'style');
  if (styles.length > 1) {
    constats.push(constatDuComposant('C63', 'variants', 'corriger', `${releve.jeu.cle}:deux-axes-de-style`, {
      genre: 'deux-axes-de-style', jeu: releve.jeu.nom, axes: ecrireLesNoms(styles.map(({ nom }) => nom)),
    }));
  }
  for (const token of tokens) {
    yield;
    const style = token.lecture.findIndex((segment) => segment.role === 'style');
    const attendu = style < 0 ? undefined : DOSSIER_DU_STYLE[formeReconnue(token.segments[style])];
    if (!attendu || token.variable.type !== 'COLOR') continue;
    for (const valeur of Object.values(token.variable.valeurs ?? {})) {
      yield;
      if (!('alias' in valeur)) continue;
      const cible = variableDuCatalogue(catalogue, valeur.alias);
      if (cible === 'absente' || collectionParCle(catalogue, cible.collection)?.role !== 'theme') continue;
      const dossier = variableDuThemeReconnue(cible.nom)?.split('/')[0];
      if (dossier !== 'solid' && dossier !== 'surface') continue;
      if (dossier === attendu) continue;
      constats.push(constatDuComposant('C63', 'liaisons', 'corriger', `${token.variable.cle}:style-et-dossier:${cible.cle}`, {
        genre: 'style-et-dossier', variable: token.variable.nom, cle: token.variable.cle, style: token.segments[style], cible: cible.nom, dossier, attendu,
      }));
    }
  }
  return constats;
}
