/** La trace du démarrage : une ligne par ouverture, le premier passage de chaque étape. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { ouvrirLaTraceDuDemarrage } from '../src/traceDuDemarrage';

test('chaque étape garde son premier temps, et la ligne s’écrit une fois, avec la dernière étape attendue', () => {
  const lignes: unknown[][] = [];
  const console_ = console.log;
  console.log = (...ligne: unknown[]) => { lignes.push(ligne); };
  try {
    let maintenant = 1000;
    const trace = ouvrirLaTraceDuDemarrage('exporter', () => maintenant);
    trace.attendre('depot');
    maintenant = 1240;
    trace.noter('interface');
    maintenant = 1900;
    trace.noter('interface');
    trace.noter('variables');
    trace.noter('premiereVue');
    assert.equal(lignes.length, 0, 'le dépôt manque');
    maintenant = 2500;
    trace.noter('depot');
    trace.noter('depot');
  } finally { console.log = console_; }
  assert.deepEqual(lignes, [['[ucm:demarrage]', JSON.stringify({ plugin: 'exporter', etapesMs: { interface: 240, variables: 900, premiereVue: 900, depot: 1500 } })]]);
});
