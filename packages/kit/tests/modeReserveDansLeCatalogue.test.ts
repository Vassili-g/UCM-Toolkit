/** Un mode nommé `__proto__` a sa valeur dans le catalogue lu depuis `tokens.json`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { catalogueDepuisTokens } from '../src/controles/projection-dtcg.js';

test('un mode nommé __proto__ devient une propriété propre, sans opacité ni alias inventé', () => {
  const tokens = JSON.parse('{"$extensions":{"com.ucm.formatVersion":3,"com.ucm.axes":{"theme":{"modes":["clair","__proto__"],"default":"clair"}}},"theme":{"n":{"$type":"number","$value":1,"$extensions":{"com.ucm.axis":"theme","com.ucm.modes":{"clair":1,"__proto__":2}}}}}');
  const { catalogue, bilan } = catalogueDepuisTokens(tokens);
  const valeurs = catalogue.variables[0].valeurs!;
  assert.deepEqual(Object.keys(valeurs), ['clair', '__proto__']);
  assert.ok(Object.prototype.hasOwnProperty.call(valeurs, '__proto__'));
  assert.deepEqual(Object.getOwnPropertyDescriptor(valeurs, '__proto__')?.value, { valeur: 2 });
  assert.equal(bilan.aliasTotal, 0);
  assert.equal(bilan.aliasNonResolus, 0);
});

test('un mode nommé __proto__ ne compte aucun alias absent', () => {
  const tokens = JSON.parse('{"$extensions":{"com.ucm.formatVersion":3,"com.ucm.axes":{"theme":{"modes":["clair","__proto__"],"default":"clair"}}},"theme":{"n":{"$type":"number","$value":1,"$extensions":{"com.ucm.axis":"theme","com.ucm.modes":{"clair":1,"__proto__":2}}}}}');
  const { bilan } = catalogueDepuisTokens(tokens);
  assert.equal(bilan.aliasTotal, 0);
  assert.equal(bilan.aliasNonResolus, 0);
});
