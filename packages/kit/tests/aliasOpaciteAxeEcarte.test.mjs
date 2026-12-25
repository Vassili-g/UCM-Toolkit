import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueDepuisTokens } from '@ucm-kit/core/controles';
import { entreeAliasOpacite } from '../src/lecteurs/modes-tokens.mjs';

const srgb = (r) => ({ colorSpace: 'srgb', components: [r, 0.2, 0.3], alpha: 1 });
const fond = {
  $type: 'color',
  $value: srgb(0.9),
  $extensions: {
    'com.ucm.modes': { light: srgb(0.9), dark: srgb(0.1) },
    'com.ucm.aliasOpacity': { dark: { reference: '{p.bleu}', opacityReference: '{p.op}', opacity: 0.3 } },
  },
};
const document = {
  $extensions: { 'com.ucm.formatVersion': 3 },
  p: { bleu: { $type: 'color', $value: srgb(0.1) }, op: { $type: 'number', $value: 0.3 } },
  theme: { fond },
};

test("une feuille à plusieurs modes sans axe lit $value sans l'entrée aliasOpacity d'un autre mode", () => {
  assert.equal(entreeAliasOpacite(fond, undefined), undefined, 'la seule lectrice refuse cette entrée');
  const { catalogue } = catalogueDepuisTokens(document);
  const variable = catalogue.variables.find((v) => v.cle === 'theme|fond');
  assert.deepEqual(variable?.valeurs?.base, { valeur: { r: 0.9, g: 0.2, b: 0.3, a: 1 } });
});
