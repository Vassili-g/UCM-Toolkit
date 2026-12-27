/** Un pointillé sur un calque sans contour visible ne change pas le rendu : aucune perte dashPattern (FORMAT.md:1843). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reglagesVisuelsNonPortes } from '../src/composant/contract/unsupportedProperties';

function cadre(strokes: unknown[], strokeWeight: number): SceneNode {
  return {
    id: '1:1', name: 'Cadre', type: 'FRAME', visible: true,
    fills: [], strokes, strokeWeight,
    strokeCap: 'NONE', strokeJoin: 'MITER', strokeMiterLimit: 4,
    blendMode: 'PASS_THROUGH', opacity: 1, isMask: false, dashPattern: [4, 2],
    cornerSmoothing: 0, children: [],
  } as unknown as SceneNode;
}

const solide = { type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 }, blendMode: 'NORMAL' };
const cles = (node: SceneNode) => reglagesVisuelsNonPortes(node).map((r) => r.propriete);

test('témoin : un stroke opaque et épais avec pointillé signale dashPattern', () => {
  assert.ok(cles(cadre([{ ...solide, opacity: 1 }], 1)).includes('dashPattern'));
});

test('sans aucun stroke, le pointillé ne publie pas de perte', () => {
  const releve = cles(cadre([], 1));
  assert.ok(!releve.includes('dashPattern'), `relevé : ${releve.join(', ')}`);
});

test('avec un stroke d’opacité nulle, le pointillé ne publie pas de perte', () => {
  const releve = cles(cadre([{ ...solide, opacity: 0 }], 1));
  assert.ok(!releve.includes('dashPattern'), `relevé : ${releve.join(', ')}`);
});

test('avec un stroke de largeur nulle, le pointillé ne publie pas de perte', () => {
  const releve = cles(cadre([{ ...solide, opacity: 1 }], 0));
  assert.ok(!releve.includes('dashPattern'), `relevé : ${releve.join(', ')}`);
});
