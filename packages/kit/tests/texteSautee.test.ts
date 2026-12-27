/** Le texte « sautee » d'un token reste le texte du designer. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { catalogueDepuisTokens } from '../src/controles/projection-dtcg.js';

test('une chaîne « sautee » reste le texte du designer', () => {
  const { catalogue, bilan } = catalogueDepuisTokens({ theme: { libelle: { $type: 'string', $value: 'sautee' } } });
  assert.deepEqual(catalogue.variables[0].valeurs?.base, { valeur: 'sautee' });
  assert.equal(bilan.valeursSautees, 0);
});

test('une chaîne ordinaire est gardée (témoin)', () => {
  const { catalogue, bilan } = catalogueDepuisTokens({ theme: { libelle: { $type: 'string', $value: 'bonjour' } } });
  assert.deepEqual(catalogue.variables[0].valeurs?.base, { valeur: 'bonjour' });
  assert.equal(bilan.valeursSautees, 0);
});
