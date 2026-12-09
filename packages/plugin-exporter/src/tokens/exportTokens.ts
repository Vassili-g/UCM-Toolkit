
/**
 * Commande « Export tokens » : exporte toutes les variables locales du
 * fichier Figma en un arbre DTCG (`tokens.json`), consommable par Style
 * Dictionary 5. Principe fondamental : la chaîne d'alias est préservée,
 * un alias devient une référence `"{cible}"`, jamais sa valeur finale.
 *
 * Le fichier suit la version `TOKENS_FORMAT_VERSION` du format de tokens :
 * couleurs et dimensions dans la forme du module DTCG 2025.10, et la marque
 * de version à la racine. docs/format/FORMAT.md en décrit la forme.
 */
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
  deciderAxesDesCollections,
  courbeDeToken,
  dureeDeToken,
  espaceDuProfil,
  etatDuFormatDeTokens,
  normalizeName,
  poidsDeGraisse,
  tokenCssVariable,
} from '@ucm-kit/core/format';
import { refusDesNomsCss } from '@ucm-kit/core/lecteurs/navigateur';
import { famillesDeTokens } from './familles';
import type { LiaisonsDeTextStyles } from './familles';
import { graissesNumeriques } from './graisses';
import { easingsSansCourbe } from './mouvement';
import { rangerLeChoix } from './choix';
import type { EtatDuChoix } from './choix';
import type {
  CauseSansCourbe,
  CouleurDeToken,
  DimensionDeToken,
  EspaceColorimetrique,
} from '@ucm-kit/core/format';
import { collectionsDeReference, controlerLesAliasesManquants } from '@ucm-kit/core/controles';
import type { VariableDuCatalogue } from '@ucm-kit/core/controles';
import {
  collisionWarnings,
  couleurComposee,
  firstVariableAlias,
  indexVariables,
  joinTokenPath,
  prefixeDeCollection,
} from 'ucm-plugin-socle/src/composant/variables';
import type { CouleurComposee, VariableIndex } from 'ucm-plugin-socle/src/composant/variables';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { noterLesParties, partiesDe, pointDe, pousserSansNode } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';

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
};

export type LectureDesVariables = {
  collections: VariableCollection[];
  variables: Variable[];
  liaisonsDesTextStyles: LiaisonsDeTextStyles;
  stylesDeTexteIllisibles: boolean;
  document: Pick<DocumentNode, 'documentColorProfile' | 'name'>;
  variablesDistantes: Variable[];
  collectionsDistantes: VariableCollection[];
  variablesIllisibles: ReadonlySet<string>;
  collectionsDistantesIllisibles: ReadonlySet<string>;
};

/** Erreur « métier » : son message est affiché tel quel à l'utilisateur. */
export class TokensExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokensExportError';
  }
}

/** Un token DTCG : sa valeur, son type, et d'éventuelles extensions. */
type DtcgLeaf = { $value: unknown; $type: string; $extensions?: Record<string, unknown> };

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
  // Un scope précis fait foi ; `ALL_SCOPES` retombe sur le nom normalisé.
  if (scopes.some((scope) => DIMENSION_SCOPES.has(scope))) return false;
  if (scopes.includes('FONT_WEIGHT') || scopes.includes('OPACITY')) return true;
  return path.split('.').some((segment) => UNITLESS_GROUPS.has(segment.replace(/-/g, '')));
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

/** La variable publiée que vise `id`, ou null : absente de l'export, ou déjà vue sur cette chaîne. */
function variableDeLaChaine(id: string, vus: Set<string>, ctx: ExportContext): Variable | null {
  const cible = ctx.pathById.has(id) ? ctx.variableById.get(id) : undefined;
  if (!cible || vus.has(id)) return null;
  vus.add(id);
  return cible;
}

/**
 * La valeur d'une variable dans le mode de sa collection qui porte le même nom
 * normalisé que `nom` (le mode que l'export décrit, gardé d'un bout à l'autre de
 * la chaîne), sinon dans son mode par défaut.
 */
