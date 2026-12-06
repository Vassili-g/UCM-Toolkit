import assert from 'node:assert/strict';
import test from 'node:test';
import { fusionnerLesVariables } from '../src/ecriture/structure';
import { alias, variable, atelierDEcriture, stockageDe } from './structureApresAttenteAides';

async function fusion(changement?: 'valeur' | 'cycle' | 'usage') {
  const atelier = atelierDEcriture({ locales: [variable('garde', 'accent/surface/default', { light: alias('origine') }), variable('retiree', 'accent/surface/ancien', { light: alias('origine') })] });
  const garde = atelier.variable('garde')!;
  const retiree = atelier.variable('retiree')!;
  const api = { ...atelier.api, variables: { ...atelier.api.variables, getLocalVariablesAsync: async () => [...await atelier.api.variables.getLocalVariablesAsync()] },
    loadAllPagesAsync: async () => {
      await Promise.resolve();
      if (changement === 'valeur') retiree.setValueForMode('light', { r: 1, g: 0, b: 0, a: 1 });
      if (changement === 'cycle') garde.setValueForMode('light', alias('retiree'));
      if (changement === 'usage') {
        const nouveau = atelier.api.variables.createVariable('Balise/Color/background', { id: 'components' }, 'COLOR') as any;
        nouveau.setValueForMode('light', alias('retiree'));
      }
    } };
  const resultat = await fusionnerLesVariables({ garde: { cle: 'k-garde', nom: garde.name }, autres: [{ cle: 'k-retiree', nom: retiree.name }] },
    { api: api as any, stockage: stockageDe(atelier), heure: () => 'h', lot: () => 'fusion' });
  return { atelier, resultat, garde, retiree };
}
test('témoin : fusion sans changement pendant le chargement', async () => {
  const { resultat, retiree } = await fusion();
  assert.equal(resultat.ecrite, true);
  assert.deepEqual(retiree.valuesByMode.light, alias('garde'));
});
test('la fusion conserve la valeur directe choisie pendant le chargement', async () => {
  const { resultat, retiree } = await fusion('valeur');
  assert.deepEqual(retiree.valuesByMode.light, { r: 1, g: 0, b: 0, a: 1 });
});
test('la fusion refuse la boucle apparue pendant le chargement', async () => {
  const { resultat, garde, retiree } = await fusion('cycle');
  assert.equal(resultat.ecrite, false);
});
test('une fusion annoncée complète reprend aussi le token créé pendant le chargement', async () => {
  const { resultat, atelier } = await fusion('usage');
  const nouveau = atelier.variable('V:neuve-1')!;
  assert.equal(resultat.ecrite, true);
  assert.deepEqual(nouveau.valuesByMode.light, alias('garde'));
});
