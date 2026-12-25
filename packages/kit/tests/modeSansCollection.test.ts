import assert from 'node:assert/strict';
import test from 'node:test';
import { mentionDesModes } from '../src/referentiel/mentions-de-noms.js';

test('un mode seul, sans collection connue, ne porte pas de survol « Collection » vide', () => {
  const mention = mentionDesModes('Dark');
  assert.ok(mention);
  assert.notEqual(mention.survol, 'Collection ');
  assert.ok(mention.survol === undefined || !/^Collections? \s*$/u.test(mention.survol), `survol : ${JSON.stringify(mention.survol)}`);
});

test('avec « en », le survol garde le nom de la collection', () => {
  assert.equal(mentionDesModes('Theme en Dark')?.survol, 'Collection Theme');
});
