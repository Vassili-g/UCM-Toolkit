/** Relit les cibles après les attentes avant de modifier le document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ecrireLaStructure } from '../src/ecriture/structure';
import { atelierDEcriture } from '../tests/figmaDeTest';
import { creerPortDeRegles } from '../src/ecriture/noms';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

for (const suppression of [false, true]) test(suppression ? 'alias : cible supprimée pendant la dernière attente' : 'témoin : alias vers une cible présente', async () => {
  const atelier = atelierDEcriture({
    collections: [{ id: 'theme', name: 'theme', modes: ['Light'] }],
    locales: [
      { id: 'V:1', key: 'k-defaut', name: 'primary/surface/default', scopes: [], collection: 'theme', valuesByMode: { 'theme:Light': alias('V:10') } },
      { id: 'V:10', key: 'k-10', name: 'primitives/a/100', scopes: [], collection: 'prim', valuesByMode: {} },
      { id: 'V:11', key: 'k-11', name: 'primitives/a/200', scopes: [], collection: 'prim', valuesByMode: {} },
    ],
  });
  let lectures = 0;
  const api = { ...atelier.api, variables: { ...atelier.api.variables,
    getLocalVariablesAsync: async () => {
      lectures += 1;
      await Promise.resolve();
      if (suppression && lectures === 2) (atelier.variable('V:11') as unknown as { remove(): void }).remove();
      return [...await atelier.api.variables.getLocalVariablesAsync()];
    } } };
  const resultat = await ecrireLaStructure([{
    id: 'C60', sorte: 'alias-de-mode', cible: { variable: 'k-defaut', mode: 'theme:Light' }, avant: 'k-10', apres: { cle: 'k-11', nom: 'primitives/a/200' },
    aRelire: { axes: { mode: 'light' }, regle: 'La cible suit le mode.', avant: 'k-10' },
  }], { api: api as any, stockage: creerPortDeRegles(atelier.api as any), heure: () => 'h', lot: () => 'lot' });
  const restantes = (await atelier.api.variables.getLocalVariablesAsync()).map(v => v.id);
  if (!suppression) { assert.deepEqual(resultat.ecrites, ['C60']); return; }
  assert.equal(lectures >= 2, true);
  assert.deepEqual(resultat.sautees, [{ id: 'C60', motif: 'cible-introuvable' }]);
  assert.deepEqual(atelier.variable('V:1')!.valuesByMode['theme:Light'], alias('V:10'), 'aucun alias vers une variable supprimée');
});
