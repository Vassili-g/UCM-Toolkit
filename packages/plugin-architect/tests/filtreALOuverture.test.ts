/**
 * À l'ouverture, la première collection que l'arbre ouvre d'office ne filtre pas la barre latérale : le designer voit tous les constats de
 * Noms. Seul un choix dans l'arbre pose le filtre.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionDuFiltre, etatInitial } from '../src/ui/etat';

test('la collection ouverte d’office ne filtre pas ; un choix dans l’arbre filtre', () => {
  const etat = etatInitial();
  etat.position = { ...etat.position, collection: 'layout' };
  assert.equal(collectionDuFiltre(etat), null);
  etat.filtreDeLaBarre = true;
  assert.equal(collectionDuFiltre(etat), 'layout');
});
