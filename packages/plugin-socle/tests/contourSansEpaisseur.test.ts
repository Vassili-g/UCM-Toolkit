/** Un contour d'épaisseur nulle publie les mêmes couleurs qu'un contour épais. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { getSlotTokens } from '../src/composant/contract/extractSlotTokens';

const token = 'mode.ia.border.default';
const alias = { type: 'VARIABLE_ALIAS', id: 'contour' };
const noir = { r: 0, g: 0, b: 0 };

async function couleurs(strokeWeight: number, visible: boolean, opacity: number, alphaVariable = 1) {
  (globalThis as { figma?: unknown }).figma = {
    variables: {
      getVariableByIdAsync: async () => ({
        id: 'contour', variableCollectionId: 'theme',
        valuesByMode: { clair: { ...noir, a: alphaVariable } },
        resolveForConsumer: () => ({ value: { ...noir, a: alphaVariable } }),
      }),
      getVariableCollectionByIdAsync: async () => ({ id: 'theme', defaultModeId: 'clair' }),
    },
  };
  const node = {
    type: 'FRAME', id: 'cadre', name: 'Card', visible: true,
    resolvedVariableModes: {}, fills: [],
    strokes: [{ type: 'SOLID', color: noir, visible, opacity, boundVariables: { color: alias } }],
    strokeWeight, strokeAlign: 'INSIDE', effects: [],
    boundVariables: { strokes: [alias] }, children: [], findAll: () => [],
  } as unknown as SceneNode;
  const feuille = await getSlotTokens(node, { resolve: async () => token }, []);
  return feuille.strokes.map(({ token }) => token);
}

for (const largeur of [1, 0]) {
  test(`une peinture masquée ne publie aucun token avec une épaisseur de ${largeur}`, async () => {
    assert.deepEqual(await couleurs(largeur, false, 1), []);
  });
  test(`une opacité nulle posée par le designer écarte le token avec une épaisseur de ${largeur}`, async () => {
    assert.deepEqual(await couleurs(largeur, true, 0), []);
  });
  test(`une peinture visible conserve le token avec une épaisseur de ${largeur}`, async () => {
    assert.deepEqual(await couleurs(largeur, true, 1), [token]);
  });
  test(`une opacité nulle portée par la variable conserve le token avec une épaisseur de ${largeur}`, async () => {
    assert.deepEqual(await couleurs(largeur, true, 0, 0), [token]);
  });
}
