/**
 * C21 range une liaison de surcharge par sa place dans l'instance, pas par le nom du calque peint : une icône bicolore dont deux tracés
 * s'appellent tous deux « Vector » ne fait aucun écart quand les variants les lient pareil (T4-A-3).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping } from '../src/controles/index.js';
import { catalogueDeLIcone as catalogue, releveDeLIcone } from './aides/c21Fixtures.js';

const releve = (nomDuSecond: string) => releveDeLIcone({ nomDuSecond });

const c21 = (nomDuSecond: string) => controlerMapping(releve(nomDuSecond), catalogue).filter((constat) => constat.code === 'C21').map(({ id }) => id);

test('témoin : deux tracés de noms distincts, liés pareil dans les trois variants, ne font aucun C21', () => {
  assert.deepEqual(c21('Vector 2'), []);
});

test('deux tracés homonymes « Vector », liés pareil dans les trois variants, ne font aucun C21', () => {
  assert.deepEqual(c21('Vector'), []);
});

test('sans identifiant de layer dans celui de la surcharge, deux tracés homonymes se distinguent par leur rang', () => {
  const r = releve('Vector');
  for (const variant of r.variants) {
    for (const layer of variant.layers) for (const lie of layer.liaisons) if (lie.surcharge) lie.surcharge.id = `autre;${lie.surcharge.id.split(';')[1]}`;
  }
  assert.deepEqual(controlerMapping(r, catalogue).filter((constat) => constat.code === 'C21'), []);
});

test('un tracé réellement écarté de ses variants reste accusé', () => {
  const r = releve('Vector');
  const dernier = r.variants[2].layers[1].liaisons[1];
  dernier.variable = { id: 'id:button/icon/primary', cle: 'button/icon/primary', nom: 'button/icon/primary', collection: 'components', distante: false };
  const c21 = controlerMapping(r, catalogue).filter((constat) => constat.code === 'C21');
  assert.deepEqual(c21.map(({ variants }) => variants), [['v2']]);
});
