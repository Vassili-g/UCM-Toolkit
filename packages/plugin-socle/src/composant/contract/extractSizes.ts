/**
 * Les représentants de l'axe de tailles d'un component set.
 *
 * Le contrat ne publie plus `structure.sizes` (15.0, §2.6) : les dimensions de chaque taille se lisent dans la vue exacte de ses
 * variantes. Ce module ne sert plus qu'à reconnaître l'axe de tailles, dont dépend l'élection du calque de layout.
 */
import { getVariantAxes, getVariantValues } from './componentTree';
import { semanticEnumName } from './semantics';

/**
 * Repère l'axe « taille » d'un component set : c'est l'axe dont toutes les
 * valeurs appartiennent au vocabulaire des tailles (big, medium, sm, xl…).
 * On réutilise la même détection que pour la prop `size` : aucune règle
 * spécifique à un composant. Renvoie null si aucun axe ne correspond.
 */
function findSizeAxis(componentSet: ComponentSetNode, components: ComponentNode[]): string | null {
  for (const axis of getVariantAxes(componentSet)) {
    const values = new Set<string>();
    for (const component of components) {
      const value = getVariantValues(component)[axis];
      if (value) values.add(value);
    }
    if (values.size > 0 && semanticEnumName(Array.from(values)) === 'size') return axis;
  }
  return null;
}

/**
 * Un représentant par valeur de l'axe de tailles. Renvoie null si le set n'a pas d'axe de tailles : `extractStructure` n'en
 * retient que cette réponse.
 */
export function findSizeRepresentatives(
  componentSet: ComponentSetNode,
): Map<string, ComponentNode> | null {
  const components = componentSet.children.filter(
    (node): node is ComponentNode => node.type === 'COMPONENT',
  );
  const sizeAxis = findSizeAxis(componentSet, components);
  if (!sizeAxis) return null;

  const representatives = new Map<string, ComponentNode>();
  for (const component of components) {
    const value = getVariantValues(component)[sizeAxis];
    if (value && !representatives.has(value)) representatives.set(value, component);
  }
  return representatives;
}
