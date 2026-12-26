/** Un enfant d’opacité nulle qui sort du cadre ne publie pas la perte du découpage. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { unEnfantDeborde } from '../src/composant/contract/decoupage';

const plein = [{ type: 'SOLID', visible: true }];

const cadre = (enfant: Record<string, unknown>) => ({
  type: 'FRAME', name: 'Cadre', clipsContent: true, isMask: false, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH',
  fills: plein, strokes: [], effects: [], dashPattern: [],
  transform3d: { type: 'NONE' }, timelines: [], animations: {}, manualKeyframeTracks: {},
  variableWidthStrokeProperties: { widthProfile: 'UNIFORM', variableWidthPoints: [] },
  width: 100, height: 100, cornerRadius: 0, topLeftRadius: 0, topRightRadius: 0, bottomRightRadius: 0, bottomLeftRadius: 0,
  children: [{ type: 'RECTANGLE', fills: plein, x: 90, y: 0, width: 100, height: 100, visible: true, ...enfant }],
}) as unknown as SceneNode;

const champs = (node: SceneNode) => unsupportedPropertyWarnings(node).map((p) => p.propriete);

test('témoin : un rectangle opaque qui sort du cadre rend la perte du découpage', () => {
  assert.deepEqual(champs(cadre({ opacity: 1 })), ['clipsContent']);
});

test('un rectangle d’opacité nulle qui sort du cadre ne rend pas la perte du découpage', () => {
  assert.equal(unEnfantDeborde(cadre({ opacity: 0 }) as unknown as Record<string, unknown>), false);
  assert.deepEqual(champs(cadre({ opacity: 0 })), []);
});
