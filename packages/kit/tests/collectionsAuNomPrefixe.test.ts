/** Une unité cochée désigne une seule collection, même quand le nom d'une collection commence celui d'une autre. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { collectionDeLUnite, variablesDuComposantLibre } from '../src/controles/nommage.js';

const NOMS = ['Brand', 'Brand/Dark'];

test('le nom exact d’une collection l’emporte sur un groupe, et le plus long nom sur le plus court', () => {
  assert.equal(collectionDeLUnite('Brand/Dark', NOMS), 'Brand/Dark');
  assert.equal(collectionDeLUnite('Brand/Dark/alert', NOMS), 'Brand/Dark');
  assert.equal(collectionDeLUnite('Brand/light', NOMS), 'Brand');
  assert.equal(collectionDeLUnite('Brand/Dark', ['Brand']), 'Brand');
  assert.equal(collectionDeLUnite('Autre', NOMS), undefined);
});

test('cocher « Brand/Dark » ne retient pas le groupe « Dark » de « Brand »', () => {
  const variables = [{ nom: 'Dark/fond' }];
  assert.deepEqual(variablesDuComposantLibre('Brand', variables, 'Alert', ['Brand/Dark'], NOMS), []);
  assert.deepEqual(variablesDuComposantLibre('Brand', variables, 'Alert', ['Brand/Dark'], ['Brand']), variables);
});
