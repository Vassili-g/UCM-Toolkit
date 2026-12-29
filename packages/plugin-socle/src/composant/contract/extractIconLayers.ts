/**
 * Inventaire des calques graphiques ciblés par les règles `@icons`.
 *
 * Les icônes d'un composant peuvent s'exclure mutuellement : une Alert montre
 * `circle-info` en severity=info et `circle-check` en severity=success, au même
 * emplacement. Le variant de référence n'en contient donc qu'une, et décrire
 * les icônes depuis lui seul en perdrait la moitié. L'inventaire parcourt toute
 * la matrice et résume chaque nom exact (sa visibilité, sa taille et le rang
 * du slot qu'il occupe) sans recopier une entrée par variant.
 *
 * Les sous-arbres des composants composés restent élagués : leurs icônes
 * appartiennent à leur propre contrat.
 */
import type { TokenResolver } from '../variables';
import type { VariantEntry, VariantMatrix } from './componentTree';
import { getAllNodes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { ownerComponentName } from './composedComponents';
import { fixedDimensions } from './flexLayout';
import type { VariantLayoutNodes } from './layoutNodes';
import { BINDING_PATTERNS, resolveField } from './nodeBindings';
import { normalizePropKey, normalizePropValue } from './parsers';
import { champDuNoeud, maitreDansLIndex } from './porteeDAnalyse';
import { nomDIcone } from '@ucm-kit/core/referentiel';
import { assignSlots, iconSlotsByLayer, isIconLayer } from './slotNames';

/** Ce que la matrice complète apprend sur un nom de calque graphique. */
export type IconLayerSummary = {
  figmaLayer: string;
  /** Liaisons de visibilité distinctes rencontrées ; `null` signifie aucune liaison. */
  visibilityProps: Array<string | null>;
  /** Liaisons INSTANCE_SWAP distinctes ; `null` signifie aucun remplacement natif. */
  swapProps: Array<string | null>;
  /** Plus grand nombre de calques homonymes dans un même variant. */
  maximumOccurrences: number;
  /**
   * Slots distincts occupés à travers la matrice (cf. `slotNames.ts`). Un slot
   * unique est stable, donc publiable ; plusieurs décrivent une structure qui
   * change d'un variant à l'autre. `null` marque un calque qui n'appartient à
   * aucun enfant direct du node de layout, donc à aucun slot.
   */
  slots: Array<string | null>;
  /**
   * Pour une instance de dépendance : ses chemins de slots distincts à travers la matrice, segments joints par `/`. Une instance rangée
   * dans un cadre n'a aucun `slot`, et son chemin retrouve encore la prop d'échange qu'elle expose.
   */
  chemins?: Array<string | null>;
  /** Tokens de taille distincts relevés sur le calque ; `null` si aucun. */
  sizes: Array<string | null>;
  /** Combinaisons exactes d'axes dans lesquelles le calque existe. */
  variants: Array<Record<string, string>>;
  /** Nodes exacts dans lesquels le calque existe, même si leurs axes se répètent. */
  variantNodeIds: string[];
  /** Nombre total de variants inspectés, pour reconnaître une présence globale. */
  totalVariants: number;
  /**
   * Le glyphe que le calque affiche dans chaque variant où il existe, dans l'ordre de `variants` et de `variantNodeIds` : c'est lui que
   * `figmaName` publie (F21, étendue au calque ordinaire que pilote une INSTANCE_SWAP). Pour une dépendance, il se lit sur son instance
   * intérieure (`iconesDesDependances.ts`) ; pour un calque ordinaire, sur l'instance même, quand `mainComponent` y est relié à une
   * INSTANCE_SWAP. Absent quand un seul variant n'en donne aucun : le calque garde alors son nom.
   */
  glyphes?: string[];
};

/**
 * Le glyphe qu'une instance affiche : le nom du composant propriétaire de son maître effectif, échange compris. Vide quand le maître
 * n'est lisible nulle part ou n'a pas de nom.
 */
export async function glypheDeLInstance(
  instance: SceneNode,
  maitres: ReadonlyMap<string, ComponentNode>,
): Promise<string | undefined> {
  const maitre = await maitreDansLIndex(instance, maitres);
  const nom = maitre ? ownerComponentName(maitre) : '';
  return nom === '' ? undefined : nom;
}

/** Ce qu'on accumule pour un nom de calque avant de le résumer. */
type IconLayerAccumulator = {
  visibilityProps: Set<string | null>;
  swapProps: Set<string | null>;
  maximumOccurrences: number;
  slots: Set<string | null>;
  sizes: Set<string | null>;
  variants: Array<Record<string, string>>;
  variantNodeIds: string[];
  /** Le glyphe de chaque présence, dans l'ordre de `variants` ; `null` quand le calque n'est pas une instance reliée à une INSTANCE_SWAP. */
  glyphes: Array<string | null>;
};

function newAccumulator(): IconLayerAccumulator {
  return {
    visibilityProps: new Set(),
    swapProps: new Set(),
    maximumOccurrences: 0,
    slots: new Set(),
    sizes: new Set(),
    variants: [],
    variantNodeIds: [],
    glyphes: [],
  };
}

/** La condition qu'une icône cite pour ce variant. Un Component Set sans axe déclaré laisse `values` vide : le nom du variant reste la seule condition citable. */
export const conditionDuVariant = (matrix: VariantMatrix, entry: VariantEntry): Record<string, string> =>
  (matrix.axes.length > 0 ? { ...entry.values } : { variant: normalizePropValue(entry.component.name) });

/**
 * Résume les calques dont le nom est demandé par les règles, sur tous les
 * variants. La correspondance reste strictement nominale : aucune position ni
 * convention propre à un composant n'est devinée. Le slot vient de
 * `slotNames.assignSlots`, la même source que `structure.children`.
 *
 * `layoutNodes` porte le node de layout déjà élu pour chaque variant
 * (`layoutNodes.ts`). Le recevoir est ce qui garantit que les slots cités
 * existent dans le contrat : élire de nouveau, depuis une autre racine,
 * désignerait parfois un autre node et situerait les icônes dans un arbre que
 * `structure.children` ne décrit pas.
 */
export async function extractIconLayers(
  matrix: VariantMatrix,
  layoutNodes: VariantLayoutNodes,
  iconNames: readonly string[],
  resolver: TokenResolver,
  warnings: string[],
  composed: ComposedInstances = new Map(),
  // Le maître effectif de chaque instance lue : un calque ordinaire que pilote une INSTANCE_SWAP publie le glyphe qu'il affiche.
  maitres: ReadonlyMap<string, ComponentNode> = new Map(),
): Promise<IconLayerSummary[]> {
  const uniqueNames = Array.from(new Set(iconNames));
  if (uniqueNames.length === 0) return [];

  const requested = new Set(uniqueNames);
  const summaries = new Map<string, IconLayerAccumulator>();

  for (const entry of matrix.variants) {
    const layoutNode = layoutNodes.get(entry.component) ?? entry.component;
    const slotByLayer = iconSlotsByLayer(
      assignSlots(layoutNode, requested, [], composed),
      requested,
      composed,
    );
    const layers = getAllNodes(entry.component, [], composed).filter(
      (node) => !composed.has(node.id) && isIconLayer(node, requested),
    );

    const occurrences = new Map<string, number>();
    const glyphesDeLEntree = new Map<string, string | null>();
    for (const node of layers) {
      const nom = nomDIcone(champDuNoeud<string>(node, 'name'));
      occurrences.set(nom, (occurrences.get(nom) ?? 0) + 1);
      const summary = summaries.get(nom) ?? newAccumulator();
      summaries.set(nom, summary);

      const references = champDuNoeud<SceneNode['componentPropertyReferences']>(node, 'componentPropertyReferences');
      const reference = references?.visible;
      summary.visibilityProps.add(reference ? normalizePropKey(reference) : null);
      const swapReference = references?.mainComponent;
      summary.swapProps.add(swapReference ? normalizePropKey(swapReference) : null);
      glyphesDeLEntree.set(nom, node.type === 'INSTANCE' && swapReference ? await glypheDeLInstance(node, maitres) ?? null : null);
      summary.slots.add(slotByLayer.get(node) ?? null);
      // La taille se relève ici parce qu'une icône absente du variant de
      // référence n'a aucun slot où la lire. Le résolveur met ses résolutions
      // en cache, et les avertissements identiques se dédupliquent à l'export.
      //
      // Le menu de dimensionnement décide de ce qu'on lit, comme pour les slots
      // (`resolveSlotSize`) : une icône en `Hug` ou en `Fill` n'a pas de
      // dimension figée à citer, et `slotSize` exige les deux côtés sur la même
      // variable, un seul axe figé ne pourrait donc que produire un
      // avertissement, pour une valeur que le contrat n'a pas à porter.
      const fixed = fixedDimensions(node, (champDuNoeud<BaseNode | null>(node, 'parent') ?? undefined) as SceneNode | undefined);
      summary.sizes.add(
        fixed.width && fixed.height
          ? await resolveField(node, BINDING_PATTERNS.slotSize, 'width et height', resolver, warnings)
          : null,
      );
    }

    for (const [name, count] of occurrences) {
      const summary = summaries.get(name);
      if (!summary) continue;
      summary.maximumOccurrences = Math.max(summary.maximumOccurrences, count);
      summary.variants.push(conditionDuVariant(matrix, entry));
      summary.variantNodeIds.push(entry.component.id);
      summary.glyphes.push(glyphesDeLEntree.get(name) ?? null);
    }
  }

  return uniqueNames.flatMap((name) => {
    const summary = summaries.get(name);
    return summary
      ? [{
        figmaLayer: name,
        visibilityProps: Array.from(summary.visibilityProps),
        swapProps: Array.from(summary.swapProps),
        maximumOccurrences: summary.maximumOccurrences,
        slots: Array.from(summary.slots),
        sizes: Array.from(summary.sizes),
        variants: summary.variants,
        variantNodeIds: summary.variantNodeIds,
        totalVariants: matrix.variants.length,
        // Un seul variant sans glyphe lisible retire l'information : le calque garde son nom plutôt qu'un glyphe partiel.
        ...(summary.glyphes.length > 0 && summary.glyphes.every((glyphe) => glyphe !== null) ? { glyphes: summary.glyphes as string[] } : {}),
      }]
      : [];
  });
}
