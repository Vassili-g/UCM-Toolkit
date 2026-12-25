import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLeDepot, laDernierePublication, type DepotLu } from '../src/depot';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { aplatirLeContenu } from '../src/tokens/rangement';

const contenu = JSON.stringify({ espacement: { petit: { $type: 'number', $value: 8 } } });
const artifact = { kind: 'tokens' as const, filename: 'tokens.json', content: contenu, warnings: [] };

function depotAvecHistorique(fichierPresent: boolean): DepotLu {
  return {
    etat: 'lu',
    layout: { components: 'components', tokens: 'tokens.json', source: 'les valeurs par défaut' },
    path: 'tokens.json',
    ouLaBase: 'branche main',
    surLaBase: fichierPresent ? { contenu, version: {} } : null,
    enVol: [],
    historique: {
      etat: 'lu',
      derniereVersion: { contenu, version: {}, creeeLe: '2026-12-10T08:30:00Z' },
    },
  };
}

for (const fichierPresent of [false, true]) {
  test(`La comparaison à l'historique garde rienAPublier faux, fichier sur la base ${fichierPresent ? 'présent' : 'absent'} (SPEC.md:1253-1255)`, () => {
    const depot = depotAvecHistorique(fichierPresent);
    assert.equal(laDernierePublication(depot)?.source, 'historique');
    const verdict = jugerLeDepot(depot, artifact);
    assert.equal(verdict.refus, null);
    assert.equal(verdict.jumeau !== null, fichierPresent);
    const aplati = aplatirLeContenu(contenu);
    assert.ok(aplati);
    assert.equal(aplati.f.length, 1);
    const changements = changementsDuContenu(aplati, depot, verdict.jumeau, null);
    assert.equal(changements.source, 'historique');
    assert.equal(changements.identique, true);
    assert.deepEqual(changements.entrees, []);
    assert.equal(changements.rienAPublier, false, 'La source historique doit donner identique sans rienAPublier.');
  });
}
