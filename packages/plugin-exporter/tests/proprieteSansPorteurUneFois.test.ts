/**
 * Une propriété sans porteur, rencontrée dans plusieurs variants, n'est comptée qu'une fois.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { pointsDesImbriques, releverLesImbriques } from 'ucm-plugin-socle/src/composant/contract/imbriques';
import { node } from './aides/figmaFaux';

const setIcone = {
  id: 'set-Icon', type: 'COMPONENT_SET', name: 'Icon',
  componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['Small', 'Large'], defaultValue: 'Small' } },
};
const maitreIcone = { id: 'maitre-Icon', type: 'COMPONENT', name: 'Size=Small', parent: setIcone };

function monter(nombreDeVariants: number) {
  const icones: any[] = [];
  const variants: any[] = [];
  for (let rang = 0; rang < nombreDeVariants; rang += 1) {
    const icone = node('INSTANCE', 'Icon');
    icones.push(icone);
    // Le wrapper n'a pas de maître lu : son maillon est illisible.
    const wrapper = node('INSTANCE', 'Wrapper', [icone]);
    variants.push(node('COMPONENT', `State=${rang}`, [wrapper]));
  }
  const composant = node('COMPONENT_SET', 'Alert', variants);
  const maitres = new Map(icones.map((icone) => [icone.id, maitreIcone as any]));
  return { composant, variants, maitres };
}

test('témoin : un seul variant donne une seule propriété sans porteur', () => {
  const { composant, variants, maitres } = monter(1);
  const releve = releverLesImbriques({ composant, variants, maitres, contractes: new Set(), composed: new Map(), horsDuParent: ['size'] });
  assert.deepEqual(releve.sansPorteur, ['size']);
});

test('trois variants : la propriété sans porteur apparaît une fois, et le titre dit « Une propriété »', () => {
  const { composant, variants, maitres } = monter(3);
  const releve = releverLesImbriques({ composant, variants, maitres, contractes: new Set(), composed: new Map(), horsDuParent: ['size'] });
  assert.deepEqual(releve.sansPorteur, ['size']);
  const points = pointsDesImbriques(composant, releve);
  const dernier = points[points.length - 1].point;
  assert.ok(dernier.titre.startsWith('Une propriété de « Alert »'), dernier.titre);
  assert.deepEqual(dernier.elements, ['size']);
});
