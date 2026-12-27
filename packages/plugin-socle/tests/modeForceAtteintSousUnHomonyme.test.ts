/** Un nom de calque répété dans la variante atteinte ne fait pas taire la perte d'un mode forcé. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLesModesForces } from '../src/composant/contract/modesForces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, idDeCopie, poserUnCalque } from './generateur/capacites';
import { alias } from './generateur/modele';

for (const doublon of [false, true]) {
  test(`mode forcé efficace dans la variante atteinte Hover : une perte, doublon de nom ${doublon}`, async () => {
    const doc = dessinerLaboratoire('mode-inerte');
    calqueDe(doc, 'pose-bis').props.explicitVariableModes = {};
    calqueDe(doc, 'cadre-1').props.fills = [{ type: 'SOLID', boundVariables: { color: alias('theme-fond') } }];
    if (doublon) poserUnCalque(doc, 'cellule-1', { id: 'cadre-1b', type: 'RECTANGLE', name: 'Cadre' });
    forcerUnMode(doc, idDeCopie('pose-bis', 'cadre-0'), 't', 't:Dark');
    await analyserLeDessin(doc, async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      for (const r of renvois) r.pertesDeValeur = [];
      await poserLesModesForces(interne, interne.pourLaPublication.pieces);
      const pertes = renvois.map((r) => r.pertesDeValeur.filter((p) => p.propriete === 'explicitVariableModes').map((p) => p.calque));
      assert.deepEqual(pertes, [[], ['Cadre']]);
    });
  });
}
