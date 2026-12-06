import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles } from '../src/composant/template/ecriture';
import { atelierDesRegles, CALQUES_DU_KIT_DE_REGLES } from './atelierDesReglesConcurrentes';

for (const changement of [false, true]) test(changement ? 'une section complétée conserve la description changée pendant sa préparation' : 'témoin : la section complétée conserve la description initiale', async t => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  const section = a.section.createInstance();
  const regle = a.regle.createInstance();
  section.findOne((n: any) => n.type === 'SLOT').appendChild(regle);
  a.conteneur.findOne((n: any) => n.type === 'SLOT').appendChild(section);
  const description = regle.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.contenu);
  let mutation = false;
  (globalThis as any).figma = { ...a.api, loadFontAsync: async () => {
    await Promise.resolve();
    if (changement && !mutation && a.conteneur.findOne((n: any) => n.id === description.id) && a.conteneur.findAll((n: any) => n.type === 'INSTANCE').length > 0) {
      // Les polices des sources se chargent avant la lecture de la section. La préparation crée ensuite une copie hors de l'arbre.
      if (preparationCommencee) { description.characters = 'Description modifiée par le designer'; mutation = true; }
    }
  } };
  let preparationCommencee = false;
  const creer = a.section.createInstance;
  a.section.createInstance = () => { preparationCommencee = true; return creer(); };
  const tentative = ajouterLesRegles(a.conteneur, { nom: 'Banniere', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Tone', description: 'Nouvelle règle' }] }] }, a.sources as any, () => {});
  if (changement) await assert.rejects(tentative);
  else assert.equal((await tentative).regles, 1);
  if (changement) assert.equal(mutation, true, 'la modification doit avoir lieu pendant une attente de préparation');
  const descriptions = a.conteneur.findAll((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.contenu).map((n: any) => n.characters);
  console.log('descriptions finales', descriptions, 'ancienne section retirée', section.removed);
  assert.ok(descriptions.includes(changement ? 'Description modifiée par le designer' : 'Description initiale'));
});
