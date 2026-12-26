/**
 * une préparation rangée que ce code ne sait pas lire reste dans clientStorage quand une autre se range ou se retire.
 * Composants Alert et Badge inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CLE_DES_PREPARATIONS, rangerLesEtatsDePreparation, rangerUnePreparation, retirerUnePreparation, trouverUnePreparation, type PortDeStockage, type PreparationRangee } from '../src/preparations';

function stockage(): PortDeStockage & { donnees: Map<string, unknown> } {
  const donnees = new Map<string, unknown>();
  return { donnees, async getAsync(cle) { return donnees.get(cle); }, async setAsync(cle, valeur) { donnees.set(cle, valeur); } };
}

const preparation = (id: string, nom = 'Alert'): PreparationRangee => ({
  id, creeLe: '2026-10-23T10:00:00.000Z',
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: `jeu-${id}`, nom } },
  variables: [{ nom: `components/${nom.toLowerCase()}/color/danger/soft/background`, type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default' }, layers: [{ id: 'l1', variant: 'v1', champ: 'fills', indice: 0 }] }],
  regles: [],
});

const future = { ...preparation('prep-futur', 'Badge'), version: 2 };

const ids = (s: ReturnType<typeof stockage>) => (s.donnees.get(CLE_DES_PREPARATIONS) as Array<{ id: string }>).map(({ id }) => id);

test('ranger une préparation garde l’entrée de version future', async () => {
  const s = stockage();
  s.donnees.set(CLE_DES_PREPARATIONS, [future, preparation('prep-1')]);
  assert.equal(await rangerUnePreparation(s, preparation('prep-2')), true);
  assert.ok(ids(s).includes('prep-futur'), `l'entrée future a disparu : ${JSON.stringify(ids(s))}`);
});

test('abandonner une préparation garde l’entrée de version future', async () => {
  const s = stockage();
  s.donnees.set(CLE_DES_PREPARATIONS, [future, preparation('prep-1')]);
  assert.equal(await retirerUnePreparation(s, 'prep-1'), true);
  assert.ok(ids(s).includes('prep-futur'), `l'entrée future a disparu : ${JSON.stringify(ids(s))}`);
});

test('ranger les états garde l’entrée de version future', async () => {
  const s = stockage();
  const rangee = preparation('prep-1');
  s.donnees.set(CLE_DES_PREPARATIONS, [future, rangee]);
  const avant = (await trouverUnePreparation(s, 'prep-1'))!;
  const nom = avant.variables[0].nom;
  assert.equal(await rangerLesEtatsDePreparation(s, avant, { [nom]: 'creee' }), true);
  assert.deepEqual(s.donnees.get(CLE_DES_PREPARATIONS), [future, { ...rangee, etats: { [nom]: 'creee' } }]);
});
