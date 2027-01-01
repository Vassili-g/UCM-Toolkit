
/**
 * Commande « Export tokens » : exporte toutes les variables locales du
 * fichier Figma et ses styles locaux en un arbre DTCG (`tokens.json`), consommable par Style
 * Dictionary 5. Les styles deviennent des typographies, ombres et dégradés.
 * Un alias cite la première variable exportée de sa chaîne.
 * Une chaîne exclue sans cible exportée et une couleur composée donnent leur valeur finale.
 *
 * Le fichier suit la version `TOKENS_FORMAT_VERSION` du format de tokens :
 * couleurs et dimensions dans la forme du module DTCG 2025.10, et la marque
 * de version à la racine. docs/format/FORMAT.md en décrit la forme.
 */
import { TEXTES } from '../ui/textes';
import { architectureDuDocument, nombreNegatif, segmentDeToken, type ArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { construireLesStyles, aliasDesStyles, aDesStylesAConstruire, type ChampDeStyleResolu } from './stylesComposes';
import { copierCollection, copierLaVariable, copierLesStylesDeTexte, copierLesStylesDEffet, copierLesStylesDePeinture } from './instantane';
import type { StyleDeTexteCopie, StyleDEffetCopie, StyleDePeintureCopie } from './instantane';
import {
  EXTENSION_AXE_TOKENS,
  EXTENSION_ALIAS_OPACITE_TOKENS,
  EXTENSION_AXES_TOKENS,
  EXTENSION_ID_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS,
  EXTENSION_SURCHARGES_TOKENS,
  EXTENSION_VERSION_TOKENS,
  MODE_DE_BASE,
  TOKENS_FORMAT_VERSION,
  axeDesExtensions,
  deciderAxesDesCollections,
  courbeDeToken,
  dureeDeToken,
  espaceDuProfil,
  etatDuFormatDeTokens,
  fractionDOpaciteDeFigma,
  fractionDOpaciteSelonVersion,
  normalizeName,
  chasseDuStyle,
  estStyleItalique,
  poidsDeGraisse,
  prefixeReserveAuxStyles,
  tokenCssVariable,
} from '@ucm-kit/core/format';
import { hexaDeFigma } from '@ucm-kit/core/emplois';
import { canoniser } from '@ucm-kit/core/protocoles';
import { cheminDeReference, entreeAliasOpacite, indexerTokensDtcg, refusDesNomsCss, valeurDansLeContexte } from '@ucm-kit/core/lecteurs/navigateur';
import { famillesDeTokens } from './familles';
import type { LiaisonsDeTextStyles } from './familles';
import { graissesNumeriques } from './graisses';
import { remonteeVersLaRacine } from './modesDExtension';
import { easingsSansCourbe } from './mouvement';
import { rangerLeChoix, stylesChoisis } from './choix';
import type { EtatDuChoix } from './choix';
import type {
  CauseSansCourbe,
  CouleurDeToken,
  DimensionDeToken,
  EspaceColorimetrique,
  TokenDeDocument,
} from '@ucm-kit/core/format';
import { collectionsDeReference, controlerLesAliasesManquants } from '@ucm-kit/core/controles';
import type { VariableDuCatalogue } from '@ucm-kit/core/controles';
import {
  collisionWarnings,
  constatDuTokenDUnSeulMot,
  couleurComposee,
  firstVariableAlias,
  indexVariables,
  joinTokenPath,
  prefixeDeCollection,
} from 'ucm-plugin-socle/src/composant/variables';
import type { CouleurComposee, VariableIndex } from 'ucm-plugin-socle/src/composant/variables';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { noterLesParties, partiesDe, pointDe, pousserSansNode } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { Constat, PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';
import { BUDGET_DE_COPIE_MS, executerAuPlus } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { creerContexteCooperatif } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';
import { nommerLAutreCopie, reunirLesCopies } from './copiesDeLibrary';
import { contexteDeLaFeuille, contexteDuFichier, contextesDuFichierComplet } from './garde';

/** Ce que la commande renvoie à l'UI : le fichier à télécharger + un bilan. */
export type TokensExport = {
  filename: string;
  content: string;
  warningCount: number;

  /** Liste des avertissements, pour affichage détaillé dans le journal de l'UI. */
  warnings: string[];

  /**
   * Parties indexées par leur phrase. Elles atteignent l'UI mais pas
   * `tokens.json`, dont le format DTCG ne prévoit aucun diagnostic UCM.
   */
  parties: ReadonlyMap<string, PointACorriger>;
  /** Les clés déjà nommées par les modes perdus, pour que la garde ne dépende pas du texte du constat. */
  clesAuxModesPerdus?: ReadonlySet<string>;
};

export type StylesLocauxCopies = {
  stylesDeTexte: StyleDeTexteCopie[];
  stylesDEffet: StyleDEffetCopie[];
  stylesDePeinture: StyleDePeintureCopie[];
  stylesDeTexteIllisibles: boolean;
  stylesDEffetIllisibles: boolean;
  stylesDePeintureIllisibles: boolean;
};

export type LectureDesVariables = StylesLocauxCopies & {
  structure?: ArchitectureDuFichier;
  collections: VariableCollection[];
  variables: Variable[];
  liaisonsDesTextStyles: LiaisonsDeTextStyles;
  document: Pick<DocumentNode, 'documentColorProfile' | 'name'>;
  variablesDistantes: Variable[];
  collectionsDistantes: VariableCollection[];
  variablesIllisibles: ReadonlySet<string>;
  collectionsDistantesIllisibles: ReadonlySet<string>;
  /** Le nom de chaque library citée, par `key` de collection, tel que `figma.teamLibrary` le rend. Absent : la library n'est pas activée dans le fichier. */
  nomsDeLibrary?: Readonly<Record<string, string>>;
  /**
   * Chaque copie d'une variable de library que le fichier de tokens ne publie pas, sous l'identifiant de la copie publiée
   * (`reunirLesCopies`). Un lien vers elle s'écrit par sa valeur : D2. Absent : chaque variable de library n'a qu'une copie.
   */
  autresCopies?: Readonly<Record<string, string>>;
};

/** Erreur « métier » : son message est affiché tel quel à l'utilisateur. */
export class TokensExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokensExportError';
  }
}

/** Un token DTCG : sa valeur, son type, et d'éventuelles extensions. */
export type DtcgLeaf = Pick<TokenDeDocument, '$description'> & { $value: unknown; $type: string; $extensions?: Record<string, unknown> };

/** L'arbre DTCG : des groupes imbriqués dont les feuilles sont des tokens. */
type DtcgTree = { [key: string]: DtcgTree | DtcgLeaf };

/**
 * Groupes dont les valeurs FLOAT sont des ratios ou des nombres purs, pas
 * des longueurs : exportés en "number", jamais suffixés « px ». Une hauteur
 * de ligne Figma est au contraire une longueur : `line-height: 24` signifie
 * vingt-quatre fois la taille de police en CSS, là où Figma décrit 24 px.
 */
export const UNITLESS_GROUPS = new Set(['fontweight', 'opacity', 'zindex', 'aspectratio']);

/** Scopes Figma qui désignent sans ambiguïté une longueur CSS. */
const DIMENSION_SCOPES = new Set<VariableScope>([
  'CORNER_RADIUS',
  'WIDTH_HEIGHT',
  'GAP',
  'STROKE_FLOAT',
  'EFFECT_FLOAT',
  'FONT_SIZE',
  'LINE_HEIGHT',
  'LETTER_SPACING',
  'PARAGRAPH_SPACING',
  'PARAGRAPH_INDENT',
]);

/** Vrai si le token est un ratio ou nombre CSS sans unité. */
export function isUnitless(path: string, scopes: readonly VariableScope[] = []): boolean {
  return groupeSansUnite(path, scopes) !== undefined;
}

const estUnScopeDOpacite = (scope: VariableScope): boolean => scope === 'OPACITY' || String(scope) === 'COLOR_OPACITY';

export function groupeSansUnite(path: string, scopes: readonly VariableScope[]): string | undefined {
  // Un scope précis fait foi ; `ALL_SCOPES` retombe sur le nom normalisé.
  if (scopes.some((scope) => DIMENSION_SCOPES.has(scope))) return undefined;
  if (scopes.some(estUnScopeDOpacite)) return 'opacity';
  if (scopes.includes('FONT_WEIGHT')) return 'fontweight';
  return path.split('.').map((segment) => segment.replace(/-/g, '')).find((segment) => UNITLESS_GROUPS.has(segment));
}

/**
 * Refuse un membre de `VariableResolvedDataType` que ce moteur ne traite pas.
 *
 * Le paramètre est typé `never` : ajouter un septième membre aux typings Figma
 * produit une erreur de compilation ici, avant qu'une valeur de l'API puisse
 * entrer telle quelle dans `tokens.json`.
 */
function typeInconnu(resolvedType: never): never {
  void resolvedType;
  throw new TokensExportError(
    'Ce fichier contient un type de variable que cette version du plugin ne sait pas '
    + 'exporter. Mettez à jour le plugin depuis la Figma Community, puis relancez l’analyse.',
  );
}

/** Traduit un type de variable Figma en type DTCG. */
export function dtcgType(
  resolvedType: VariableResolvedDataType,
  path: string,
  scopes: readonly VariableScope[] = [],
): string {
  switch (resolvedType) {
    case 'COLOR':
      return 'color';
    case 'FLOAT':
      return isUnitless(path, scopes) ? 'number' : 'dimension';
    case 'BOOLEAN':
      return 'boolean';
    case 'STRING':
      return 'string';
    case 'TIMING':
      return 'duration';
    case 'EASING':
      return 'cubicBezier';
  }
  return typeInconnu(resolvedType);
}

/**
 * Une couleur Figma dans la forme DTCG 2025.10. Figma range les canaux dans le
 * profil du document : ils sont recopiés sans conversion ni arrondi, et
 * `alpha` est toujours écrit.
 */
export function couleurDtcg(color: RGB | RGBA, espace: EspaceColorimetrique): CouleurDeToken {
  return {
    colorSpace: espace,
    components: [color.r, color.g, color.b],
    alpha: 'a' in color ? color.a : 1,
  };
}

/** Met en forme une valeur directe (non-alias) pour le `$value` DTCG. */
export function formatValue(
  raw: VariableValue,
  resolvedType: VariableResolvedDataType,
  path: string,
  scopes: readonly VariableScope[],
  espace: EspaceColorimetrique,
): unknown {
  switch (resolvedType) {
    case 'COLOR':
      return couleurDtcg(raw as RGB | RGBA, espace);
    case 'FLOAT': {
      const value = raw as number;
      if (groupeSansUnite(path, scopes) === 'opacity') return fractionDOpaciteDeFigma(value);
      const dimension: DimensionDeToken = { value, unit: 'px' };
      return isUnitless(path, scopes) ? value : dimension;
    }
    case 'TIMING':
      return dureeDeToken(raw as number);
    case 'EASING': {
      // `easingsSansCourbe` écarte du fichier toute variable dont un mode n'a
      // pas de courbe : sur une feuille exportée, le refus ne se produit pas.
      // Le `null` garde la fonction totale sans laisser sortir un objet de
      // l'API Figma.
      const resultat = courbeDeToken(raw);
      return 'courbe' in resultat ? resultat.courbe : null;
    }
    case 'BOOLEAN':
    case 'STRING':
      return raw;
  }
  return typeInconnu(resolvedType);
}

/**
 * Index partagés entre les étapes de l'export (id → collection/variable/chemin),
 * l'espace colorimétrique du document, lu une fois par export, et les deux
 * ensembles de variables `STRING` décidés avant la première feuille :
 * `graissesNumeriques` puis `famillesDeTokens`, dans cet ordre.
 *
 * Une cible d'alias absente de `pathById` donne `$value: null`. Le diagnostic
 * n'est pas posé ici : `constaterLesAliasesManquants` le pose une fois par
 * variable, avant l'arbre.
 */
export type ExportContext = {
  collectionById: Map<string, VariableCollection>;
  variableById: Map<string, Variable>;
  /** Le chemin des variables que le fichier publie : seul index des références et des chaînes de valeur. */
  pathById: Map<string, string>;
  /**
   * Le chemin de chaque variable locale connue, exportée ou non, pour les décisions de type
   * et d'unité d'une chaîne qui traverse une variable écartée par le choix. Absent : `pathById`.
   */
  cheminsConnus?: ReadonlyMap<string, string>;
  espace: EspaceColorimetrique;
  graisses: ReadonlySet<string>;
  familles: ReadonlySet<string>;
  /** Les axes que l'export retient, par identifiant de collection. */
  axes: ReadonlyMap<string, AxeDeCollection>;
  /**
   * Les identifiants des modes que le choix écarte. Une variable exportée dont le mode d'une chaîne est écarté
   * ne se cite pas dans ce mode : la chaîne lit sa valeur, comme celle d'une variable non exportée.
   */
  modesEcartes?: ReadonlySet<string>;
  /** Les variables dont `constaterLesAliasesManquants` a déjà dit l'alias introuvable, pour ne pas le redire. */
  dejaDits?: Set<string>;
  /** Les variables d'opacité, chaînes et références de couleurs composées comprises. */
  opacites?: ReadonlySet<string>;
};

/**
 * Ce que la valeur d'une variable de couleur cite : un alias simple (`opacite`
 * nulle) ou une couleur composée, dont la couleur et l'opacité sont chacune un
 * alias ou une valeur. Les deux formes se reconnaissent ici, pour que chaque
 * lecteur de chaîne d'alias les voie.
 */
type MaillonDAlias = {
  couleur: CouleurComposee['couleur'];
  opacite: CouleurComposee['opacite'] | null;
};

function maillonDAlias(raw: unknown): MaillonDAlias | null {
  const composee = couleurComposee(raw);
  if (composee) return composee;
  const alias = firstVariableAlias(raw);
  return alias ? { couleur: { alias }, opacite: null } : null;
}

/** Les alias que la valeur cite : la couleur d'abord, puis l'opacité. */
export function aliasCites(raw: unknown): VariableAlias[] {
  const maillon = maillonDAlias(raw);
  if (!maillon) return [];
  return [
    ...('alias' in maillon.couleur ? [maillon.couleur.alias] : []),
    ...(maillon.opacite && 'alias' in maillon.opacite ? [maillon.opacite.alias] : []),
  ];
}

/**
 * La variable que la chaîne peut lire : une variable exportée, ou une variable connue que le fichier ne publie
 * pas, écartée par le choix ou de library, dont la collection se lit. Une variable que le moteur écarte lui-même
 * (collision de chemin, easing sans courbe) n'en est pas une, M17 : la chaîne s'arrête là, comme avant.
 */
function variableDeLaChaine(id: string, ctx: ExportContext): Variable | undefined {
  const cible = ctx.variableById.get(id);
  if (!cible) return undefined;
  if (ctx.pathById.has(id)) return cible;
  return ctx.cheminsConnus?.has(id) && ctx.collectionById.has(cible.variableCollectionId) ? cible : undefined;
}

/**
 * Le mode de la collection de `variable` qui porte le même nom normalisé que `nom` (le mode que l'export
 * décrit, gardé d'un bout à l'autre de la chaîne), sinon son mode par défaut.
 */
function modeChoisi(variable: Variable, nom: string, ctx: Pick<ExportContext, 'collectionById'>): VariableCollection['modes'][number] | undefined {
  const collection = ctx.collectionById.get(variable.variableCollectionId);
  if (!collection) return undefined;
  return collection.modes.find((candidat) => normalizeName(candidat.name) === nom)
    ?? collection.modes.find((candidat) => candidat.modeId === collection.defaultModeId);
}

/**
 * La valeur d'une variable dans le mode de sa collection qui porte le même nom
 * normalisé que `nom` (le mode que l'export décrit, gardé d'un bout à l'autre de
 * la chaîne), sinon dans son mode par défaut.
 */
export function valeurDansLeMode(variable: Variable, nom: string, ctx: Pick<ExportContext, 'collectionById'>): unknown {
  const mode = modeChoisi(variable, nom, ctx);
  return mode ? variable.valuesByMode[mode.modeId] : undefined;
}

/**
 * Une variable exportée se cite dans le mode `nom` quand le fichier publie ce mode de sa collection : le lecteur
 * la lit alors dans le même mode que la chaîne. Dans un mode que le choix écarte, il la lirait dans le mode par
 * défaut, et la feuille perdrait la valeur de ce mode.
 */
function estCitable(cible: Variable, nom: string, ctx: ExportContext): boolean {
  if (!ctx.pathById.has(cible.id)) return false;
  const mode = modeChoisi(cible, nom, ctx);
  return !(mode && ctx.modesEcartes?.has(mode.modeId));
}

/** Pourquoi une chaîne d'alias ne mène à aucune valeur. */
type CauseDEchec = 'introuvable' | 'cycle' | 'vide' | 'illisible' | 'sans-courbe';

/**
 * `rang` : le rang du maillon fautif, 1 pour la cible de la feuille elle-même ; `nonPubliee` : la chaîne a traversé
 * une variable que le fichier ne cite pas, donc ce que la feuille perd n'est dit nulle part ailleurs ; `variable` :
 * la variable où la chaîne s'arrête, quand elle en nomme une.
 */
type EchecDeChaine = { cause: CauseDEchec; rang: number; nonPubliee: boolean; variable?: Variable };

/** Une opacité rencontrée sur la chaîne : sa fraction, et la première variable exportée citable où son alias aboutit. */
type SourceDOpacite = { fraction: number | null; aliasee: boolean; reference?: string };

type FinDeChaine =
  | { genre: 'citation'; id: string }
  | { genre: 'valeur'; brute: unknown; variable?: Variable }
  | { genre: 'echec' };

type Chaine = {
  fin: FinDeChaine;
  /** Les opacités que la chaîne a traversées, de la feuille jusqu'à sa fin. */
  opacites: SourceDOpacite[];
  echecs: EchecDeChaine[];
};

/** Une valeur écrite d'une seule façon, quel que soit l'ordre de ses clés : le texte canonique du kit, `undefined` compris. */
export function canonique(valeur: unknown): string {
  return canoniser(valeur) ?? 'undefined';
}

/**
 * L'opacité d'une couleur composée, en fraction de 0 à 1. Une opacité liée suit la
 * chaîne de variables FLOAT (nombre, ou alias simple vers une autre variable) ; le
 * nombre où elle aboutit sort de 0 à 100 et se ramène dans [0, 1]. Une cible que la
 * chaîne ne lit pas, un cycle ou une valeur qui n'est pas un nombre fini rendent une
 * fraction nulle. `reference` nomme la première variable exportée citable de la chaîne.
 */
function sourceDOpacite(
  opacite: NonNullable<MaillonDAlias['opacite']>,
  nom: string,
  ctx: ExportContext,
): { source: SourceDOpacite; echecs: EchecDeChaine[] } {
  if ('fraction' in opacite) return { source: { fraction: opacite.fraction, aliasee: false }, echecs: [] };
  const source: SourceDOpacite = { fraction: null, aliasee: true };
  const vus = new Set<string>();
  let nonPubliee = false;
  let rang = 0;
  let id = opacite.alias.id;
  for (;;) {
    rang += 1;
    const echec = (cause: CauseDEchec) => ({ source, echecs: [{ cause, rang, nonPubliee }] });
    if (vus.has(id)) return echec('cycle');
    vus.add(id);
    const cible = variableDeLaChaine(id, ctx);
    if (!cible) return echec('introuvable');
    if (estCitable(cible, nom, ctx)) {
      source.reference ??= id;
    } else {
      nonPubliee = true;
    }
    const valeur = valeurDansLeMode(cible, nom, ctx);
    if (typeof valeur === 'number') {
      if (!Number.isFinite(valeur)) return echec('illisible');
      source.fraction = fractionDOpaciteDeFigma(valeur);
      return { source, echecs: [] };
    }
    if (valeur === undefined) return echec('vide');
    const suivant = firstVariableAlias(valeur);
    if (!suivant) return echec('illisible');
    id = suivant.id;
  }
}

/**
 * La chaîne d'alias qui part de `depart`, lue dans le mode de nom `nom` à chaque maillon.
 *
 * `arret: 'citation'` s'arrête à la première variable exportée citable : la feuille la cite, et le lecteur lit
 * la suite. `arret: 'fin'` va jusqu'au littéral : c'est la couleur finale d'une couleur composée. Une variable
 * non exportée, écartée par le choix ou de library, se lit comme une variable exportée : D2.
 *
 * Quand le maillon est une couleur composée, son opacité entre dans `opacites`, comme celle de chaque couleur
 * composée traversée ensuite.
 */
