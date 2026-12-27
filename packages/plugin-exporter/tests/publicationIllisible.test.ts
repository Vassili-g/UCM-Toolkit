import assert from 'node:assert/strict';
import test from 'node:test';
import { laDernierePublication, type DepotLu } from '../src/depot';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { aplatirLeContenu, preparerUnEnvoi } from '../src/tokens/rangement';

const valide = JSON.stringify({ espacement: { petit: { $type: 'number', $value: 8 } } });
const ancien = JSON.stringify({ espacement: { petit: { $type: 'number', $value: 4 } } });
const illisibles = {
  conflit: '<<<<<<< HEAD\n{"a":1}\n=======\n{"a":2}\n>>>>>>> autre\n',
  null: 'null',
  nombre: '42',
  liste: '[]',
  vide: '',
};

function depotAvecBase(contenu: string): DepotLu {
  return {
    etat: 'lu',
    layout: { components: 'components', tokens: 'tokens.json', source: 'les valeurs par défaut' },
    path: 'tokens.json',
    ouLaBase: 'branche main',
    surLaBase: { contenu, version: {} },
    enVol: [],
    historique: { etat: 'non-lu' },
  } as unknown as DepotLu;
}

const nouveau = aplatirLeContenu(valide)!;

for (const [nom, contenu] of Object.entries(illisibles)) {
  test(`tokens.json publié illisible (${nom}) : la source n'est pas « aucune », réservée à l'absence de publication (baseDesChangements.ts:17, SPEC.md:1272-1273)`, () => {
    const depot = depotAvecBase(contenu);
    assert.equal(laDernierePublication(depot)?.source, 'base', 'M1 retient bien le fichier de la base');
    assert.equal(aplatirLeContenu(contenu), null);
    const r = changementsDuContenu(nouveau, depot, null, null);
    assert.notEqual(r.source, 'aucune', `observé : ${JSON.stringify({ source: r.source, hnl: r.historiqueNonLu, n: r.entrees.length })}`);
  });
}

test("tokens.json publié illisible avec un aplati du poste : la comparaison au poste dit que la publication ne s'est pas lue", () => {
  const depot = depotAvecBase(illisibles.conflit);
  const envoi = preparerUnEnvoi(aplatirLeContenu(ancien)!, { collections: {} } as never, '2020-01-01T00:00:00Z');
  const r = changementsDuContenu(nouveau, depot, null, envoi);
  assert.equal(r.source, 'poste');
  assert.equal(r.historiqueNonLu, true, `observé : ${JSON.stringify({ source: r.source, hnl: r.historiqueNonLu })}`);
});
