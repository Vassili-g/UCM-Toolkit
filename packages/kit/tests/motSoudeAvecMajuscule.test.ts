import assert from 'node:assert/strict';
import test from 'node:test';
import { decouperSegment, normaliserLesNoms, type Convention, type NomANormaliser } from '../src/referentiel/index.js';

const tiret: Convention = { casse: 'minuscules', separateur: 'tiret' };
const nom = (n: string): NomANormaliser => ({ id: n, nom: n, portee: 'collection', categorie: 'variables' });

test('témoin : le mot soudé en minuscules se coupe', () => {
  assert.deepEqual(decouperSegment('textdefault'), ['text', 'default']);
  assert.deepEqual(decouperSegment('borderdefault'), ['border', 'default']);
});

test('un mot soudé à initiale majuscule se coupe comme en minuscules', () => {
  assert.deepEqual(decouperSegment('Textdefault'), ['Text', 'default']);
  assert.deepEqual(decouperSegment('Borderdefault'), ['Border', 'default']);
});

test('la normalisation propose le même renommage quelle que soit la casse de l’initiale', () => {
  const minuscule = normaliserLesNoms([nom('textdefault')], { variables: tiret }).propositions.map((p) => p.nouveauNom);
  const majuscule = normaliserLesNoms([nom('Textdefault')], { variables: tiret }).propositions.map((p) => p.nouveauNom);
  assert.deepEqual(minuscule, ['text-default']);
  assert.deepEqual(majuscule, ['text-default']);
});
