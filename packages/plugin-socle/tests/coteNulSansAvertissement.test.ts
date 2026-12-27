/** Un côté à 0 n'est pas accusé quand la variable d'un autre côté est illisible. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { BINDING_PATTERNS, SIDE_KEYS, resolveSidedTokenNames } from '../src/composant/contract/nodeBindings';

const A = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const illisible = { resolve: async () => null };

test('un seul côté d’épaisseur relié à une variable illisible, les autres à 0 : un seul avertissement, sans accuser les côtés nuls', async () => {
  const node = {
    type: 'FRAME', id: '1:1', name: 'Cadre',
    strokeWeight: Symbol.for('mixed'),
    strokeTopWeight: 1, strokeRightWeight: 0, strokeBottomWeight: 0, strokeLeftWeight: 0,
    boundVariables: { strokeTopWeight: A('perdue') },
  } as unknown as SceneNode;
  const warnings: string[] = [];
  const resultat = await resolveSidedTokenNames(node, BINDING_PATTERNS.strokeWidth, SIDE_KEYS.strokeWidth, 'stroke weight', illisible as never, warnings);
  assert.equal(resultat, null);
  assert.equal(warnings.length, 1, warnings.join('\n'));
  assert.ok(!warnings.some((w) => /right stroke weight|bottom stroke weight|left stroke weight/.test(w)), warnings.join('\n'));
});

test('padding gauche relié à une variable illisible, droit à 0 : un seul avertissement, sans accuser le côté nul', async () => {
  const node = {
    type: 'FRAME', id: '1:2', name: 'Cadre', layoutMode: 'HORIZONTAL',
    paddingLeft: 8, paddingRight: 0,
    boundVariables: { paddingLeft: A('perdue') },
  } as unknown as SceneNode;
  const warnings: string[] = [];
  const resultat = await resolveSidedTokenNames(node, BINDING_PATTERNS.paddingX, SIDE_KEYS.paddingX, 'padding X', illisible as never, warnings);
  assert.equal(resultat, null);
  assert.equal(warnings.length, 1, warnings.join('\n'));
  assert.ok(!warnings.some((w) => w.includes('right padding')), warnings.join('\n'));
});
