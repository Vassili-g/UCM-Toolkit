import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segmentDeToken } from '../src/referentiel/ecriture-des-mots.js';

test('un nombre négatif écrit sans zéro garde son signe dans le segment du token', () => {
  assert.equal(segmentDeToken('-0.5'), 'negative-0-5');
  const negatif = segmentDeToken('-.5');
  assert.notEqual(negatif, segmentDeToken('.5'), 'le segment de -.5 ne doit pas être celui de .5');
  assert.notEqual(negatif, segmentDeToken('5'), 'le segment de -.5 ne doit pas être celui de 5');
  assert.match(negatif, /^negative-/u);
});
