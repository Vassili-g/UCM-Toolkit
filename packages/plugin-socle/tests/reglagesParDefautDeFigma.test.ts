/**
 * Figma rend sur chaque nœud une transformation 3D de type `NONE`, une timeline sans piste et un profil de largeur constante
 * (relevé sur 1 800 nœuds d’une capture réelle). Ces trois valeurs ne perdent rien : aucune perte ne doit les signaler.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';

const PAR_DEFAUT = {
  transform3d: { type: 'NONE' },
  timelines: [{ id: '1:1', duration: 2 }],
  animations: {},
  manualKeyframeTracks: {},
  variableWidthStrokeProperties: { widthProfile: 'UNIFORM', variableWidthPoints: [] },
};

const calque = (extra: Record<string, unknown> = {}) => ({
  type: 'FRAME', name: 'Container', clipsContent: true, isMask: false, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH',
  fills: [{ type: 'SOLID', visible: true }],
  strokes: [{ type: 'SOLID', visible: true }],
  effects: [], dashPattern: [],
  ...PAR_DEFAUT,
  ...extra,
}) as unknown as SceneNode;

const champsDe = (node: SceneNode) => unsupportedPropertyWarnings(node).map((p) => p.propriete);

test('les trois réglages par défaut de Figma ne rendent aucune perte', () => {
  assert.deepEqual(champsDe(calque()), []);
});

test('une piste réelle dans animations rend sa perte, timeline par défaut comprise', () => {
  const piste = { TRANSLATION_X: { baseValue: 0, timelineDuration: 1, tracks: [{ id: 'p', keyframeOperation: 'SET', keyframes: [] }] } };
  assert.deepEqual(champsDe(calque({ animations: piste })), ['animations', 'timelines']);
});

test('une timeline avec une piste manuelle rend la perte de la piste', () => {
  const piste = { TRANSLATION_X: { id: 'l', baseValue: 0, keyframes: [{ id: 'c', time: 1, value: 10 }] } };
  assert.deepEqual(champsDe(calque({ manualKeyframeTracks: piste })), ['manualKeyframeTracks', 'timelines']);
});

test('une matrice 3D non identité reste une perte', () => {
  const matrice = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 20], [0, 0, 0, 1]];
  assert.deepEqual(champsDe(calque({ transform3d: matrice })), ['transform3d']);
  assert.deepEqual(champsDe(calque({ transform3d: { type: 'AUTRE' } })), ['transform3d']);
});

test('une largeur variable réelle reste une perte', () => {
  assert.deepEqual(champsDe(calque({ variableWidthStrokeProperties: { widthProfile: 'CUSTOM', variableWidthPoints: [] } })), ['variableWidthStrokeProperties']);
  const points = { widthProfile: 'UNIFORM', variableWidthPoints: [{ position: 0, width: 2 }] };
  assert.deepEqual(champsDe(calque({ variableWidthStrokeProperties: points })), ['variableWidthStrokeProperties']);
});
