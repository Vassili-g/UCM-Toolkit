import assert from 'node:assert/strict';
import test from 'node:test';
import { appliquerLesRenommages, creerPortEcriture } from '../src/ecriture/noms';
import { atelierDEcriture, stockageDe } from './preparationEtNomsApresAttenteAides';

for (const concurrent of [false, true]) test(concurrent ? 'une collection apparue pendant la lecture des variables bloque le renommage homonyme' : 'témoin : une collection prend un nom disponible', async () => {
  const atelier = atelierDEcriture();
  const initiale = { id: 'collection-a', name: 'Theme ancien', remote: false, modes: [] };
  const collections = [initiale];
  const api = { ...atelier.api, variables: { ...atelier.api.variables,
    getLocalVariableCollectionsAsync: async () => [...collections],
    getLocalVariablesAsync: async () => { await Promise.resolve(); if (concurrent) collections.push({ id: 'collection-b', name: 'Theme choisi', remote: false, modes: [] }); return []; },
  } };
  if (concurrent) {
    await assert.rejects(creerPortEcriture(api as any).ouvrir());
    assert.equal(initiale.name, 'Theme ancien');
    return;
  }
  const session = await creerPortEcriture(api as any).ouvrir();
  const resultat = appliquerLesRenommages({ demandes: [{ id: 'renommage', type: 'collection', figmaId: initiale.id, ancienNom: 'Theme ancien', nouveauNom: 'Theme choisi' }], session, stockage: stockageDe(atelier), heure: () => 'h', lot: () => 'renommage' });
  assert.equal(collections.filter(c => c.name === 'Theme choisi').length, 1);
  if (!concurrent) assert.equal(resultat.statut, 'applique');
});