function suivre(depart: MaillonDAlias, nom: string, ctx: ExportContext, arret: 'citation' | 'fin'): Chaine {
  const chaine: Chaine = { fin: { genre: 'echec' }, opacites: [], echecs: [] };
  const vus = new Set<string>();
  let nonPubliee = false;
  let rang = 0;
  let maillon = depart;
  for (;;) {
    if (maillon.opacite) {
      const { source, echecs } = sourceDOpacite(maillon.opacite, nom, ctx);
      chaine.opacites.push(source);
      chaine.echecs.push(...echecs);
    }
    if ('rgba' in maillon.couleur) {
      chaine.fin = { genre: 'valeur', brute: maillon.couleur.rgba };
      return chaine;
    }
    const id = maillon.couleur.alias.id;
    rang += 1;
    const echec = (cause: CauseDEchec, variable?: Variable): Chaine => {
      chaine.echecs.push({ cause, rang, nonPubliee, ...(variable ? { variable } : {}) });
      chaine.fin = { genre: 'echec' };
      return chaine;
    };
    if (vus.has(id)) return echec('cycle');
    vus.add(id);
    const cible = variableDeLaChaine(id, ctx);
    if (!cible) return echec('introuvable');
    const citable = estCitable(cible, nom, ctx);
    if (!citable) nonPubliee = true;
    const valeur = valeurDansLeMode(cible, nom, ctx);
    if (citable && arret === 'citation') {
      chaine.fin = { genre: 'citation', id };
      return chaine;
    }
    if (valeur === undefined) return echec('vide', cible);
    const suivant = maillonDAlias(valeur);
    if (suivant) {
      maillon = suivant;
      continue;
    }
    chaine.fin = { genre: 'valeur', brute: valeur, variable: cible };
    return chaine;
  }
}

/**
 * La couleur où aboutit la chaîne d'alias qui part de `depart`, avec la chaîne lue. Son alpha est
 * celui de la couleur littérale, multiplié par l'opacité de chaque couleur
 * composée rencontrée, départ compris. Une couleur brute composée termine la
 * chaîne, comme une couleur littérale.
 *
 * À chaque maillon, la variable cible se lit dans le mode de sa collection qui
 * porte le même nom normalisé que `nomDuMode`, sinon dans son mode par défaut, pour la couleur
 * comme pour l'opacité, qu'elle soit exportée ou non. Une cible que la chaîne ne lit pas, un cycle
 * ou une valeur qui n'est pas une couleur rendent une couleur nulle : la valeur publiée est alors
 * `null`, comme celle d'un alias vers une variable absente.
 */
function couleurFinale(depart: MaillonDAlias, nomDuMode: string, ctx: ExportContext): { couleur: RGBA | null; chaine: Chaine } {
  const chaine = suivre(depart, normalizeName(nomDuMode), ctx, 'fin');
  if (chaine.fin.genre !== 'valeur' || chaine.opacites.some(({ fraction }) => fraction === null)) return { couleur: null, chaine };
  const valeur = chaine.fin.brute;
  if (!valeur || typeof valeur !== 'object') return { couleur: null, chaine };
  const { r, g, b, a } = valeur as Partial<RGBA>;
  if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number') return { couleur: null, chaine };
  const produit = chaine.opacites.reduce((total, { fraction }) => total * (fraction as number), 1);
  return { couleur: { r, g, b, a: (typeof a === 'number' ? a : 1) * produit }, chaine };
}

/** Ce que le designer lit d'un alias dont la cible n'est pas publiée : la phrase est la même pour `constaterLesAliasesManquants` et pour une chaîne D2. */
function constatDeLAliasManquant(easingEcartee?: string): Constat {
  return easingEcartee !== undefined
    ? {
      famille: 'fichier',
      manque: `elle cite la variable « ${easingEcartee} », que le fichier de tokens ne publie pas.`,
      impact: 'Le développeur n’aura pas sa valeur.',
      action: `Choisissez Linear ou Custom bezier pour « ${easingEcartee} », puis réexportez.`,
    }
    : {
      famille: 'fichier',
      manque: 'elle cite une variable introuvable.',
      impact: 'Le développeur n’aura pas sa valeur.',
      action: 'Remplacez sa référence par une variable accessible dans Figma, puis réexportez.',
    };
}

/**
 * Dit une chaîne d'alias qui ne mène à aucune valeur. La cible de la feuille elle-même, absente du fichier,
 * reste dite par `constaterLesAliasesManquants`. Une chaîne qui ne traverse que des variables exportées
 * reste dite par la variable fautive, qui est exportée : seule une chaîne qui en traverse une que le fichier
 * ne cite pas perd une valeur sans que rien d'autre la dise.
 */
function direLEchec(variable: Variable, echec: EchecDeChaine, warnings: string[], dits: Set<string>, ctx: ExportContext): void {
  if (!echec.nonPubliee || (echec.cause === 'introuvable' && echec.rang === 1)) return;
  const cle = `${echec.cause}\u0000${echec.variable?.id ?? ''}`;
  if (dits.has(cle)) return;
  dits.add(cle);
  const sujet = `Variable « ${variable.name} »`;
  switch (echec.cause) {
    case 'introuvable':
      // Une seule phrase par variable, comme `constaterLesAliasesManquants`.
      if (ctx.dejaDits?.has(variable.id)) return;
      ctx.dejaDits?.add(variable.id);
      pousserSansNode(warnings, sujet, constatDeLAliasManquant());
      return;
    case 'sans-courbe':
      pousserSansNode(warnings, sujet, constatDeLAliasManquant(echec.variable?.name ?? ''));
      return;
    case 'cycle':
      pousserSansNode(warnings, sujet, {
        famille: 'fichier',
        manque: 'les liaisons entre ces variables forment une boucle.',
        impact: 'Le développeur n’aura pas sa valeur.',
        action: 'Dans la fenêtre Variables de Figma, remplacez une liaison de la boucle par une valeur. Actualisez ensuite dans le plugin.',
      });
      return;
    case 'vide':
      pousserSansNode(warnings, sujet, {
        famille: 'fichier',
        manque: `elle cite « ${echec.variable?.name ?? ''} », qui n’a pas de valeur dans ce mode.`,
        impact: 'Le développeur n’aura pas sa valeur.',
        action: 'Dans la fenêtre Variables de Figma, donnez une valeur à la variable dans ce mode. Actualisez ensuite dans le plugin.',
      });
      return;
    case 'illisible':
      pousserSansNode(warnings, sujet, {
        famille: 'fichier',
        manque: 'la valeur de la variable liée est illisible.',
        impact: 'Le développeur n’aura pas sa valeur.',
        action: 'Dans la fenêtre Variables de Figma, vérifiez le type et la valeur des variables liées. Actualisez ensuite dans le plugin.',
      });
  }
}

/**
 * Le littéral où une chaîne aboutit, quand il ne se lit pas comme une valeur du type de la feuille : une couleur sans
 * canaux, un nombre qui n'en est pas un, un easing sans courbe. Le fichier écrirait sinon un objet de l'API Figma.
 */
function litteralIllisible(type: VariableResolvedDataType, brute: unknown, finale: Variable | undefined): EchecDeChaine | null {
  const echec = (cause: CauseDEchec): EchecDeChaine => ({ cause, rang: 0, nonPubliee: true, ...(finale ? { variable: finale } : {}) });
  switch (type) {
    case 'COLOR': {
      const { r, g, b } = (brute && typeof brute === 'object' ? brute : {}) as Partial<RGBA>;
      return typeof r === 'number' && typeof g === 'number' && typeof b === 'number' ? null : echec('illisible');
    }
    case 'FLOAT':
    case 'TIMING':
      return typeof brute === 'number' && Number.isFinite(brute) ? null : echec('illisible');
    case 'BOOLEAN':
      return typeof brute === 'boolean' ? null : echec('illisible');
    case 'STRING':
      return typeof brute === 'string' ? null : echec('illisible');
    case 'EASING':
      return 'courbe' in courbeDeToken(brute) ? null : echec('sans-courbe');
  }
  return typeInconnu(type);
}

/**
 * Remonte la chaîne d'alias jusqu'au token racine (via le mode par défaut de
 * chaque collection). Figma garde le même `resolvedType` le long d'une
 * chaîne, mais le nom change à chaque maillon : la décision d'unité
 * (dimension vs number) doit donc se prendre sur le groupe de la racine.
 * Ex. `lineheight` alias `spacing` (des px) → dimension, pas number.
 * Le Set `seen` protège d'une boucle d'alias accidentelle.
 */
function resolveRoot(variable: Variable, ctx: ExportContext): Variable {
  let current = variable;
  const seen = new Set<string>([variable.id]);
  for (;;) {
    const collection = ctx.collectionById.get(current.variableCollectionId);
    if (!collection) break;
    const maillon = maillonDAlias(current.valuesByMode[collection.defaultModeId]);
    const alias = maillon && 'alias' in maillon.couleur ? maillon.couleur.alias : undefined;
    const next = alias ? ctx.variableById.get(alias.id) : undefined;
    if (!next || seen.has(next.id)) break;
    seen.add(next.id);
    current = next;
  }
  return current;
}

/**
 * Le type d'une feuille, et la précédence entre les deux décisions prises sur
 * des variables `STRING`.
 *
 * `graissesNumeriques` passe en premier, et `famillesDeTokens` ne reçoit que
 * les variables qu'elle n'a pas retenues : les deux ensembles sont donc
 * disjoints par construction, et aucune variable ne peut recevoir deux types.
 */
function typeDeFeuille(
  variable: Variable,
  root: Variable,
  rootPath: string,
  ctx: ExportContext,
): string {
  if (ctx.graisses.has(variable.id)) return 'number';
  if (ctx.familles.has(variable.id)) return 'fontFamily';
  if (variable.resolvedType === 'FLOAT' && ctx.opacites?.has(variable.id)) return 'number';
  return dtcgType(root.resolvedType, rootPath, root.scopes);
}

/**
 * Construit un token DTCG :
 * - valeur directe → littérale (hex, px, nombre…) ;
 * - alias → référence `"{chemin.cible}"`, jamais la valeur résolue ;
 * - collection multi-mode (ex. Brand Tokens, 1 mode = 1 marque) → tous les
 *   modes sous `$extensions["com.ucm.modes"]`, rien n'est perdu.
 */
export function buildLeaf(
  variable: Variable,
  collection: VariableCollection,
  ctx: ExportContext,
  warnings: string[],
): DtcgLeaf {
  const pathById = ctx.pathById;
  const path = pathById.get(variable.id) ?? normalizeName(variable.name);
  const root = resolveRoot(variable, ctx);
  const rootPath = (ctx.cheminsConnus ?? pathById).get(root.id) ?? path;
  const graisse = ctx.graisses.has(variable.id);
  const $type = typeDeFeuille(variable, root, rootPath, ctx);

  // Le mode par défaut est lu pour `$value` puis pour `com.ucm.modes` : son absence ne se dit qu'une fois.
  const modesSansValeur = new Set<string>();
  const valueForMode = (modeId: string): unknown => {
    const raw = variable.valuesByMode[modeId];
    const mode = collection.modes.find((candidate) => candidate.modeId === modeId);
    if (raw === undefined) {
      if (modesSansValeur.has(modeId)) return null;
      modesSansValeur.add(modeId);
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: mode
          ? `le mode « ${mode.name} » n’a pas de valeur.`
          : 'un de ses modes n’a pas de valeur.',
        impact: 'Le développeur n’aura aucune valeur pour ce mode.',
        action: 'Dans la fenêtre Variables de Figma, donnez une valeur à la variable dans ce mode. Actualisez ensuite dans le plugin.',
      });
      return null;
    }
    return formater(raw, mode?.name ?? '');
  };

  const dits = new Set<string>();
  const dire = (echec: EchecDeChaine) => direLEchec(variable, echec, warnings, dits, ctx);
  // Une valeur n'est lue qu'une fois par nom de mode : `$value`, `com.ucm.modes` et `com.ucm.aliasOpacity` la partagent.
  const citations = new Map<unknown, Map<string, Chaine>>();
  const finales = new Map<unknown, Map<string, ReturnType<typeof couleurFinale>>>();
  const memoire = <T>(table: Map<unknown, Map<string, T>>, raw: unknown, nom: string, lire: () => T): T => {
    let parNom = table.get(raw);
    if (!parNom) table.set(raw, parNom = new Map());
    if (!parNom.has(nom)) parNom.set(nom, lire());
    return parNom.get(nom) as T;
  };
  const chaineDe = (raw: unknown, maillon: MaillonDAlias, nomDuMode: string): Chaine => {
    const nom = normalizeName(nomDuMode);
    return memoire(citations, raw, nom, () => {
      const chaine = suivre(maillon, nom, ctx, 'citation');
      chaine.echecs.forEach(dire);
      return chaine;
    });
  };
  const finaleDe = (raw: unknown, maillon: MaillonDAlias, nomDuMode: string) => {
    return memoire(finales, raw, normalizeName(nomDuMode), () => {
      const finale = couleurFinale(maillon, nomDuMode, ctx);
      finale.chaine.echecs.forEach(dire);
      return finale;
    });
  };

  /** Un littéral dans la forme de `$value`. Chaque littéral d'une graisse `number` est un nom que la table connaît. */
  const litteral = (brute: VariableValue): unknown => {
    // Une surcharge d'extension n'entre pas dans la décision de graisse : un nom qu'elle seule porte reste la chaîne de Figma.
    if (graisse) return estStyleItalique(brute) || chasseDuStyle(brute) !== null ? brute : poidsDeGraisse(brute) ?? brute;
    return formatValue(brute, variable.resolvedType, rootPath, ctx.opacites?.has(variable.id) ? ['OPACITY'] : root.scopes, ctx.espace);
  };

  /**
   * Une valeur de Figma dans la forme de `$value` : référence pour un alias
   * simple vers une variable exportée, couleur finale pour une couleur composée
   * (la référence et l'opacité vont dans `com.ucm.aliasOpacity`), littéral sinon.
   * Un alias dont la chaîne traverse une variable que le fichier ne publie pas
   * s'arrête à la première variable exportée qu'elle atteint, et s'écrit en valeur
   * finale quand elle n'en atteint aucune : D2. Si la chaîne traverse une opacité, la feuille
   * prend la forme d'une couleur composée. `nomDuMode` est le mode que la valeur décrit :
   * il guide la chaîne.
   */
  function formater(raw: VariableValue, nomDuMode: string): unknown {
    const maillon = maillonDAlias(raw);
    if (!maillon) return litteral(raw);
    const chaine = chaineDe(raw, maillon, nomDuMode);
    if (maillon.opacite === null && chaine.opacites.length === 0) {
      const fin = chaine.fin;
      if (fin.genre === 'citation') return `{${pathById.get(fin.id)}}`;
      if (fin.genre === 'echec') return null;
      const illisible = litteralIllisible(variable.resolvedType, fin.brute, fin.variable);
      if (illisible) {
        dire(illisible);
        return null;
      }
      return litteral(fin.brute as VariableValue);
    }
    const { couleur } = finaleDe(raw, maillon, nomDuMode);
    return couleur ? couleurDtcg(couleur, ctx.espace) : null;
  }

  /**
   * L'entrée de `com.ucm.aliasOpacity` d'une valeur, ou null quand sa chaîne ne traverse aucune opacité.
   * `reference` cite la première variable exportée côté couleur, et manque quand la chaîne n'en rencontre
   * aucune : le lecteur lit un `null` comme une variable absente. `opacity` porte le produit des opacités
   * traversées avant cette variable, ou sur toute la chaîne sans elle. `opacityReference` n'est écrit que
   * si l'opacité est la valeur d'une seule variable exportée, sans autre opacité traversée : le lecteur lit
   * `opacityReference` avant `opacity` et perdrait sinon un facteur sans message.
   */
  function entreeDOpacite(raw: VariableValue, nomDuMode: string) {
    const maillon = maillonDAlias(raw);
    if (!maillon) return null;
    const { opacites, fin } = chaineDe(raw, maillon, nomDuMode);
    if (opacites.length === 0) return null;
    const citee = (id: string) => `{${pathById.get(id)}}`;
    const reference = 'alias' in maillon.couleur
      ? fin.genre === 'citation' ? citee(fin.id) : fin.genre === 'echec' ? null : undefined
      : undefined;
    const opacity = opacites.some(({ fraction }) => fraction === null)
      ? null
      : opacites.reduce((produit, { fraction }) => produit * (fraction as number), 1);
    const seule = opacites.length === 1 && opacites[0].aliasee ? opacites[0] : undefined;
    const opacityReference = seule === undefined ? undefined
      : seule.reference !== undefined ? citee(seule.reference)
        : seule.fraction === null ? null : undefined;
    return {
      ...(reference !== undefined ? { reference } : {}),
      opacity,
      ...(opacityReference !== undefined ? { opacityReference } : {}),
    };
  }

  /**
   * Une surcharge d'extension, mise en forme comme un mode. La décision de
   * graisse ne lit pas les surcharges : un nom qu'elle ne connaît pas reste la
   * chaîne de Figma dans une feuille `number`, ce que le designer doit savoir.
   */
  const formaterSurcharge = (raw: VariableValue, extension: ExtensionDeCollection, mode: string, nomRacine: string): unknown => {
    if (graisse && typeof raw === 'string' && (poidsDeGraisse(raw) === null || estStyleItalique(raw) || chasseDuStyle(raw) !== null)) {
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: `dans le mode « ${mode} » de la collection « ${extension.collection.name} », sa graisse « ${raw} » n’est pas un nom de graisse connu.`,
        impact: 'Le développeur ne pourra pas générer la feuille CSS des tokens.',
        action: 'Choisissez un nom de graisse standard, comme Regular ou Bold, puis réexportez.',
      });
    }
    // La chaîne D2 garde le nom du mode racine ; le nom Figma ne sert qu'aux messages.
    return formater(raw, nomRacine);
  };

  // `$value` porte la valeur du mode que `default` nomme dans l'axe : une autre version de la collection d'une library, qui
  // prend l'axe de la principale, peut avoir un autre mode par défaut que lui.
  const axe = ctx.axes.get(collection.id);
  const modeDeValue = (axe && collection.modes.find((mode) => normalizeName(mode.name) === axe.defaut)) || undefined;
  const leaf: DtcgLeaf = { $value: valueForMode(modeDeValue?.modeId ?? collection.defaultModeId), $type };
  if (typeof variable.description === 'string' && variable.description.trim() !== '') leaf.$description = variable.description;
  // Ordre des clés de `$extensions`, stable : identité, axe, modes, surcharges, puis
  // `com.ucm.aliasOpacity`, toujours en dernier.
  const extensions: Record<string, unknown> = {};
  // La `key` est celle que Figma donne à chaque variable ; un double de test peut
  // n'en avoir aucune, et la feuille n'écrit alors pas de clé vide.
  if (typeof variable.key === 'string' && variable.key !== '') extensions[EXTENSION_ID_TOKENS] = variable.key;

  // Une collection à un seul mode n'écrit ses modes que si elle est un axe,
  // c'est-à-dire si des extensions la surchargent. `collection` porte les seuls
  // modes que l'export publie : un mode écarté par le choix n'entre dans aucune
  // des boucles qui suivent.
  if (collection.modes.length > 1 || ctx.axes.has(collection.id)) {
    // Les noms de modes viennent de Figma. Une `Map` n'a aucune clé héritée, là
    // où un objet littéral prendrait un mode « constructor » pour un doublon
    // déjà présent et laisserait « __proto__ » fixer son prototype : une marque
    // entière quitterait `tokens.json` sans qu'aucun avertissement ne le dise.
    const modes = new Map<string, unknown>();
    // Premier conservé si deux noms se normalisent pareil ; c'est
    // `modeCollisionWarnings` qui le signale.
    for (const mode of collection.modes) {
      const modeName = normalizeName(mode.name);
      if (!modes.has(modeName)) modes.set(modeName, valueForMode(mode.modeId));
    }
    // Une feuille ne nomme son axe que si l'export l'a retenu : sans axe, un
    // lecteur sait que la collection a été écartée et que le compte rendu dit
    // pourquoi.
    const surcharges = axe ? surchargesDeLaVariable(variable, axe, formaterSurcharge) : null;
    if (axe) {
      extensions[EXTENSION_AXE_TOKENS] = axe.cle;
      extensions[EXTENSION_MODES_TOKENS] = Object.fromEntries(modes);
      if (surcharges) extensions[EXTENSION_SURCHARGES_TOKENS] = surcharges;
    } else {
      extensions[EXTENSION_MODES_TOKENS] = Object.fromEntries(modes);
    }
  }

  // Écrite en dernier, y compris pour une collection à un seul mode : la clé
  // n'existe que pour les modes dont la valeur est un alias avec opacité.
  const opacites = new Map<string, { reference?: string | null; opacity: number | null; opacityReference?: string | null }>();
  const nomsVus = new Set<string>();
  for (const mode of collection.modes) {
    const nom = normalizeName(mode.name);
    // Premier conservé, comme pour `com.ucm.modes`.
    if (nomsVus.has(nom)) continue;
    nomsVus.add(nom);
    const entree = entreeDOpacite(variable.valuesByMode[mode.modeId], mode.name);
    if (entree) opacites.set(nom, entree);
  }
  if (opacites.size > 0) extensions[EXTENSION_ALIAS_OPACITE_TOKENS] = Object.fromEntries(opacites);
  if (Object.keys(extensions).length > 0) leaf.$extensions = extensions;

  return leaf;
}

