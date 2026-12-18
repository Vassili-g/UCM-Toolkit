/** La clé rangée par Architect reste stable quand le moteur change l'ordre de ses points. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsIdentifiesDuMoteur } from '../src/composant/contract/cleDUnConstatDuMoteur';
import type { PointACorriger } from '../src/composant/contract/localisation';

test('C42 Button-a-exposer et rang des jumelles selon leur texte', () => {
  const point: PointACorriger = { famille: 'proprietes', titre: '« Button-a-exposer » n’est que dans 1 variant sur 3 : « Variant=Info ».', impact: 'Impact.', action: 'Action.' };
  const moteur = { warnings: ['B', 'A'], parties: new Map([['A', point], ['B', point]]), localisations: new Map([['A', ['v2', 'v1']], ['B', ['v1', 'v2']]]) };
  const [b, a] = constatsIdentifiesDuMoteur(moteur);
  assert.equal(a.code, 'C42');
  assert.equal(a.id, 'moteur:C42:1pyhphs');
  assert.equal(b.id, `${a.id}:2`);
  assert.deepEqual(constatsIdentifiesDuMoteur({ ...moteur, warnings: ['A', 'B'] }).map(({ id }) => id), [a.id, b.id]);
});
