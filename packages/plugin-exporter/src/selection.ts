/**
 * Ce que la carte du composant cite de la sélection : les propriétés de variant et les variants d'un jeu, le variant choisi, et
 * les composants qui portent un layer. Lecture seule ; une lecture que Figma refuse laisse la sélection sans ce détail, et la
 * carte cite alors le composant seul.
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

/** Le nom du composant que porte une instance : le jeu quand le maître est un variant, sinon le maître. */
async function nomDuMaitre(instance: InstanceNode): Promise<string> {
  try {
    const maitre = await instance.getMainComponentAsync();
    if (!maitre) return instance.name;
    return maitre.parent?.type === 'COMPONENT_SET' ? maitre.parent.name : maitre.name;
  } catch {
    return instance.name;
  }
}

/** Les composants dont une instance contient le layer, du plus extérieur au plus proche. */
async function porteursDe(layer: SceneNode): Promise<string[]> {
  const noms: string[] = [];
  for (let courant = layer.parent; courant && courant.type !== 'PAGE' && courant.type !== 'DOCUMENT'; courant = courant.parent) {
    if (courant.type === 'INSTANCE') noms.unshift(await nomDuMaitre(courant));
  }
  return noms;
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
  } else lu.porteurs = await porteursDe(layer);
  return [lu];
}
