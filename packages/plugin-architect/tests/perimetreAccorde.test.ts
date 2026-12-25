/** Le pied du mode Tokens accorde ses comptes au singulier et sépare les milliers, comme le reste du catalogue. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { nombreLisible } from '../../plugin-socle/src/ui/nombreLisible';
import { TEXTES } from '../src/ui/textes';

test('le périmètre d’un fichier d’une variable et d’une collection est au singulier', () => {
  assert.equal(TEXTES.perimetre(1, 1), '1 variable · 1 collection');
});

test('le périmètre sépare les milliers comme l’étape de lecture', () => {
  assert.equal(TEXTES.perimetre(12345, 2), `${nombreLisible(12345)} variables · 2 collections`);
});

test('la création d’une seule variable préparée est au singulier', () => {
  assert.equal(TEXTES.preparationCreationCompte(1), '1 variable à créer.');
});
