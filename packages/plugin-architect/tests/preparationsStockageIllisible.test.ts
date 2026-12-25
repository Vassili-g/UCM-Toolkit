/** Constat une lecture du stockage en échec ne doit pas devenir une liste vide réécrite. */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CLE_DES_PREPARATIONS, rangerUnePreparation, type PortDeStockage, type PreparationRangee,
} from '../src/preparations';

const preparation = (id: string): PreparationRangee => ({
  id, creeLe: '2026-10-23T10:00:00.000Z',
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu-1', nom: 'Alert' } },
  variables: [{ nom: 'components/alert/color/danger/soft/background', type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default' }, layers: [{ id: 'l1', variant: 'v1', champ: 'fills', indice: 0 }] }],
  regles: [],
});

test('une lecture qui lève ne fait pas écraser les préparations déjà rangées', async () => {
  const donnees = new Map<string, unknown>();
  donnees.set(CLE_DES_PREPARATIONS, [preparation('prep-1'), preparation('prep-2')]);
  let lectureCassee = true;
  const s: PortDeStockage = {
    async getAsync(cle) { if (lectureCassee) throw new Error('lecture passagère'); return donnees.get(cle); },
    async setAsync(cle, valeur) { donnees.set(cle, valeur); },
  };
  const rendu = await rangerUnePreparation(s, preparation('prep-3'));
  lectureCassee = false;
  const ids = (donnees.get(CLE_DES_PREPARATIONS) as PreparationRangee[]).map(({ id }) => id).sort();
  assert.deepEqual(ids, ['prep-1', 'prep-2'], 'prep-1 et prep-2 doivent rester dans le stockage');
  assert.equal(rendu, false, 'le rangement doit dire qu’il n’a pas pu se faire');
});
