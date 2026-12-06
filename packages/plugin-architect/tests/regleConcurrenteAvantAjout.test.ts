/** Relit les cibles après les attentes avant de modifier le document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { CALQUES_DU_KIT_DE_REGLES } from '../../plugin-socle/tests/atelierDesReglesConcurrentes';
import { atelierDUnAjout } from './ajoutDeReglesConcurrentes';
import { ecrireLesRegles } from '../src/ecriture/regles';

for (const concurrent of [false, true]) test(concurrent ? 'ajout : règle posée par le designer pendant la résolution des sources' : 'témoin : ajout sans règle concurrente', async t => {
  const a = atelierDUnAjout(t);
  const { page, composant, port, pose: { section } } = a;
  (globalThis as any).figma = { ...a.api, currentPage: page, root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(true) } };
  const cibles = () => a.conteneur.findAll((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.cible).map((n: any) => n.characters);
  const resoudre = port.resoudre;
  port.resoudre = async releve => {
      await Promise.resolve();
      if (concurrent) {
        const posee = a.regle.createInstance();
        posee.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.cible).characters = 'Tone';
        section.findOne((n: any) => n.type === 'SLOT').appendChild(posee);
      }
      return resoudre(releve);
    };
  const resultat = await ecrireLesRegles([{ id: 'r', sorte: 'regles', cible: { layer: composant.id }, avant: null, apres: { nom: 'ajouter' }, aRelire: { regle: 'absentes', avant: null } }], () => {},
    new Map([['r', { nom: 'Banniere', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Tone', description: 'Nouvelle règle' }] }] }]]), port);
  assert.equal(cibles().filter((c: string) => c === 'Tone').length, 1, 'la règle Tone ne doit exister qu\'une fois');
});
