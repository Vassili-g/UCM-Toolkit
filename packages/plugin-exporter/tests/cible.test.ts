/**
 * Ce sur quoi l'export porte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { detailDeCible, etatDeCible } from '../src/cible';

test('un component set devient une cible, que sa mention cite', () => {
  const { cible } = etatDeCible([{ type: 'COMPONENT_SET', name: 'Button' }]);
  assert.equal(cible?.nom, 'Button');
  assert.equal(cible?.genre, 'Component set');
  assert.equal(cible?.mention.role, 'sujet');
  assert.equal(detailDeCible(cible), 'Component set');
});

test('un component seul est une cible, nommée par sa mention', () => {
  const { cible } = etatDeCible([{ type: 'COMPONENT', name: 'Icon' }]);
  assert.equal(cible?.genre, 'Component');
  assert.deepEqual(cible?.mention.segments.map((s) => s.texte), ['Icon']);
  assert.equal(detailDeCible(cible), 'Component');
});

test('aucune sélection, plusieurs layers et un layer qui n’est pas un composant ne rendent aucune cible', () => {
  const cas = [
    etatDeCible([]),
    etatDeCible([{ type: 'COMPONENT', name: 'A' }, { type: 'COMPONENT', name: 'B' }]),
    etatDeCible([{ type: 'FRAME', name: 'Card' }]),
    etatDeCible([{ type: 'INSTANCE', name: 'Button' }]),
  ];
  for (const etat of cas) assert.deepEqual(etat, { cible: null });
});
