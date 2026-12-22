/**
 * P59 F6 : Figma rend l'alpha de la variable comme opacité d'un fill ou d'un stroke lié. Cette opacité n'est pas une perte, car le
 * token la porte. Une opacité différente est celle du designer, et la perte reste.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { opacitesDesVariables } from '../src/composant/contract/opacitesDesVariables';
import { reglagesVisuelsNonPortes, unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';

const NOIR = { r: 0, g: 0, b: 0 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

/** Les variables que Figma sert : `valeurs` par mode, et ce que `resolveForConsumer` rend quand le test le mesure. */
function poserFigma(variables: Record<string, { valeurs: Record<string, unknown>; rendue?: unknown }>): void {
  (globalThis as { figma?: unknown }).figma = {
    variables: {
      getVariableByIdAsync: async (id: string) => variables[id] ? {
        id, variableCollectionId: 'theme', valuesByMode: variables[id].valeurs,
        ...(variables[id].rendue ? { resolveForConsumer: () => ({ value: variables[id].rendue }) } : {}),
      } : null,
      getVariableCollectionByIdAsync: async () => ({ id: 'theme', defaultModeId: 'clair' }),
    },
  };
}

const cadre = (champ: 'fills' | 'strokes', opacity: number, modes: Record<string, string> = {}): SceneNode => ({
  type: 'FRAME', id: 'cadre', name: 'Card', resolvedVariableModes: modes, fills: [], strokes: [],
  [champ]: [{ type: 'SOLID', color: NOIR, opacity, boundVariables: { color: alias('voile') } }],
}) as unknown as SceneNode;

async function perte(node: SceneNode): Promise<boolean> {
  return unsupportedPropertyWarnings(node, false, new Map(), await opacitesDesVariables(node)).some(({ propriete }) => propriete === 'opacity');
}

for (const champ of ['fills', 'strokes'] as const) {
  test(`${champ} : l'opacité de la variable n'est pas une perte, celle du designer en est une`, async () => {
    poserFigma({ voile: { valeurs: { clair: { ...NOIR, a: 0.06 } }, rendue: { ...NOIR, a: 0.06 } } });
    assert.equal(await perte(cadre(champ, 0.05999999865889549)), false);
    assert.equal(await perte(cadre(champ, 0.5)), true);
  });
}

test('une couleur composée se lit dans le mode du calque, même si resolveForConsumer rend la couleur pleine', async () => {
  poserFigma({
    voile: { valeurs: { clair: { color: alias('noir'), opacity: 8 }, sombre: { color: alias('noir'), opacity: alias('taux') } }, rendue: { ...NOIR, a: 1 } },
    noir: { valeurs: { clair: { ...NOIR, a: 1 }, sombre: { ...NOIR, a: 0.5 } } },
    taux: { valeurs: { sombre: 40 } },
  });
  assert.equal(await perte(cadre('fills', 0.08)), false);
  assert.equal(await perte(cadre('fills', 0.2, { theme: 'sombre' })), false);
  assert.equal(await perte(cadre('fills', 0.08, { theme: 'sombre' })), true);
});

test('une variable opaque, illisible ou en cycle garde la perte', async () => {
  poserFigma({ voile: { valeurs: { clair: { ...NOIR, a: 1 } }, rendue: { ...NOIR, a: 1 } } });
  assert.equal(await perte(cadre('fills', 0.5)), true);
  poserFigma({});
  assert.equal(await perte(cadre('fills', 0.5)), true);
  poserFigma({ voile: { valeurs: { clair: alias('voile') } } });
  assert.equal(await perte(cadre('fills', 0.5)), true);
});

test('la comparaison d’une occurrence à son maître ignore l’opacité de la variable', async () => {
  poserFigma({ voile: { valeurs: { clair: { ...NOIR, a: 0.06 } }, rendue: { ...NOIR, a: 0.06 } } });
  const node = cadre('strokes', 0.06);
  Object.assign(node, { fills: [{ type: 'SOLID', color: NOIR, opacity: 0.5, boundVariables: { color: alias('inconnue') } }] });
  const [reglage] = reglagesVisuelsNonPortes(node, await opacitesDesVariables(node)).filter(({ propriete }) => propriete === 'opacity');
  assert.deepEqual(reglage.valeur, [undefined, [0.5], [1]]);
});
