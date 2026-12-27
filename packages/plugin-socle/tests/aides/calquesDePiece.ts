/** Calques inventés pour les diagnostics des contours de pièces. */
import { getSlotTokens } from '../../src/composant/contract/extractSlotTokens';

export const resolver = {
  resolve: async (alias: VariableAlias | null | undefined) => alias?.id === 'contour'
    ? 'components.balise-action.colors.border' : alias?.id === 'epaisseur' ? 'layouts.stroke.fin' : null,
};

export function cadre(id = '1:2', epaisseurs = [1, 0, 1, 1]): SceneNode {
  return {
    id, name: 'Cadre', type: 'RECTANGLE', visible: true,
    strokeWeight: new Set(epaisseurs).size === 1 ? epaisseurs[0] : Symbol.for('mixed'),
    strokeTopWeight: epaisseurs[0], strokeRightWeight: epaisseurs[1],
    strokeBottomWeight: epaisseurs[2], strokeLeftWeight: epaisseurs[3],
    strokeAlign: 'INSIDE', boundVariables: { strokes: [{ type: 'VARIABLE_ALIAS', id: 'contour' }] },
    findAll: () => [],
  } as unknown as SceneNode;
}

export function occurrence(rang = 1, options: { variante?: string; surcharges?: string[]; distant?: boolean } = {}): SceneNode {
  const variante = options.variante ?? 'Position=First';
  const maitre = { id: '10:1', name: variante, type: 'COMPONENT', remote: options.distant ?? false,
    parent: { id: '10:0', name: '.Segment', type: 'COMPONENT_SET' } };
  const instance = { id: `20:${rang}`, name: '.Segment', type: 'INSTANCE',
    overrides: options.surcharges ? [{ id: `I20:${rang};1:2`, overriddenFields: options.surcharges }] : [],
    getMainComponentAsync: async () => maitre };
  return Object.assign(cadre(`I20:${rang};1:2`), { parent: instance });
}

export function feuilleDuContour(noeuds: SceneNode[], warnings: string[] = []): ReturnType<typeof getSlotTokens> {
  const racine = { id: '30:0', name: 'BaliseAction', type: 'COMPONENT', children: noeuds,
    boundVariables: {}, findAll: (predicat: (node: SceneNode) => boolean) => noeuds.filter(predicat) } as unknown as SceneNode;
  return getSlotTokens(racine, resolver, warnings);
}

export async function pointsDuContour(noeuds: SceneNode[], warnings: string[] = []): Promise<string[]> {
  await feuilleDuContour(noeuds, warnings);
  return warnings;
}
