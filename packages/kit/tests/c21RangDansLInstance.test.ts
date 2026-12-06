/**
 * C21 lit le rang d'un tracé homonyme dans l'instance lue (`surcharge.rang`), jamais parmi les liaisons du layer : un variant qui laisse
 * le premier homonyme non lié ne décale pas le second (T6-4).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, type ReleveDeComposant } from '../src/controles/index.js';
import { catalogueDeLIcone as catalogue, releveDeLIcone } from './aides/c21Fixtures.js';

/** `sansPremier` : le variant dont le premier tracé n'est pas lié ; `distincts` : un maître par variant. */
const releve = (sansPremier: number | null, distincts: boolean) => releveDeLIcone({ sansPremier, distincts, avecRang: true });

const c21 = (r: ReleveDeComposant) => controlerMapping(r, catalogue).filter((c) => c.code === 'C21').map((c) => ({ v: c.variants, n: c.faits?.nom }));

test('témoin : deux homonymes, maîtres distincts, liés partout : aucun C21', () => {
  assert.deepEqual(c21(releve(null, true)), []);
});

test('maîtres distincts : le second tracé lié ne reçoit pas de C21 quand le premier est libre dans un variant', () => {
  assert.deepEqual(c21(releve(2, true)), []);
});

test('maîtres communs : le second tracé lié ne reçoit pas de C21 quand le premier est libre dans un variant', () => {
  assert.deepEqual(c21(releve(2, false)), []);
});

test('le rang lu dans l\'instance fait la place : un second tracé lié autrement reste un écart', () => {
  const r = releve(null, true);
  const faux = r.variants[2].layers[1].liaisons[1];
  faux.variable = { id: 'id:button/icon/primary', cle: 'button/icon/primary', nom: 'button/icon/primary', collection: 'components', distante: false };
  assert.deepEqual(c21(r).map((c) => c.v), [['v2']]);
});
