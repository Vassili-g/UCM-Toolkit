/**
 * P59 F6 : Figma rend l'alpha de la variable comme opacité d'un fill ou d'un stroke lié. Cette opacité n'est pas une perte, car le
 * token la porte. Une opacité différente est celle du designer, et la perte reste.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { getSlotTokens, releveDesPeintures } from '../src/composant/contract/extractSlotTokens';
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

/** Le contour d'Icon mesuré dans une capture : la variable vaut 0 % en clair et 16 % en sombre. */
async function couleursPubliees(champ: 'fills' | 'strokes', opacity: number, modes: Record<string, string> = {}) {
  const node = Object.assign(cadre(champ, opacity, modes), { visible: true, strokeWeight: 1, strokeAlign: 'INSIDE', effects: [], boundVariables: { [champ]: [alias('voile')] }, children: [], findAll: () => [] });
  const feuille = await getSlotTokens(node, { resolve: async () => 'mode.ia.border.default' }, []);
  return { tokens: [...feuille.paints, ...feuille.strokes].map(({ token }) => token), peintures: releveDesPeintures(feuille).peintures };
}
const CONTOUR_TRANSPARENT_EN_CLAIR = { voile: { valeurs: { clair: { color: alias('noir'), opacity: 0 }, sombre: { color: alias('noir'), opacity: 16 } }, rendue: { ...NOIR, a: 0 } }, noir: { valeurs: { clair: { ...NOIR, a: 1 }, sombre: { ...NOIR, a: 1 } } } };

for (const champ of ['fills', 'strokes'] as const) {
  test(`${champ} : une variable à 0 % garde son token, une opacité à 0 posée par le designer l'écarte`, async () => {
    poserFigma(CONTOUR_TRANSPARENT_EN_CLAIR);
    assert.deepEqual((await couleursPubliees(champ, 0)).tokens, ['mode.ia.border.default']);
    poserFigma({ voile: { valeurs: { clair: { ...NOIR, a: 1 } }, rendue: { ...NOIR, a: 1 } } });
    assert.deepEqual((await couleursPubliees(champ, 0)).tokens, []);
    poserFigma({});
    assert.deepEqual((await couleursPubliees(champ, 0)).tokens, [], 'une variable illisible ne prouve rien');
  });
}

test('un blend mode posé sur une variable à 0 % est une perte, car sa couleur se publie', async () => {
  poserFigma(CONTOUR_TRANSPARENT_EN_CLAIR);
  const node = cadre('fills', 0);
  Object.assign((node as unknown as { fills: object[] }).fills[0], { blendMode: 'MULTIPLY' });
  const proprietes = unsupportedPropertyWarnings(node, false, new Map(), await opacitesDesVariables(node)).map(({ propriete }) => propriete);
  assert.deepEqual(proprietes, ['blendMode']);
});

test('la même variable lue dans deux modes d’alphas différents est la même peinture', async () => {
  poserFigma({ ...CONTOUR_TRANSPARENT_EN_CLAIR, voile: { valeurs: CONTOUR_TRANSPARENT_EN_CLAIR.voile.valeurs } });
  const [clair] = (await couleursPubliees('strokes', 0)).peintures;
  const [sombre] = (await couleursPubliees('strokes', 0.16, { theme: 'sombre' })).peintures;
  assert.equal(clair.visible, true);
  assert.equal(clair.signature, sombre.signature);
});

test('un fill et un stroke liés à la même variable composée : le blend mode du stroke à 0 % reste une perte', async () => {
  const composee = { valeurs: { clair: { color: alias('noir'), opacity: 0 }, sombre: { color: alias('noir'), opacity: 100 } }, rendue: { ...NOIR, a: 0.5 } };
  poserFigma({ composee, noir: { valeurs: { clair: { ...NOIR, a: 0.5 }, sombre: { ...NOIR, a: 0.5 } } } });
  const lie = { boundVariables: { color: alias('composee') } };
  const node = {
    type: 'FRAME', id: 'cadre', name: 'Card', resolvedVariableModes: {},
    fills: [{ type: 'SOLID', color: NOIR, opacity: 0.5, ...lie }],
    strokes: [{ type: 'SOLID', color: NOIR, opacity: 0, blendMode: 'MULTIPLY', ...lie }],
  } as unknown as SceneNode;
  const proprietes = unsupportedPropertyWarnings(node, false, new Map(), await opacitesDesVariables(node)).map(({ propriete }) => propriete);
  assert.deepEqual(proprietes, ['blendMode']);
});
