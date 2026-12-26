/** Un cadre qui rogne coupe aussi ce qui sort d’un cadre intérieur sans découpage. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';

const plein = [{ type: 'SOLID', visible: true }];
const neutre = {
  isMask: false, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', effects: [], dashPattern: [],
  transform3d: { type: 'NONE' }, timelines: [], animations: {}, manualKeyframeTracks: {},
  variableWidthStrokeProperties: { widthProfile: 'UNIFORM', variableWidthPoints: [] },
  cornerRadius: 0, topLeftRadius: 0, topRightRadius: 0, bottomRightRadius: 0, bottomLeftRadius: 0,
};

const rectangle = { type: 'RECTANGLE', fills: plein, x: 90, y: 0, width: 100, height: 100, visible: true };
const interieur = { ...neutre, type: 'FRAME', name: 'Intérieur', clipsContent: false, fills: [], strokes: [], x: 0, y: 0, width: 100, height: 100, visible: true, children: [rectangle] };
const exterieur = { ...neutre, type: 'FRAME', name: 'Extérieur', clipsContent: true, fills: plein, strokes: [], width: 100, height: 100, children: [interieur] } as unknown as SceneNode;

const champs = (node: SceneNode) => unsupportedPropertyWarnings(node).map((p) => p.propriete);

test('témoin : le même rectangle, enfant direct du cadre qui rogne, rend la perte', () => {
  const direct = { ...exterieur, children: [rectangle] } as unknown as SceneNode;
  assert.deepEqual(champs(direct), ['clipsContent']);
});

test('le cadre intérieur ne rogne pas et ne rend aucune perte', () => {
  assert.deepEqual(champs(interieur as unknown as SceneNode), []);
});

test('le cadre extérieur rend la perte du découpage qui coupe le petit-enfant', () => {
  assert.deepEqual(champs(exterieur), ['clipsContent']);
});
