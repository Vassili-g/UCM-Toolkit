/** Régression de l'audit architect-nomenclature-006. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLesRegles, serialiserRegle } from '../src/nomenclature/regles';

test('une règle de collection d une version plus récente est classée dans futures', () => {
  const regles = lireLesRegles([
    ['collection:c', JSON.stringify({ version: 2, cible: 'theme' })],
    ['architecture', JSON.stringify({ version: 1, ucm: true })],
  ]);
  assert.deepEqual(regles.collectionsRenommees, {});
  assert.deepEqual(regles.futures, ['collection:c']);
});

test('témoin : la même règle en version 1 est lue et renomme la collection', () => {
  const regles = lireLesRegles([['collection:c', JSON.stringify({ version: 1, cible: 'theme' })]]);
  assert.deepEqual(regles.collectionsRenommees, { c: 'theme' });
  assert.equal(serialiserRegle({ type: 'collection', id: 'c', cible: 'brands' }).texte, JSON.stringify({ version: 1, cible: 'brands' }));
});