/**
 * Les surcharges d'une variable dans les extensions de son axe, creuses : seuls
 * les couples d'extension et de mode surchargés sont écrits, chaque mode sous le
 * nom du mode de la collection racine. `null` quand aucune extension ne la
 * surcharge.
 */
function surchargesDeLaVariable(
  variable: Variable,
  axe: AxeDeCollection,
  formater: (raw: VariableValue, extension: ExtensionDeCollection, nomFigmaDuMode: string, nomRacine: string) => unknown,
): Record<string, Record<string, unknown>> | null {
  const surcharges = new Map<string, Record<string, unknown>>();
  for (const extension of axe.extensions) {
    const parMode = Object.prototype.hasOwnProperty.call(extension.collection.variableOverrides, variable.id)
      ? extension.collection.variableOverrides[variable.id]
      : undefined;
    if (!parMode) continue;
    const valeurs = new Map<string, unknown>();
    for (const [modeId, raw] of Object.entries(parMode)) {
      const mode = extension.modeRacine.get(modeId);
      const nomFigma = extension.collection.modes.find((candidat) => candidat.modeId === modeId)?.name ?? modeId;
      if (mode !== undefined && !valeurs.has(mode)) valeurs.set(mode, formater(raw, extension, nomFigma, mode));
    }
    if (valeurs.size > 0) surcharges.set(extension.nom, Object.fromEntries(valeurs));
  }
  return surcharges.size === 0 ? null : Object.fromEntries(surcharges);
}

/**
 * Insère une feuille dans l'arbre en suivant son chemin pointé.
 * Un emplacement déjà occupé est toujours conservé, qu'il porte un groupe ou
 * une autre feuille : écraser reviendrait à perdre une variable en silence.
 *
 * Les segments viennent des noms Figma : ils sont lus et écrits en propriétés
 * propres. Un groupe nommé `constructor` passerait sinon pour un emplacement
 * occupé, et `__proto__` écrirait dans le prototype : le token quitterait le
 * fichier sans un mot.
 */
export function insert(tree: DtcgTree, path: string, leaf: DtcgLeaf, warnings: string[]): boolean {
  const segments = path.split('.').filter(Boolean);
  if (segments.length === 0) return false;

  const own = (node: DtcgTree, key: string) =>
    (Object.prototype.hasOwnProperty.call(node, key) ? node[key] : undefined);
  const set = (node: DtcgTree, key: string, value: DtcgTree | DtcgLeaf) => {
    Object.defineProperty(node, key, {
      value, enumerable: true, writable: true, configurable: true,
    });
  };

  let node = tree;
  for (let index = 0; index < segments.length - 1; index += 1) {
    const key = segments[index];
    const existing = own(node, key);
    // Un groupe ne peut pas traverser une feuille existante.
    if (existing && '$value' in existing) {
      pousserSansNode(warnings, `Token « ${path} »`, {
        famille: 'fichier',
        manque: 'un autre token porte déjà le nom d’un de ses groupes.',
        impact: 'Le développeur n’aura pas ce token.',
        action: 'Renommez ou déplacez l’un des deux, puis réexportez.',
      });
      return false;
    }
    if (!existing) set(node, key, {});
    node = node[key] as DtcgTree;
  }

  const lastKey = segments[segments.length - 1];
  const existing = own(node, lastKey);
  if (existing) {
    pousserSansNode(warnings, `Token « ${path} »`, '$value' in existing
      ? {
        famille: 'fichier',
        manque: 'un autre token porte déjà ce nom.',
        impact: 'Seul le premier est exporté.',
        action: 'Renommez l’un des deux, puis réexportez.',
      }
      : {
        famille: 'fichier',
        manque: 'un groupe de tokens porte déjà ce nom.',
        impact: 'Le développeur n’aura pas ce token.',
        action: 'Renommez ou déplacez l’un des deux, puis réexportez.',
      });
    return false;
  }
  set(node, lastKey, leaf);
  return true;
}

/**
 * Signale les collections dont deux modes portent le même nom une fois
 * normalisé (« Marque 2 » et « marque-2 ») : leurs valeurs se retrouveraient
 * sous une seule clé de `$extensions`, et une marque disparaîtrait.
 *
 * Contrôlé une fois par collection, jamais dans `buildLeaf` : le même message
 * y serait répété pour chacune des centaines de variables de la collection.
 */
export function modeCollisionWarnings(collections: VariableCollection[]): PointACorriger[] {
  const points: PointACorriger[] = [];

  for (const collection of collections) {
    // Une collection étendue hérite des modes de sa racine : la collision y est
    // déjà nommée une fois.
    if (estUneExtension(collection)) continue;
    const parNom = new Map<string, number>();
    for (const mode of collection.modes) {
      const name = normalizeName(mode.name);
      parNom.set(name, (parNom.get(name) ?? 0) + 1);
    }
    // Une collision écarte aussi l'axe, sans second constat : l'impact le dit ici.
    for (const [name, nombre] of parNom) {
      if (nombre < 2) continue;
      points.push(pointDe(`Collection « ${collection.name} »`, {
        famille: 'fichier',
        manque: `${nombre === 2 ? 'deux' : nombre} de ses modes donnent le même nom « ${name} » dans le fichier de tokens.`,
        impact: 'Le développeur n’aura que les valeurs du premier, et ne pourra pas générer les modes de cette collection.',
        action: nombre === 2
          ? `Renommez l'un des deux, puis réexportez.`
          : 'Renommez-les pour que leurs noms diffèrent, puis réexportez.',
      }));
    }
  }

  return points;
}

/**
 * Une collection étendue d'un axe : son nom d'extension, en un segment, sa
 * parente, `base` pour la collection racine, et le nom du mode racine de chacun
 * de ses modes.
 */
export type ExtensionDeCollection = {
  nom: string;
  parent: string;
  collection: ExtendedVariableCollection;
  modeRacine: Map<string, string>;
};

/** L'axe qu'une collection à plusieurs modes donne au fichier : sa clé, ses modes normalisés, son défaut et ses extensions. */
export type AxeDeCollection = { cle: string; modes: string[]; defaut: string; extensions: ExtensionDeCollection[] };

const IMPACT_SANS_AXE = 'Le développeur ne pourra pas générer les modes de cette collection.';

/**
 * Vrai pour une collection étendue (plan Enterprise). Ses variables et ses modes
 * sont ceux de sa collection racine : elle ne compte ni comme un axe, ni comme
 * des variables de plus.
 */
export function estUneExtension(collection: VariableCollection): boolean {
  return collection.isExtension === true;
}

/** Lit les champs d'extension après le jugement d'estUneExtension. */
export const commeExtension = (collection: VariableCollection) => collection as unknown as ExtendedVariableCollection;

/** Le nom d'extension d'une collection étendue : son nom normalisé, en un seul segment. */
const nomDExtension = (collection: VariableCollection | ExtendedVariableCollection) =>
  normalizeName(collection.name).replace(/\./g, '-');

/**
 * Le nom CSS d'une extension, que `ucm tokens css` écrit dans ses variables
 * intermédiaires. Deux noms d'extension distincts peuvent donner le même.
 */
const nomCssDExtension = (collection: VariableCollection | ExtendedVariableCollection) =>
  tokenCssVariable(nomDExtension(collection)).slice(2);

/**
 * Les extensions d'une collection racine, ou `[]` sous un constat quand le nom
 * CSS de l'une d'elles est vide ou vaut `base`, quand deux donnent le même nom
 * CSS, ou quand une parente n'est pas dans le fichier.
 */
function extensionsDeLaCollection(
  racine: VariableCollection,
  collections: VariableCollection[],
  points: PointACorriger[],
): ExtensionDeCollection[] {
  const etendues = collections.filter(estUneExtension).map(commeExtension)
    .filter((collection) => collection.rootVariableCollectionId === racine.id);
  if (etendues.length === 0) return [];

  const impact = `Le développeur ne pourra pas générer les extensions de la collection « ${racine.name} ».`;
  const parId = new Map(etendues.map((collection) => [collection.id, collection]));
  let ecartees = false;

  for (const collection of etendues.filter((candidate) => nomCssDExtension(candidate) === '')) {
    ecartees = true;
    points.push(pointDe(`Collection « ${collection.name} »`, {
      famille: 'fichier',
      manque: 'son nom ne donne aucun nom d’extension.',
      impact,
      action: 'Donnez à la collection étendue un nom qui contient une lettre ou un chiffre, puis réexportez.',
    }));
  }
  for (const collection of etendues.filter((candidate) => nomCssDExtension(candidate) === MODE_DE_BASE)) {
    ecartees = true;
    points.push(pointDe(`Collection « ${collection.name} »`, {
      famille: 'fichier',
      manque: `son nom donne l’extension « base », qui désigne la collection « ${racine.name} » elle-même.`,
      impact,
      action: 'Renommez la collection étendue, puis réexportez.',
    }));
  }
  const parNom = new Map<string, ExtendedVariableCollection[]>();
  for (const collection of etendues) {
    const nom = nomCssDExtension(collection);
    if (nom === '' || nom === MODE_DE_BASE) continue;
    parNom.set(nom, [...(parNom.get(nom) ?? []), collection]);
  }
  for (const [nom, porteurs] of parNom) {
    if (porteurs.length < 2) continue;
    ecartees = true;
    points.push(pointDe(`Collections ${porteurs.map(({ name }) => `« ${name} »`).join(' et ')}`, {
      famille: 'fichier',
      manque: `leurs noms donnent la même extension « ${nom} » de la collection « ${racine.name} ».`,
      impact,
      action: 'Renommez les collections étendues pour que leurs noms diffèrent, puis réexportez.',
    }));
  }
  for (const collection of etendues) {
    if (collection.parentVariableCollectionId === racine.id || parId.has(collection.parentVariableCollectionId)) continue;
    ecartees = true;
    points.push(pointDe(`Collection « ${collection.name} »`, {
      famille: 'fichier',
      manque: 'elle étend une collection qui n’est pas dans ce fichier.',
      impact,
      action: 'Exportez les tokens depuis le fichier qui contient cette collection et sa parente.',
    }));
  }
  if (ecartees) return [];

  const nomRacine = new Map(racine.modes.map((mode) => [mode.modeId, normalizeName(mode.name)]));
  const versRacine = remonteeVersLaRacine(racine, etendues);

  return etendues.map((collection) => ({
    nom: nomDExtension(collection),
    parent: collection.parentVariableCollectionId === racine.id
      ? MODE_DE_BASE
      : nomDExtension(parId.get(collection.parentVariableCollectionId) as ExtendedVariableCollection),
    collection,
    modeRacine: new Map(collection.modes.flatMap((mode) => {
      const nom = nomRacine.get(versRacine(mode.modeId) ?? '');
      return nom === undefined ? [] : [[mode.modeId, nom] as [string, string]];
    })),
  }));
}

/**
 * Les axes que l'export retient, par identifiant de collection, et les constats
 * qui écartent les autres. Une collection à un seul mode n'est pas un axe.
 *
 * La clé d'un axe est le préfixe de sa collection (`prefixeDeCollection`). Un
 * préfixe vide ou partagé par deux collections à modes, un mode sans nom ou en
 * collision, et un défaut introuvable écartent l'axe : ses feuilles gardent
 * `com.ucm.modes` sans `com.ucm.axis`. La collision de deux modes est déjà
 * nommée par `modeCollisionWarnings`, et ne reçoit pas de second constat.
 */
export function axesDesCollections(
  collections: VariableCollection[],
): { axes: Map<string, AxeDeCollection>; points: PointACorriger[] } {
  const points: PointACorriger[] = [];
  const extensionsLocales = collections.filter(estUneExtension).map(commeExtension);
  const qualifiees = new Map<string, AxeDeCollection>();
  const inventaire = collections.map((collection) => ({
    id: collection.id, nom: collection.name, nombreDeModes: collection.modes.length,
    extension: estUneExtension(collection),
    ...(estUneExtension(collection) ? { racine: commeExtension(collection).rootVariableCollectionId } : {}),
    source: collection,
  }));
  const decision = deciderAxesDesCollections(inventaire, {
    refuser(motif, porteurs, cle) {
      if (motif === 'prefixe-vide') {
        for (const { source: collection } of porteurs) {
          points.push(pointDe(`Collection « ${collection.name} »`, {
            famille: 'fichier',
            manque: 'son nom ne donne aucun préfixe de token.',
            impact: IMPACT_SANS_AXE,
            action: 'Donnez à la collection un nom qui contient une lettre ou un chiffre, puis réexportez.',
          }));
        }
      } else {
        points.push(pointDe(`Collections ${porteurs.map(({ nom }) => `« ${nom} »`).join(' et ')}`, {
          famille: 'fichier',
          manque: `leurs noms donnent le même préfixe « ${cle} » dans le fichier de tokens.`,
          impact: 'Le développeur ne pourra pas générer les modes de ces collections.',
          action: 'Renommez les collections pour que leurs noms diffèrent, puis réexportez.',
        }));
      }
    },
    qualifier({ source: collection }, cle) {
      const modes = collection.modes.map((mode) => normalizeName(mode.name));
      if (modes.includes('')) {
        points.push(pointDe(`Collection « ${collection.name} »`, {
          famille: 'fichier',
          manque: 'un de ses modes n’a pas de nom.',
          impact: IMPACT_SANS_AXE,
          action: 'Nommez chaque mode de la collection, puis réexportez.',
        }));
        return null;
      }
      if (new Set(modes).size !== modes.length) return null;
      const defaut = collection.modes.find((mode) => mode.modeId === collection.defaultModeId);
      if (!defaut) {
        points.push(pointDe(`Collection « ${collection.name} »`, {
          famille: 'fichier',
          manque: 'son mode par défaut est introuvable.',
          impact: IMPACT_SANS_AXE,
          action: 'Choisissez de nouveau le mode par défaut de la collection, puis réexportez.',
        }));
        return null;
      }
      const extensions = extensionsDeLaCollection(collection, collections, points);
      if (modes.length < 2 && extensions.length === 0) return null;
      qualifiees.set(collection.id, { cle, modes, defaut: normalizeName(defaut.name), extensions });
      return { extensions: extensions.length > 0 };
    },
    conflitDExtensions(a, b) {
      points.push(pointDe(`Collection « ${b.nom} »`, {
        famille: 'fichier',
        manque: `son nom donne le préfixe « ${qualifiees.get(b.id)?.cle} », que le fichier de tokens réserve aux `
          + `collections étendues de « ${a.nom} ».`,
        impact: `Le développeur ne pourra pas générer les extensions de la collection « ${a.nom} ».`,
        action: `Renommez la collection « ${b.nom} », puis réexportez.`,
      }));
    },
  });
  const axes = new Map<string, AxeDeCollection>();
  for (const [id, axe] of decision.axes) {
    const qualifiee = qualifiees.get(id)!;
    axes.set(id, axe.extensions ? qualifiee : { ...qualifiee, extensions: [] });
  }

  // L'extension locale d'une collection de bibliothèque surcharge des variables
  // que ce fichier ne contient pas : aucun axe ne la reçoit.
  const locales = new Set(collections.filter((collection) => !estUneExtension(collection)).map(({ id }) => id));
  const parRacineDistante = new Map<string, ExtendedVariableCollection[]>();
  for (const extension of extensionsLocales) {
    if (locales.has(extension.rootVariableCollectionId)) continue;
    const racine = extension.rootVariableCollectionId;
    parRacineDistante.set(racine, [...(parRacineDistante.get(racine) ?? []), extension]);
  }
  for (const porteurs of parRacineDistante.values()) {
    const seule = porteurs.length === 1;
    points.push(pointDe(
      seule
        ? `Collection « ${porteurs[0].name} »`
        : `Collections ${porteurs.map(({ name }) => `« ${name} »`).join(' et ')}`,
      {
        famille: 'fichier',
        manque: seule
          ? 'elle étend une collection d’une library.'
          : 'elles étendent une collection d’une library.',
        impact: seule ? 'Les valeurs modifiées dans cette collection étendue ne seront pas exportées.' : 'Les valeurs modifiées dans ces collections étendues ne seront pas exportées.',
        action: seule
          ? 'Créez la collection étendue dans le fichier de la library, puis réexportez depuis ce fichier.'
          : 'Créez les collections étendues dans le fichier de la library, puis réexportez depuis ce fichier.',
      },
    ));
  }
  return { axes, points };
}

/** Une feuille exportée dont la collection porte plusieurs modes. */
type FeuilleAModes = { variable: Variable; collection: VariableCollection; leaf: DtcgLeaf };

/** Ce qu'un type de token est, dans les mots d'un designer. */
const LIBELLES_DE_TYPE: Record<string, string> = {
  color: 'une couleur',
  dimension: 'une longueur',
  number: 'un nombre sans unité',
  fontFamily: 'une famille typographique',
  string: 'un texte',
  boolean: 'un booléen',
  duration: 'une durée',
  cubicBezier: 'une courbe',
};

/**
 * Nomme chaque mode où une variable cite une variable d'un autre type de token.
 *
 * L'axe reste publié. Le type d'une feuille se décide sur la chaîne du mode par
 * défaut : un autre mode qui cite un autre type rend cette décision fausse pour
 * lui, et le contrôle typographique du kit comme `ucm tokens css` le refusent.
 */
function constatsDeTypesParMode(
  feuilles: FeuilleAModes[],
  typeParChemin: ReadonlyMap<string, string>,
  variableByPath: ReadonlyMap<string, Variable>,
  axes: ReadonlyMap<string, AxeDeCollection>,
  warnings: string[],
): void {
  for (const { variable, collection, leaf } of feuilles) {
    /** `ou` situe la valeur pour le designer : « le mode « Dark » », ou ce mode dans une collection étendue. */
    const constater = (valeur: unknown, ou: string) => {
      const cible = typeof valeur === 'string' ? /^\{(.+)\}$/.exec(valeur)?.[1] : undefined;
      const typeCible = cible === undefined ? undefined : typeParChemin.get(cible);
      if (cible === undefined || typeCible === undefined || typeCible === leaf.$type) return;
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: `dans ${ou}, elle cite « ${variableByPath.get(cible)?.name ?? cible} », `
          + `qui est ${LIBELLES_DE_TYPE[typeCible] ?? typeCible}, alors qu’elle est `
          + `${LIBELLES_DE_TYPE[leaf.$type] ?? leaf.$type}.`,
        impact: 'Le développeur ne pourra pas générer la feuille CSS des tokens.',
        action: 'Liez dans ce mode une variable du même type, puis réexportez.',
      });
    };

    const modes = (leaf.$extensions?.[EXTENSION_MODES_TOKENS] ?? {}) as Record<string, unknown>;
    for (const mode of collection.modes) constater(modes[normalizeName(mode.name)], `le mode « ${mode.name} »`);

    const surcharges = (leaf.$extensions?.[EXTENSION_SURCHARGES_TOKENS] ?? {}) as Record<string, Record<string, unknown>>;
    for (const extension of axes.get(collection.id)?.extensions ?? []) {
      const parMode = Object.prototype.hasOwnProperty.call(surcharges, extension.nom) ? surcharges[extension.nom] : {};
      for (const mode of collection.modes) {
        const nom = normalizeName(mode.name);
        if (!Object.prototype.hasOwnProperty.call(parMode, nom)) continue;
        constater(parMode[nom], `le mode « ${mode.name} » de la collection « ${extension.collection.name} »`);
      }
    }
  }
}

