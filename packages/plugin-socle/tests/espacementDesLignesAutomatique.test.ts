/** Le vertical gap automatique reste perdu quand les deux valeurs de gap sont synchronisées. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRowGap } from '../src/composant/contract/nodeBindings';
import { partiesDe } from '../src/composant/contract/localisation';

test('deux gaps égaux ne taisent pas la répartition automatique des lignes', async () => {
  const node = { id: 'cadre', type: 'FRAME', name: 'Cadre', layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP', counterAxisAlignContent: 'SPACE_BETWEEN', itemSpacing: 0, counterAxisSpacing: 0, boundVariables: {} } as unknown as SceneNode;
  const warnings: string[] = [];
  const resolver = { resolve: async () => null } as unknown as Parameters<typeof resolveRowGap>[1];
  assert.equal(await resolveRowGap(node, resolver, warnings), null);
  assert.equal(warnings.length, 1);
  assert.equal(partiesDe(warnings).get(warnings[0])?.propriete, 'counterAxisAlignContent');
});
