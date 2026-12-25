/** Une image masquée ou d'opacité nulle sur un calque publié ne produit aucune perte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { poserUnCalque } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { doubleDuDocument } from './generateur/double';

const pertes = (peinture: Record<string, unknown>) => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'peinture', name: 'Peinture', type: 'RECTANGLE', props: { fills: [peinture] } });
  return unsupportedPropertyWarnings(doubleDuDocument(doc).calque('peinture') as never).map(p => p.propriete);
};

test('témoin : une image visible sur un calque publié est une perte', () => {
  assert.ok(pertes({ type: 'IMAGE', imageHash: 'h', scaleMode: 'FILL', visible: true, opacity: 1 }).includes('fills.IMAGE'));
});

test('témoin : une image masquée sur un calque publié ne produit aucune perte', () => {
  assert.deepEqual(pertes({ type: 'IMAGE', imageHash: 'h', scaleMode: 'FILL', visible: false, opacity: 1 }).filter(p => p?.startsWith('fills.')), []);
});

// SPEC.md l. 486 : « aucune valeur sans effet sur le rendu ne produit de message » ;
// degradeDansUneDependance.test.ts:70-73 : une image d'opacité nulle ne produit aucune perte.
test('une image d’opacité nulle sur un calque publié ne produit aucune perte', () => {
  assert.deepEqual(pertes({ type: 'IMAGE', imageHash: 'h', scaleMode: 'FILL', visible: true, opacity: 0 }).filter(p => p?.startsWith('fills.')), []);
});
