/**
 * Un ajout de règles qui lève garde le message de l'écriture, et le résumé du lot le cite après « Figma a refusé l'écriture ».
 * Sans lui, le designer lisait « 9 car Figma a refusé l'écriture » sans savoir quoi faire.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { releveVide } from '../../plugin-socle/src/composant/contract/extractRules';
import { ecrireLesRegles } from '../src/ecriture/regles';
import { resumeDuLot } from '../src/sandbox/corrections';

const CAUSE = 'La section @boolean n’a pas d’exemple. Les règles déjà rédigées n’ont pas été touchées.';

test('un ajout de règles qui lève garde sa cause, et le résumé la cite', async (t) => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  (globalThis as any).figma = { root: { getSharedPluginData: () => texteDeLArchitectureDuFichier(true) } };
  const composant = { id: 'c', name: 'StressTest', parent: null, removed: false };
  const port: any = {
    composant: async () => composant,
    releve: async () => ({ ...releveVide(), conteneurDuComposant: true }),
    resoudre: async () => ({ sources: {}, refus: null }),
    presentes: async () => new Set(),
    conteneur: async () => ({ id: 'regles' }),
    ajouter: async () => { throw new Error(CAUSE); },
  };
  const correction = (id: string) => ({ id, sorte: 'regles' as const, cible: { layer: 'c' }, avant: null, apres: { nom: 'ajouter' }, aRelire: { regle: 'regles', avant: null } });
  const modele = { nom: 'StressTest', sections: [{ tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'Size' }] }] };
  const resultat = await ecrireLesRegles([correction('a'), correction('b')], () => {}, new Map([['a', modele], ['b', modele]]) as any, port);
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: 'a', motif: 'erreur', cause: CAUSE }, { id: 'b', motif: 'erreur', cause: CAUSE }]);
  assert.equal(resumeDuLot(0, [], resultat.sautees), `Aucune correction écrite. 2 corrections sautées : 2 car Figma a refusé l’écriture. ${CAUSE}`);
});

test('un refus de relecture reste sans cause', () => {
  assert.equal(resumeDuLot(0, [], [{ motif: 'objet-change' }]), 'Aucune correction écrite. 1 correction sautée : 1 car le composant a changé depuis l’analyse.');
});
