/**
 * Le débordement d'un enfant sous un cadre intérieur : l'enfant d'une opération booléenne se place dans le repère du cadre, comme
 * celui d'un groupe, et un groupe qui dépasse compte par la peinture de ses enfants (SPEC.md, propriétés non portables).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { unEnfantDeborde } from '../src/composant/contract/decoupage';
import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';

const plein = [{ type: 'SOLID', visible: true }];

const cadre = (conteneur: 'BOOLEAN_OPERATION' | 'GROUP') => ({
  type: 'FRAME', name: 'Cadre', clipsContent: true, isMask: false, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH',
  fills: plein, strokes: [], effects: [], dashPattern: [],
  transform3d: { type: 'NONE' }, timelines: [], animations: {}, manualKeyframeTracks: {},
  variableWidthStrokeProperties: { widthProfile: 'UNIFORM', variableWidthPoints: [] },
  width: 100, height: 100, cornerRadius: 0, topLeftRadius: 0, topRightRadius: 0, bottomRightRadius: 0, bottomLeftRadius: 0,
  children: [{
    type: conteneur, name: 'Icone', visible: true, x: 50, y: 50, width: 40, height: 40,
    fills: conteneur === 'GROUP' ? [] : plein, strokes: [],
    relativeTransform: [[1, 0, 50], [0, 1, 50]],
    children: [{
      type: 'RECTANGLE', visible: true, fills: plein, strokes: [], x: 50, y: 50, width: 40, height: 40,
      relativeTransform: [[1, 0, 50], [0, 1, 50]],
    }],
  }],
});

test('témoin : la même icône en groupe ne déborde pas', () => {
  assert.equal(unEnfantDeborde(cadre('GROUP')), false);
});

test('une icône en opération booléenne entièrement dans le cadre ne déborde pas', () => {
  assert.equal(unEnfantDeborde(cadre('BOOLEAN_OPERATION')), false);
});

test('elle ne publie pas la perte « Clip content »', () => {
  const pertes = unsupportedPropertyWarnings(cadre('BOOLEAN_OPERATION') as unknown as SceneNode).map((p) => p.propriete);
  assert.deepEqual(pertes, []);
});

const rect = { type: 'RECTANGLE', visible: true, fills: plein, strokes: [], x: 90, y: 0, width: 100, height: 100 };
const groupe = { type: 'GROUP', visible: true, fills: [], strokes: [], x: 90, y: 0, width: 100, height: 100, children: [rect] };
const interieur = (enfant: unknown) => ({
  type: 'FRAME', visible: true, clipsContent: false, fills: [], strokes: [], x: 0, y: 0, width: 100, height: 100, children: [enfant],
});
const exterieur = (enfant: unknown) => ({
  type: 'FRAME', clipsContent: true, fills: plein, strokes: [], width: 100, height: 100, children: [enfant],
});

test('témoin : le rectangle seul sous le cadre intérieur déborde', () => {
  assert.equal(unEnfantDeborde(exterieur(interieur(rect))), true);
});

test('témoin : le groupe enfant direct du cadre rogné déborde', () => {
  assert.equal(unEnfantDeborde(exterieur(groupe)), true);
});

test('le rectangle groupé sous le cadre intérieur déborde aussi', () => {
  assert.equal(unEnfantDeborde(exterieur(interieur(groupe))), true);
});
