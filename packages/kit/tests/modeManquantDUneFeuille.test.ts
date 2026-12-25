/**
 * Constat une feuille d'axe à qui manque un mode reçoit `$value` dans ce mode, sans que le bilan le dise.
 * Attendu : le catalogue n'invente pas la valeur du mode manquant, ou le bilan la compte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueDepuisTokens } from '../src/controles/projection-dtcg.js';
import { axesDeTokens } from '@ucm-kit/core/lecteurs';

const A = { colorSpace: 'srgb', components: [0.1, 0.2, 0.3], alpha: 1 };
const document = () => ({
  $extensions: { 'com.ucm.formatVersion': 3, 'com.ucm.axes': { theme: { modes: ['light', 'dark'], default: 'light' } } },
  theme: { fond: { $type: 'color', $value: A, $extensions: { 'com.ucm.axis': 'theme', 'com.ucm.modes': { light: A } } } },
});

test('le lecteur des axes juge ce document incohérent (modes-divergents)', () => {
  const { etat, constats } = axesDeTokens(document());
  assert.equal(etat, 'incoherent');
  assert.deepEqual(constats.map((c: { code: string }) => c.code), ['modes-divergents']);
});

test('un mode que la feuille ne porte pas ne reçoit pas en silence la valeur par défaut', () => {
  const { catalogue, bilan } = catalogueDepuisTokens(document());
  const dark = catalogue.variables[0].valeurs?.dark;
  const invente = JSON.stringify(dark) === JSON.stringify({ valeur: { r: 0.1, g: 0.2, b: 0.3, a: 1 } });
  const signale = bilan.valeursSautees > 0 || bilan.modesHorsAxe > 0;
  assert.ok(!invente || signale, `dark = ${JSON.stringify(dark)}, bilan.valeursSautees = ${bilan.valeursSautees}, bilan.modesHorsAxe = ${bilan.modesHorsAxe}`);
});
