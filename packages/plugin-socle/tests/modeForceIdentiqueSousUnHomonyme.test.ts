/** Un mode forcé identique à celui de la variante citée n'est pas une perte, même quand un calque frère porte le même nom. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLesModesForces } from '../src/composant/contract/modesForces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, idDeCopie, poserUnCalque } from './generateur/capacites';
import { alias } from './generateur/modele';

for (const doublon of [false, true]) {
  test(`mode identique à la variante citée : aucune perte, doublon de nom ${doublon}`, async () => {
    const doc = dessinerLaboratoire('deux-tailles');
    const peinture = [{ type: 'SOLID', boundVariables: { color: alias('theme-fond') } }];
    if (doublon) {
      poserUnCalque(doc, 'cellule-0', { id: 'motif-0b', type: 'RECTANGLE', name: 'Motif' });
      for (const instance of ['pose', 'pose-bis']) poserUnCalque(doc, instance, { id: idDeCopie(instance, 'motif-0b'), type: 'RECTANGLE', name: 'Motif' });
    }
    calqueDe(doc, 'motif-0').props.fills = peinture;
    calqueDe(doc, idDeCopie('pose', 'motif-0')).props.fills = peinture;
    forcerUnMode(doc, 'motif-0', 't', 't:Dark');
    forcerUnMode(doc, idDeCopie('pose', 'motif-0'), 't', 't:Dark');
    await analyserLeDessin(doc, async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      for (const r of renvois) r.pertesDeValeur = [];
      await poserLesModesForces(interne, interne.pourLaPublication.pieces);
      const pertes = renvois.flatMap((r) => r.pertesDeValeur.filter((p) => p.propriete === 'explicitVariableModes').map((p) => p.calque));
      assert.deepEqual(pertes, []);
    });
  });
}
