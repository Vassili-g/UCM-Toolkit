/** Élection du node de layout une fois par variant, depuis sa racine. */
import type { WrapperReference } from './componentTree';
import { getAllNodes } from './exportableNodes';
import { avancer } from './mesure';
import { respirerSiBesoin } from './porteeDAnalyse';
import type { ComposedInstances } from './exportableNodes';
import { BINDING_PATTERNS, hasCompleteBinding } from './nodeBindings';

/**
 * Trouve le calque qui porte les dimensions. On compte, pour chaque calque
 * du sous-arbre, combien de propriétés de layout (gap, paddings, radius)
 * sont liées à une variable : celui qui en porte le plus est notre
 * « conteneur de layout ». À défaut, on retombe sur la racine.
 *
 * Le résultat dépend de la racine reçue : le score maximal d'un sous-arbre
 * n'est pas celui de son parent. Cette fonction vit donc dans le module qui
 * tranche cette racine, et n'est appelée que par les deux élections
 * ci-dessous : aucune extraction ne choisit le calque qu'elle décrit.
 */
export function findLayoutNode(
  root: SceneNode,
  warnings: string[] = [],
  composed: ComposedInstances = new Map(),
): SceneNode {
  const dimensions = [
    BINDING_PATTERNS.gap,
    BINDING_PATTERNS.paddingX,
    BINDING_PATTERNS.paddingY,
    BINDING_PATTERNS.radius,
  ];
  const candidates = getAllNodes(root, warnings, composed)
    // `getAllNodes` conserve l'instance d'un composant unifié pour que la
    // structure puisse la décrire comme un slot. Elle porte évidemment ses
    // propres dimensions, et la laisser concourir la ferait élire : le contrat
    // décrirait alors un arbre dont `assignSlots` ne tire aucun slot, puisque
    // le parcours d'une dépendance s'arrête à elle. `structure.children`
    // deviendrait vide, en silence.
    .filter((node) => !composed.has(node.id))
    .map((node) => ({
      node,
      score: dimensions.reduce(
        (total, alternatives) => total + (hasCompleteBinding(node, alternatives) ? 1 : 0),
        0,
      ),
    }));
  candidates.sort((left, right) => right.score - left.score);
  return candidates[0]?.score ? candidates[0].node : root;
}

/**
 * Node de layout retenu pour chaque variant, indexé par le composant lui-même.
 *
 * La clé est le node, et non son id : un composant absent de la matrice (les
 * variants d'un wrapper, par exemple) doit rendre `undefined` et élire le sien,
 * ce qu'un id manquant ou répété ferait échouer en silence.
 */
export type VariantLayoutNodes = ReadonlyMap<ComponentNode, SceneNode>;

/** Le variant que `structure.children` décrit, et le wrapper déjà trouvé pour lui. */
export type ReferenceVariant = {
  component: ComponentNode;
  wrapper: WrapperReference | null;
};

/** Élit chaque node de layout depuis le variant ; aucune instance ne devient une sorte particulière. */
export async function electVariantLayoutNodes(
  variants: readonly ComponentNode[],
  reference: ReferenceVariant | null,
  warnings: string[],
  composed: ComposedInstances = new Map(),
): Promise<VariantLayoutNodes> {
  const nodes = new Map<ComponentNode, SceneNode>();
  for (const [rang, variant] of variants.entries()) {
    avancer(rang, variants.length);
    await respirerSiBesoin();
    // Les avertissements de parcours (calques masqués) ne sont relevés que sur
    // la référence : les autres variants les produiront de nouveau pendant
    // l'extraction de leurs tokens, et deux relevés feraient des doublons.
    nodes.set(variant, findLayoutNode(variant, variant === reference?.component ? warnings : [], composed));
  }

  return nodes;
}
