/**
 * Un texte ne réclame ni rayon ni dimension que Figma ne lui laisse pas relier. Le rapport de StressTest du 17 décembre rendait
 * « corner radius », « width » et « height : aucune variable Figma n'est reliée » sur le texte courbe `bonjour` (`TEXT_PATH`), et
 * « width » sur `Libellé`, un texte en « Auto width » posé dans un frame sans auto layout.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fixedDimensions, flexItemProperties, menuDeDimensionnement } from '../src/composant/contract/flexLayout';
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

/** Une rangée en auto layout : son axe principal est la largeur. */
const rangee = { id: '1:3', type: 'FRAME', name: 'Rangée', layoutMode: 'HORIZONTAL', children: [] } as unknown as SceneNode;

test('un texte masqué garde le dimensionnement que son redimensionnement dit (P59 F7)', () => {
  // Figma rend FIXED sur les deux axes d'un texte masqué ; un layoutAlign laissé par l'histoire du calque ne l'étire pas.
  const masque = (textAutoResize: string) => calque('TEXT', { visible: false, textAutoResize, layoutAlign: 'STRETCH', parent: rangee });
  assert.deepEqual(menuDeDimensionnement(masque('WIDTH_AND_HEIGHT'), rangee), { horizontal: 'HUG', vertical: 'HUG' });
  assert.deepEqual(menuDeDimensionnement(masque('HEIGHT'), rangee), { horizontal: 'FIXED', vertical: 'HUG' });
  assert.deepEqual(flexItemProperties(rangee, masque('WIDTH_AND_HEIGHT')), {});
});

for (const rotation of [90, -90, 270]) {
  test(`sous une rotation de ${rotation}°, le Fill horizontal étire la hauteur du layer (P59 F8)`, () => {
    const tourne = (champs: Record<string, unknown>) => fixedDimensions(calque('RECTANGLE', { rotation, parent: rangee, ...champs }), rangee);
    assert.deepEqual(tourne({ layoutSizingHorizontal: 'FILL' }), { width: true, height: false });
    assert.deepEqual(tourne({ layoutSizingVertical: 'FILL' }), { width: false, height: true });
  });
}

test('un layer droit ou retourné garde ses axes', () => {
  for (const rotation of [0, 180, 45]) {
    assert.deepEqual(fixedDimensions(calque('RECTANGLE', { rotation, layoutSizingHorizontal: 'FILL', parent: rangee }), rangee), { width: false, height: true });
  }
});

test('un texte et un auto layout tournés suivent leur contenu dans leurs propres axes', () => {
  assert.deepEqual(fixedDimensions(calque('TEXT', { rotation: 90, textAutoResize: 'HEIGHT', parent: rangee }), rangee), { width: true, height: false });
  const cadre = (layoutMode: string) => calque('FRAME', { rotation: 90, layoutMode, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'FIXED', parent: rangee });
  assert.deepEqual(fixedDimensions(cadre('HORIZONTAL'), rangee), { width: false, height: true });
  assert.deepEqual(fixedDimensions(cadre('VERTICAL'), rangee), { width: true, height: false });
});