function conseilPourLeSigneMoins(
  porteurs: readonly string[],
  chemins: readonly string[],
  variableByPath: ReadonlyMap<string, Variable>,
  collectionById: ReadonlyMap<string, VariableCollection>,
): { cause: string; action?: string } | undefined {
  if (porteurs.length !== 2) return undefined;
  for (const chemin of porteurs) {
    const variable = variableByPath.get(chemin);
    const autre = variableByPath.get(porteurs.find(porteur => porteur !== chemin)!);
    if (!variable || !autre || variable.variableCollectionId !== autre.variableCollectionId) continue;
    const segments = variable.name.split('/');
    const dernier = segments[segments.length - 1];
    const nombre = nombreNegatif(dernier);
    if (nombre === undefined) continue;
    if ([...segments.slice(0, -1), nombre].join('/') !== autre.name) continue;
    const cause = ` Le signe « - » de « ${variable.name} » disparaît dans le code.`;
    const collection = collectionById.get(variable.variableCollectionId);
    if (!collection) return { cause };
    const exemple = [...segments.slice(0, -1), segmentDeToken(dernier)].join('/');
    const candidat = joinTokenPath(collection.name, exemple);
    const restants = chemins.filter(porteur => porteur !== chemin);
    const refus = refusDesNomsCss([...restants, candidat]);
    const conflit = restants.some(porteur => porteur.startsWith(`${candidat}.`) || candidat.startsWith(`${porteur}.`));
    return {
      cause,
      action: conflit || refus.some(refus => refus.chemins.includes(candidat))
        ? undefined
        : `Renommez « ${variable.name} » en « ${exemple} », puis réexportez.`,
    };
  }
  return undefined;
}

/**
 * Nomme les variables dont `ucm tokens css` refuse les tokens, sur les refus
 * de `refusDesNomsCss` du kit. Les tokens restent dans le fichier.
 */
function constatsDeNomsCss(
  chemins: readonly string[],
  variableByPath: ReadonlyMap<string, Variable>,
  collectionById: ReadonlyMap<string, VariableCollection>,
  warnings: string[],
): void {
  const impact = 'Le développeur ne pourra pas générer la feuille CSS des tokens.';
  const nomDe = (chemin: string) => variableByPath.get(chemin)?.name ?? chemin;

  for (const { genre, chemins: porteurs } of refusDesNomsCss(chemins)) {
    if (genre === 'meme-nom') {
      const conseil = conseilPourLeSigneMoins(porteurs, chemins, variableByPath, collectionById);
      pousserSansNode(warnings, `Variables ${porteurs.map((chemin) => `« ${nomDe(chemin)} »`).join(' et ')}`, {
        famille: 'fichier',
        manque: `ces variables reçoivent le même nom dans le code du développeur, « ${tokenCssVariable(porteurs[0])} ».${conseil?.cause ?? ''}`,
        impact,
        action: conseil?.action ?? (porteurs.length === 2
          ? 'Renommez l’une des deux variables avec un nom distinct dans le code, puis réexportez.'
          : 'Renommez les variables avec des noms distincts dans le code, puis réexportez.'),
      });
      continue;
    }
    for (const chemin of porteurs) {
      pousserSansNode(warnings, `Variable « ${nomDe(chemin)} »`, {
        famille: 'fichier',
        manque: genre === 'vide'
          ? 'cette variable n’a aucun nom utilisable dans le code du développeur.'
          : `son nom dans le code, « ${tokenCssVariable(chemin)} », commence par un nom réservé aux collections étendues.`,
        impact,
        action: genre === 'vide'
          ? 'Ajoutez un mot au nom de la variable ou de sa collection, puis réexportez.'
          : 'Renommez la variable ou sa collection pour changer le début de ce nom, puis réexportez.',
      });
    }
  }
}

/** Nomme les variables exportées dont aucun contrat ne peut citer le token. Les tokens restent dans le fichier. */
function constatsDeTokensDUnSeulMot(chemins: Iterable<string>, variableByPath: ReadonlyMap<string, Variable>, warnings: string[]): void {
  for (const chemin of chemins) {
    const nom = variableByPath.get(chemin)?.name;
    const constat = nom === undefined ? null : constatDuTokenDUnSeulMot(nom, chemin);
    if (!constat) continue;
    pousserSansNode(warnings, `Variable « ${nom} »`, {
      famille: 'fichier',
      ...constat,
      impact: 'Le développeur n’aura pas cette valeur dans les composants qui l’utilisent.',
    });
  }
}

/**
 * Nomme les variables dont le texte s'écrit comme une référence DTCG, `{a.b}`. Un lecteur de `tokens.json` y lit un alias, et le
 * format n'a pas d'échappement : le texte part tel quel et le designer le change.
 */
function constatsDeTextesLusCommeUnLien(
  variables: Iterable<Variable>,
  axes: ReadonlyMap<string, AxeDeCollection>,
  modesEcartes: ReadonlySet<string> | undefined,
  warnings: string[],
  ctx: ExportContext,
): void {
  for (const variable of variables) {
    if (variable.resolvedType !== 'STRING') continue;
    const axe = axes.get(variable.variableCollectionId);
    // Une surcharge d'extension part dans `$extensions` comme un mode : son texte se lit aussi comme un alias.
    const surcharges = axe ? Object.values(surchargesDeLaVariable(variable, axe, (brut) => brut) ?? {}).flatMap((parMode) => Object.values(parMode)) : [];
    // Un alias vers une variable que la chaîne D2 lit sans la publier (exclue, de library) publie son texte final.
    const nomsDesModes = new Map((ctx.collectionById.get(variable.variableCollectionId)?.modes ?? []).map(({ modeId, name }) => [modeId, name]));
    const textePublie = ([mode, valeur]: [string, unknown]): unknown => {
      const depart = maillonDAlias(valeur);
      if (!depart) return valeur;
      const { fin } = suivre(depart, normalizeName(nomsDesModes.get(mode) ?? ''), ctx, 'citation');
      return fin.genre === 'valeur' ? fin.brute : valeur;
    };
    const texte = [...Object.entries(variable.valuesByMode).filter(([mode]) => !modesEcartes?.has(mode)).map(textePublie), ...surcharges]
      .find((valeur) => cheminDeReference(valeur) !== null);
    if (texte === undefined) continue;
    pousserSansNode(warnings, `Variable « ${variable.name} »`, {
      famille: 'fichier',
      manque: `son texte « ${String(texte)} » est entre accolades, comme un lien vers un autre token.`,
      impact: 'Le développeur recevra un lien à la place de ce texte.',
      action: 'Retirez les accolades de ce texte, puis réexportez.',
    });
  }
}

/** La déclaration des axes retenus qui portent au moins une feuille, dans l'ordre des collections. */
function declarationDesAxes(
  collections: VariableCollection[],
  axes: ReadonlyMap<string, AxeDeCollection>,
  feuilles: FeuilleAModes[],
): Record<string, { modes: string[]; default: string; extensions?: Record<string, { parent: string }> }> {
  const portees = new Set(feuilles.map(({ collection }) => collection.id));
  // `Object.fromEntries` crée des propriétés propres : une clé `__proto__`
  // reste un axe au lieu de fixer un prototype.
  return Object.fromEntries(collections.flatMap((collection) => {
    const axe = axes.get(collection.id);
    if (!axe || !portees.has(collection.id)) return [];
    const declaration = axe.extensions.length === 0
      ? { modes: axe.modes, default: axe.defaut }
      : {
        modes: axe.modes,
        default: axe.defaut,
        extensions: Object.fromEntries(axe.extensions.map(({ nom, parent }) => [nom, { parent }])),
      };
    return [[axe.cle, declaration]];
  }));
}

/**
 * Avertit d'un document qui ne déclare aucun profil de couleur. Le constat porte
 * sur le fichier : il s'écrit une fois par export, jamais une fois par couleur.
 */
export function avertissementDeProfil(
  document: Pick<DocumentNode, 'documentColorProfile' | 'name'>,
  warnings: string[],
): void {
  if (document.documentColorProfile !== 'LEGACY') return;
  pousserSansNode(warnings, `Fichier « ${document.name} »`, {
    famille: 'fichier',
    manque: 'aucun profil de couleur n’est choisi.',
    impact: 'Le développeur recevra ces couleurs en sRGB, que Figma les affiche en sRGB ou en '
      + 'Display P3.',
    action: 'Choisissez sRGB ou Display P3 dans le menu File color profile, puis réexportez.',
  });
}

/**
 * Ce que le résultat de la commande annonce du fichier produit, lu dans le
 * fichier et non dans la constante, ou `null` quand il ne porte pas la version
 * courante. La version 1 est celle qui suit le module DTCG 2025.10.
 */
export function annonceDuFormat(contenu: string): string | null {
  let document: unknown;
  try {
    document = JSON.parse(contenu);
  } catch {
    return null;
  }
  const format = etatDuFormatDeTokens(document);
  return format.etat === 'courante'
    ? `DTCG 2025.10, version ${format.version} du format de tokens`
    : null;
}

/**
 * Champs de chaîne d'un text style autres que la famille.
 *
 * Les cinq autres champs de `VariableBindableTextField` mesurent une longueur
 * et ne reçoivent pas de variable `STRING`. Une liaison par l'un de ces deux
 * champs est au contraire un usage de chaîne qui contredit la famille.
 */
const CHAMPS_DE_CHAINE = new Set(['fontStyle', 'fontWeight']);

/**
 * Les liaisons des text styles locaux, par identifiant de variable.
 *
 * `getLocalTextStylesAsync` ne rend que les styles du fichier. Un text style
 * publié par une bibliothèque lie les variables de cette bibliothèque, qui ne
 * sont pas dans cet export : son absence ici ne prouve donc rien contre une
 * variable locale, et laisse seulement la famille sans preuve.
 */
function liaisonsDesTextStyles(styles: readonly StyleDeTexteCopie[]): LiaisonsDeTextStyles {
  const parFontFamily = new Set<string>();
  const parAutreChampDeChaine = new Set<string>();

  for (const style of styles) {
    for (const [champ, liaison] of Object.entries(style.boundVariables ?? {})) {
      const alias = firstVariableAlias(liaison);
      if (!alias) continue;
      if (champ === 'fontFamily') parFontFamily.add(alias.id);
      else if (CHAMPS_DE_CHAINE.has(champ)) parAutreChampDeChaine.add(alias.id);
    }
  }
  return { parFontFamily, parAutreChampDeChaine };
}

/**
 * Le nom de chaque library citée (M5) : `teamLibrary` ne rend que les libraries activées dans le fichier. Une collection sans entrée
 * garde le nom de sa collection distante ; une erreur de l'API ne bloque rien.
 */
async function nomsDesLibraries(distantes: readonly VariableCollection[]): Promise<Record<string, string>> {
  const noms: Record<string, string> = {};
  if (distantes.length === 0) return noms;
  const citees = new Set(distantes.map(({ key }) => key));
  try {
    for (const { key, libraryName } of await figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync()) {
      if (citees.has(key) && libraryName) noms[key] = libraryName;
    }
  } catch {
    // Sans permission, ou sans library activée, la carte porte le nom de la collection distante.
  }
  return noms;
}

/** Les objets locaux demandés à Figma, sans attendre leur réponse. */
export interface LocalesDemandees {
  readonly collections: Promise<VariableCollection[]>;
  readonly variables: Promise<Variable[]>;
  readonly stylesDeTexte: Promise<TextStyle[]>;
  readonly stylesDEffet: Promise<EffectStyle[]>;
  readonly stylesDePeinture: Promise<PaintStyle[]>;
}

/**
 * Demande à Figma les cinq listes locales ensemble. L'ouverture du plugin l'appelle avant que l'interface soit prête : seules les
 * réponses de Figma s'attendent, aucune propriété ne se lit. Un refus attend celui qui lit la promesse.
 */
export function demanderLesLocales(): LocalesDemandees {
  // Une méthode absente ou qui lève aussitôt rend une promesse refusée, comme un refus de Figma.
  const demander = <T>(appel: () => Promise<T>): Promise<T> => {
    const reponse = (async () => appel())();
    reponse.catch(() => undefined);
    return reponse;
  };
  return {
    collections: demander(() => figma.variables.getLocalVariableCollectionsAsync()),
    variables: demander(() => figma.variables.getLocalVariablesAsync()),
    stylesDeTexte: demander(() => figma.getLocalTextStylesAsync()),
    stylesDEffet: demander(() => figma.getLocalEffectStylesAsync()),
    stylesDePeinture: demander(() => figma.getLocalPaintStylesAsync()),
  };
}

async function lireLesStyles(locales: LocalesDemandees): Promise<StylesLocauxCopies> {
  async function lire<T, C>(reponse: Promise<T[]>, copier: (styles: T[]) => C[]): Promise<{ styles: C[]; illisibles: boolean }> {
    try { return { styles: copier(await reponse), illisibles: false }; }
    catch { return { styles: [], illisibles: true }; }
  }
  const texte = await lire(locales.stylesDeTexte, copierLesStylesDeTexte);
  const effet = await lire(locales.stylesDEffet, copierLesStylesDEffet);
  const peinture = await lire(locales.stylesDePeinture, copierLesStylesDePeinture);
  return { stylesDeTexte: texte.styles, stylesDEffet: effet.styles, stylesDePeinture: peinture.styles,
    stylesDeTexteIllisibles: texte.illisibles, stylesDEffetIllisibles: effet.illisibles, stylesDePeintureIllisibles: peinture.illisibles };
}

/** Où en est la lecture : les variables du fichier copiées, puis les variables de library reçues. `total` grandit avec les chaînes d'alias. */
export type AvancementDesVariables = { readonly phase: 'variables' | 'libraries'; readonly fait: number; readonly total: number };

export interface OptionsDeLectureDesVariables {
  readonly mesurerLesStyles?: (lire: () => Promise<StylesLocauxCopies>) => Promise<StylesLocauxCopies>;
  /** Les listes déjà demandées ; sans elles, la lecture les demande. */
  readonly locales?: LocalesDemandees;
  /** Rend la main à Figma ; sans elle, la copie ne s'interrompt pas. */
  readonly respirer?: () => Promise<void>;
  readonly avancer?: (avancement: AvancementDesVariables) => void;
}

/**
 * Lit les variables, les collections et les styles du fichier, puis les variables de library que leurs alias visent. Chaque variable et
 * chaque collection rendue est une copie, faite une seule fois : ses alias se cherchent dans la copie.
 */
export async function lireLesVariables(options: OptionsDeLectureDesVariables = {}): Promise<LectureDesVariables> {
  const { mesurerLesStyles = (lire) => lire(), locales = demanderLesLocales(), avancer = () => undefined } = options;
  const { cederSiBesoin } = creerContexteCooperatif({ respirer: options.respirer, budgetDeCalculMs: BUDGET_DE_COPIE_MS });
  const collections = (await locales.collections).map(copierCollection);
  const variablesDeFigma = await locales.variables;
  const variables: Variable[] = [];
  avancer({ phase: 'variables', fait: 0, total: variablesDeFigma.length });
  for (const variable of variablesDeFigma) {
    variables.push(copierLaVariable(variable));
    const cession = cederSiBesoin();
    if (cession) {
      avancer({ phase: 'variables', fait: variables.length, total: variablesDeFigma.length });
      await cession;
    }
  }
  const document = { name: figma.root.name, documentColorProfile: figma.root.documentColorProfile };
  const styles = await mesurerLesStyles(() => lireLesStyles(locales));
  let structure: ArchitectureDuFichier = 'absente';
  try {
    if (typeof figma.root.getSharedPluginData === 'function') structure = architectureDuDocument(figma.root);
  } catch { structure = 'illisible'; }

  const variablesDistantes: Variable[] = [];
  const collectionsDistantes: VariableCollection[] = [];
  const variablesIllisibles = new Set<string>();
  const collectionsDistantesIllisibles = new Set<string>();
  const variablesConnues = new Set(variables.map((variable) => variable.id));
  const collectionsConnues = new Set(collections.map((collection) => collection.id));
  const cibles = new Set<string>();
  for (const cible of aliasDesStyles(styles)) cibles.add(cible.id);
  const releverLesValeurs = (valeurs: Record<string, VariableValue>) => {
    for (const valeur of Object.values(valeurs)) {
      for (const alias of aliasCites(valeur)) cibles.add(alias.id);
    }
  };
  const releverLesSurcharges = (collection: VariableCollection) => {
    if (!estUneExtension(collection)) return;
    for (const valeurs of Object.values(commeExtension(collection).variableOverrides)) {
      releverLesValeurs(valeurs);
    }
  };
  for (const variable of variables) releverLesValeurs(variable.valuesByMode);
  for (const collection of collections) releverLesSurcharges(collection);

  // Les cibles se lisent par vagues, `REQUETES_EN_VOL` à la fois : une vague porte les cibles que la précédente a fait connaître. Les
  // réponses se rangent dans l'ordre des demandes, celui d'une lecture une à une. Chaque identifiant n'est demandé qu'une fois,
  // même dans une chaîne cyclique.
  const demandees = new Set<string>();
  let recues = 0;
  for (;;) {
    const vague = [...cibles].filter((id) => !variablesConnues.has(id) && !demandees.has(id));
    if (vague.length === 0) break;
    for (const id of vague) demandees.add(id);
    avancer({ phase: 'libraries', fait: recues, total: demandees.size });
    const { resultats: lues } = await executerAuPlus(vague, async (id): Promise<Variable | null> => {
      // Une cible illisible garde son identifiant pour le jugement du choix exporté.
      const lue = await figma.variables.getVariableByIdAsync(id).catch(() => null);
      recues += 1;
      avancer({ phase: 'libraries', fait: recues, total: demandees.size });
      return lue;
    });
    const distantes: Variable[] = [];
    vague.forEach((id, rang) => {
      const variable = lues[rang];
      if (!variable) {
        variablesIllisibles.add(id);
        return;
      }
      // Figma rend encore une variable locale supprimée, avec `remote` faux et sa
      // collection locale : elle n'est pas de library, et l'alias reste sans cible.
      if (variable.remote !== true) return;
      const copie = copierLaVariable(variable);
      variablesConnues.add(copie.id);
      variablesDistantes.push(copie);
      distantes.push(copie);
      releverLesValeurs(copie.valuesByMode);
    });

    const collectionsAVoir = [...new Set(distantes.map(({ variableCollectionId }) => variableCollectionId))]
      .filter((id) => !collectionsConnues.has(id) && !collectionsDistantesIllisibles.has(id));
    const { resultats: collectionsLues } = await executerAuPlus(collectionsAVoir,
      // Le futur refus reste borné aux valeurs exportées qui atteignent cette collection.
      (id) => figma.variables.getVariableCollectionByIdAsync(id).catch(() => null));
    collectionsAVoir.forEach((id, rang) => {
      const lue = collectionsLues[rang];
      if (!lue) {
        collectionsDistantesIllisibles.add(id);
        return;
      }
      const collection = copierCollection(lue);
      collectionsConnues.add(collection.id);
      collectionsDistantes.push(collection);
      releverLesSurcharges(collection);
    });
  }

  return reunirLesCopies({
    collections, variables, document, structure,
    liaisonsDesTextStyles: liaisonsDesTextStyles(styles.stylesDeTexte),
    ...styles,
    variablesDistantes, collectionsDistantes, variablesIllisibles, collectionsDistantesIllisibles,
    nomsDeLibrary: await nomsDesLibraries(collectionsDistantes),
  });
}

/**
 * Ce qui manque à une valeur `EASING`, dit par ce que l'API rend.
 *
 * Un préréglage dont l'API ne joint pas les points porte pourtant une courbe
 * dans Figma : écrire qu'il « n'est pas une courbe de Bézier » serait faux. Un ressort, lui, n'en est pas une, et DTCG ne porte aucun type qui
 * l'exprime.
 */
function manqueDeCourbe(cause: CauseSansCourbe, mode: string): string {
  switch (cause) {
    case 'abscisse':
      return `la courbe du mode « ${mode} » sort de l’intervalle 0 à 1 en abscisse.`;
    case 'points':
      return `la courbe personnalisée du mode « ${mode} » n’a pas ses quatre points.`;
    case 'ressort':
      return `l’easing du mode « ${mode} » est un ressort, et le fichier de tokens ne porte `
        + `que des courbes de Bézier.`;
    case 'tenue':
      return `l’easing du mode « ${mode} » est Hold, qui ne décrit aucune progression.`;
    case 'preregle':
      return `Figma ne publie pas les points de l’easing du mode « ${mode} ».`;
  }
}

/**
 * Écarte du fichier les variables `EASING` qu'un mode empêche de publier, et
 * nomme chacune au designer.
 *
 * Un ressort, un `HOLD` et un préréglage dont l'API ne joint pas les points
 * n'ont aucune courbe cubique à publier. Publier leur nom sous un type qui promet une courbe, ou une
 * courbe inventée à leur place, tromperait le développeur ; refuser l'export
 * entier priverait le fichier de toutes ses couleurs pour une animation. La
 * feuille sort donc du fichier, comme une variable écartée pour collision, et
 * un alias qui la vise retombe sur la politique des cibles absentes.
 */
