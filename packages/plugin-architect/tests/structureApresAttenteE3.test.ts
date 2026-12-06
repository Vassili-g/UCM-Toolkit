import assert from 'node:assert/strict';
import test from 'node:test';
import { ecrireLaStructure } from '../src/ecriture/structure';
import { alias, variable, atelierDEcriture, stockageDe } from './structureApresAttenteAides';

async function creer(concurrente: boolean) {
  const atelier = atelierDEcriture({ collections: [{ id: 'theme', name: 'theme', modes: ['Light'] }], locales: [variable('cible', 'accent/surface/foreground', { light: { r: 0, g: 0, b: 0, a: 1 } }, 'primitives')] });
  let apparue = false;
  const api = { ...atelier.api, variables: { ...atelier.api.variables,
    getLocalVariablesAsync: async () => [...await atelier.api.variables.getLocalVariablesAsync()],
    getLocalVariableCollectionsAsync: async () => {
      await Promise.resolve();
      if (concurrente && !apparue) {
        apparue = true;
        const nouvelle = atelier.api.variables.createVariable('accent/surface/default', { id: 'theme' }, 'COLOR') as any;
        nouvelle.setValueForMode('theme:Light', alias('cible'));
      }
      return atelier.api.variables.getLocalVariableCollectionsAsync();
    },
  } };
  const resultat = await ecrireLaStructure([{ id: 'creation', sorte: 'variable', cible: {}, avant: null, apres: { nom: 'accent/surface/default' }, aRelire: { regle: 'créer', avant: null },
    creation: { collection: 'theme', nom: 'accent/surface/default', type: 'COLOR', scopes: [], alias: { 'theme:Light': { cle: 'k-cible', nom: 'accent/surface/foreground' } } } }],
    { api: api as any, stockage: stockageDe(atelier), heure: () => 'h', lot: () => 'creation' });
  const variables = await atelier.api.variables.getLocalVariablesAsync();
  return { resultat, noms: variables.map(v => v.name) };
}
test('témoin : une variable absente est créée une fois', async () => {
  const { resultat, noms } = await creer(false);
  assert.deepEqual(resultat.ecrites, ['creation']);
  assert.equal(noms.filter(n => n === 'accent/surface/default').length, 1);
});
test('une variable apparue pendant la lecture des collections ne se crée pas deux fois', async () => {
  const { resultat, noms } = await creer(true);
  assert.equal(noms.filter(n => n === 'accent/surface/default').length, 1);
});

test('la création devenue identique saute avec deja-la', async () => {
  const { resultat } = await creer(true);
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: 'creation', motif: 'deja-la' }]);
});
