import assert from 'node:assert/strict';
import test from 'node:test';
import { nommerLeConteneur } from '../src/composant/template/ecriture';
import { atelierDesRegles, CALQUES_DU_KIT_DE_REGLES } from './atelierDesReglesConcurrentes';

for (const changement of [false, true]) test(changement ? 'un orphelin revendiqué pendant le chargement de police garde son nom' : 'témoin : le nom vide reçoit le nom demandé', async t => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  const nom = a.conteneur.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant);
  (globalThis as any).figma = { ...a.api, loadFontAsync: async () => { await Promise.resolve(); if (changement) nom.characters = 'Choix du designer'; } };
  await nommerLeConteneur(a.conteneur, 'Banniere');
  console.log('component-name final', nom.characters);
  assert.equal(nom.characters, changement ? 'Choix du designer' : 'Banniere');
});
