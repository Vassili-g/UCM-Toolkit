import assert from 'node:assert/strict';
import test from 'node:test';
import { construireLesTokens, type LectureDesVariables } from '../src/tokens/exportTokens';
import { collection, variable, rgba } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';

const ombre = (champs: Record<string, unknown> = {}) => ({
  type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.3), offset: { x: 1, y: 4 }, radius: 8, spread: 2,
  visible: true, blendMode: 'NORMAL', ...champs,
});

function avecEffets(effects: unknown[]): LectureDesVariables {
  const c = collection('mesures', 'Mesures', ['Clair']);
  const l = lectureDuFichier({ collections: [c], variables: [variable(c, 'taille', 'taille', 'FLOAT', [20])], textStyles: [] });
  l.stylesDEffet = [{ id: 'carte', key: 'carte', name: 'Reliefs/Carte', description: '', boundVariables: {}, effects }] as LectureDesVariables['stylesDEffet'];
  return l;
}

test('le flou en deuxième position, derrière une ombre masquée, est nommé « effet 2 »', () => {
  const exporte = construireLesTokens(avecEffets([ombre({ visible: false }), { type: 'LAYER_BLUR', radius: 4, visible: true, blendMode: 'NORMAL' }]));
  const points = [...exporte.parties.values()] as Array<{ titre: string; severite?: string }>;
  const danger = points.filter((p) => p.severite === 'danger' && p.titre.includes('Reliefs/Carte'));
  assert.equal(danger.length, 1, JSON.stringify(points));
  assert.ok(danger[0].titre.includes('effet 2'), `titre observé : ${danger[0].titre}`);
  assert.ok(!danger[0].titre.includes('effet 1'), `titre observé : ${danger[0].titre}`);
});
