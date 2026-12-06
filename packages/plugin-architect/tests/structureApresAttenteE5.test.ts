import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ecrireLaStructure, fusionnerLesVariables } from '../src/ecriture/structure';
import { variable, atelierDEcriture, stockageDe } from './structureApresAttenteAides';

async function ecrire(route: 'scopes' | 'valeurs', changer: boolean) {
  const atelier = atelierDEcriture({ locales: [{ ...variable('token', 'Balise/Color/background', {}), scopes: ['ALL_SCOPES'] }] });
  let declaration = texteDeLArchitectureDuFichier(true);
  const jeu = { type: 'COMPONENT_SET', children: [{ name: 'Size=small' }] };
  const api = { ...atelier.api, root: { ...atelier.api.root, getSharedPluginData: () => declaration },
    getNodeByIdAsync: async () => { await Promise.resolve(); if (changer) declaration = texteDeLArchitectureDuFichier(false); return jeu; },
    variables: { ...atelier.api.variables, getLocalVariablesAsync: async () => { await Promise.resolve(); if (changer) declaration = texteDeLArchitectureDuFichier(false); return atelier.api.variables.getLocalVariablesAsync(); } },
  };
  const resultat = await ecrireLaStructure([{ id: 'scope', sorte: 'scope', cible: { variable: 'k-token' }, avant: 'ALL_SCOPES', apres: { nom: 'FRAME_FILL' }, aRelire: { regle: 'scope', avant: 'ALL_SCOPES' } }], { api: api as any, stockage: stockageDe(atelier), lot: () => 'scopes', heure: () => 'h' });
  return { resultat, jeu, atelier };
}
for (const route of ['scopes'] as const) {
  test(`témoin : ${route} s'écrit dans un fichier resté UCM`, async () => {
    assert.equal((await ecrire(route, false)).resultat.ecrites.length, 1);
  });
  test(`${route} ne s'écrit plus après le retrait de la déclaration pendant la lecture`, async () => {
    const { resultat, jeu, atelier } = await ecrire(route, true);
    assert.deepEqual(resultat.ecrites, []);
    if (route === 'scopes') assert.deepEqual(atelier.variable('token')!.scopes, ['ALL_SCOPES']);
    else assert.equal(jeu.children[0].name, 'Size=small');
  });
}

test('la fusion refuse un fichier devenu libre pendant le chargement des pages', async () => {
  const atelier = atelierDEcriture({ locales: [
    variable('garde', 'accent/surface/default', { light: { type: 'VARIABLE_ALIAS', id: 'origine' } }),
    variable('retiree', 'accent/surface/ancien', { light: { type: 'VARIABLE_ALIAS', id: 'origine' } }),
  ] });
  let declaration = texteDeLArchitectureDuFichier(true);
  const api = { ...atelier.api, root: { ...atelier.api.root, getSharedPluginData: () => declaration },
    loadAllPagesAsync: async () => { declaration = texteDeLArchitectureDuFichier(false); },
  };
  const resultat = await fusionnerLesVariables({ garde: { cle: 'k-garde', nom: 'accent/surface/default' },
    autres: [{ cle: 'k-retiree', nom: 'accent/surface/ancien' }] }, { api: api as any, stockage: stockageDe(atelier) });
  assert.equal(resultat.motif, 'non-ucm');
  assert.equal(resultat.touchee, false);
  assert.deepEqual(atelier.variable('retiree')!.valuesByMode.light, { type: 'VARIABLE_ALIAS', id: 'origine' });
});