export function valeurDansLeMode(variable: Variable, nom: string, ctx: Pick<ExportContext, 'collectionById'>): unknown {
  const collection = ctx.collectionById.get(variable.variableCollectionId);
  if (!collection) return undefined;
  const mode = collection.modes.find((candidat) => normalizeName(candidat.name) === nom)
    ?? collection.modes.find((candidat) => candidat.modeId === collection.defaultModeId);
  return mode ? variable.valuesByMode[mode.modeId] : undefined;
}

/**
 * L'opacité d'une couleur composée, en fraction de 0 à 1. Une opacité liée suit la
 * chaîne de variables FLOAT (nombre, ou alias simple vers une autre variable) ; le
 * nombre où elle aboutit sort de 0 à 100 et se ramène dans [0, 1]. Une cible que le
 * fichier ne publie pas, un cycle ou une valeur qui n'est pas un nombre fini
 * rendent null.
 */
function fractionDOpacite(opacite: NonNullable<MaillonDAlias['opacite']>, nomDuMode: string, ctx: ExportContext): number | null {
  if ('fraction' in opacite) return opacite.fraction;
  const nom = normalizeName(nomDuMode);
  const vus = new Set<string>();
  let id = opacite.alias.id;
  for (;;) {
    const cible = variableDeLaChaine(id, vus, ctx);
    if (!cible) return null;
    const valeur = valeurDansLeMode(cible, nom, ctx);
    if (typeof valeur === 'number') return Number.isFinite(valeur) ? Math.min(1, Math.max(0, valeur / 100)) : null;
    const suivant = firstVariableAlias(valeur);
    if (!suivant) return null;
    id = suivant.id;
  }
}

/**
 * La couleur où aboutit la chaîne d'alias qui part de `depart`. Son alpha est
 * celui de la couleur littérale, multiplié par l'opacité de chaque couleur
 * composée rencontrée, départ compris. Une couleur brute composée termine la
 * chaîne, comme une couleur littérale.
 *
 * À chaque maillon, la variable cible se lit dans le mode de sa collection qui
 * porte le même nom normalisé que `nomDuMode`, sinon dans son mode par défaut,
 * pour la couleur comme pour l'opacité. Une cible que le fichier ne publie pas, un
 * cycle ou une valeur qui n'est pas une couleur rendent null : la valeur publiée
 * est alors `null`, comme celle d'un alias vers une variable absente.
 */
