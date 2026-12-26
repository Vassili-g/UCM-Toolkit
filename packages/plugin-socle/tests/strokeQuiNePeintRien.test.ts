/** Un stroke transparent ou de largeur nulle ne publie pas la perte de ses extrémités. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reglagesVisuelsNonPortes } from '../src/composant/contract/unsupportedProperties';

function cadre(stroke: Record<string, unknown>, strokeWeight: number): SceneNode {
  return {
    id: '1:1', name: 'Cadre', type: 'FRAME', visible: true,
    fills: [], strokes: [stroke], strokeWeight,
    strokeCap: 'ROUND', strokeJoin: 'MITER', strokeMiterLimit: 4,
    blendMode: 'PASS_THROUGH', opacity: 1, isMask: false, dashPattern: [],
    cornerSmoothing: 0, children: [],
  } as unknown as SceneNode;
}

const solide = { type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 }, blendMode: 'NORMAL' };

test('témoin : un stroke opaque et épais signale strokeCap', () => {
  const cles = reglagesVisuelsNonPortes(cadre({ ...solide, opacity: 1 }, 1)).map((r) => r.propriete);
  assert.ok(cles.includes('strokeCap'));
});

test('un stroke d’opacité nulle ne peint rien : aucune perte strokeCap', () => {
  const cles = reglagesVisuelsNonPortes(cadre({ ...solide, opacity: 0 }, 1)).map((r) => r.propriete);
  assert.ok(!cles.includes('strokeCap'), `relevé : ${cles.join(', ')}`);
});

test('un stroke de largeur nulle ne peint rien : aucune perte strokeCap', () => {
  const cles = reglagesVisuelsNonPortes(cadre({ ...solide, opacity: 1 }, 0)).map((r) => r.propriete);
  assert.ok(!cles.includes('strokeCap'), `relevé : ${cles.join(', ')}`);
});
