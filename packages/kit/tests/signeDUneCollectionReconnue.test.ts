import assert from 'node:assert/strict';
import test from 'node:test';
import { mentionDeCollection, mentionDeVariable } from '../src/referentiel/mentions.js';
import { collectionUcmReconnue } from '../src/referentiel/normalisation.js';

test('une collection que le kit reconnaît comme une couche layout porte le signe couche-layout', () => {
  for (const nom of ['Color Brands', 'color-brands', 'ColorBrands', 'Layouts', 'Color Utilities', 'Color_Brands']) {
    assert.ok(collectionUcmReconnue(nom), `${nom} est reconnue par le kit`);
    assert.equal(mentionDeCollection(nom).segments[0]!.signe, 'couche-layout', nom);
  }
  assert.equal(mentionDeVariable('Layouts', 'space/4').segments[0]!.signe, 'couche-layout');
});
