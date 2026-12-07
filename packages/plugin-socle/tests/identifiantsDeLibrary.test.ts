/** La clé publiée se lit dans l'identifiant d'un élément de library, jamais dans celui d'un élément local. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { cleDeBibliotheque, cleDeCollectionDeBibliotheque } from '../src/identifiantsDeLibrary';

test('seul un identifiant de variable de library porte une clé', () => {
  assert.equal(cleDeBibliotheque('VariableID:b528772e3235344399245a4c15577014785ba7b3/461:74'), 'b528772e3235344399245a4c15577014785ba7b3');
  assert.equal(cleDeBibliotheque('VariableID:461:74'), null);
  assert.equal(cleDeBibliotheque('VariableCollectionId:abc/1:2'), null);
  assert.equal(cleDeBibliotheque('absente'), null);
});

test('seul un identifiant de collection de library porte une clé', () => {
  assert.equal(cleDeCollectionDeBibliotheque('VariableCollectionId:abc123/45:6'), 'abc123');
  assert.equal(cleDeCollectionDeBibliotheque('VariableCollectionId:45:6'), null);
  assert.equal(cleDeCollectionDeBibliotheque('VariableID:abc123/45:6'), null);
});
