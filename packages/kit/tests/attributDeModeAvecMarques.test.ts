/** Un nom de mode à marques combinantes donne un attribut que la configuration accepte. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { attributDeMode } from '../src/format/names.js';
import { champsInvalidesDeLaConfiguration } from '../src/format/configuration.js';

for (const axe of ['couleur-कि', 'thème-ไม้', 'marque-يَ']) {
  test(`l'attribut que le kit dérive de l'axe « ${axe} » est accepté dans modes`, () => {
    const attribut = attributDeMode(axe);
    assert.deepEqual(champsInvalidesDeLaConfiguration({ modes: { x: attribut } }), [], `attribut dérivé : ${attribut}`);
  });
}

test('témoin : un axe sans marque combinante passe', () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({ modes: { x: attributDeMode('thème 2') } }), []);
});
