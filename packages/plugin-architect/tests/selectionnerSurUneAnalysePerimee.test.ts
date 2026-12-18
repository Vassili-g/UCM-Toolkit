/**
 * Une analyse périmée grise les boutons qui écrivent (Appliquer, Ignorer, Garder), pas Sélectionner : sélectionner ne change pas le
 * document, et le designer en a besoin pour retrouver le calque d'un constat avant d'actualiser. Demande du mainteneur.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { boutonSelectionner } from '../src/ui/ignores/carte';

test('Sélectionner reste actif quand l’analyse finale est périmée, et se grise pendant le provisoire', () => {
  assert.equal(boutonSelectionner(['1:2'], 'phrase', { selectionnes: [], inactif: true, selectionPermise: true }, false)[0].inactive, false);
  assert.equal(boutonSelectionner(['1:2'], 'phrase', { selectionnes: [], inactif: true }, false)[0].inactive, true);
});

test('Sélectionner se grise quand ses layers sont déjà sélectionnés', () => {
  const [bouton] = boutonSelectionner(['1:2'], 'phrase', { selectionnes: ['1:2'], inactif: false }, false);
  assert.equal(bouton.inactive, true);
});
