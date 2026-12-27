/** L'opacité du calque, que le contrat écrit, n'entre pas dans la perte d'opacité d'un fill. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { signature } from '../src/composant/contract/compactVariants';
import { reglagesVisuelsNonPortes } from '../src/composant/contract/unsupportedProperties';

const cadre = (opacity: number): SceneNode => ({
  id: '1:1', name: 'Cadre', type: 'FRAME', visible: true,
  fills: [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 }, opacity: 0.5, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'v1' } }, blendMode: 'NORMAL' }],
  strokes: [], strokeWeight: 0,
  blendMode: 'PASS_THROUGH', opacity, isMask: false, dashPattern: [], children: [],
} as unknown as SceneNode);

const valeurDOpacite = (n: SceneNode) => reglagesVisuelsNonPortes(n).find((r) => r.propriete === 'opacity');

test('une occurrence qui ne change que l’opacité du calque garde la signature de perte de fill de sa variante', () => {
  const variante = valeurDOpacite(cadre(1));
  const occurrence = valeurDOpacite(cadre(0.4));
  assert.ok(variante, 'la variante relève bien la perte d’opacité de son fill');
  assert.ok(occurrence, 'l’occurrence relève la même perte');
  assert.equal(signature(occurrence.valeur), signature(variante.valeur),
    'la valeur comparée ne doit dépendre que des opacités de peinture, pas de l’opacité du calque');
});
