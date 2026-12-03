/**
 * Figma rend sur chaque nœud une transformation 3D de type `NONE`, une timeline sans piste et un profil de largeur constante
 * (relevé sur 1 800 nœuds d’une capture réelle). Ces trois valeurs ne perdent rien : aucune perte ne doit les signaler.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { getSlotTokens, strokeLeaf } from '../src/composant/contract/extractVariantTokens';
import { gridItemProperties } from '../src/composant/contract/flexLayout';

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

// Relevé sur une capture du fichier StressTest : 822 cadres sans découpage, 306 textes sans liste à
// `listSpacing` 1, 249 cadres à `strokesIncludedInLayout` sans contour. Aucun ne perd quoi que ce soit.
test('les réglages courants d’un fichier réel sans effet sur le rendu ne rendent aucune perte', () => {
  assert.deepEqual(champsDe(calque({ clipsContent: false, children: [{ x: 40, y: 0, width: 20, height: 20 }], width: 32, height: 32 })), []);
  assert.deepEqual(champsDe(calque({ strokesIncludedInLayout: true, strokes: [] })), []);
  assert.deepEqual(champsDe(calque({ strokesIncludedInLayout: true, strokes: [{ type: 'SOLID', visible: false }] })), []);
  assert.deepEqual(champsDe(calque({ type: 'TEXT', listSpacing: 1, hangingList: true, characters: 'Libellé', getStyledTextSegments: () => [{ start: 0, end: 7, listOptions: { type: 'NONE' } }] })), []);
  assert.deepEqual(champsDe(calque({ type: 'VECTOR', vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 1 1' }], vectorNetwork: { vertices: [{ x: 0, y: 0 }], segments: [] } })), ['vectorPaths']);
});

test('un découpage qui coupe un enfant et une liste espacée rendent leur perte', () => {
  // L'icône sort de 4 px du bas de son cadre de 32 px, comme sur la capture.
  assert.deepEqual(champsDe(calque({ clipsContent: true, width: 32, height: 32, children: [{ x: 2, y: 16, width: 20, height: 20 }] })), ['clipsContent']);
  assert.deepEqual(champsDe(calque({ clipsContent: true, width: 32, height: 32, children: [{ x: 2, y: 16, width: 20, height: 20, visible: false }] })), []);
  assert.deepEqual(champsDe(calque({ strokesIncludedInLayout: true })), []);
  assert.ok(champsDe(calque({ type: 'TEXT', listSpacing: 4, characters: 'Un', getStyledTextSegments: () => [{ start: 0, end: 2, listOptions: { type: 'UNORDERED' } }] })).includes('listSpacing'));
});

for (const [layoutMode, strokeAlign, included, attendu] of [
  ['HORIZONTAL', 'INSIDE', true, true], ['HORIZONTAL', 'INSIDE', false, undefined],
  ['NONE', 'INSIDE', true, undefined], ['HORIZONTAL', 'CENTER', true, undefined],
  ['HORIZONTAL', 'OUTSIDE', true, undefined], ['GRID', 'INSIDE', true, true],
] as const) test(`le contour ${strokeAlign} de ${layoutMode} compte dans le flux seulement avec Included=${included}`, async () => {
  const node = calque({ layoutMode, strokeAlign, strokesIncludedInLayout: included,
    paddingLeft: 20, paddingRight: 20, strokeWeight: 1,
    strokes: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'couleur' } } }],
    boundVariables: { strokes: [{ type: 'VARIABLE_ALIAS', id: 'couleur' }], strokeWeight: { type: 'VARIABLE_ALIAS', id: 'largeur' } },
    findAll: () => [],
  });
  const feuille = await getSlotTokens(node, { resolve: async (alias) => alias?.id === 'couleur' ? 'components.exemple.border' : 'layouts.stroke.fin' }, []);
  const contour = strokeLeaf(feuille.strokes, new Map([['components.exemple.border', 'border']])).border;
  assert.equal(contour.inLayout, attendu);
  assert.equal(Object.prototype.hasOwnProperty.call(contour, 'inLayout'), attendu === true);
  assert.deepEqual(champsDe(node), []);
});

for (const [mode, span, automatique] of [
  ['ROW_AUTO_FLOW', 1, true], ['ROW_AUTO_FLOW', 2, false], ['MANUAL', 1, false],
] as const) test(`la grille ${mode} avec une étendue ${span} ${automatique ? 'omet' : 'garde'} toutes les cellules`, () => {
  const children = Array.from({ length: 4 }, (_, i) => ({
    gridColumnAnchorIndex: i % 2, gridRowAnchorIndex: Math.floor(i / 2),
    gridColumnSpan: i === 3 ? span : 1, gridRowSpan: 1,
  } as unknown as SceneNode));
  const parent = calque({ layoutMode: 'GRID', gridItemsPositioning: mode, children });
  assert.deepEqual(children.map(child => gridItemProperties(parent, child)), automatique
    ? [{}, {}, {}, {}]
    : children.map((_, i) => ({ columnStart: i % 2 + 1, rowStart: Math.floor(i / 2) + 1, ...(i === 3 && span > 1 ? { columnSpan: span } : {}) })));
  assert.deepEqual(champsDe(parent), []);
});

for (const role of ['ring', 'border']) test(`un ${role} intérieur compté dans la mise en page ${role === 'ring' ? 'garde une perte' : 'publie inLayout sans perte'}`, async () => {
  const node = calque({ layoutMode: 'HORIZONTAL', strokeAlign: 'INSIDE', strokesIncludedInLayout: true,
    strokes: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'couleur' } } }],
    boundVariables: { strokeWeight: { type: 'VARIABLE_ALIAS', id: 'largeur' } }, findAll: () => [],
  });
  const warnings: string[] = [];
  const feuille = await getSlotTokens(node, { resolve: async alias => alias?.id === 'couleur' ? `components.exemple.${role}` : 'layouts.stroke.fin' }, warnings);
  const contour = strokeLeaf(feuille.strokes, new Map([[`components.exemple.${role}`, role]]))[role];
  assert.equal(contour.inLayout, role === 'border' ? true : undefined);
  assert.equal(warnings.some(w => w.includes('stroke layout')), role === 'ring');
});
