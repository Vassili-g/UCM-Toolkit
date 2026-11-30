import assert from 'node:assert/strict';
import test from 'node:test';
import { estUneDependance, sorteDeLImbrique } from '../src/referentiel/index.js';

test('une pièce préfixée garde sa sorte avec des dimensions liées', () => {
  const faits = { nom: '.Fourreau', reglesTrouvees: false, dimensionsLiees: 3 };
  assert.equal(sorteDeLImbrique(faits), 'piece-interne');
});

test('une pièce préfixée sans règles ni dimensions est une pièce interne', () => {
  assert.equal(sorteDeLImbrique({ nom: '.Ring', reglesTrouvees: false }), 'piece-interne');
  assert.equal(sorteDeLImbrique({ nom: '_Ring', reglesTrouvees: false }), 'piece-interne');
});

test('les règles déclarent une dépendance sans préfixe et ne changent jamais une pièce', () => {
  assert.equal(sorteDeLImbrique({ nom: 'Signe', reglesTrouvees: true }), 'dependance');
  for (const nom of ['.Signe', '_Signe']) assert.equal(sorteDeLImbrique({ nom, reglesTrouvees: true }), 'piece-interne');
});

test('un imbriqué sans préfixe ni règles ni dimensions est un détail', () => {
  assert.equal(sorteDeLImbrique({ nom: 'Content', reglesTrouvees: false }), 'detail');
});

test('des dimensions liées ne changent pas un détail sans règles', () => {
  const faits = { nom: 'Fourreau', reglesTrouvees: false, dimensionsLiees: 1 };
  assert.equal(sorteDeLImbrique(faits), 'detail');
});

test('seule une dépendance est une dépendance, une sorte absente comprise', () => {
  assert.equal(estUneDependance('dependance'), true);
  for (const sorte of ['piece-interne', 'detail', undefined] as const) assert.equal(estUneDependance(sorte), false, String(sorte));
});
