/** Relit les cibles après les attentes avant de modifier le document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { creerLesVariables } from '../src/ecriture/variables';
import { atelierDEcriture } from '../tests/figmaDeTest';
import { creerPortDeRegles } from '../src/ecriture/noms';

for (const retrait of [false, true]) test(retrait ? 'création : déclaration UCM retirée pendant la lecture des variables' : 'témoin : création dans un fichier UCM', async () => {
  const a = atelierDEcriture({
    collections: [{ id: 'C:1', name: 'theme', modes: ['light'] }, { id: 'C:3', name: 'components', modes: ['Light', 'Dark'] }],
    locales: [{ id: 'V:1', key: 'k-1', name: 'danger/soft/surface/default', valuesByMode: {}, collection: 'C:1', type: 'COLOR' }],
  });
  let ucm = true;
  const api = { ...a.api,
    root: { ...a.api.root, getSharedPluginData: (e: string, c: string) => (ucm ? a.api.root.getSharedPluginData(e, c) : texteDeLArchitectureDuFichier(false)) },
    variables: { ...a.api.variables, getLocalVariablesAsync: async () => { await Promise.resolve(); if (retrait) ucm = false; return a.api.variables.getLocalVariablesAsync(); } } };
  const resultat = await creerLesVariables({
    id: 'p', creeLe: '2026-10-23T10:00:00.000Z', regles: [],
    source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu', nom: 'Alert' } },
    variables: [{ nom: 'components/alert/color/danger/soft/background', type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default', Dark: 'theme/danger/soft/surface/default' }, layers: [] }],
  } as any, { api: api as any, stockage: creerPortDeRegles(a.api as any), heure: () => 'h', lot: () => 'lot' });
  const creations = a.journal.filter(l => l.startsWith('creer:'));
  if (!retrait) { assert.equal(resultat.creees, 1); return; }
  assert.equal(resultat.refus, 'hors-ucm');
  assert.deepEqual(creations, [], 'aucune variable ne s\'écrit dans un fichier qui ne déclare plus UCM');
});
