/** D-T2-2 : `champSansEffetDuLayerVivant` juge un layer de Figma par la règle de `champSansEffet`, avec les lectures du relevé. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { champSansEffetDuLayerVivant } from '../src/controles/liaisonsSansEffet.js';

const vide = { fills: [], strokes: [], effects: [], clipsContent: false };
const rouge = { type: 'SOLID', visible: true, color: { r: 1, g: 0, b: 0 } };

test('un layer sans remplissage, contour, effet ni découpe ne dessine ni rayon ni épaisseur', () => {
  assert.equal(champSansEffetDuLayerVivant(vide, 'cornerRadius'), true);
  assert.equal(champSansEffetDuLayerVivant(vide, 'strokeWeight'), true);
});

test('un remplissage visible, un effet visible ou une découpe fait voir le rayon', () => {
  assert.equal(champSansEffetDuLayerVivant({ ...vide, fills: [rouge] }, 'cornerRadius'), false);
  assert.equal(champSansEffetDuLayerVivant({ ...vide, effects: [{ type: 'DROP_SHADOW', visible: true }] }, 'topLeftRadius'), false);
  assert.equal(champSansEffetDuLayerVivant({ ...vide, clipsContent: true }, 'cornerRadius'), false);
});

test('un remplissage masqué ou transparent ne fait rien voir', () => {
  assert.equal(champSansEffetDuLayerVivant({ ...vide, fills: [{ ...rouge, visible: false }, { ...rouge, opacity: 0 }] }, 'cornerRadius'), true);
});

test('un contour visible fait voir le rayon et l’épaisseur', () => {
  assert.equal(champSansEffetDuLayerVivant({ ...vide, strokes: [rouge] }, 'strokeWeight'), false);
  assert.equal(champSansEffetDuLayerVivant({ ...vide, strokes: [rouge] }, 'cornerRadius'), false);
});

test('une valeur qui ne se lit pas n’est jamais « sans effet »', () => {
  assert.equal(champSansEffetDuLayerVivant({ ...vide, fills: Symbol('mixed') }, 'cornerRadius'), false);
  assert.equal(champSansEffetDuLayerVivant({ fills: [], strokes: [], effects: [] }, 'cornerRadius'), false, 'découpe non lue');
  assert.equal(champSansEffetDuLayerVivant({ ...vide, effects: 'x' }, 'cornerRadius'), false);
  const illisible = { fills: [], strokes: [], effects: [], get clipsContent(): boolean { throw new Error('illisible'); } };
  assert.equal(champSansEffetDuLayerVivant(illisible, 'cornerRadius'), false);
});

test('un champ que la règle ne juge pas n’est jamais « sans effet »', () => {
  assert.equal(champSansEffetDuLayerVivant(vide, 'width'), false);
});
