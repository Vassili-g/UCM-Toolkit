import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serializeJson } from '../src/composant/contract/serializeJson';

const relu = (valeur: unknown) => JSON.parse(serializeJson(valeur));
const attendu = (valeur: unknown) => JSON.parse(JSON.stringify(valeur));

test('une clé undefined de premier niveau est omise, comme plus profond', () => {
  const valeur = { name: 'Button', a: undefined };
  assert.deepEqual(relu(valeur), attendu(valeur));
});

test('une clé undefined de deuxième niveau est omise', () => {
  const valeur = { meta: { url: undefined, fileName: 'x' } };
  assert.deepEqual(relu(valeur), attendu(valeur));
});

test('un undefined dans un tableau de premier niveau devient null', () => {
  const valeur = { b: [1, undefined, 3] };
  assert.deepEqual(relu(valeur), attendu(valeur));
});

test('un tableau creux de premier niveau donne null aux trous', () => {
  // eslint-disable-next-line no-sparse-arrays
  const valeur = { b: [1, , 3] };
  assert.deepEqual(relu(valeur), attendu(valeur));
});

test('témoin : plus profond, undefined est déjà traité comme JSON.stringify', () => {
  const valeur = { variants: [{ x: undefined, y: [1, undefined] }] };
  assert.deepEqual(relu(valeur), attendu(valeur));
});
