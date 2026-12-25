import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueDepuisTokens } from '@ucm-kit/core/controles';
import { indexerTokensDtcg } from '../src/lecteurs/tokens-dtcg.mjs';

const document = { $type: 'color', theme: { fond: { $value: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 } } } };

test('le $type posé à la racine du document se transmet aux feuilles, comme dans indexerTokensDtcg', () => {
  assert.equal(indexerTokensDtcg(document).get('theme.fond').$type, 'color');
  const { catalogue, bilan } = catalogueDepuisTokens(document);
  assert.deepEqual(bilan.jetonsSautesParType, {});
  assert.equal(bilan.variables, 1);
  assert.deepEqual(catalogue.variables.map((v) => [v.cle, v.type]), [['theme|fond', 'COLOR']]);
});

test('un alias vers un token de premier niveau rend la valeur de ce token, une boucle reste non résolue', () => {
  const rouge = { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 };
  const { catalogue, bilan } = catalogueDepuisTokens({
    marque: { $type: 'color', $value: '{accent}' }, accent: { $type: 'color', $value: rouge },
    theme: { fond: { $type: 'color', $value: '{marque}' } },
  });
  assert.equal(bilan.aliasNonResolus, 0);
  assert.deepEqual(catalogue.variables[0].valeurs, { base: { valeur: { r: 1, g: 0, b: 0, a: 1 } } });

  const boucle = catalogueDepuisTokens({
    a: { $type: 'color', $value: '{b}' }, b: { $type: 'color', $value: '{a}' }, theme: { fond: { $type: 'color', $value: '{a}' } },
  });
  assert.equal(boucle.bilan.aliasNonResolus, 1);
});