export function ecarterLesEasingsSansCourbe(
  index: VariableIndex,
  ctx: Pick<ExportContext, 'collectionById' | 'variableById' | 'pathById'>,
  warnings: string[],
): Map<string, string> {
  const ecartees = new Map<string, string>();
  for (const [id, modes] of easingsSansCourbe(ctx)) {
    const variable = ctx.variableById.get(id);
    const chemin = ctx.pathById.get(id);
    if (!variable || chemin === undefined) continue;

    for (const { mode, cause } of modes) {
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: manqueDeCourbe(cause, mode),
        impact: 'Le développeur n’aura pas ce token.',
        action: cause === 'abscisse'
          ? 'Ramenez les deux poignées de la courbe entre 0 et 1 en abscisse, puis réexportez.'
          : cause === 'points'
            ? 'Reposez la courbe dans Figma, puis réexportez.'
            : 'Choisissez Linear ou Custom bezier dans Figma, puis réexportez.',
      });
    }

    index.pathById.delete(id);
    index.variableByPath.delete(chemin);
    ecartees.set(id, variable.name);
  }
  return ecartees;
}

/**
 * Dit au designer chaque variable dont un alias vise une variable que le fichier
 * de tokens ne publie pas : supprimée, de library, écartée pour collision. Le
 * kit juge (`controlerLesAliasesManquants`) sur un catalogue des seules
 * variables locales publiées, avec leurs alias ; l'Exporter ne teste plus
 * lui-même l'appartenance d'une cible.
 *
 * Le kit rend un constat par variable et par mode. Une variable n'est dite
 * qu'une fois, sauf si deux de ses alias visent des easings écartées
 * différentes : chacune se nomme, pour que le designer corrige la bonne.
 * Les surcharges d'une extension entrent au catalogue comme une variable de
 * plus, sous une clé propre à l'extension, dans la collection étendue.
 */
export function releverLesAliasesManquants(
  collections: readonly VariableCollection[],
  collectionById: ReadonlyMap<string, VariableCollection>,
  publiees: Iterable<Variable>,
  axes: ReadonlyMap<string, AxeDeCollection>,
  easingsEcartees: ReadonlyMap<string, string>,
  modesEcartes: ReadonlySet<string> = new Set(),
  resolubles: Iterable<Variable> = [],
): { variable: Variable; cible: string; easingEcartee: string | undefined }[] {
  const entrees: VariableDuCatalogue[] = [];
  const variableDeLEntree = new Map<string, Variable>();
  /** L'identifiant de la cible d'un alias, par entrée et par nom de mode : le constat nomme l'un et l'autre. */
  const cibles = new Map<string, string>();
  const cleDeCible = (cle: string, nomDuMode: string | undefined) => `${cle}\u0000${nomDuMode ?? ''}`;

  const ajouter = (cle: string, variable: Variable, collection: Pick<VariableCollection, 'id' | 'modes'>, valeurs: Record<string, VariableValue>) => {
    const nomsDesModes = new Map(collection.modes.map((mode) => [mode.modeId, mode.name]));
    // Une couleur composée peut citer deux alias dans un mode : la couleur, puis
    // l'opacité. Le catalogue n'en porte qu'un par mode et par entrée, donc le
    // second va dans une entrée de plus, sous une clé propre, pour que le kit
    // voie les deux.
    const secondes: VariableDuCatalogue['valeurs'] = {};
    const valeursCatalogue: VariableDuCatalogue['valeurs'] = Object.fromEntries(Object.entries(valeurs).map(([modeId, brut]) => {
      const [premier, second] = aliasCites(brut);
      if (!premier) return [modeId, { valeur: brut }];
      cibles.set(cleDeCible(cle, nomsDesModes.get(modeId)), premier.id);
      if (second) {
        secondes[modeId] = { alias: second.id };
        cibles.set(cleDeCible(`${cle}#opacite`, nomsDesModes.get(modeId)), second.id);
      }
      return [modeId, { alias: premier.id }];
    }));
    const entree = {
      nom: variable.name,
      collection: collection.id,
      type: variable.resolvedType as VariableDuCatalogue['type'],
      etat: 'presente' as const,
    };
    entrees.push({ cle, ...entree, valeurs: valeursCatalogue });
    variableDeLEntree.set(cle, variable);
    if (Object.keys(secondes).length > 0) {
      entrees.push({ cle: `${cle}#opacite`, ...entree, valeurs: secondes });
      variableDeLEntree.set(`${cle}#opacite`, variable);
    }
  };

  for (const variable of publiees) {
    const collection = collectionById.get(variable.variableCollectionId);
    if (!collection) continue;
    // Un mode que le choix écarte n'est pas publié : ses alias n'entrent pas au catalogue.
    const valeurs = modesEcartes.size === 0
      ? variable.valuesByMode
      : Object.fromEntries(Object.entries(variable.valuesByMode).filter(([modeId]) => !modesEcartes.has(modeId)));
    ajouter(variable.id, variable, collection, valeurs);
    for (const extension of axes.get(collection.id)?.extensions ?? []) {
      const surcharges = Object.prototype.hasOwnProperty.call(extension.collection.variableOverrides, variable.id)
        ? extension.collection.variableOverrides[variable.id]
        : undefined;
      if (!surcharges) continue;
      const valeurs = Object.fromEntries(Object.entries(surcharges).filter(([modeId]) => extension.modeRacine.has(modeId)));
      ajouter(`${variable.id}@${extension.collection.id}`, variable, extension.collection, valeurs);
    }
  }

  // Une variable que la chaîne lit sans la publier (écartée par le choix, de library) est une cible présente : elle
  // n'est l'origine d'aucun constat, faute de valeur au catalogue.
  for (const variable of resolubles) {
    entrees.push({
      cle: variable.id, nom: variable.name, collection: variable.variableCollectionId,
      type: variable.resolvedType as VariableDuCatalogue['type'], etat: 'presente', valeurs: {},
    });
  }

  const constats = controlerLesAliasesManquants({
    version: 1,
    library: null,
    collections: collectionsDeReference(
      collections.map((collection) => ({
        cle: collection.id,
        nom: collection.name,
        modes: collection.modes.map((mode) => ({ id: mode.modeId, nom: mode.name })),
        etat: 'lue' as const,
      })),
      'libre',
    ),
    variables: entrees,
  });

  const dits = new Set<string>();
  const releve: ReturnType<typeof releverLesAliasesManquants> = [];
  for (const constat of constats) {
    const cle = String(constat.faits.cle);
    const variable = variableDeLEntree.get(cle);
    const cible = cibles.get(cleDeCible(cle, String(constat.faits.mode)));
    if (!variable || cible === undefined) continue;
    // Une cible écartée pour son easing existe encore dans Figma : dire
    // qu'elle est introuvable enverrait le designer chercher une variable
    // supprimée, au lieu de la corriger là où elle est.
    const ecartee = easingsEcartees.get(cible);
    const deja = `${variable.id}\u0000${ecartee === undefined ? '' : cible}`;
    if (dits.has(deja)) continue;
    dits.add(deja);
    releve.push({ variable, cible, easingEcartee: ecartee });
  }
  return releve;
}

/**
 * Nomme chaque alias manquant relevé par le catalogue partagé avec la liste des collections. Rend les
 * variables dont l'alias introuvable est dit, pour que la lecture d'une chaîne ne le redise pas.
 */
function constaterLesAliasesManquants(
  collections: readonly VariableCollection[],
  collectionById: ReadonlyMap<string, VariableCollection>,
  publiees: Iterable<Variable>,
  axes: ReadonlyMap<string, AxeDeCollection>,
  easingsEcartees: ReadonlyMap<string, string>,
  modesEcartes: ReadonlySet<string>,
  resolubles: Iterable<Variable>,
  warnings: string[],
): Set<string> {
  const dits = new Set<string>();
  for (const { variable, easingEcartee } of releverLesAliasesManquants(collections, collectionById, publiees, axes, easingsEcartees, modesEcartes, resolubles)) {
    pousserSansNode(warnings, `Variable « ${variable.name} »`, constatDeLAliasManquant(easingEcartee));
    if (easingEcartee === undefined) dits.add(variable.id);
  }
  return dits;
}

/** Nomme au designer les familles que l'export n'a pas pu typer. */
function constatsDesFamilles(
  decision: { ambigues: string[]; probables: string[] },
  variableById: ReadonlyMap<string, Variable>,
  warnings: string[],
): void {
  for (const id of decision.ambigues) {
    const nom = variableById.get(id)?.name;
    if (!nom) continue;
    pousserSansNode(warnings, `Variable « ${nom} »`, {
      famille: 'fichier',
      manque: 'elle sert à définir une famille typographique et un autre réglage de texte.',
      impact: 'Cette variable sera exportée comme du texte, sans être identifiée comme une famille typographique.',
      action: 'Séparez les deux usages en deux variables dans Figma, puis réexportez.',
    });
  }
  for (const id of decision.probables) {
    const nom = variableById.get(id)?.name;
    if (!nom) continue;
    pousserSansNode(warnings, `Variable « ${nom} »`, {
      famille: 'fichier',
      manque: 'son nom évoque une famille typographique, mais aucun style de texte ni périmètre d’utilisation ne '
        + 'le confirme.',
      impact: 'Cette variable sera exportée comme du texte, sans être identifiée comme une famille typographique.',
      action: 'Reliez-la au champ Font family d’un style de texte, ou limitez son périmètre d’utilisation (scope) à Font '
        + 'family, puis réexportez.',
    });
  }
}

/** Exporte toutes les variables locales en DTCG sans aplatir leurs alias. */
export async function handleExportTokens(annoncer: Annonce = () => {}): Promise<TokensExport> {
  annoncer('Lecture des variables du fichier…');
  const lecture = await lireLesVariables();
  annoncer('Écriture du fichier de tokens…');
  return construireLesTokens(lecture);
}

/** Le chemin d'un token relatif à sa collection : ce que les dossiers du choix découpent. */
export function cheminRelatif(variable: Variable, collection: VariableCollection): string {
  const prefixe = prefixeDeCollection(collection.name);
  const chemin = joinTokenPath(collection.name, variable.name);
  return prefixe && chemin.startsWith(`${prefixe}.`) ? chemin.slice(prefixe.length + 1) : chemin;
}

/** Ce que le choix laisse au fichier : les collections avec leurs seuls modes publiés, les variables, et ce que le filtre retire. */
type PerimetreDeLExport = {
  collections: VariableCollection[];
  variables: Variable[];
  /** Le chemin de chaque variable écartée par le choix, pour les décisions de type d'une chaîne qui la traverse. */
  cheminsEcartes: ReadonlyMap<string, string>;
  /** Les identifiants des modes que le choix écarte, dans toutes les collections. */
  modesEcartes: ReadonlySet<string>;
};

/** La collection sans ses modes écartés, en objet simple : l'objet de Figma ne se copie pas. */
function sansLesModesEcartes(collection: VariableCollection, ecartes: ReadonlySet<string>): VariableCollection {
  if (collection.modes.every((mode) => !ecartes.has(mode.modeId))) return collection;
  return {
    id: collection.id, name: collection.name, key: collection.key, defaultModeId: collection.defaultModeId,
    variableIds: collection.variableIds, modes: collection.modes.filter((mode) => !ecartes.has(mode.modeId)),
  } as unknown as VariableCollection;
}

/**
 * Applique le choix à la lecture : retire les collections, les dossiers, les modes et
 * les rangées d'extension exclus. Les collections étendues suivent leur racine (M10) ;
 * une rangée dont la parente est exclue l'est aussi, sans quoi `extensionsDeLaCollection`
 * écarterait toutes les autres sous un constat. Une collection ou une variable que le choix
 * ne cite pas reste exportée. Le mode par défaut ne s'écarte jamais, même si un choix écrit
 * à la main le cite : l'axe n'aurait plus de défaut.
 */
export function perimetreDeLExport(lecture: LectureDesVariables, choix: EtatDuChoix | undefined): PerimetreDeLExport {
  if (!choix) {
    return { collections: lecture.collections, variables: lecture.variables, cheminsEcartes: new Map(), modesEcartes: new Set() };
  }
  const entreeDe = new Map(choix.collections.map((entree) => [entree.id, entree]));
  const racinesEcartees = new Set(choix.collections.filter((entree) => !entree.exportee).map(({ id }) => id));

  const rangeesEcartees = new Set<string>();
  const etendues = lecture.collections.filter(estUneExtension).map(commeExtension);
  let change = true;
  while (change) {
    change = false;
    for (const etendue of etendues) {
      if (rangeesEcartees.has(etendue.id)) continue;
      const racine = etendue.rootVariableCollectionId;
      const exclue = racinesEcartees.has(racine)
        || (entreeDe.get(racine)?.extensions ?? []).includes(normalizeName(etendue.name))
        || rangeesEcartees.has(etendue.parentVariableCollectionId);
      if (exclue) { rangeesEcartees.add(etendue.id); change = true; }
    }
  }

  const modesEcartes = new Set<string>();
  const collections: VariableCollection[] = [];
  for (const collection of lecture.collections) {
    if (racinesEcartees.has(collection.id) || rangeesEcartees.has(collection.id)) continue;
    const exclus = new Set(entreeDe.get(collection.id)?.modes ?? []);
    const ecartes = new Set(collection.modes
      .filter((mode) => mode.modeId !== collection.defaultModeId && exclus.has(normalizeName(mode.name)))
      .map(({ modeId }) => modeId));
    for (const modeId of ecartes) modesEcartes.add(modeId);
    collections.push(sansLesModesEcartes(collection, ecartes));
  }

  const variables: Variable[] = [];
  const cheminsEcartes = new Map<string, string>();
  const connues = new Map(lecture.collections.map((collection) => [collection.id, collection]));
  for (const variable of lecture.variables) {
    const collection = connues.get(variable.variableCollectionId);
    // Sans collection, la variable reste là où le moteur la nomme déjà : il la signale et ne l'exporte pas.
    if (!collection) { variables.push(variable); continue; }
    const dossiers = entreeDe.get(collection.id)?.dossiers ?? [];
    const relatif = dossiers.length > 0 ? cheminRelatif(variable, collection) : '';
    const exclue = racinesEcartees.has(collection.id)
      // Seules les variables sous le dossier partent : une variable du même nom que le dossier n'en fait pas partie, et le designer ne la voit pas dedans.
      || dossiers.some((dossier) => relatif.startsWith(`${dossier}.`));
    if (exclue) cheminsEcartes.set(variable.id, joinTokenPath(collection.name, variable.name));
    else variables.push(variable);
  }
  return { collections, variables, cheminsEcartes, modesEcartes };
}

/** Une collection dont des modes se perdent, et les variables exportées qui en perdent la valeur. */
type PerteDeModes = { collection: VariableCollection; variables: Map<Variable, Map<string, Set<Variable>>> };

type FeuilleDeLecture = { $value: unknown; $type?: string; $extensions?: Record<string, any> };
type DeclarationDAxe = { modes: string[]; default: string; extensions?: Record<string, unknown> };
type LectureDeFeuille = { valeur: unknown; dependances: Set<string> };
const axesDeDocument = (document: Record<string, any>): Record<string, DeclarationDAxe> => document.$extensions?.[EXTENSION_AXES_TOKENS] ?? {};

/** Une clé de contexte sans JSON : les longueurs rendent la concaténation sans ambiguïté. Elle ne sort pas dans `tokens.json`. */
function cleDeContexte(contexte: Record<string, string>): string {
  let cle = '';
  for (const nom of Object.keys(contexte)) cle += `${nom.length}:${nom}${contexte[nom].length}:${contexte[nom]}`;
  return cle;
}

/**
 * Ce que `modesPerdus` calcule du seul fichier lu, sans le choix : l'export complet de toutes les libraries, son index, ses
 * contextes, son lecteur et l'index des variables. La clé est l'objet de la lecture : `instantaneDeLaLecture` en rend un neuf
 * à chaque lecture de Figma, donc une relecture repart d'une mémoire vide. Personne n'écrit dans ces objets : `modesPerdus` et
 * ses lecteurs les parcourent sans les modifier, et le lecteur de l'export filtré a sa propre mémoire.
 */
type CompletDeLaLecture = {
  complet: Record<string, any>;
  indexComplet: Map<string, FeuilleDeLecture>;
  contextes: Record<string, string>[];
  lireComplet: ReturnType<typeof lecteurDeModesPerdus>;
  variablesCompletes: Map<string, Variable>;
  /** Les axes que le fichier complet atteint dans la réunion de ses contextes, calculés à la première feuille. */
  reunionDesContextes?: Record<string, string>[];
  /** Les contextes à comparer pour un jeu d'axes atteints, calculés une fois par lecture. */
  contextesUtiles: Map<string, Record<string, string>[]>;
};
const completsParLecture = new WeakMap<LectureDesVariables, CompletDeLaLecture>();
/** Compte les exports complets construits, pour que les tests prouvent qu'un second choix ne reconstruit rien. */
export const compteursDeLaMemoire = { sortiesConstruites: 0, completsConstruits: 0, listesDeContextes: 0, contextesParcourus: 0 };

/**
 * Les contextes à comparer pour une feuille : un seul par combinaison des axes qu'elle atteint. La liste garde l'ordre de
 * `contextes` et retient le premier contexte de chaque combinaison, donc le contexte qu'un constat cite reste le premier
 * contexte complet qui la porte, comme avant le tri. Les axes atteints sont les clés que la feuille garde dans la réunion de
 * tous les contextes ; la liste se garde par lecture et par jeu d'axes.
 */
