/**
 * G-2. Un alias de mode (C63) sauté par l'écriture de structure rend un motif que `RAISONS` (sandbox/corrections.ts) ne traduit pas.
 * Le résumé montre alors le code brut au designer.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { resumeDuLot } from '../src/sandbox/corrections';

for (const motif of ['journal-impossible', 'deja-la', 'existe-divergente']) {
  test(`le résumé d’un lot ne montre pas le code ${motif}`, () => {
    const resume = resumeDuLot(0, [], [{ motif }]);
    assert.ok(!resume.includes(motif), resume);
  });
}

test('le résumé d’un lot écrit les icônes exposées avec leurs accents', () => {
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 0, 1), '1 icône exposée');
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 0, 3), '3 icônes exposées');
});
