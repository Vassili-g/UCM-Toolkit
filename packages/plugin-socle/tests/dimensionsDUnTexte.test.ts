/**
 * Un texte ne réclame ni rayon ni dimension que Figma ne lui laisse pas relier. Le rapport de StressTest du 17 décembre rendait
 * « corner radius », « width » et « height : aucune variable Figma n'est reliée » sur le texte courbe `bonjour` (`TEXT_PATH`), et
 * « width » sur `Libellé`, un texte en « Auto width » posé dans un frame sans auto layout.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fixedDimensions } from '../src/composant/contract/flexLayout';
import { hasCornerRadiusProperty, resolveSlotSize } from '../src/composant/contract/nodeBindings';

const MIXTE = Symbol.for('mixed');
const cadreSansAutoLayout = { id: '1:1', type: 'FRAME', name: 'Size=Large', layoutMode: 'NONE', children: [] } as unknown as SceneNode;
const resolver = { resolve: async () => null };

function calque(type: string, champs: Record<string, unknown> = {}): SceneNode {
  return {
    id: '1:2', type, name: 'bonjour', visible: true, width: 43, height: 11, boundVariables: {},
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', layoutPositioning: 'AUTO',
    constraints: { horizontal: 'MIN', vertical: 'MIN' }, parent: cadreSansAutoLayout, ...champs,
  } as unknown as SceneNode;
}

async function avertissementsDeTaille(noeud: SceneNode): Promise<string[]> {
  const warnings: string[] = [];
  await resolveSlotSize(noeud, resolver, warnings, cadreSansAutoLayout);
  return warnings;
}

test('un texte sur un tracé n\'a pas de corner radius à relier', () => {
  assert.equal(hasCornerRadiusProperty(calque('TEXT_PATH', { cornerRadius: MIXTE, cornerSmoothing: 0 })), false);
});

test('témoin : un rectangle garde son corner radius', () => {
  assert.equal(hasCornerRadiusProperty(calque('RECTANGLE', { cornerRadius: 4 })), true);
});

test('un texte sur un tracé ne réclame ni width ni height', async () => {
  assert.deepEqual(await avertissementsDeTaille(calque('TEXT_PATH')), []);
});

test('un texte en Auto width hors d\'un auto layout suit son contenu sur les deux axes', async () => {
  const libelle = calque('TEXT', { textAutoResize: 'WIDTH_AND_HEIGHT' });
  assert.deepEqual(fixedDimensions(libelle, cadreSansAutoLayout), { width: false, height: false });
  assert.deepEqual(await avertissementsDeTaille(libelle), []);
});

test('un texte en Auto height garde sa largeur figée', () => {
  assert.deepEqual(fixedDimensions(calque('TEXT', { textAutoResize: 'HEIGHT' }), cadreSansAutoLayout), { width: true, height: false });
});

test('témoin : un texte en Fixed size réclame ses deux dimensions', async () => {
  const fige = calque('TEXT', { textAutoResize: 'NONE' });
  assert.deepEqual(fixedDimensions(fige, cadreSansAutoLayout), { width: true, height: true });
  assert.equal((await avertissementsDeTaille(fige)).length, 2);
});
