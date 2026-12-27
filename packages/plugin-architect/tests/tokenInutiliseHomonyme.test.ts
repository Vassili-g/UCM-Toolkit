/** Un token inutilisé garde sa carte quand la correction relie son homonyme d'une autre collection. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { sansLesTokensQueRelieUneCorrection } from '../src/ui/composant/analyse';

const inutilise = (cle: string): Constat => ({
  id: `C32:${cle}`, code: 'C32', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
  faits: { motif: 'inutilise', token: 'alert/color/success/background' },
});

test('seul le token que la correction relie perd sa carte, pas son homonyme', () => {
  const liaison = {
    id: 'C22:v', code: 'C22', type: 'corriger', famille: 'liaisons', variants: ['v'], layers: ['l'], faits: {},
    correction: { id: 'C22:v', sorte: 'liaison', cible: {}, avant: null, apres: { cle: 'success', nom: 'alert/color/success/background' }, aRelire: { axes: {}, regle: '' } },
  } as unknown as Constat;
  assert.deepEqual(sansLesTokensQueRelieUneCorrection([liaison, inutilise('success'), inutilise('homonyme')]).map(({ id }) => id), ['C22:v', 'C32:homonyme']);
});
