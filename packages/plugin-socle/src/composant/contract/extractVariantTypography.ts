/**
 * Extraction des text styles de chaque calque texte, sur toute la matrice.
 *
 * Le nom du style décrit son identité Figma ; ses `boundVariables` fournissent
 * les vraies références DTCG. Aucun lien n'est déduit d'une convention de nom.
 * `textRendering.ts` traduit en CSS les propriétés sans variable du style et du
 * calque.
 */
import { normalizeName, toRef } from '@ucm-kit/core/format';
import { CHAMPS_DES_STYLES, champsEnDurDuStyle } from '@ucm-kit/core/referentiel';
import { firstVariableAlias } from '../variables';
import type { TokenResolver } from '../variables';
import type { VariantMatrix } from './componentTree';
import { getAllNodesParEtapes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import type { VariantLayoutNodes } from './layoutNodes';
import { publishesChildrenParEtapes } from './structureTree';
import { composedSlotDependenciesParEtapes } from './slotRelations';
import { assignSlotsParEtapes } from './slotNames';
import { avancer } from './mesure';
import { champDuNoeud, cheminsMemorises, memoriserLesChemins, respirerSiBesoin, styleDeLaPortee } from './porteeDAnalyse';
import type {
  TextStyleDefinition,
  TextStyleUse,
  TypographyTokens,
} from '@ucm-kit/core/format';
import { pousserLocalise, pousserSansNode } from './localisation';
import {
  litterauxDuStyle,
  PROPRIETES_LITTERALES,
  tronqueSansMaxLines,
  usageDuCalque,
  estUnCalqueTexte,
} from './textRendering';
import type { CalqueTexte } from './textRendering';
import { estMixed, valeursParPlage, signalerUsagesSansStylePortable } from './unsupportedProperties';

type TextStyleLoader = (id: string) => Promise<BaseStyle | null>;

type TextSlot = {
  slotPath: string[];
  textNode: CalqueTexte;
  /**
   * Le calque publié qui occupe ce slot.
   *
   * Il n'est pas toujours `textNode` : un calque désigné par `@icons`, ou coupé
   * par la borne de profondeur, reste une feuille qui contient son texte, et
   * c'est cette feuille que l'arbre publie sous ce slot. Nommer le calque d'un
   * slot demande donc de lire celui-ci : `textNode` contredirait le
   * `figmaLayer` que la vue publie au même chemin.
   */
  leaf: SceneNode;
};

type LoadedStyle = {
  id: string;
  key: string;
  definition: TextStyleDefinition;
  /** Le style lu, auquel chaque calque est comparé. */
  style: TextStyle;
};

const TYPOGRAPHY_FIELDS: Array<{
  contractField: keyof TypographyTokens;
  figmaFields: VariableBindableTextField[];
  label: string;
}> = [
  { contractField: 'fontFamily', figmaFields: ['fontFamily'], label: 'font family' },
  { contractField: 'fontSize', figmaFields: ['fontSize'], label: 'font size' },
  {
    contractField: 'fontWeight',
    figmaFields: ['fontWeight', 'fontStyle'],
    label: 'font weight',
  },
  { contractField: 'lineHeight', figmaFields: ['lineHeight'], label: 'line height' },
  {
    contractField: 'letterSpacing',
    figmaFields: ['letterSpacing'],
    label: 'letter spacing',
  },
  {
    contractField: 'paragraphSpacing',
    figmaFields: ['paragraphSpacing'],
    label: 'paragraph spacing',
  },
  {
    contractField: 'paragraphIndent',
    figmaFields: ['paragraphIndent'],
    label: 'paragraph indent',
  },
];

/**
 * Retrouve les mêmes chemins que `structure.children`, avec la même autorité.
 *
 * `structureTree.publishesChildren` décide de la descente, ici comme dans
 * `extractLayout` : un second calcul finirait par viser un slot que le contrat
 * ne contient pas, et le consommateur refuse une typographie qui désigne un
 * slot absent. La profondeur part de 1, comme celle de l'extraction.
 */
export function textSlots(
  layoutNode: SceneNode,
  iconNames: ReadonlySet<string> = new Set(),
  composed: ComposedInstances = new Map(),
): TextSlot[] {
  const calcul = textSlotsParEtapes(layoutNode, iconNames, composed);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * Mêmes chemins de texte, interruptibles dans la construction et le parcours des slots.
 *
 * Dans une portée, la racine n'est calculée qu'une fois par contexte complet (`iconNames` et `composed`) :
 * un second appel au même contexte reprend une copie des chemins, sans parcours ni cession. Un calcul
 * interrompu ne range rien.
 */
export function* textSlotsParEtapes(layoutNode: SceneNode, iconNames: ReadonlySet<string> = new Set(), composed: ComposedInstances = new Map()): Generator<void, TextSlot[]> {
  const connus = cheminsMemorises<TextSlot[]>(layoutNode, iconNames, composed);
  if (connus) return copierLesChemins(connus);
  const calcule = yield* calculerLesChemins(layoutNode, iconNames, composed);
  memoriserLesChemins(layoutNode, iconNames, composed, copierLesChemins(calcule));
  return calcule;
}

/** Les appelants gardent les chemins dans leurs sorties : chacun reçoit les siens. */
function copierLesChemins(slots: readonly TextSlot[]): TextSlot[] {
  return slots.map((slot) => ({ ...slot, slotPath: [...slot.slotPath] }));
}

function* calculerLesChemins(layoutNode: SceneNode, iconNames: ReadonlySet<string>, composed: ComposedInstances): Generator<void, TextSlot[]> {
  const resultat: TextSlot[] = [];
  const visit = function* (child: SceneNode, slotPath: string[], depth: number): Generator<void, void> {
    yield;
    if (composed.has(child.id)) return;
    if (yield* publishesChildrenParEtapes(child, iconNames, composed, depth)) {
      const slots = yield* assignSlotsParEtapes(child, iconNames, [], composed);
      for (const { child: branch, slot } of slots) {
        yield;
        yield* visit(branch, [...slotPath, slot], depth + 1);
      }
      return;
    }
    if ((yield* composedSlotDependenciesParEtapes(child, composed)).length > 0) return;
    const nodes = estUnCalqueTexte(child) ? [child] : yield* getAllNodesParEtapes(child, [], composed);
    for (const textNode of nodes) {
      yield;
      if (!estUnCalqueTexte(textNode)) continue;
      resultat.push({ slotPath, textNode, leaf: child });
      break;
    }
  };
  const slots = yield* assignSlotsParEtapes(layoutNode, iconNames, [], composed);
  for (const { child, slot } of slots) { yield; yield* visit(child, [slot], 1); }
  return resultat;
}

/** Un style que le contrat ne peut pas publier. La raison se garde en cache avec le style : chaque layer qui l'applique a son constat. */
type StyleRefuse = { refus: 'absent' } | { refus: 'introuvable' } | { refus: 'sans-nom'; figmaName: string };

/** Dit au designer, pour ce layer, pourquoi sa typographie ne se publie pas. */
function signalerLeStyleRefuse(textNode: CalqueTexte, style: StyleRefuse, warnings: string[]): void {
  if (style.refus === 'absent') {
    pousserLocalise(warnings, 'Layer', textNode, {
      famille: 'styles',
      manque: `aucun style de texte unique n'est appliqué.`,
      impact: `Sa typographie manquera au développeur.`,
      action: `Appliquez un style de texte au layer entier, puis réexportez.`,
    });
    return;
  }
  if (style.refus === 'introuvable') {
    pousserLocalise(warnings, 'Layer', textNode, {
      famille: 'styles',
      manque: `le style de texte appliqué est introuvable.`,
      impact: `Sa typographie manquera au développeur.`,
      action: `Appliquez de nouveau un style de texte publié, puis réexportez.`,
    });
    return;
  }
  pousserSansNode(
    warnings,
    `Style de texte « ${style.figmaName} » sur le layer « ${textNode.name} »`,
    {
      famille: 'styles',
      manque: `son nom ne contient que des espaces ou des « / ».`,
      impact: `Sa typographie manquera au développeur.`,
      action: `Renommez le style, puis réexportez.`,
    },
  );
}

/** Lit les liaisons du style lui-même, jamais celles recopiées sur le calque. */
async function loadTextStyle(
  styleId: string,
  resolver: TokenResolver,
  warnings: string[],
  loadStyle: TextStyleLoader,
): Promise<LoadedStyle | StyleRefuse | null> {
  if (!styleId) return { refus: 'absent' };
  const style = await loadStyle(styleId).catch(() => null);
  if (!style || style.type !== 'TEXT') return { refus: 'introuvable' };

  const key = normalizeName(style.name);
  if (!key) return { refus: 'sans-nom', figmaName: style.name };

  const tokens: TypographyTokens = {};
  let fontWeightCiteFontStyle = false;
  // La valeur zéro et l'interligne Auto n'ont rien à lier : la règle du kit les écarte (D6). Seule la valeur du champ non lié se
  // lit, pour garder l'ordre de lecture de Figma (`projectionDesLecteurs.test.ts`).
  const valeurDuChamp = (champ: string): unknown => {
    if (champ === 'fontFamily') return style.fontName?.family;
    if (champ === 'fontStyle') return style.fontName?.style;
    return (style as unknown as Readonly<Record<string, unknown>>)[champ];
  };
  for (const { contractField, figmaFields, label } of TYPOGRAPHY_FIELDS) {
    let token: string | null = null;
    for (const field of figmaFields) {
      token = await resolver.resolve(firstVariableAlias(style.boundVariables?.[field]), {
        nodeName: style.name,
        field: label,
      });
      if (token) {
        if (contractField === 'fontWeight') fontWeightCiteFontStyle = field === 'fontStyle';
        break;
      }
    }
    if (token) {
      tokens[contractField] = toRef(token);
      continue;
    }
    // Une variable reliée mais introuvable a déjà son message, écrit par le résolveur (comme `traduire` dans effectStyles.ts).
    if (figmaFields.some((field) => firstVariableAlias(style.boundVariables?.[field]))) continue;
    const champDuKit = CHAMPS_DES_STYLES.texte.find(({ liaisons }) => liaisons.some(liaison => figmaFields.some(champ => champ === liaison)));
    if (!champDuKit || champsEnDurDuStyle('texte', { [champDuKit.champ]: valeurDuChamp(champDuKit.champ) }, []).length === 0) continue;
    pousserSansNode(warnings, `Style de texte « ${style.name} »`, {
      famille: 'variables',
      champ: label,
      manque: `aucune variable Figma n'est reliée.`,
      impact: `Cette propriété typographique manquera au développeur.`,
      action: `Reliez-la à une variable dans le style de texte, puis réexportez.`,
    });
  }

  const literals = litterauxDuStyle(style, fontWeightCiteFontStyle);
  const definition: TextStyleDefinition = { figmaName: style.name };
  if (Object.keys(tokens).length > 0) definition.tokens = tokens;
  if (Object.keys(literals).length > 0) definition.literals = literals;
  if (!definition.tokens && !definition.literals) return null;
  return { id: styleId, key, definition, style };
}

/**
 * Les surcharges que Figma pose par-dessus un text style en gardant son
 * `textStyleId`. `libelle` reprend l'intitulé du panneau de typographie.
 */
const SURCHARGES_SEMANTIQUES = [
  { type: 'SEMANTIC_ITALIC', libelle: 'font style', ajout: 'de l’italique' },
  { type: 'SEMANTIC_WEIGHT', libelle: 'font weight', ajout: 'du gras' },
] as const;

/** Les types de surcharge sémantique que portent les plages d'un texte. */
const typesSemantiques = (textNode: CalqueTexte): Set<unknown> => new Set(valeursParPlage(textNode, 'textStyleOverrides').flatMap((surcharges) =>
  (Array.isArray(surcharges) ? surcharges : []).map((surcharge) => surcharge?.type)));

/** `style` : le style de texte n'est plus appliqué. `autre-style` : un autre style de texte est appliqué. `reglage` : le libellé Figma d'un réglage changé sous le même style. */
export type RetoucheDuTexte = 'style' | 'autre-style' | { reglage: string };

/**
 * Ce qu'un composant a retouché à la main sur un texte d'une dépendance, face au même calque du maître de celle-ci. `style` : le maître
 * applique un style de texte unique et l'occurrence n'en a plus, car Figma détache le style dès qu'une taille, une police, un interligne ou un
 * espacement change. Sinon, chaque réglage de `PROPRIETES_LITTERALES` et chaque gras ou italique ajouté sous le même style. Un maître sans
 * style unique a son propre constat dans le composant qui le possède. `autre-style` : le calque, ou une de ses plages, applique un autre
 * style de texte. Ses tokens existent, mais le contrat publie seulement ceux de la dépendance.
 */
export function retouchesDuTexte(noeud: SceneNode, contrepartie: SceneNode): RetoucheDuTexte[] {
  if (!estUnCalqueTexte(noeud) || !estUnCalqueTexte(contrepartie)) return [];
  const attendu = champDuNoeud<unknown>(contrepartie, 'textStyleId');
  if (typeof attendu !== 'string' || attendu === '') return [];
  const pose = champDuNoeud<unknown>(noeud, 'textStyleId');
  if (pose !== attendu) return [pose, ...valeursParPlage(noeud, 'textStyleId')].includes('') ? ['style'] : ['autre-style'];
  const [types, typesAttendus] = [typesSemantiques(noeud), typesSemantiques(contrepartie)];
  return [
    ...PROPRIETES_LITTERALES.filter(({ propriete }) => champDuNoeud<unknown>(noeud, propriete) !== champDuNoeud<unknown>(contrepartie, propriete)),
    ...SURCHARGES_SEMANTIQUES.filter(({ type }) => types.has(type) && !typesAttendus.has(type)),
  ].map(({ libelle }) => ({ reglage: libelle }));
}

/**
 * Avertit quand le calque s'écarte de son style sans le détacher.
 *
 * Deux cas : une propriété de `PROPRIETES_LITTERALES` a sur le calque une autre
 * valeur que sur son style, ou plusieurs valeurs (`figma.mixed`) ; une plage
 * porte une surcharge sémantique (`textStyleOverrides`). Le style de police du
 * calque n'est pas comparé à celui du style : sous un mode de variable, les
 * deux diffèrent sans qu'aucune surcharge existe.
 *
 * `loadTextStyle` est mise en cache par style et ne reçoit que le premier
 * calque de chacun : cette fonction est donc appelée pour chaque calque.
 */
function signalerSurcharges(textNode: CalqueTexte, style: TextStyle, warnings: string[]): void {
  const duCalque = textNode as unknown as Record<string, unknown>;
  const duStyle = style as unknown as Record<string, unknown>;
  for (const { propriete, libelle } of PROPRIETES_LITTERALES) {
    const valeur = duCalque[propriete];
    if (valeur === undefined || valeur === duStyle[propriete]) continue;
    pousserLocalise(warnings, 'Layer', textNode, {
      famille: 'styles',
      champ: libelle,
      manque: estMixed(valeur)
        ? `ce layer porte plusieurs valeurs.`
        : `sa valeur diffère de celle du style de texte « ${style.name} ».`,
      impact: `Le développeur rendra la valeur du style de texte.`,
      action: `Appliquez au layer entier un style de texte qui porte ce réglage, puis réexportez.`,
    });
  }

  const types = typesSemantiques(textNode);
  for (const { type, libelle, ajout } of SURCHARGES_SEMANTIQUES) {
    if (!types.has(type)) continue;
    pousserLocalise(warnings, 'Layer', textNode, {
      famille: 'styles',
      champ: libelle,
      manque: `le layer ajoute ${ajout} au style de texte « ${style.name} ».`,
      impact: `Le développeur rendra le style de police du style de texte.`,
      action: `Appliquez au layer un style de texte qui porte ce style de police, puis réexportez.`,
    });
  }
}

/**
 * Extrait le catalogue et son usage exact sur toutes les combinaisons d'axes.
 *
 * `layoutNodes` porte le node de layout déjà élu pour chaque variant
 * (`layoutNodes.ts`). Élire de nouveau ici désignerait parfois un autre node
 * (y compris pour le variant de référence, que le contrat accuserait alors de
 * diverger de lui-même) et toute la typographie disparaîtrait.
 */
export async function extractVariantTypography(
  matrix: VariantMatrix,
  layoutNodes: VariantLayoutNodes,
  resolver: TokenResolver,
  warnings: string[],
  composed: ComposedInstances = new Map(),
  iconNames: ReadonlySet<string> = new Set(),
  loadStyle: TextStyleLoader = styleDeLaPortee,
): Promise<{
  textStyles: Record<string, TextStyleDefinition>;
  usagesNonPortes: Map<string, string[]>;
  /** Usages exacts par node, même si deux variants partagent leurs coordonnées. */
  typographyByComponent: Map<ComponentNode, TextStyleUse[]>;
}> {
  // Les clés viennent du nom normalisé d'un text style Figma. Une `Map` n'a
  // aucune clé héritée : dans un objet littéral, un style nommé « __proto__ »
  // fixerait le prototype au lieu d'occuper une clé. Même structure que sa jumelle
  // `styleIdByKey`, qui arbitre déjà les homonymes.
  const textStyles = new Map<string, TextStyleDefinition>();
  const usagesNonPortes = new Map<string, string[]>();
  const styleIdByKey = new Map<string, string>();
  const styleCache = new Map<string, Promise<LoadedStyle | StyleRefuse | null>>();
  const typographyByComponent = new Map<ComponentNode, TextStyleUse[]>();

  for (const [rang, entry] of matrix.variants.entries()) {
    avancer(rang, matrix.variants.length);
    await respirerSiBesoin();
    const layoutNode = layoutNodes.get(entry.component) ?? entry.component;
    const uses: TextStyleUse[] = [];
    for (const { slotPath, textNode } of textSlots(layoutNode, iconNames, composed)) {
      const styleIdLu = champDuNoeud(textNode, 'textStyleId');
      const styleId = typeof styleIdLu === 'string' ? styleIdLu : '';
      let pending = styleCache.get(styleId);
      if (!pending) {
        pending = loadTextStyle(styleId, resolver, warnings, loadStyle);
        styleCache.set(styleId, pending);
      }
      const loaded = await pending;
      if (loaded === null || 'refus' in loaded) {
        if (loaded) signalerLeStyleRefuse(textNode, loaded, warnings);
        usagesNonPortes.set(textNode.id, signalerUsagesSansStylePortable(textNode, warnings));
        continue;
      }

      const existingId = styleIdByKey.get(loaded.key);
      if (existingId && existingId !== loaded.id) {
        pousserSansNode(warnings, `Style de texte « ${loaded.definition.figmaName} »`, {
          famille: 'styles',
          manque: `son nom et celui d'un autre style de texte donnent le même nom `
            + `« ${loaded.key} » dans le contrat.`,
          impact: `Le développeur n'aura pas la typographie du layer « ${textNode.name} ».`,
          action: `Renommez l'un des deux styles, puis réexportez.`,
        });
        // Le calque ne publie aucun usage : ses alignements et sa troncature actifs reçoivent leur perte (FORMAT.md, usages).
        usagesNonPortes.set(textNode.id, signalerUsagesSansStylePortable(textNode, warnings));
        continue;
      }
      styleIdByKey.set(loaded.key, loaded.id);
      textStyles.set(loaded.key, loaded.definition);
      signalerSurcharges(textNode, loaded.style, warnings);
      uses.push({ slotPath, style: loaded.key, ...usageDuCalque(textNode) });
      if (tronqueSansMaxLines(textNode)) {
        pousserLocalise(warnings, 'Layer', textNode, {
          famille: 'styles',
          champ: 'truncate text',
          manque: `le texte est coupé à la taille de sa boîte, sans « Max lines ».`,
          impact: `Le développeur affichera le texte en entier.`,
          action: `Réglez « Max lines » si la coupure doit être transmise au développeur, puis réexportez.`,
        });
      }
    }

    typographyByComponent.set(entry.component, uses);
  }

  return {
    textStyles: Object.fromEntries(textStyles),
    usagesNonPortes,
    typographyByComponent,
  };
}
