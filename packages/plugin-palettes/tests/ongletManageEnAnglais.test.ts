import assert from 'node:assert/strict';
import test from 'node:test';
import * as en from '../src/i18n/en';
import * as fr from '../src/i18n/fr';

test('lectureImpossible en anglais renvoie vers l’onglet Manage, comme le français vers Gestion', () => {
  assert.equal(en.TEXTES.ongletGestion, 'Manage');
  assert.match(fr.lectureImpossible(['Brand']).geste, /onglet Gestion/);
  const geste = en.lectureImpossible(['Brand']).geste;
  assert.doesNotMatch(geste, /Palettes tab/, 'aucun onglet « Palettes » dans la navigation anglaise');
  assert.match(geste, new RegExp(`${en.TEXTES.ongletGestion} tab`));
});

test('gesteInterrompu en anglais nomme l’onglet par son libellé « Manage »', () => {
  const geste = en.gesteInterrompu('boom').geste;
  assert.match(geste, new RegExp(`\\b${en.TEXTES.ongletGestion}\\b`));
});
