/**
 * Ce que la vue du composant cite de la sélection : les propriétés de variant et les variants d'un jeu, et le variant choisi.
 * Lecture seule ; une lecture que Figma refuse laisse la sélection sans ce détail, et la vue cite alors le composant seul.
 */
import type { JeuDeCible, LayerSelectionne } from './cible';

type Definition = { type?: string; variantOptions?: string[]; defaultValue?: string | boolean };

function jeuDe(ensemble: ComponentSetNode): JeuDeCible | undefined {
  try {
    const definitions = ensemble.componentPropertyDefinitions as Record<string, Definition>;
    const proprietes = Object.entries(definitions)
      .filter(([, definition]) => definition.type === 'VARIANT')
      .map(([nom, definition]) => ({
        nom,
        type: 'VARIANT' as const,
        valeurs: [...(definition.variantOptions ?? [])],
        defaut: typeof definition.defaultValue === 'string' ? definition.defaultValue : '',
      }));
    const variants = ensemble.children.map((enfant) => ({ valeurs: { ...((enfant as ComponentNode).variantProperties ?? {}) } }));
    return { proprietes, variants };
  } catch {
    return undefined;
  }
}

export async function lireLaSelection(selection: readonly SceneNode[]): Promise<LayerSelectionne[]> {
  if (selection.length !== 1) return selection.map((layer) => ({ type: layer.type, name: layer.name }));
  const [layer] = selection;
  const lu: LayerSelectionne = { type: layer.type, name: layer.name };
  if (layer.type === 'COMPONENT_SET') lu.jeu = jeuDe(layer);
  else if (layer.type === 'COMPONENT') {
    if (layer.parent?.type === 'COMPONENT_SET') {
      lu.jeu = jeuDe(layer.parent);
      lu.name = layer.parent.name;
      lu.variante = { ...(layer.variantProperties ?? {}) };
    }
  }
  return [lu];
}
