/**
 * Ce sur quoi l'export porte, et pourquoi il ne porte pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { detailDeCible, etatDeCible, type MorceauDeTexte } from '../src/cible';

const phrase = (morceaux: MorceauDeTexte[] | null): string =>
  (morceaux ?? []).map((m) => ('texte' in m ? m.texte : m.mention.segments.map((s) => s.texte).join(' '))).join('');

test('un component set devient une cible, que sa mention cite', () => {
  const { cible, raison } = etatDeCible([{ type: 'COMPONENT_SET', name: 'Button' }]);
  assert.equal(raison, null);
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

test('les trois empêchements se distinguent, parce que le geste diffère', () => {
  const raisons = [
    etatDeCible([]).raison,
    etatDeCible([
      { type: 'COMPONENT', name: 'A' },
      { type: 'COMPONENT', name: 'B' },
    ]).raison,
    etatDeCible([{ type: 'FRAME', name: 'Card' }]).raison,
  ];

  assert.equal(raisons.filter((raison) => raison === null).length, 0, 'un empêchement sans raison');
  assert.equal(new Set(raisons.map(phrase)).size, 3, 'deux empêchements partagent leur raison');
  assert.match(phrase(raisons[1] ?? null), /2 layers/);
  assert.match(phrase(raisons[2] ?? null), /Card/);
});

test('un empêchement ne rend jamais de cible, et une cible jamais de raison', () => {
  const cas = [
    etatDeCible([]),
    etatDeCible([{ type: 'INSTANCE', name: 'Button' }]),
    etatDeCible([{ type: 'COMPONENT', name: 'Button' }]),
  ];
  for (const etat of cas) {
    assert.equal(etat.cible === null, etat.raison !== null, JSON.stringify(etat));
  }
});
