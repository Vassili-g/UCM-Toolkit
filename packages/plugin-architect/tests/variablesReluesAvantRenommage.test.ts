/** Relit les cibles après les attentes avant de modifier le document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { appliquerLesRenommages, creerPortEcriture } from '../src/ecriture/noms';
import { atelierDEcriture } from '../tests/figmaDeTest';
import { creerPortDeRegles } from '../src/ecriture/noms';

const objet = (id: string, name: string, collection: string) => ({ id, name, remote: false, variableCollectionId: collection, resolvedType: 'COLOR', valuesByMode: {}, getSharedPluginData: () => '' });

for (const concurrent of [false, true]) test(concurrent ? 'variable homonyme créée pendant la relecture des collections' : 'témoin : nom de variable disponible', async () => {
  const atelier = atelierDEcriture();
  const collection = { id: 'c', name: 'Brand', remote: false, modes: [] };
  const variables = [objet('v0', 'a', 'c')];
  let lectures = 0;
  const api = { ...atelier.api, variables: { ...atelier.api.variables,
    getLocalVariableCollectionsAsync: async () => { lectures += 1; await Promise.resolve(); if (concurrent && lectures === 2) variables.push(objet('v1', 'b', 'c')); return [collection]; },
    getLocalVariablesAsync: async () => [...variables],
  } };
  if (concurrent) {
    await assert.rejects(creerPortEcriture(api as any).ouvrir(), /Variables modifiées pendant la lecture/);
    assert.equal(variables[0].name, 'a');
    return;
  }
  const session = await creerPortEcriture(api as any).ouvrir();
  const resultat = appliquerLesRenommages({ demandes: [{ id: 'r', type: 'variable', figmaId: 'v0', collectionId: 'c', ancienNom: 'a', nouveauNom: 'b' }], session, stockage: creerPortDeRegles(atelier.api as any), heure: () => 'h', lot: () => 'lot' });
  if (!concurrent) { assert.equal(resultat.statut, 'applique'); return; }
  assert.equal(variables.filter(v => v.name === 'b').length, 1, 'deux variables ne portent pas le même nom dans une collection');
});
