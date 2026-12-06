/** Relit les cibles après les attentes avant de modifier le document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { atelierDUnAjout } from './ajoutDeReglesConcurrentes';
import { ecrireLesRegles } from '../src/ecriture/regles';

for (const changement of [false, true]) test(changement ? 'ajout : description changée pendant la préparation' : 'témoin : ajout sans changement', async t => {
  const a = atelierDUnAjout(t);
  const { page, composant, port, pose: { description } } = a;
  let preparationCommencee = false;
  const creer = a.section.createInstance;
  a.section.createInstance = () => { preparationCommencee = true; return creer(); };
  let mutation = false;
  (globalThis as any).figma = { ...a.api, currentPage: page, root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(true) },
    loadFontAsync: async () => { await Promise.resolve(); if (changement && preparationCommencee && !mutation) { description.characters = 'Modifiée par le designer'; mutation = true; } } };
  const resultat = await ecrireLesRegles([{ id: 'r', sorte: 'regles', cible: { layer: composant.id }, avant: null, apres: { nom: 'ajouter' }, aRelire: { regle: 'absentes', avant: null } }], () => {},
    new Map([['r', { nom: 'Banniere', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Tone', description: 'Nouvelle règle' }] }] }]]), port);
  if (!changement) { assert.deepEqual(resultat.ecrites, ['r']); return; }
  assert.equal(mutation, true);
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: 'r', motif: 'objet-change' }]);
  assert.equal(resultat.peutAvoirEcrit, undefined, 'rien n\'est écrit : l\'analyse ne doit pas être périmée');
});
