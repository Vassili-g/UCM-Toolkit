/** La proposition d'un constat tient en trois champs, `correction`, `corrections` et `question` : l'aide les lit tous trois, pour « Ne plus proposer ». Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { constatPorteUneProposition, sansLaProposition, type Constat, type Correction } from '../src/controles/index.js';

const renommer: Correction = {
  id: 'C90:Pastille:l1', sorte: 'nom-de-calque', cible: { layer: 'l1', layers: ['l1'] }, avant: 'Click me', apres: { nom: 'Label' }, aRelire: { regle: 'r', avant: 'Click me' },
};
const nu: Constat = { id: 'C90:Pastille', code: 'C90', type: 'verifier', famille: 'export', variants: ['v1'], layers: ['l1'], faits: {} };

test('un constat porte une proposition par sa correction, ses corrections ou sa question', () => {
  assert.equal(constatPorteUneProposition(nu), false);
  assert.equal(constatPorteUneProposition({ ...nu, corrections: [] }), false);
  assert.equal(constatPorteUneProposition({ ...nu, correction: renommer }), true);
  assert.equal(constatPorteUneProposition({ ...nu, corrections: [renommer] }), true);
  assert.equal(constatPorteUneProposition({ ...nu, question: { id: 'q', candidats: [] } }), true);
});

test('retirer la proposition vide les trois champs et garde le reste', () => {
  const avec: Constat = { ...nu, correction: renommer, corrections: [renommer], question: { id: 'q', candidats: [] }, faits: { texte1: 'Click me' } };
  const sans = sansLaProposition(avec);
  assert.equal(constatPorteUneProposition(sans), false);
  assert.equal(sans.correction, undefined);
  assert.equal(sans.corrections, undefined);
  assert.equal(sans.question, undefined);
  assert.equal(sans.id, avec.id);
  assert.deepEqual(sans.faits, avec.faits);
});