function couleurFinale(depart: MaillonDAlias, nomDuMode: string, ctx: ExportContext): RGBA | null {
  const nom = normalizeName(nomDuMode);
  const vus = new Set<string>();
  let maillon = depart;
  let produit = 1;
  for (;;) {
    if (maillon.opacite) {
      const fraction = fractionDOpacite(maillon.opacite, nomDuMode, ctx);
      if (fraction === null) return null;
      produit *= fraction;
    }
    if ('rgba' in maillon.couleur) {
      const { r, g, b, a } = maillon.couleur.rgba;
      return { r, g, b, a: a * produit };
    }
    const cible = variableDeLaChaine(maillon.couleur.alias.id, vus, ctx);
    if (!cible) return null;
    const valeur = valeurDansLeMode(cible, nom, ctx);
    const suivant = maillonDAlias(valeur);
    if (suivant) {
      maillon = suivant;
      continue;
    }
    if (!valeur || typeof valeur !== 'object') return null;
    const { r, g, b, a } = valeur as Partial<RGBA>;
    if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number') return null;
    return { r, g, b, a: (typeof a === 'number' ? a : 1) * produit };
  }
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

/** Point d'entrée de la commande : exporte toutes les variables locales en DTCG. */
/**
 * Construit un token DTCG :
 * - valeur directe → littérale (hex, px, nombre…) ;
 * - alias → référence `"{chemin.cible}"`, jamais la valeur résolue ;
 * - collection multi-mode (ex. Brand Tokens, 1 mode = 1 marque) → tous les
 *   modes sous `$extensions["com.ucm.modes"]`, rien n'est perdu.
 */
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
  return dtcgType(root.resolvedType, rootPath, root.scopes);
}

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

  const valueForMode = (modeId: string): unknown => {
    const raw = variable.valuesByMode[modeId];
    const mode = collection.modes.find((candidate) => candidate.modeId === modeId);
    if (raw === undefined) {
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: mode
          ? `le mode « ${mode.name} » n’a pas de valeur.`
          : 'un de ses modes n’a pas de valeur.',
        impact: 'Le développeur n’aura aucune valeur pour ce mode.',
        action: 'Donnez une valeur à ce mode dans Figma, puis réexportez.',
      });
      return null;
    }
    return formater(raw, mode?.name ?? '');
  };

  /**
   * Une valeur de Figma dans la forme de `$value` : référence pour un alias
   * simple, couleur finale pour un alias avec opacité (la référence et
   * l'opacité vont dans `com.ucm.aliasOpacity`), littéral sinon. `nomDuMode` est
   * le mode que la valeur décrit : il guide la chaîne d'un alias avec opacité.
   */
  function formater(raw: VariableValue, nomDuMode: string): unknown {
    const maillon = maillonDAlias(raw);
    if (maillon) {
      if (maillon.opacite !== null) {
        const couleur = couleurFinale(maillon, nomDuMode, ctx);
        return couleur ? couleurDtcg(couleur, ctx.espace) : null;
      }
      // Sans opacité, la couleur est un alias : `maillonDAlias` n'a pas d'autre forme.
      const target = 'alias' in maillon.couleur ? pathById.get(maillon.couleur.alias.id) : undefined;
      return target ? `{${target}}` : null;
    }
    // Chaque littéral d'une graisse décidée `number` est un nom que la table
    // connaît. Une surcharge d'extension n'entre pas dans cette décision : un
    // nom qu'elle seule porte reste la chaîne de Figma.
    if (graisse) return poidsDeGraisse(raw) ?? raw;
    return formatValue(raw, variable.resolvedType, rootPath, root.scopes, ctx.espace);
  }

  /**
   * Une surcharge d'extension, mise en forme comme un mode. La décision de
   * graisse ne lit pas les surcharges : un nom qu'elle ne connaît pas reste la
   * chaîne de Figma dans une feuille `number`, ce que le designer doit savoir.
   */
  const formaterSurcharge = (raw: VariableValue, extension: ExtensionDeCollection, mode: string): unknown => {
    if (graisse && typeof raw === 'string' && poidsDeGraisse(raw) === null) {
      pousserSansNode(warnings, `Variable « ${variable.name} »`, {
        famille: 'fichier',
        manque: `dans le mode « ${mode} » de la collection « ${extension.collection.name} », sa graisse « ${raw} » n’est pas un nom de graisse connu.`,
        impact: 'Le développeur ne pourra pas générer la feuille CSS des tokens.',
        action: 'Choisissez un nom de graisse standard, comme Regular ou Bold, puis réexportez.',
      });
    }
    return formater(raw, mode);
  };

  const leaf: DtcgLeaf = { $value: valueForMode(collection.defaultModeId), $type };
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
    const axe = ctx.axes.get(collection.id);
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
    const maillon = maillonDAlias(variable.valuesByMode[mode.modeId]);
    if (!maillon || maillon.opacite === null) continue;
    const reference = (id: string) => {
      const cible = pathById.get(id);
      return cible ? `{${cible}}` : null;
    };
    opacites.set(nom, {
      ...('alias' in maillon.couleur ? { reference: reference(maillon.couleur.alias.id) } : {}),
      opacity: fractionDOpacite(maillon.opacite, mode.name, ctx),
      ...('alias' in maillon.opacite ? { opacityReference: reference(maillon.opacite.alias.id) } : {}),
    });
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
  formater: (raw: VariableValue, extension: ExtensionDeCollection, nomFigmaDuMode: string) => unknown,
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
      if (mode !== undefined && !valeurs.has(mode)) valeurs.set(mode, formater(raw, extension, nomFigma));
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

  // Un mode d'extension désigne le mode de sa parente, qui peut être lui-même un
  // mode d'extension : la remontée s'arrête au mode de la collection racine.
  const parentDuMode = new Map<string, string>();
  for (const collection of etendues) for (const mode of collection.modes) parentDuMode.set(mode.modeId, mode.parentModeId);
  const nomRacine = new Map(racine.modes.map((mode) => [mode.modeId, normalizeName(mode.name)]));
  const versRacine = (modeId: string): string | undefined => {
    const vus = new Set<string>();
    let courant = modeId;
    while (!nomRacine.has(courant) && parentDuMode.has(courant) && !vus.has(courant)) {
      vus.add(courant);
      courant = parentDuMode.get(courant) as string;
    }
    return nomRacine.get(courant);
  };

  return etendues.map((collection) => ({
    nom: nomDExtension(collection),
    parent: collection.parentVariableCollectionId === racine.id
      ? MODE_DE_BASE
      : nomDExtension(parId.get(collection.parentVariableCollectionId) as ExtendedVariableCollection),
    collection,
    modeRacine: new Map(collection.modes.flatMap((mode) => {
      const nom = versRacine(mode.modeId);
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

/**
 * Nomme les tokens que `ucm tokens css` refuse de déclarer, sur les refus que
 * `refusDesNomsCss` rend à la CLI : un token sans nom CSS, un token dont la
 * propriété commence par `PREFIXE_DES_INTERMEDIAIRES`, et deux tokens qui
 * donnent la même propriété. Les tokens restent dans le fichier.
 */
function constatsDeNomsCss(
  chemins: readonly string[],
  variableByPath: ReadonlyMap<string, Variable>,
  warnings: string[],
): void {
  const impact = 'Le développeur ne pourra pas générer la feuille CSS des tokens.';
  const nomDe = (chemin: string) => variableByPath.get(chemin)?.name ?? chemin;

  for (const { genre, chemins: porteurs } of refusDesNomsCss(chemins)) {
    if (genre === 'meme-nom') {
      pousserSansNode(warnings, `Variables ${porteurs.map((chemin) => `« ${nomDe(chemin)} »`).join(' et ')}`, {
        famille: 'fichier',
        manque: `leurs tokens ${porteurs.map((chemin) => `« ${chemin} »`).join(' et ')} portent le même nom dans la feuille CSS.`,
        impact,
        action: porteurs.length === 2
          ? 'Renommez l’une des deux, puis réexportez.'
          : 'Renommez-les pour que leurs noms diffèrent, puis réexportez.',
      });
      continue;
    }
    for (const chemin of porteurs) {
      pousserSansNode(warnings, `Variable « ${nomDe(chemin)} »`, {
        famille: 'fichier',
        manque: genre === 'vide'
          ? `son token « ${chemin} » ne donne aucun nom dans la feuille CSS.`
          : `son token « ${chemin} » commence par un nom que la feuille CSS réserve aux collections étendues.`,
        impact,
        action: 'Renommez la variable ou sa collection, puis réexportez.',
      });
    }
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

/** Résumé de portée fichier : la sélection Figma n'intervient pas. */
export type ResumeDesTokens = {

  resume: string;

  presents: boolean;
};

/** Forme le résumé affiché et indique si une analyse peut commencer. */
export function resumeDesTokens(
  compte: { collections: number; variables: number; modes: number },
): ResumeDesTokens {
  if (compte.variables === 0) {
    return { resume: 'Ce fichier ne contient aucune variable locale.', presents: false };
  }
  const parties = [
    `${compte.collections} collection${compte.collections === 1 ? '' : 's'}`,
    `${compte.variables} variable${compte.variables === 1 ? '' : 's'}`,
  ];
  if (compte.modes > 1) parties.push(`${compte.modes} modes`);
  return { resume: parties.join(', '), presents: true };
}

/**
 * Compte sans tout charger : les collections portent déjà leurs identifiants de
 * variables et leurs modes, donc `getLocalVariablesAsync` n'est pas payé ici.
 */
export async function etatDesTokensDuFichier(): Promise<ResumeDesTokens> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const modes = new Set<string>();
  let variables = 0;
  for (const collection of collections) {
    // Une collection étendue liste aussi les variables héritées de sa racine.
    if (!estUneExtension(collection)) variables += collection.variableIds.length;
    for (const mode of collection.modes) modes.add(mode.name);
  }
  return resumeDesTokens({ collections: collections.length, variables, modes: modes.size });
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
function liaisonsDesTextStyles(styles: TextStyle[]): LiaisonsDeTextStyles {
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

export async function lireLesVariables(): Promise<LectureDesVariables> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables = await figma.variables.getLocalVariablesAsync();
  const document = { name: figma.root.name, documentColorProfile: figma.root.documentColorProfile };
  let styles: TextStyle[] = [];
  let stylesDeTexteIllisibles = false;
  try {
    styles = await figma.getLocalTextStylesAsync();
  } catch {
    stylesDeTexteIllisibles = true;
  }

  const variablesDistantes: Variable[] = [];
  const collectionsDistantes: VariableCollection[] = [];
  const variablesIllisibles = new Set<string>();
  const collectionsDistantesIllisibles = new Set<string>();
  const variablesConnues = new Set(variables.map((variable) => variable.id));
  const collectionsConnues = new Set(collections.map((collection) => collection.id));
  const cibles = new Set<string>();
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

  // Le Set reçoit aussi les cibles des variables distantes en cours de lecture.
  // Chaque identifiant n'est demandé qu'une fois, même dans une chaîne cyclique.
  for (const id of cibles) {
    if (variablesConnues.has(id)) continue;
    let variable: Variable | null = null;
    try {
      variable = await figma.variables.getVariableByIdAsync(id);
    } catch {
      // Une cible illisible garde son identifiant pour le jugement du choix exporté.
    }
    if (!variable) {
      variablesIllisibles.add(id);
      continue;
    }
    // Figma rend encore une variable locale supprimée, avec `remote` faux et sa
    // collection locale : elle n'est pas de library, et l'alias reste sans cible.
    if (variable.remote !== true) continue;
    variablesConnues.add(variable.id);
    variablesDistantes.push(variable);
    releverLesValeurs(variable.valuesByMode);

    const collectionId = variable.variableCollectionId;
    if (collectionsConnues.has(collectionId) || collectionsDistantesIllisibles.has(collectionId)) continue;
    let collection: VariableCollection | null = null;
    try {
      collection = await figma.variables.getVariableCollectionByIdAsync(collectionId);
    } catch {
      // Le futur refus reste borné aux valeurs exportées qui atteignent cette collection.
    }
    if (!collection) {
      collectionsDistantesIllisibles.add(collectionId);
      continue;
    }
    collectionsConnues.add(collection.id);
    collectionsDistantes.push(collection);
    releverLesSurcharges(collection);
  }

  return {
    collections, variables, document,
    liaisonsDesTextStyles: liaisonsDesTextStyles(styles),
    stylesDeTexteIllisibles,
    variablesDistantes, collectionsDistantes, variablesIllisibles, collectionsDistantesIllisibles,
  };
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
    const collection = ctx.collectionById.get(variable.variableCollectionId);

    for (const { modeId, cause } of modes) {
      const mode = collection?.modes.find((candidat) => candidat.modeId === modeId)?.name ?? '';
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

/** Nomme chaque alias manquant relevé par le catalogue partagé avec la liste des collections. */
function constaterLesAliasesManquants(
  collections: readonly VariableCollection[],
  collectionById: ReadonlyMap<string, VariableCollection>,
  publiees: Iterable<Variable>,
  axes: ReadonlyMap<string, AxeDeCollection>,
  easingsEcartees: ReadonlyMap<string, string>,
  modesEcartes: ReadonlySet<string>,
  warnings: string[],
): void {
  for (const { variable, easingEcartee } of releverLesAliasesManquants(collections, collectionById, publiees, axes, easingsEcartees, modesEcartes)) {
    pousserSansNode(warnings, `Variable « ${variable.name} »`, easingEcartee !== undefined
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
      });
  }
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
function perimetreDeLExport(lecture: LectureDesVariables, choix: EtatDuChoix | undefined): PerimetreDeLExport {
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
 * exporté, et seules les décisions de type, d'unité, de graisse et de famille lisent aussi les
 * variables écartées, pour qu'une variable gardée garde le type qu'elle a dans l'export complet.
 * Sans choix, le fichier porte toutes les variables locales et aucune sélection.
 * La résolution d'un alias vers une variable écartée n'est pas écrite ici : la cible reste absente.
 */
export function construireLesTokens(lecture: LectureDesVariables, choix?: EtatDuChoix): TokensExport {
  // Les lectures distantes restent hors des index jusqu'à l'export des libraries.
  const { document } = lecture;

  if (lecture.variables.length === 0) {
    throw new TokensExportError('Ce fichier ne contient aucune variable locale. Ouvrez le fichier qui contient vos variables, puis relancez l’analyse.');
  }
  const perimetre = perimetreDeLExport(lecture, choix);
  const { collections, variables } = perimetre;
  if (variables.length === 0) {
    throw new TokensExportError('Le choix exclut toutes les variables du fichier. Cochez au moins une collection ou un dossier, puis relancez l’export.');
  }

  // Les variables et les collections connues, exportées ou non : leurs valeurs servent aux chaînes
  // et aux décisions de type. Les collections exportées ne portent que les modes publiés.
  const collectionConnueById = new Map(lecture.collections.map((collection) => [collection.id, collection]));
  const collectionById = new Map(collections.map((collection) => [collection.id, collection]));
  const variableById = new Map(lecture.variables.map((variable) => [variable.id, variable]));
  const index = indexVariables(variables, collectionById);
  const { pathById, variableByPath } = index;
  // Cette commande exporte toutes les variables du choix : elle signale donc toutes les
  // collisions, là où l'export composant ne signale que celles qu'il rencontre.
  // Les collisions arrivent déjà découpées : elles sont poussées par le même
  // chemin que les autres, pour que leurs parties entrent au registre.
  const warnings: string[] = [];
  const { axes, points: pointsDesAxes } = axesDesCollections(collections);
  for (const point of [
    ...modeCollisionWarnings(collections),
    ...pointsDesAxes,
    ...collisionWarnings(index),
  ]) {
    warnings.push(noterLesParties(warnings, point));
  }
  avertissementDeProfil(document, warnings);

  // Les easings sans courbe sortent de l'index avant les deux décisions de
  // type et avant l'arbre : un alias qui vise l'une d'elles trouve alors une
  // cible absente, et reçoit l'avertissement que cette politique prévoit déjà.
  const easingsEcartees = ecarterLesEasingsSansCourbe(
    index,
    { collectionById, variableById, pathById },
    warnings,
  );

  // Les décisions de type lisent tous les modes de chaque collection et toutes les variables locales.
  const cheminsConnus = new Map([...pathById, ...perimetre.cheminsEcartes]);
  const graphe = { collectionById: collectionConnueById, variableById, pathById: cheminsConnus };
  const graisses = graissesNumeriques(graphe);
  if (lecture.stylesDeTexteIllisibles) {
    pousserSansNode(warnings, `Fichier « ${document.name} »`, {
      famille: 'fichier',
      manque: 'ses styles de texte n’ont pas pu être lus.',
      impact: 'Les variables de police risquent de ne pas être reconnues comme des familles typographiques.',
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
  };
  constaterLesAliasesManquants(collections, collectionById, variableByPath.values(), axes, easingsEcartees, perimetre.modesEcartes, warnings);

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
    if (leaf.$extensions && Object.keys(leaf.$extensions).some((cle) => cle !== EXTENSION_ID_TOKENS)) {
      feuillesAModes.push({ variable, collection, leaf });
    }
  }
  constatsDeTypesParMode(feuillesAModes, typeParChemin, variableByPath, axes, warnings);
  constatsDeNomsCss([...typeParChemin.keys()], variableByPath, warnings);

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

  return {
    filename: 'tokens.json',
    content: serializeJson(fichier),
    warningCount: warnings.length,
    warnings,
    parties: partiesDe(warnings),
  };
}

export default handleExportTokens;
