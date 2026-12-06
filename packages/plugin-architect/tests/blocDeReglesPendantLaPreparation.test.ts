import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ecrireLesRegles } from '../src/ecriture/regles';
import { releveVide } from '../../plugin-socle/src/composant/contract/extractRules';
import { creerLesRegles } from '../../plugin-socle/src/composant/template/ecriture';
import { atelierDesRegles, CALQUES_DU_KIT_DE_REGLES } from '../../plugin-socle/tests/atelierDesReglesConcurrentes';

for (const moment of ['aucun', 'sources', 'police', 'non-ucm'] as const) test(moment !== 'aucun' ? 'un bloc apparu pendant la résolution des sources ne se crée pas deux fois' : 'témoin : le bloc absent se crée une fois', async t => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const a = atelierDesRegles();
  let ucm = true;
  const page = a.node('PAGE', 'Composants');
  const composant = a.node('COMPONENT_SET', 'Banniere', [], { absoluteBoundingBox: null });
  page.appendChild(composant);
  const maitre = a.maitre('.componentRules', [a.texte(CALQUES_DU_KIT_DE_REGLES.nomDuComposant, ''), a.node('SLOT', 'Sections-Wrapper')]);
  const creerInstance = maitre.createInstance;
  maitre.createInstance = () => { const instance = creerInstance(); page.appendChild(instance); return instance; };
  const sources = { ...a.sources, maitre };
  (globalThis as any).figma = { ...a.api, currentPage: page, root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(ucm) } };
  const blocs = () => page.children.filter((n: any) => n.type === 'INSTANCE');
  const police = a.api.loadFontAsync;
  (globalThis as any).figma.loadFontAsync = async () => {
    await police();
    if (moment === 'non-ucm') ucm = false;
    if (moment === 'police' && blocs().length === 0) {
      const nouveau = maitre.createInstance();
      nouveau.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant).characters = 'Banniere';
    }
  };
  const port: any = {
    composant: async () => composant,
    releve: async () => ({ ...releveVide(), conteneurDuComposant: blocs().length > 0 }),
    resoudre: async () => {
      await Promise.resolve();
      if (moment === 'sources') {
        const nouveau = maitre.createInstance();
        nouveau.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant).characters = 'Banniere';
      }
      return { sources, refus: null };
    },
    creer: creerLesRegles,
  };
  const resultat = await ecrireLesRegles([{ id: 'regles', sorte: 'regles', cible: { layer: composant.id }, avant: null, apres: { nom: 'creer' }, aRelire: { regle: 'règles absentes', avant: null } }], () => {}, new Map([['regles', { nom: 'Banniere', sections: [] }]]), port);
  console.log('blocs finaux', blocs().map((n: any) => n.findOne((t: any) => t.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant).characters), resultat);
  assert.equal(blocs().length, moment === 'non-ucm' ? 0 : 1);
  if (moment !== 'aucun') assert.deepEqual(resultat.sautees, [{ id: 'regles', motif: moment === 'non-ucm' ? 'non-ucm' : 'objet-change' }]);
  if (moment === 'aucun') assert.deepEqual(resultat.ecrites, ['regles']);
});

