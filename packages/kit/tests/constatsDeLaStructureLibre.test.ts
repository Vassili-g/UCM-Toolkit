/** Les constats qu'une analyse garde en structure libre (P46, 1.1) : une seule liste, tirée du catalogue des codes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CODES_DES_CONSTATS, CONSTATS_DE_LA_STRUCTURE_LIBRE } from '../src/controles/index.js';

test('la structure libre garde les constats que le fichier prouve seul, dans l’ordre du catalogue', () => {
  assert.deepEqual(CONSTATS_DE_LA_STRUCTURE_LIBRE, ['C18', 'C21', 'C22', 'C24', 'C25', 'C29', 'C30', 'C31', 'C35', 'C41', 'C49', 'C50', 'C52', 'C53', 'C81', 'C83', 'C86', 'C88', 'C89', 'C90', 'C91', 'C92', 'C93', 'C96', 'C97', 'C98', 'C99', 'C100', 'C101', 'C102', 'C103', 'C104']);
});

test('chaque code de la liste est au catalogue et y porte la marque structureLibre', () => {
  for (const code of CONSTATS_DE_LA_STRUCTURE_LIBRE) {
    const entree = CODES_DES_CONSTATS.find((candidate) => candidate.code === code);
    assert.ok(entree && 'structureLibre' in entree, code);
  }
});
