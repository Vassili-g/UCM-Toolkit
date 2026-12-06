/** Le retrait UCM pendant les polices interdit chaque forme d'écriture des règles. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { releveVide } from '../../plugin-socle/src/composant/contract/extractRules';
import { ajouterLesRegles, creerLesRegles, nommerLeConteneur } from '../../plugin-socle/src/composant/template/ecriture';
import { atelierDesRegles, CALQUES_DU_KIT_DE_REGLES } from '../../plugin-socle/tests/atelierDesReglesConcurrentes';
import { ecrireLesRegles } from '../src/ecriture/regles';

for (const operation of ['remplir', 'nommer', 'ajouter'] as const) {
  for (const retrait of [false, true]) test(`${operation}, retrait UCM pendant la police ${retrait}`, async t => {
    const precedent = (globalThis as any).figma;
    t.after(() => { (globalThis as any).figma = precedent; });
    const a = atelierDesRegles();
    const page = a.node('PAGE', 'Documentation');
    const composant = a.node('COMPONENT_SET', 'Banniere', [], { absoluteBoundingBox: null });
    page.appendChild(composant);
    page.appendChild(a.conteneur);
    const nom = a.conteneur.findOne((n: any) => n.name === CALQUES_DU_KIT_DE_REGLES.nomDuComposant);
    if (operation === 'ajouter') nom.characters = 'Banniere';
    let ucm = true;
    (globalThis as any).figma = { ...a.api, currentPage: page,
      root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(ucm) },
      loadFontAsync: async () => { await Promise.resolve(); if (retrait) ucm = false; },
    };
    const sources = { ...a.sources, aRemplir: operation === 'remplir' ? a.conteneur : null };
    const avant = a.conteneur.findAll(() => true).map((n: any) => [n.id, n.characters]);
    const port: any = {
      composant: async () => composant,
      releve: async () => ({ ...releveVide(), conteneurDuComposant: operation === 'ajouter', conteneurVierge: operation === 'remplir' ? a.conteneur : null }),
      resoudre: async () => ({ sources, refus: null }),
      presentes: async () => new Set(),
      conteneur: async () => a.conteneur,
      creer: creerLesRegles,
      ajouter: ajouterLesRegles,
      nommerLOrphelin: async (_composant: unknown, valider: () => void) => nommerLeConteneur(a.conteneur, 'Banniere', valider),
    };
    const resultat = await ecrireLesRegles([{ id: 'r', sorte: 'regles', cible: { layer: composant.id }, avant: null,
      apres: { nom: operation === 'nommer' ? 'remplir' : operation }, aRelire: { regle: 'absentes', avant: null } }], () => {},
    new Map([['r', { nom: 'Banniere', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Tone' }] }] }]]), port);
    assert.deepEqual(resultat.ecrites, retrait ? [] : ['r']);
    if (retrait) {
      assert.deepEqual(resultat.sautees, [{ id: 'r', motif: 'non-ucm' }]);
      assert.deepEqual(a.conteneur.findAll(() => true).map((n: any) => [n.id, n.characters]), avant);
      assert.equal(resultat.peutAvoirEcrit, undefined);
    }
  });
}