function contextesUtilesDeLaFeuille(memoire: CompletDeLaLecture, chemin: string): Record<string, string>[] {
  const { complet, contextes } = memoire;
  memoire.reunionDesContextes ??= [Object.assign({}, ...contextes)];
  const axes = Object.keys(contexteDeLaFeuille(complet, chemin, memoire.reunionDesContextes[0]));
  const jeu = axes.join('\u0000');
  const connue = memoire.contextesUtiles.get(jeu);
  if (connue) return connue;
  compteursDeLaMemoire.listesDeContextes += 1;
  const vus = new Set<string>();
  const utiles = contextes.filter((contexte) => {
    const cle = cleDeContexte(contexteDeLaFeuille(complet, chemin, contexte));
    if (vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
  memoire.contextesUtiles.set(jeu, utiles);
  return utiles;
}

function completDeLaLecture(lecture: LectureDesVariables): CompletDeLaLecture {
  const connu = completsParLecture.get(lecture);
  if (connu) return connu;
  compteursDeLaMemoire.completsConstruits += 1;
  const { sortie, variableByPath } = construire(lecture, undefined, false, true);
  const complet = JSON.parse(sortie.content);
  const distantes = new Map(lecture.variablesDistantes.map((variable) => [variable.id, variable]));
  const indexComplet = indexerTokensDtcg(complet) as Map<string, FeuilleDeLecture>;
  const construit = {
    complet, indexComplet,
    contextes: contextesDuFichierComplet(complet),
    lireComplet: lecteurDeModesPerdus(complet, indexComplet),
    // Une autre copie y porte un nom à elle : les constats nomment la variable de Figma.
    variablesCompletes: new Map([...variableByPath].map(([chemin, variable]) => [chemin, distantes.get(variable.id) ?? variable])),
    contextesUtiles: new Map<string, Record<string, string>[]>(),
  } satisfies CompletDeLaLecture;
  completsParLecture.set(lecture, construit);
  return construit;
}

function lecteurDeModesPerdus(document: Record<string, any>, index: Map<string, FeuilleDeLecture>) {
  const format = etatDuFormatDeTokens(document);
  const memoire = new Map<string, LectureDeFeuille>();
  // Deux feuilles par document de lecture évitent de réindexer tout l'export à chaque référence.
  const documents = new Map([...index].map(([chemin, feuille]) => {
    const extensions = feuille.$extensions ?? {};
    const surcharges = extensions[EXTENSION_SURCHARGES_TOKENS] ?? {};
    const composition = {
      $value: false,
      $extensions: {
        ...extensions,
        [EXTENSION_MODES_TOKENS]: Object.fromEntries(Object.keys(extensions[EXTENSION_MODES_TOKENS] ?? {}).map((mode) => [mode, false])),
        [EXTENSION_SURCHARGES_TOKENS]: Object.fromEntries(Object.entries(surcharges).map(([nom, parMode]) => [nom,
          Object.fromEntries(Object.keys(parMode as object).map((mode) => [mode, true])),
        ])),
      },
    };
    return [chemin, { $extensions: document.$extensions, feuille, composition }] as const;
  }));
  const lire = (chemin: string, contexteDemande: Record<string, string>, vus = new Set<string>()): LectureDeFeuille => {
    const contexte = contexteDeLaFeuille(document, chemin, contexteDemande);
    const cle = `${chemin}\u0000${cleDeContexte(contexte)}`;
    if (vus.has(chemin)) return { valeur: null, dependances: new Set() };
    const connue = memoire.get(cle);
    if (connue) return connue;
    const dependances = new Set([chemin]);
    const feuille = index.get(chemin);
    const documentDeLecture = documents.get(chemin);
    if (!feuille || !documentDeLecture) return { valeur: null, dependances };
    vus.add(chemin);
    const reference = (cible: string) => {
      const lue = lire(cible, contexte, vus);
      lue.dependances.forEach((dependance) => dependances.add(dependance));
      return lue.valeur;
    };
    const brute = valeurDansLeContexte(documentDeLecture, 'feuille', contexte);
    const extensions = feuille.$extensions ?? {};
    const nomAxe = extensions[EXTENSION_AXE_TOKENS];
    const mode = typeof nomAxe === 'string' ? contexte[nomAxe] ?? axesDeDocument(document)[nomAxe]?.default : undefined;
    const entree = valeurDansLeContexte(documentDeLecture, 'composition', contexte) === true ? undefined
      : entreeAliasOpacite(feuille, mode);
    let valeur = brute;
    if (entree && typeof entree === 'object') {
      const composee = entree as Record<string, any>;
      const couleur = typeof composee.reference === 'string' ? reference(cheminDeReference(composee.reference) ?? '') : brute;
      const taux = typeof composee.opacityReference === 'string' ? reference(cheminDeReference(composee.opacityReference) ?? '') : undefined;
      const fraction = typeof composee.opacityReference === 'string'
        ? fractionDOpaciteSelonVersion(taux, 'version' in format ? format.version : undefined)
        : composee.opacityReference === undefined ? composee.opacity : null;
      if (couleur && typeof couleur === 'object' && 'alpha' in couleur && typeof couleur.alpha === 'number' && typeof fraction === 'number') {
        const alpha = composee.reference === undefined && composee.opacity > 0 ? Math.min(1, couleur.alpha / composee.opacity) : couleur.alpha;
        valeur = { ...couleur, alpha: alpha * fraction };
      } else valeur = null;
    } else {
      const cible = cheminDeReference(brute);
      if (cible !== null) valeur = reference(cible);
    }
    vus.delete(chemin);
    const resultat = { valeur, dependances };
    // Une boucle ne dépend pas seulement de sa feuille d'entrée.
    if (valeur !== null) memoire.set(cle, resultat);
    return resultat;
  };
  return lire;
}

/**
 * Compare les valeurs réellement publiées, dans les contextes de même nom du fichier complet.
 * Le lecteur du kit choisit les modes et les surcharges ; les références de couleur et d'opacité
 * gardent leurs dépendances pour nommer chaque feuille touchée, y compris les relais exportés.
 */
function modesPerdus(
  lecture: LectureDesVariables,
  choix: EtatDuChoix | undefined,
  filtre: TokensExport,
  ctx: ExportContext,
): Map<string, PerteDeModes> {
  const pertes = new Map<string, PerteDeModes>();
  if (!choix && lecture.variablesDistantes.length === 0) return pertes;
  const memoire = completDeLaLecture(lecture);
  const { complet, indexComplet, lireComplet, variablesCompletes } = memoire;
  const reduit = JSON.parse(filtre.content);
  const axesComplets = axesDeDocument(complet);
  const axesFiltres = axesDeDocument(reduit);
  const indexFiltre = indexerTokensDtcg(reduit) as Map<string, FeuilleDeLecture>;
  const contexteFiltre = (contexte: Record<string, string>) => Object.fromEntries(Object.entries(contexte).filter(([cle, valeur]) => {
    for (const [nom, axe] of Object.entries(axesFiltres)) {
      if (cle === nom) return axe.modes.includes(valeur);
      if (cle === axeDesExtensions(nom)) return Object.prototype.hasOwnProperty.call(axe.extensions ?? {}, valeur);
    }
    return false;
  }));
  const lireFiltre = lecteurDeModesPerdus(reduit, indexFiltre);
  const memesValeurs = (a: unknown, b: unknown): boolean => {
    if (canonique(a) === canonique(b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || !('alpha' in a) || !('alpha' in b)) return false;
    if (typeof a.alpha !== 'number' || typeof b.alpha !== 'number') return false;
    // Seule l'associativité des multiplications d'alpha peut changer les derniers bits.
    return Math.abs(a.alpha - b.alpha) <= Number.EPSILON * 8 * Math.max(Math.abs(a.alpha), Math.abs(b.alpha))
      && canonique({ ...a, alpha: 0 }) === canonique({ ...b, alpha: 0 });
  };
  type EcartDeContexte = {
    variable: Variable; chemin: string; dependances: Set<string>; collections: Set<string>;
    mode: string; cibles: Map<string, Set<Variable>>;
  };
  const ecartsParContexte = new Map<string, EcartDeContexte[]>();
  const noter = (variable: Variable, collectionId: string, mode: string, cibles: Iterable<Variable>) => {
    const collection = ctx.collectionById.get(collectionId);
    if (!collection) return;
    const perte = pertes.get(collection.id) ?? { collection, variables: new Map<Variable, Map<string, Set<Variable>>>() };
    const parMode = perte.variables.get(variable) ?? new Map<string, Set<Variable>>();
    const citees = parMode.get(mode) ?? new Set<Variable>();
    for (const cible of cibles) citees.add(cible);
    parMode.set(mode, citees);
    perte.variables.set(variable, parMode);
    pertes.set(collection.id, perte);
  };
  for (const [chemin, feuille] of indexFiltre) {
    const variable = variablesCompletes.get(chemin);
    if (!variable || !indexComplet.has(chemin)) continue;
    const origine = ctx.collectionById.get(variable.variableCollectionId);
    const nomAxe = indexComplet.get(chemin)?.$extensions?.[EXTENSION_AXE_TOKENS];
    const axe = typeof nomAxe === 'string' ? axesComplets[nomAxe] : undefined;
    const axeFiltre = typeof nomAxe === 'string' ? axesFiltres[nomAxe] : undefined;
    // Deux contextes qui ne diffèrent que par des axes que la feuille n'atteint pas rendent la même comparaison.
    for (const contexte of contextesUtilesDeLaFeuille(memoire, chemin)) {
      compteursDeLaMemoire.contextesParcourus += 1;
      if (axe) {
        const mode = contexte[nomAxe];
        if (mode !== undefined && !(axeFiltre?.modes ?? [axe.default]).includes(mode)) continue;
        const extension = contexte[axeDesExtensions(nomAxe)];
        if (extension !== undefined && !Object.prototype.hasOwnProperty.call(axeFiltre?.extensions ?? {}, extension)) continue;
      }
      const attendue = lireComplet(chemin, contexte);
      if (attendue.valeur === null || attendue.valeur === undefined) continue;
      const obtenue = lireFiltre(chemin, contexteFiltre(contexte));
      if (memesValeurs(attendue.valeur, obtenue.valeur)) continue;
      const cleContexte = cleDeContexte(contexte);
      const nomDeLaFeuille = axe ? contexte[nomAxe] ?? axe.default
        : normalizeName(origine?.modes.find((mode) => mode.modeId === origine.defaultModeId)?.name ?? '');
      const nomFigma = origine ? nomFigmaDuMode(origine, nomDeLaFeuille) : nomDeLaFeuille;
      const extension = axe ? contexte[axeDesExtensions(nomAxe)] : undefined;
      const nomExtension = ctx.axes.get(origine?.id ?? '')?.extensions.find(({ nom }) => nom === extension)?.collection.name ?? extension;
      const mode = extension !== undefined && extension !== MODE_DE_BASE ? `${nomExtension}, ${nomFigma}` : nomFigma;
      const ecart: EcartDeContexte = {
        variable, chemin, dependances: obtenue.dependances, collections: new Set<string>(),
        mode, cibles: new Map(),
      };
      const ecarts = ecartsParContexte.get(cleContexte) ?? [];
      ecarts.push(ecart);
      ecartsParContexte.set(cleContexte, ecarts);
      for (const dependance of attendue.dependances) {
        if (dependance === chemin) continue;
        const cible = variablesCompletes.get(dependance);
        const collection = cible ? ctx.collectionById.get(cible.variableCollectionId) : undefined;
        const axeCible = indexComplet.get(dependance)?.$extensions?.[EXTENSION_AXE_TOKENS];
        const declaration = typeof axeCible === 'string' ? axesComplets[axeCible] : undefined;
        if (!collection || !declaration) continue;
        const mode = contexte[axeCible] ?? declaration.default;
        const extension = contexte[axeDesExtensions(axeCible)];
        const declarationFiltree = axesFiltres[axeCible];
        const lienPerdu = !obtenue.dependances.has(dependance);
        const repli = cible ? normalizeName(modeChoisi(cible, nomDeLaFeuille, ctx)?.name ?? declaration.default) : declaration.default;
        const modePerdu = !declarationFiltree?.modes.includes(mode) || lienPerdu;
        const extensionPerdue = extension !== undefined && (!Object.prototype.hasOwnProperty.call(declarationFiltree?.extensions ?? {}, extension) || lienPerdu);
        if (!(modePerdu && mode !== repli) && !extensionPerdue) continue;
        // Seule l'extension est perdue : la comparaison garde le mode du contexte, que le fichier publie encore.
        const contexteDeBase = { ...contexte, [axeCible]: modePerdu ? repli : mode, [axeDesExtensions(axeCible)]: MODE_DE_BASE };
        if (memesValeurs(lireComplet(dependance, contexte).valeur, lireComplet(dependance, contexteDeBase).valeur)) continue;
        ecart.collections.add(collection.id);
        const cibles = ecart.cibles.get(collection.id) ?? new Set<Variable>();
        if (cible) cibles.add(cible);
        ecart.cibles.set(collection.id, cibles);
      }
    }
  }
  // Les références publiées peuvent propager la perte d'une feuille dont le mode par défaut diffère du leur.
  for (const ecarts of ecartsParContexte.values()) {
    const rangsParChemin = new Map<string, number[]>();
    ecarts.forEach(({ chemin }, rang) => rangsParChemin.set(chemin, [...rangsParChemin.get(chemin) ?? [], rang]));
    for (const ecart of ecarts) {
      // Les causes gardent l'ordre des écarts : il décide l'ordre des pertes montrées.
      const causes = [...ecart.dependances].flatMap((chemin) => rangsParChemin.get(chemin) ?? []).sort((a, b) => a - b).map((rang) => ecarts[rang]);
      const collections = new Set(ecart.collections);
      for (const cause of causes) cause.collections.forEach((collectionId) => collections.add(collectionId));
      for (const collectionId of collections) {
        const cibles = new Set(ecart.cibles.get(collectionId));
        for (const cause of causes) cause.cibles.get(collectionId)?.forEach((cible) => cibles.add(cible));
        noter(ecart.variable, collectionId, ecart.mode, cibles);
      }
    }
  }
  return pertes;
}

function nomFigmaDuMode(collection: VariableCollection, nom: string): string {
  return collection.modes.find((mode) => normalizeName(mode.name) === nom)?.name ?? nom;
}

/**
 * Dit chaque variable publiée dont la valeur manque dans un mode : un `null` du fichier, valeur par défaut, mode ou surcharge
 * d'extension. Un point bloquant, décidé par le mainteneur à la recette 8.4 de P23 : aucune valeur absente ne part vers le
 * développeur. Les constats de la cause (cible introuvable, boucle, mode sans valeur, easing sans courbe, collision) restent.
 */
function constaterLesValeursAbsentes(
  tree: DtcgTree,
  variableByPath: ReadonlyMap<string, Variable>,
  collectionById: ReadonlyMap<string, VariableCollection>,
  warnings: string[],
): void {
  const elements: string[] = [];
  for (const [chemin, feuille] of indexerTokensDtcg(tree) as Map<string, { $value: unknown; $extensions?: Record<string, any> }>) {
    const variable = variableByPath.get(chemin);
    const collection = variable ? collectionById.get(variable.variableCollectionId) : undefined;
    if (!variable || !collection) continue;
    const nomFigma = (nom: string) => nomFigmaDuMode(collection, nom);
    const modes = new Set<string>();
    const parMode = feuille.$extensions?.[EXTENSION_MODES_TOKENS] as Record<string, unknown> | undefined;
    if (parMode) Object.entries(parMode).forEach(([nom, valeur]) => { if (valeur === null) modes.add(nomFigma(nom)); });
    // Deux modes au même nom normalisé ne gardent que le premier dans la table : `$value` peut manquer sans qu'elle le dise.
    if (feuille.$value === null) modes.add(collection.modes.find((mode) => mode.modeId === collection.defaultModeId)?.name ?? '');
    for (const [extension, valeurs] of Object.entries((feuille.$extensions?.[EXTENSION_SURCHARGES_TOKENS] ?? {}) as Record<string, Record<string, unknown>>)) {
      Object.entries(valeurs).forEach(([nom, valeur]) => { if (valeur === null) modes.add(`${extension}, ${nomFigma(nom)}`); });
    }
    if (modes.size > 0) elements.push(`${collection.name} / ${variable.name} (${[...modes].join(', ')})`);
  }
  if (elements.length === 0) return;
  warnings.push(noterLesParties(warnings, {
    severite: 'danger',
    famille: 'fichier',
    titre: elements.length === 1 ? 'Une variable publiée n’a pas de valeur dans un mode :' : 'Des variables publiées n’ont pas de valeur dans un mode :',
    elements: elements.sort(),
    impact: 'Le développeur ne recevrait aucune valeur pour ces modes.',
    action: 'Dans la fenêtre Variables de Figma, liez chaque variable à une variable qui existe ou donnez-lui une valeur. Les alertes du fichier nomment la cause. Actualisez ensuite dans le plugin.',
  }));
}

/** Un élément par variable, avec les modes et les cibles dont la comparaison prouve la perte. */
function constaterLesModesPerdus(pertes: ReadonlyMap<string, PerteDeModes>, ctx: ExportContext, autresCopies: Readonly<Record<string, string>>, warnings: string[]): void {
  const parNom = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const nomVariable = (variable: Variable) => `${ctx.collectionById.get(variable.variableCollectionId)?.name ?? ''} / ${variable.name}`;
  for (const { collection, variables } of [...pertes.values()].sort((a, b) => parNom(a.collection.name, b.collection.name))) {
    const elementsDe = (perdantes: [Variable, Map<string, Set<Variable>>][]) => perdantes
      .map(([variable, parMode]) => {
        const causes = [...parMode].sort(([a], [b]) => parNom(a, b))
          .flatMap(([mode, cibles]) => [...cibles].map(nomVariable).sort(parNom).map((cible) => `en ${mode}, cite ${cible}`));
        return causes.length > 0 ? `${nomVariable(variable)} : ${causes.join(' ; ')}` : nomVariable(variable);
      })
      .sort(parNom);
    // Cocher la library ne rend pas ses modes à un lien vers l'autre copie d'une variable : son geste est différent.
    const citeUneAutreCopie = ([, parMode]: [Variable, Map<string, Set<Variable>>]) => [...parMode.values()].some((cibles) => [...cibles].some(({ id }) => autresCopies[id] !== undefined));
    const parAutreCopie = [...variables].filter(citeUneAutreCopie);
    if (parAutreCopie.length > 0) {
      warnings.push(noterLesParties(warnings, {
        severite: 'danger',
        famille: 'fichier',
        titre: `Des variables utilisent une autre version d’une variable de la collection « ${collection.name} », dont la valeur change selon le mode :`,
        elements: elementsDe(parAutreCopie),
        impact: 'Le développeur reçoit la valeur d’un seul mode pour ces variables.',
        action: 'Dans la fenêtre Variables de Figma, liez à nouveau ces variables à la variable du même nom dans la library. Actualisez ensuite dans le plugin.',
      }));
    }
    const elements = elementsDe([...variables].filter((perdante) => !citeUneAutreCopie(perdante)));
    if (elements.length === 0) continue;
    warnings.push(noterLesParties(warnings, {
      severite: 'danger',
      famille: 'fichier',
      titre: `Des variables publiées utilisent la collection « ${collection.name} » sans tous ses modes :`,
      elements,
      impact: 'Le développeur reçoit la valeur d’un seul mode pour ces variables.',
      action: `Dans la fenêtre Variables de Figma, liez ces variables à une variable publiée dans les modes nommés. Sinon, cochez « ${collection.name} » et tous ses modes dans le plugin.`,
    }));
  }
}

/**
 * Parcourt les chaînes d'alias que les valeurs de `origines` ouvrent, une origine après l'autre : dans chaque mode de sa collection
 * (`racines`, avec les seuls modes publiés) et dans chaque surcharge d'extension, en gardant d'un bout à l'autre le nom normalisé
 * du mode. Une cible se lit dans la collection de `connues`, dans le mode de ce nom, sinon dans son mode par défaut. `atteint` reçoit
 * chaque cible, lisible ou non. `elargir` dit qu'une variable atteinte est publiée par le fichier : elle porte alors ses valeurs de
 * tous ses modes, et la chaîne les suit aussi.
 * Seul parcours des chaînes que le relevé des collections et la publication des libraries partagent.
 */
export function parcourirLesChaines(
  origines: Iterable<Variable>,
  contexte: {
    racines: ReadonlyMap<string, VariableCollection>;
    connues: Map<string, VariableCollection>;
    variables: ReadonlyMap<string, Variable>;
    axes: ReadonlyMap<string, AxeDeCollection>;
  },
  atteint: (origine: Variable, id: string, variable: Variable | undefined) => void,
  elargir: (variable: Variable) => boolean = () => false,
): void {
  for (const origine of origines) {
    const collection = contexte.racines.get(origine.variableCollectionId);
    if (!collection) continue;
    const enAttente: { id: string; mode: string }[] = [];
    const ajouter = (valeur: unknown, mode: string) => {
      for (const cible of aliasCites(valeur)) enAttente.push({ id: cible.id, mode });
    };
    for (const mode of collection.modes) ajouter(origine.valuesByMode[mode.modeId], normalizeName(mode.name));
    for (const extension of contexte.axes.get(collection.id)?.extensions ?? []) {
      for (const [modeId, valeur] of Object.entries(extension.collection.variableOverrides[origine.id] ?? {})) {
        const mode = extension.modeRacine.get(modeId);
        if (mode !== undefined) ajouter(valeur, mode);
      }
    }
    const vus = new Set<string>();
    const elargies = new Set<string>();
    for (let rang = 0; rang < enAttente.length; rang++) {
      const { id, mode } = enAttente[rang];
      const cle = `${id}\u0000${mode}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      const variable = contexte.variables.get(id);
      atteint(origine, id, variable);
      if (!variable) continue;
      const proprietaire = contexte.connues.get(variable.variableCollectionId);
      if (!proprietaire) continue;
      if (!elargies.has(id) && elargir(variable)) {
        elargies.add(id);
        for (const modeDeLaCible of proprietaire.modes) ajouter(variable.valuesByMode[modeDeLaCible.modeId], normalizeName(modeDeLaCible.name));
      }
      ajouter(valeurDansLeMode(variable, mode, { collectionById: contexte.connues }), mode);
    }
  }
}

/** Les modes d'une collection, normalisés et triés : deux versions les partagent quand ces listes sont égales. */
const modesNormalises = (collection: VariableCollection) => collection.modes.map((mode) => normalizeName(mode.name)).sort().join('\u0000');

/**
 * Plusieurs versions d'une collection de library, de même `key`, publient sous un seul préfixe. Leurs modes
 * se concilient si elles portent les mêmes, ou si aucune n'en a plusieurs ; sinon le fichier ne dit pas
 * à quel mode de l'axe appartient la valeur de chaque version.
 */
export function modesEnConflit(versions: readonly VariableCollection[]): boolean {
  return versions.length > 1 && versions.some((version) => version.modes.length > 1)
    && versions.some((version) => modesNormalises(version) !== modesNormalises(versions[0]));
}

/**
 * La version d'une collection de library qui donne son nom et ses modes : celle qui porte le plus de variables, la première
 * à égalité. Seul choix de la version principale, pour le relevé et pour la publication.
 */
export function versionPrincipale<T extends { nombre: number }>(versions: readonly T[]): T {
  return versions.reduce((meilleure, version) => (version.nombre > meilleure.nombre ? version : meilleure));
}

/** Ce que le fichier publie d'une library cochée : une collection, ses autres versions, et les variables atteintes. */
type BibliothequePubliee = {
  cle: string;
  principale: VariableCollection;
  /** Les versions que les valeurs exportées lisent, celles des copies non publiées comprises : leurs modes doivent se concilier. */
  versions: VariableCollection[];
  /** Faux quand les valeurs exportées n'atteignent que des copies non publiées : la library n'écrit alors aucune feuille. */
  publie: boolean;
};

type BibliothequesPubliees = {
  /** Les collections que le fichier ajoute aux collections locales : la version principale de chaque library. */
  principales: VariableCollection[];
  /** Les autres versions, sous le préfixe de la principale : leurs variables se rangent sous un seul préfixe. */
  secondaires: VariableCollection[];
  variables: Variable[];
  parCle: BibliothequePubliee[];
};

const SANS_BIBLIOTHEQUE: BibliothequesPubliees = { principales: [], secondaires: [], variables: [], parCle: [] };

/** La collection en objet simple, sous un autre nom : l'objet de Figma ne se copie pas. */
function sousLeNom(collection: VariableCollection, nom: string): VariableCollection {
  return {
    id: collection.id, name: nom, key: collection.key, defaultModeId: collection.defaultModeId,
    variableIds: collection.variableIds, modes: collection.modes,
  } as unknown as VariableCollection;
}

/**
 * Les variables de library que le fichier publie quand les libraries `cochees` le sont : celles que les valeurs exportées et les styles
 * de la lecture atteignent, directement ou par une chaîne qui traverse des variables exclues, de library décochée ou de library
 * cochée. Seul calcul, pour le nombre que dit la carte d'une library et pour la publication. Une copie que le fichier ne publie pas
 * (`autresCopies`) se traverse comme une variable de library décochée ; `avecLesAutresCopies` la compte comme les autres.
 */
export function variablesDeLibraryAtteintes(
  lecture: LectureDesVariables,
  cochees: ReadonlySet<string>,
  perimetre: Pick<PerimetreDeLExport, 'collections' | 'variables'>,
  avecLesAutresCopies = false,
): Set<string> {
  const distantes = lecture.collectionsDistantes.filter((collection) => !estUneExtension(collection) && cochees.has(collection.key));
  if (distantes.length === 0) return new Set();
  const collectionsAPublier = new Set(distantes.map(({ id }) => id));
  const aPublier = (variable: Variable) => collectionsAPublier.has(variable.variableCollectionId)
    && (avecLesAutresCopies || lecture.autresCopies?.[variable.id] === undefined);
  const racines = new Map(perimetre.collections.map((collection) => [collection.id, collection]));
  const connues = new Map([...lecture.collections, ...lecture.collectionsDistantes].map((collection) => [collection.id, collection]));
  const variables = new Map([...lecture.variables, ...lecture.variablesDistantes].map((variable) => [variable.id, variable]));
  const { variableByPath } = indexVariables(perimetre.variables, racines);
  const { axes } = axesDesCollections(perimetre.collections);
  const atteintes = new Set<string>();
  parcourirLesChaines(
    variableByPath.values(), { racines, connues, variables, axes },
    (_origine, id, variable) => { if (variable && aPublier(variable)) atteintes.add(id); },
    aPublier,
  );
  const ciblesDesStyles = aliasDesStyles(lecture).flatMap(({ id }) => {
    const cible = variables.get(id);
    if (cible && aPublier(cible)) atteintes.add(id);
    return cible ? [cible] : [];
  });
  if (ciblesDesStyles.length) parcourirLesChaines(
    ciblesDesStyles, { racines: connues, connues, variables, axes: axesDesCollections([...connues.values()]).axes },
    (_origine, id, variable) => { if (variable && aPublier(variable)) atteintes.add(id); },
    aPublier,
  );
  return atteintes;
}

/**
 * Les libraries cochées que le fichier publie. Une library cochée que rien n'atteint ne publie rien. Les collections d'une même `key`
 * se rangent sous le préfixe de la version principale.
 */
function bibliothequesAPublier(
  lecture: LectureDesVariables,
  cochees: ReadonlySet<string>,
  perimetre: PerimetreDeLExport,
  avecLesAutresCopies = false,
): BibliothequesPubliees {
  const distantes = lecture.collectionsDistantes.filter((collection) => !estUneExtension(collection) && cochees.has(collection.key));
  if (distantes.length === 0) return SANS_BIBLIOTHEQUE;
  const autresCopies = lecture.autresCopies ?? {};
  // Une copie non publiée compte dans les versions, pas dans le choix de la principale : le préfixe est le même dans le fichier de référence.
  const lues = variablesDeLibraryAtteintes(lecture, cochees, perimetre, true);
  const atteintes = avecLesAutresCopies ? lues : variablesDeLibraryAtteintes(lecture, cochees, perimetre);
  const publiees = lecture.variablesDistantes.filter(({ id }) => atteintes.has(id));
  const nombreParCollection = new Map<string, number>();
  for (const { id, variableCollectionId } of publiees) {
    if (autresCopies[id] === undefined) nombreParCollection.set(variableCollectionId, (nombreParCollection.get(variableCollectionId) ?? 0) + 1);
  }
  const collectionsLues = new Set(lecture.variablesDistantes.filter(({ id }) => lues.has(id)).map(({ variableCollectionId }) => variableCollectionId));

  const parCle = new Map<string, { collection: VariableCollection; nombre: number }[]>();
  for (const collection of distantes) {
    if (!collectionsLues.has(collection.id)) continue;
    parCle.set(collection.key, [...(parCle.get(collection.key) ?? []), { collection, nombre: nombreParCollection.get(collection.id) ?? 0 }]);
  }
  const principales: VariableCollection[] = [];
  const secondaires: VariableCollection[] = [];
  const bibliotheques: BibliothequePubliee[] = [];
  for (const [cle, versions] of parCle) {
    const { collection: principale, nombre } = versionPrincipale(versions);
    const publie = nombre > 0;
    if (publie) {
      principales.push(principale);
      for (const { collection } of versions) {
        if (collection === principale) continue;
        secondaires.push(prefixeDeCollection(collection.name) === prefixeDeCollection(principale.name) ? collection : sousLeNom(collection, principale.name));
      }
    }
    bibliotheques.push({ cle, principale, versions: versions.map(({ collection }) => collection), publie });
  }
  return { principales, secondaires, variables: publiees.map((variable) => (autresCopies[variable.id] === undefined ? variable : nommerLAutreCopie(variable))), parCle: bibliotheques };
}

/** Une collection locale ou une library, telle que le designer la voit dans la liste. */
export type PorteurDeConflit = { sorte: 'collection' | 'library'; id: string; nom: string };

/**
 * Ce qui empêche de publier le choix tel quel, et que la carte de chaque porteur doit dire : une library publiée de même préfixe
 * qu'une autre collection publiée, locale ou de library, un préfixe réservé aux styles, ou des versions de library aux modes inconciliables.
 * `id` d'une library : sa `key`.
 */
export type ConflitDePublication = {
  genre: 'prefixe-partage' | 'prefixe-reserve' | 'versions-de-library';
  /** Le préfixe partagé, ou la `key` de la library. */
  cibleId: string;
  porteurs: PorteurDeConflit[];
};

/** Les collections locales que le fichier publie : au moins une de leurs variables est exportée. */
function localesPubliees(collections: readonly VariableCollection[], variables: readonly Variable[]): VariableCollection[] {
  const avecVariables = new Set(variables.map(({ variableCollectionId }) => variableCollectionId));
  return collections.filter((collection) => !estUneExtension(collection) && avecVariables.has(collection.id));
}

function conflitsDeLaPublication(locales: readonly VariableCollection[], bibliotheques: readonly BibliothequePubliee[]): ConflitDePublication[] {
  const unites: PorteurDeConflit[] = [
    ...locales.map((collection): PorteurDeConflit => ({ sorte: 'collection', id: collection.id, nom: collection.name })),
    ...bibliotheques.filter(({ publie }) => publie).map(({ cle, principale }): PorteurDeConflit => ({ sorte: 'library', id: cle, nom: principale.name })),
  ];
  const parPrefixe = new Map<string, PorteurDeConflit[]>();
  for (const unite of unites) {
    const prefixe = prefixeDeCollection(unite.nom);
    // Un préfixe vide a déjà son constat, celui des axes.
    if (prefixe) parPrefixe.set(prefixe, [...(parPrefixe.get(prefixe) ?? []), unite]);
  }
  const conflits: ConflitDePublication[] = [];
  for (const [prefixe, porteurs] of [...parPrefixe].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (prefixeReserveAuxStyles(prefixe)) {
      for (const porteur of porteurs) conflits.push({ genre: 'prefixe-reserve', cibleId: prefixe, porteurs: [porteur] });
    }
    // Deux collections locales de même préfixe gardent leur constat d'avant : les axes et les collisions de chemin.
    if (porteurs.length > 1 && porteurs.some(({ sorte }) => sorte === 'library')) conflits.push({ genre: 'prefixe-partage', cibleId: prefixe, porteurs });
  }
  for (const { cle, principale, versions } of bibliotheques) {
    if (modesEnConflit(versions)) conflits.push({ genre: 'versions-de-library', cibleId: cle, porteurs: [{ sorte: 'library', id: cle, nom: principale.name }] });
  }
  return conflits;
}

/** Les keys des libraries que le choix coche. */
const librariesCochees = (choix: EtatDuChoix | undefined): ReadonlySet<string> =>
  new Set((choix?.libraries ?? []).filter(({ exportee }) => exportee).map(({ key }) => key));

/**
 * Les conflits que ce choix donne : ceux que `construireLesTokens` écrit en points bloquants, rendus par porteur
 * pour les cartes de la liste. Même calcul que l'export, sans construire le fichier.
 */
export function conflitsDePublication(lecture: LectureDesVariables, choix: EtatDuChoix | undefined): ConflitDePublication[] {
  const perimetre = perimetreDeLExport(lecture, choix);
  const bibliotheques = bibliothequesAPublier(stylesChoisis(lecture, choix), librariesCochees(choix), perimetre);
  return conflitsDeLaPublication(localesPubliees(perimetre.collections, perimetre.variables), bibliotheques.parCle);
}

/**
 * Deux variables publiées au même chemin de token (1.18) : la perdante manque au fichier, donc le point bloque. Une feuille qui
 * sert de groupe à une autre bloque aussi, avec le texte du socle. D2 ne s'applique pas à la perdante (M17).
 */
function pointsDeCollisionDeChemin(index: VariableIndex, variables: readonly Variable[], collectionById: ReadonlyMap<string, VariableCollection>): PointACorriger[] {
  const collectionDe = (variable: Variable | undefined) => (variable ? collectionById.get(variable.variableCollectionId)?.name ?? '' : '');
  const parId = new Map(variables.map((variable) => [variable.id, variable]));
  return [...index.ambiguous].flatMap(([id, entree]) => {
    // Le socle détecte et dit la feuille qui sert de groupe ; l'Exporter en fait un point bloquant.
    if (entree.kind !== 'same-path') return collisionWarnings({ ...index, ambiguous: new Map([[id, entree]]) }).map((point) => ({ ...point, severite: 'danger' as const }));
    const gagnante = index.variableByPath.get(entree.ownerPath);
    return [{
      severite: 'danger' as const,
      famille: 'fichier' as const,
      titre: `Deux variables donnent le même nom « ${entree.path} » dans le fichier de tokens :`,
      elements: [
        `« ${entree.owner} » (collection « ${collectionDe(gagnante)} »)`,
        `« ${entree.name} » (collection « ${collectionDe(parId.get(id))} »)`,
      ],
      impact: `Le développeur n’aura pas « ${entree.name} ».`,
      action: 'Renommez une des deux variables dans Figma. Actualisez ensuite dans le plugin.',
    }];
  });
}

/** Au-delà, un constat à vérifier compte les éléments qu'il ne nomme pas : la carte l'écrit en une phrase. */
const ELEMENTS_NOMMES = 12;

/**
 * Nomme les variables et les styles publiés qui lisent une copie de variable de library que le fichier ne publie pas, alors que la
 * library est cochée : leur valeur part sans lien. À vérifier, sans bloquer, car la valeur est celle que Figma affiche.
 */
function constaterLesAutresCopies(
  autresCopies: Readonly<Record<string, string>>,
  styles: LectureDesVariables,
  collections: readonly VariableCollection[],
  publiees: Iterable<Variable>,
  ctx: ExportContext,
  warnings: string[],
): void {
  if (Object.keys(autresCopies).length === 0) return;
  const parId = new Map(collections.map((collection) => [collection.id, collection]));
  const ecrire = (id: string, mode: string): string | undefined => {
    const depart: MaillonDAlias = { couleur: { alias: { type: 'VARIABLE_ALIAS', id } }, opacite: null };
    if (ctx.variableById.get(id)?.resolvedType === 'COLOR') {
      const { couleur } = couleurFinale(depart, mode, ctx);
      return couleur ? hexaDeFigma(couleur, { alpha: true }) : undefined;
    }
    const { fin } = suivre(depart, normalizeName(mode), ctx, 'fin');
    return fin.genre === 'valeur' && ['number', 'string', 'boolean'].includes(typeof fin.brute) ? String(fin.brute) : undefined;
  };
  const elements: string[] = [];
  const noter = (nom: string, departs: readonly { alias: readonly VariableAlias[]; mode: string }[]) => {
    for (const { alias, mode } of departs) {
      // Chaque mode relit ses chaînes : une variable lue dans Clair peut être lue autrement dans Sombre.
      const vus = new Set<string>();
      const aLire = alias.map(({ id }) => id);
      for (const id of aLire) {
        // Une variable publiée se cite : ce qu'elle lit la concerne, elle.
        if (vus.has(id) || ctx.pathById.has(id)) continue;
        vus.add(id);
        const variable = ctx.variableById.get(id);
        if (!variable) continue;
        const publiee = autresCopies[id];
        if (publiee === undefined || !parId.has(variable.variableCollectionId)) {
          aLire.push(...aliasCites(valeurDansLeMode(variable, normalizeName(mode), ctx)).map((suivant) => suivant.id));
          continue;
        }
        const [lue, duToken] = [ecrire(id, mode), ecrire(publiee, mode)];
        elements.push(lue !== undefined && duToken !== undefined && lue !== duToken ? `${nom} (${lue} au lieu de ${duToken})` : nom);
        return;
      }
    }
  };
  for (const variable of publiees) {
    const collection = parId.get(variable.variableCollectionId);
    if (!collection) continue;
    const departs = collection.modes.map(({ modeId, name }) => ({ alias: aliasCites(variable.valuesByMode[modeId]), mode: name }));
    for (const extension of ctx.axes.get(collection.id)?.extensions ?? []) {
      const parMode = Object.prototype.hasOwnProperty.call(extension.collection.variableOverrides, variable.id) ? extension.collection.variableOverrides[variable.id] : {};
      for (const [modeId, valeur] of Object.entries(parMode)) departs.push({ alias: aliasCites(valeur), mode: extension.modeRacine.get(modeId) ?? '' });
    }
    noter(`${collection.name} / ${variable.name}`, departs);
  }
  for (const [sorte, listes] of [['stylesDeTexte', styles.stylesDeTexte], ['stylesDEffet', styles.stylesDEffet], ['stylesDePeinture', styles.stylesDePeinture]] as const) {
    for (const style of listes) {
      const alias = aliasDesStyles({ stylesDeTexte: [], stylesDEffet: [], stylesDePeinture: [], [sorte]: [style] });
      noter(`Style « ${style.name} »`, [{ alias, mode: '' }]);
    }
  }
  if (elements.length === 0) return;
  const reste = elements.length - ELEMENTS_NOMMES;
  warnings.push(noterLesParties(warnings, {
    famille: 'fichier',
    titre: elements.length === 1 ? 'Une variable ou un style utilise une autre version d’une variable de library :' : 'Des variables ou des styles utilisent une autre version d’une variable de library :',
    elements: reste > 0 ? [...elements.slice(0, ELEMENTS_NOMMES), `et ${reste} de plus`] : elements,
    impact: 'Le développeur reçoit la valeur affichée dans Figma, sans lien vers la variable de la library.',
    action: 'Pour rétablir le lien, choisissez à nouveau la variable de la library dans Figma. Actualisez ensuite dans le plugin.',
  }));
}

/** Dit chaque conflit de publication en point bloquant : le fichier se lirait sans ambiguïté seulement après la correction du designer. */
function constaterLesConflits(conflits: readonly ConflitDePublication[], bibliotheques: readonly BibliothequePubliee[], warnings: string[]): void {
  const libelle = ({ sorte, nom }: PorteurDeConflit) => `${sorte === 'library' ? 'Library' : 'Collection'} « ${nom} »`;
  for (const conflit of conflits) {
    if (conflit.genre === 'prefixe-reserve') {
      warnings.push(noterLesParties(warnings, {
        severite: 'danger',
        famille: 'fichier',
        titre: `La collection « ${conflit.porteurs[0].nom} » utilise le nom réservé « styles ».`,
        impact: TEXTES.constats.conflit['prefixe-reserve'].consequence,
        action: TEXTES.constats.conflit['prefixe-reserve'].geste,
      }));
      continue;
    }
    if (conflit.genre === 'prefixe-partage') {
      warnings.push(noterLesParties(warnings, {
        severite: 'danger',
        famille: 'fichier',
        titre: `Des collections donnent le même début de nom « ${conflit.cibleId} » à leurs variables :`,
        elements: conflit.porteurs.map(libelle),
        impact: TEXTES.constats.conflit['prefixe-partage'].consequence,
        action: TEXTES.constats.conflit['prefixe-partage'].geste,
      }));
      continue;
    }
    const versions = bibliotheques.find(({ cle }) => cle === conflit.cibleId)?.versions ?? [];
    warnings.push(noterLesParties(warnings, {
      severite: 'danger',
      famille: 'fichier',
      titre: `Les versions de la library « ${conflit.porteurs[0].nom} » utilisent des modes différents :`,
      elements: versions.map((version) => `« ${version.name} » : ${version.modes.map(({ name }) => name).join(', ')}`),
      impact: TEXTES.constats.conflit['versions-de-library'].consequence,
      action: TEXTES.constats.conflit['versions-de-library'].geste,
    }));
  }
}

/**
 * Le choix, rangé comme `rangerLeChoix` l'écrit, après un tri qui rend l'octet indépendant de l'ordre
 * où le poste le tenait : les exclusions se trient, les entrées se rangent par préfixe puis par leurs
 * identifiants. L'ordre de `ids` ne se trie pas, il dit lequel est le plus ancien.
 */
function selectionRangee(choix: EtatDuChoix) {
  const trier = (liste: string[]) => [...liste].sort();
  const collections = choix.collections.map((entree) => ({
    ...entree, dossiers: trier(entree.dossiers), modes: trier(entree.modes), extensions: trier(entree.extensions),
  })).sort((a, b) => (a.prefixe < b.prefixe ? -1 : a.prefixe > b.prefixe ? 1 : a.ids.join('\u0000').localeCompare(b.ids.join('\u0000'))));
  const libraries = [...choix.libraries].sort((a, b) => (a.prefixe < b.prefixe ? -1 : a.prefixe > b.prefixe ? 1 : a.key.localeCompare(b.key)));
  return rangerLeChoix({ ...choix, collections, libraries });
}

/**
 * Construit `tokens.json` de la lecture. Avec un choix, le fichier ne porte que ce qu'il coche :
 * l'index des chemins, les collisions, les axes et les constats se calculent sur ce qui est
 * exporté. Les chaînes D2 et les décisions de type, d'unité, de graisse et de famille lisent aussi les
 * variables écartées, pour qu'une variable gardée garde le type qu'elle a dans l'export complet.
 * Sans choix, le fichier porte toutes les variables locales et aucune sélection.
 * Un alias vers une variable que le fichier ne publie pas, écartée par le choix ou de library, suit sa chaîne
 * jusqu'à la première variable exportée, sinon s'écrit en valeur finale (D2).
 */
export function construireLesTokens(lecture: LectureDesVariables, choix?: EtatDuChoix): TokensExport {
  return memoireDeLaLecture(sortiesParLecture, lecture).garder(JSON.stringify(choix ?? null), () => {
    compteursDeLaMemoire.sortiesConstruites += 1;
    const sortie = construireSansLesPertes(lecture, choix, true);
    // Rendue à plusieurs appelants : une écriture dans `warnings` fausserait les suivants, elle échoue donc.
    Object.freeze(sortie.warnings);
    return Object.freeze(sortie);
  });
}

/**
 * Au plus 8 résultats par lecture et par mémoire : une sortie pèse environ 1 Mo sur un gros fichier, et le designer revient
 * rarement sur plus de quelques choix. Le plus ancien part le premier.
 */
export const RESULTATS_GARDES_PAR_LECTURE = 8;

/** Une mémoire bornée de résultats, indexée par une clé de texte, dans l'ordre d'arrivée. */
export type MemoireBornee<T> = { garder(cle: string, construire: () => T): T };

/** La mémoire d'une lecture dans `parLecture`, créée au premier usage. La lecture est neuve à chaque lecture de Figma : rien ne survit à un changement du fichier. */
export function memoireDeLaLecture<T>(parLecture: WeakMap<LectureDesVariables, Map<string, T>>, lecture: LectureDesVariables): MemoireBornee<T> {
  let gardes = parLecture.get(lecture);
  if (!gardes) { gardes = new Map(); parLecture.set(lecture, gardes); }
  const table = gardes;
  return {
    garder(cle, construire) {
      if (table.has(cle)) return table.get(cle) as T;
      const resultat = construire();
      table.set(cle, resultat);
      if (table.size > RESULTATS_GARDES_PAR_LECTURE) table.delete(table.keys().next().value as string);
      return resultat;
    },
  };
}

const sortiesParLecture = new WeakMap<LectureDesVariables, Map<string, TokensExport>>();

/** Les maillons FLOAT d'une opacité gardent l'unité prouvée par un scope, un chemin ou une couleur composée. */
function opacitesDuGraphe(graphe: Pick<ExportContext, 'variableById' | 'collectionById' | 'pathById'>): Set<string> {
  const opacites = new Set<string>();
  const voisins = new Map<string, Set<string>>();
  // Les variables dont la valeur par défaut est un alias, rangées par cible : la racine de la chaîne décide de leur type.
  const entrants = new Map<string, Set<string>>();
  const lire = (variable: Variable, valeur: unknown) => {
    const composee = couleurComposee(valeur);
    if (composee && 'alias' in composee.opacite) opacites.add(composee.opacite.alias.id);
    if (variable.resolvedType !== 'FLOAT') return;
    const cible = firstVariableAlias(valeur);
    if (!cible) return;
    if (!voisins.has(variable.id)) voisins.set(variable.id, new Set());
    voisins.get(variable.id)!.add(cible.id);
  };
  for (const variable of graphe.variableById.values()) {
    if (variable.resolvedType === 'FLOAT' && groupeSansUnite(graphe.pathById.get(variable.id) ?? '', variable.scopes) === 'opacity') opacites.add(variable.id);
    for (const valeur of Object.values(variable.valuesByMode)) lire(variable, valeur);
    const parDefaut = graphe.collectionById.get(variable.variableCollectionId)?.defaultModeId;
    const visee = variable.resolvedType === 'FLOAT' && parDefaut !== undefined ? firstVariableAlias(variable.valuesByMode[parDefaut]) : null;
    if (visee) entrants.set(visee.id, (entrants.get(visee.id) ?? new Set()).add(variable.id));
  }
  for (const collection of graphe.collectionById.values()) {
    if (!estUneExtension(collection)) continue;
    for (const [id, parMode] of Object.entries(commeExtension(collection).variableOverrides)) {
      const variable = graphe.variableById.get(id);
      if (variable) for (const valeur of Object.values(parMode)) lire(variable, valeur);
    }
  }
  // Les cibles d'une opacité gardent son unité dans tous ses modes, et un alias entrant prend le type de sa racine : un token
  // `dimension` ne cite jamais un token `number`.
  for (const id of opacites) for (const voisin of [...voisins.get(id) ?? [], ...entrants.get(id) ?? []]) opacites.add(voisin);
  return opacites;
}

function constaterLesScopesDOpacite(opacites: ReadonlySet<string>, ctx: ExportContext, warnings: string[]): void {
  for (const id of opacites) {
    if (!ctx.pathById.has(id)) continue;
    const variable = ctx.variableById.get(id);
    if (!variable || !variable.scopes.some((scope) => scope !== 'ALL_SCOPES' && !estUnScopeDOpacite(scope))) continue;
    warnings.push(noterLesParties(warnings, {
      severite: 'danger', famille: 'fichier',
      titre: `Variable « ${variable.name} » : ses scopes ne correspondent pas à son usage comme opacité.`,
      impact: 'Sa valeur ne peut pas représenter à la fois une opacité et une autre mesure dans le fichier de tokens.',
      action: 'Dans la fenêtre Variables de Figma, réservez cette variable à l’opacité ou liez une autre variable à la couleur composée. Actualisez ensuite dans le plugin.',
    }));
  }
}

/** D2 reste la seule résolution des liaisons de styles, y compris quand une collection n'est pas publiée. */
function resoudreLeChampDeStyle(alias: VariableAlias, ctx: ExportContext, types: ReadonlyMap<string, string>, reference: ReferenceDesStyles, filtre: Omit<ReferenceDesStyles, 'chemins'>, convertir: (valeur: unknown) => unknown = (v) => v): ChampDeStyleResolu {
  const cible = ctx.variableById.get(alias.id);
  const collection = cible && ctx.collectionById.get(cible.variableCollectionId);
  const defaut = collection?.modes.find(({ modeId }) => modeId === collection.defaultModeId)?.name ?? '';
  const noms = new Set([normalizeName(defaut)]);
  const vus = new Set<string>();
  const visiter = (id: string) => {
    if (vus.has(id)) return;
    vus.add(id);
    const variable = ctx.variableById.get(id);
    const proprietaire = variable && ctx.collectionById.get(variable.variableCollectionId);
    if (!variable || !proprietaire) return;
    for (const mode of proprietaire.modes) {
      noms.add(normalizeName(mode.name));
      for (const suivant of aliasCites(variable.valuesByMode[mode.modeId])) visiter(suivant.id);
    }
  };
  visiter(alias.id);
  const depart: MaillonDAlias = { couleur: { alias }, opacite: null };
  const valeurs = [...noms].map((nom) => {
    const citation = suivre(depart, nom, ctx, 'citation');
    const finale = suivre(depart, nom, ctx, 'fin');
    const valeur = cible?.resolvedType === 'COLOR'
      ? couleurFinale(depart, nom, ctx).couleur
      : finale.fin.genre === 'valeur' ? finale.fin.brute : undefined;
    const id = citation.fin.genre === 'citation' && citation.opacites.length === 0 ? citation.fin.id : undefined;
    return { valeur: convertir(valeur), id, reference: id ? `{${ctx.pathById.get(id)}}` : undefined };
  });
  const premiere = valeurs[0];
  let constante = valeurs.every(({ valeur }) => canonique(valeur) === canonique(premiere.valeur));
  let conservable = valeurs.every(({ valeur, reference }) => premiere.reference
    ? reference === premiere.reference
    : reference === undefined && canonique(valeur) === canonique(premiere.valeur));
  // Le chemin du fichier de référence : une version de library y prend le préfixe de la principale, et une autre copie un nom à elle.
  const chemin = reference.chemins.get(alias.id) ?? ctx.cheminsConnus?.get(alias.id);
  if (chemin) {
    const brut = (valeur: unknown): unknown => {
      if (valeur && typeof valeur === 'object' && 'unit' in valeur && 'value' in valeur) return valeur.value;
      if (valeur && typeof valeur === 'object' && 'components' in valeur && 'alpha' in valeur) {
        const couleur = valeur as CouleurDeToken;
        return { r: couleur.components[0], g: couleur.components[1], b: couleur.components[2], a: couleur.alpha };
      }
      return valeur;
    };
    const cles = Object.fromEntries(Object.keys(axesDeDocument(reference.document)).flatMap((cle) => [[cle, ''], [axeDesExtensions(cle), '']]));
    const utiles = contexteDeLaFeuille(reference.document, chemin, cles);
    const axes = Object.fromEntries(Object.entries(axesDeDocument(reference.document)).filter(([cle]) => Object.prototype.hasOwnProperty.call(utiles, cle)));
    const contextes = contextesDuFichierComplet({ $extensions: { [EXTENSION_AXES_TOKENS]: axes } });
    for (const contexte of contextes) {
      const finale = convertir(brut(reference.lire(chemin, contexte).valeur));
      if (canonique(finale) !== canonique(premiere.valeur)) constante = false;
      const publiee = premiere.reference
        ? convertir(brut(filtre.lire(cheminDeReference(premiere.reference)!, contexteDuFichier(filtre.document, contexte)).valeur))
        : premiere.valeur;
      if (finale === null || finale === undefined || canonique(finale) !== canonique(publiee)) conservable = false;
    }
  }
  return { valeur: premiere.valeur, reference: premiere.reference, type: premiere.id ? types.get(ctx.pathById.get(premiere.id)!) : undefined, nom: premiere.id ? ctx.variableById.get(premiere.id)?.name : undefined, constante, conservable };
}

type ReferenceDesStyles = { document: Record<string, any>; chemins: ReadonlyMap<string, string>; lire: ReturnType<typeof lecteurDeModesPerdus> };
const referencesDesStyles = new WeakMap<LectureDesVariables, ReferenceDesStyles>();
/** La référence sans composés évite de relancer leur construction pendant la résolution d'un champ. */
function referenceDesStyles(lecture: LectureDesVariables): ReferenceDesStyles {
  const connue = referencesDesStyles.get(lecture);
  if (connue) return connue;
  const { sortie, pathById: chemins } = construire(lecture, undefined, false, true, false);
  const document = JSON.parse(sortie.content);
  const reference = { document, chemins, lire: lecteurDeModesPerdus(document, indexerTokensDtcg(document) as Map<string, FeuilleDeLecture>) };
  referencesDesStyles.set(lecture, reference);
  return reference;
}

/**
 * `toutesLesLibraries` : le fichier de référence des pertes, où chaque library lue est cochée. Sans lui, seules les libraries
 * que le choix coche publient leurs variables.
 */
export function construireSansLesPertes(lecture: LectureDesVariables, choix?: EtatDuChoix, verifierLesPertes = false, toutesLesLibraries = false, avecStyles = true): TokensExport {
  return construire(lecture, choix, verifierLesPertes, toutesLesLibraries, avecStyles).sortie;
}

/** L'export et l'index de ses variables. Le fichier de référence publie aussi les autres copies d'une variable de library, sous un nom à elles. */
function construire(lecture: LectureDesVariables, choix: EtatDuChoix | undefined, verifierLesPertes: boolean, toutesLesLibraries: boolean, avecStyles = true): { sortie: TokensExport } & Pick<VariableIndex, 'pathById' | 'variableByPath'> {
  const { document } = lecture;

  const styles = stylesChoisis(lecture, choix);
  const avecDesStyles = aDesStylesAConstruire(styles);
  if (lecture.variables.length === 0 && !avecDesStyles) {
    throw new TokensExportError('Ce fichier ne contient aucune variable locale. Ouvrez le fichier qui contient vos variables, puis relancez l’analyse.');
  }
  const perimetre = perimetreDeLExport(lecture, choix);
  if (perimetre.variables.length === 0 && !avecDesStyles) {
    throw new TokensExportError('Le choix exclut toutes les variables du fichier. Cochez au moins une collection ou un dossier dans le plugin.');
  }

  // Les variables que le fichier publie : les locales du choix, et celles des libraries cochées que leurs valeurs atteignent.
  const bibliotheques = bibliothequesAPublier(
    styles, toutesLesLibraries ? new Set(lecture.collectionsDistantes.map(({ key }) => key)) : librariesCochees(choix), perimetre, toutesLesLibraries,
  );
  const collections = [...perimetre.collections, ...bibliotheques.principales, ...bibliotheques.secondaires];
  const variables = [...perimetre.variables, ...bibliotheques.variables];
  // Les variables et les collections connues, exportées ou non, locales ou de library : leurs valeurs servent aux
  // chaînes d'alias (D2) et aux décisions de type. Les collections exportées ne portent que les modes publiés.
  // Une library décochée ne publie rien : ses variables se lisent, jamais ne se citent.
  const collectionConnueById = new Map([...lecture.collections, ...lecture.collectionsDistantes].map((collection) => [collection.id, collection]));
  const collectionById = new Map(collections.map((collection) => [collection.id, collection]));
  const variableById = new Map([...lecture.variables, ...lecture.variablesDistantes].map((variable) => [variable.id, variable]));
  const index = indexVariables(variables, collectionById);
  const { pathById, variableByPath } = index;
  // Cette commande exporte toutes les variables du choix : elle signale donc toutes les
  // collisions, là où l'export composant ne signale que celles qu'il rencontre.
  // Les collisions arrivent déjà découpées : elles sont poussées par le même
  // chemin que les autres, pour que leurs parties entrent au registre.
  const warnings: string[] = [];
  // Les autres versions d'une collection de library ne comptent pas une seconde fois dans la décision des axes : elles
  // prennent l'axe de la principale, quand leurs modes se concilient avec les siens.
  const secondaires = new Set(bibliotheques.secondaires.map(({ id }) => id));
  const { axes, points: pointsDesAxes } = axesDesCollections(collections.filter(({ id }) => !secondaires.has(id)));
  for (const { principale, versions } of bibliotheques.parCle) {
    const axe = axes.get(principale.id);
    if (!axe || modesEnConflit(versions)) continue;
    for (const version of versions) if (version !== principale) axes.set(version.id, axe);
  }
  for (const point of [
    ...modeCollisionWarnings(collections),
    ...pointsDesAxes,
    ...pointsDeCollisionDeChemin(index, variables, collectionById),
  ]) {
    warnings.push(noterLesParties(warnings, point));
  }
  constaterLesConflits(conflitsDeLaPublication(localesPubliees(perimetre.collections, perimetre.variables), bibliotheques.parCle), bibliotheques.parCle, warnings);
  avertissementDeProfil(document, warnings);

  // Les easings sans courbe sortent de l'index avant les deux décisions de
  // type et avant l'arbre : un alias qui vise l'une d'elles trouve alors une
  // cible absente, et reçoit l'avertissement que cette politique prévoit déjà.
  const easingsEcartees = ecarterLesEasingsSansCourbe(
    index,
    { collectionById, variableById, pathById },
    warnings,
  );

  // Les décisions de type lisent tous les modes de chaque collection et toutes les variables connues. Une variable de
  // library dont la collection ne se lit pas n'en fait pas partie : sa valeur ne s'écrirait pas.
  const cheminsDeLibrary = new Map(lecture.variablesDistantes.flatMap((variable): [string, string][] => {
    const proprietaire = collectionConnueById.get(variable.variableCollectionId);
    if (!proprietaire || index.ambiguous.has(variable.id)) return [];
    const { name } = lecture.autresCopies?.[variable.id] === undefined ? variable : nommerLAutreCopie(variable);
    return [[variable.id, joinTokenPath(proprietaire.name, name)]];
  }));
  const cheminsConnus = new Map([...pathById, ...perimetre.cheminsEcartes, ...cheminsDeLibrary]);
  // Une variable de library publiée garde le chemin que le fichier lui donne, sous le préfixe de sa collection principale.
  for (const [id, chemin] of pathById) cheminsConnus.set(id, chemin);
  const graphe = { collectionById: collectionConnueById, variableById, pathById: cheminsConnus };
  const graisses = graissesNumeriques(graphe);
  for (const [illisibles, sorte] of [
    [lecture.stylesDeTexteIllisibles, 'texte'],
    [lecture.stylesDEffetIllisibles, 'effet'],
    [lecture.stylesDePeintureIllisibles, 'peinture'],
  ] as const) if (illisibles) {
    pousserSansNode(warnings, `Fichier « ${document.name} »`, {
      famille: 'fichier',
      manque: `ses styles de ${sorte} n’ont pas pu être lus.`,
      impact: sorte === 'texte' ? 'Les variables de police risquent de ne pas être reconnues comme des familles typographiques.' : 'Le développeur ne recevra pas ces styles.',
      action: 'Relancez l’analyse ; si l’erreur persiste, signalez-la au mainteneur du '
        + 'plugin.',
    });
  }
  const familles = famillesDeTokens(graphe, graisses, lecture.liaisonsDesTextStyles);
  // Une famille que le choix écarte n'a pas de constat : le fichier ne la publie pas.
  constatsDesFamilles({
    ambigues: familles.ambigues.filter((id) => pathById.has(id)),
    probables: familles.probables.filter((id) => pathById.has(id)),
  }, variableById, warnings);

  const ctx: ExportContext = {
    collectionById: collectionConnueById,
    variableById,
    pathById,
    cheminsConnus,
    espace: espaceDuProfil(document.documentColorProfile),
    graisses,
    familles: familles.familles,
    axes,
    modesEcartes: perimetre.modesEcartes,
    opacites: opacitesDuGraphe(graphe),
  };
  constaterLesScopesDOpacite(ctx.opacites!, ctx, warnings);
  constaterLesAutresCopies(lecture.autresCopies ?? {}, styles, collections, variableByPath.values(), ctx, warnings);
  // Les variables que la chaîne lit sans les publier : écartées par le choix, ou de library lisible.
  const resolubles = [
    ...lecture.variables.filter(({ id }) => perimetre.cheminsEcartes.has(id)),
    ...lecture.variablesDistantes.filter(({ id }) => cheminsDeLibrary.has(id) && !pathById.has(id)),
  ];
  ctx.dejaDits = constaterLesAliasesManquants(collections, collectionById, variableByPath.values(), axes, easingsEcartees, perimetre.modesEcartes, resolubles, warnings);

  // Parcourir l'index plutôt que la liste brute : une variable écartée pour
  // collision n'y figure pas, et chaque chemin est déjà calculé.
  const tree: DtcgTree = {};
  const feuillesAModes: FeuilleAModes[] = [];
  const typeParChemin = new Map<string, string>();
  for (const [path, variable] of variableByPath) {
    const collection = collectionById.get(variable.variableCollectionId);
    if (!collection) {
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: 'sa collection est introuvable.',
        impact: 'Elle n’est pas exportée.',
        action: 'Vérifiez que cette variable appartient à une collection du fichier, puis '
          + 'réexportez.',
      });
      continue;
    }
    const leaf = buildLeaf(variable, collection, ctx, warnings);
    if (!insert(tree, path, leaf, warnings)) continue;
    typeParChemin.set(path, leaf.$type);
    if (leaf.$extensions?.[EXTENSION_MODES_TOKENS] !== undefined) {
      feuillesAModes.push({ variable, collection, leaf });
    }
  }
  constatsDeTypesParMode(feuillesAModes, typeParChemin, variableByPath, axes, warnings);
  constatsDeNomsCss([...typeParChemin.keys()], variableByPath, collectionById, warnings);
  constatsDeTokensDUnSeulMot(typeParChemin.keys(), variableByPath, warnings);
  constatsDeTextesLusCommeUnLien(variableByPath.values(), axes, perimetre.modesEcartes, warnings, ctx);
  constaterLesValeursAbsentes(tree, variableByPath, collectionById, warnings);
  const documentDesVariables = { $extensions: { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION,
    [EXTENSION_AXES_TOKENS]: declarationDesAxes(collections, axes, feuillesAModes) }, ...tree };
  let referenceFiltree: Omit<ReferenceDesStyles, 'chemins'> | undefined;
  if (avecStyles) construireLesStyles(styles, {
    resoudre: (alias, convertir) => {
      referenceFiltree ??= { document: documentDesVariables, lire: lecteurDeModesPerdus(documentDesVariables, indexerTokensDtcg(documentDesVariables) as Map<string, FeuilleDeLecture>) };
      return resoudreLeChampDeStyle(alias, ctx, typeParChemin, referenceDesStyles(lecture), referenceFiltree, convertir);
    },
    couleur: (valeur) => couleurDtcg(valeur, ctx.espace),
    inserer: (chemin, feuille) => insert(tree, chemin, feuille, warnings),
  }, warnings);

  // La marque s'écrit une fois, à la racine et avant les groupes. Une `Map` tient
  // cet ordre même devant une collection au nom entier, qu'un objet rangerait
  // en tête. Les axes suivent la marque dès qu'une feuille porte des modes, `{}`
  // compris quand l'export les a tous écartés. La sélection vient après les axes,
  // dès qu'un choix est passé, même tout coché.
  const racine: Record<string, unknown> = { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION };
  if (feuillesAModes.length > 0) {
    racine[EXTENSION_AXES_TOKENS] = declarationDesAxes(collections, axes, feuillesAModes);
  }
  if (choix) racine[EXTENSION_SELECTION_TOKENS] = selectionRangee(choix);
  const fichier = new Map<string, unknown>([
    ['$extensions', racine],
    ...Object.entries(tree),
  ]);

  const sortie: TokensExport = {
    filename: 'tokens.json',
    content: serializeJson(fichier),
    warningCount: warnings.length,
    warnings,
    parties: partiesDe(warnings),
  };
  if (verifierLesPertes) {
    const pertes = modesPerdus(lecture, choix, sortie, ctx);
    constaterLesModesPerdus(pertes, ctx, lecture.autresCopies ?? {}, warnings);
    if (pertes.size > 0) sortie.clesAuxModesPerdus = new Set([...pertes.values()].flatMap(({ variables }) => [...variables.keys()].map(({ key }) => key)));
    sortie.warningCount = warnings.length;
    sortie.parties = partiesDe(warnings);
  }
  return { sortie, pathById, variableByPath };
}

export default handleExportTokens;
