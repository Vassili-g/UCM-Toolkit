/** Les deux instances exposées d'un variant ne prennent pas l'identité d'une instance du variant suivant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { genererComposantAPieces } from './generateur/pieces';
import { tirerSpec } from './generateur/generateur';

test('exposition dans v et v-bis garde chaque identité de calque unique', () => {
  const graine = 1548626713;
  const spec = tirerSpec(graine, 29);
  spec.anatomie = [...spec.anatomie, 'piece-interne'];
  const doc = genererComposantAPieces(graine, spec, { famille: 'exposition' });
  assert.equal(new Set(doc.noeuds.map(n => n.id)).size, doc.noeuds.length);
});
