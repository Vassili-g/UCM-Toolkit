/** C21 compare le même tracé des tailles d'une dépendance malgré leurs maîtres distincts. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, type CatalogueDeReference, type ReleveDeComposant } from '../src/controles';

function releve(maitresDistincts: boolean): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'lanternon', id: 'jeu', nom: 'Lanternon' },
    proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Medium', 'Large'], defaut: 'Small' }],
    variants: ['Small', 'Medium', 'Large'].map((taille, i) => {
      const variable = i === 2 ? 'accent' : 'primary';
      return { id: `v${i}`, nom: `Size=${taille}`, valeurs: { Size: taille }, modesEffectifs: {}, layers: [
        { id: `v${i}`, nom: `Size=${taille}`, type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], valeursEnDur: [], liaisons: [] },
        { id: `icone-${i}`, nom: 'Icon', type: 'INSTANCE', parent: `v${i}`, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], valeursEnDur: [],
          instanceDe: { cle: 'signe', nom: 'Signe', distante: false, pilotee: null, valeurs: { Size: taille } },
          liaisons: [{ champ: 'fills', indice: 0, porteur: `icone-${i}`, variable: { id: variable, cle: variable, nom: `Lanternon/color/${variable}/icon`, collection: 'components', distante: false },
            surcharge: { id: `Iicone-${i};${maitresDistincts ? i + 10 : 10}:1`, nom: 'Trait', type: 'VECTOR' } }],
        },
      ] };
    }),
    lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as ReleveDeComposant;
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: ['components', 'theme'].map(role => ({ cle: role, nom: role, role, modes: [], etat: 'lue' })),
  variables: ['primary', 'accent'].flatMap(nom => [
    { cle: nom, nom: `Lanternon/color/${nom}/icon`, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: `theme-${nom}` } } },
    { cle: `theme-${nom}`, nom: `primary/${nom === 'primary' ? 'solid' : 'surface'}/foreground`, collection: 'theme', type: 'COLOR', etat: 'presente' },
  ]),
} as CatalogueDeReference;

const c21 = (distincts: boolean) => controlerMapping(releve(distincts), catalogue).filter(c => c.code === 'C21').map(c => c.variants);

test('témoin : le tracé du même maître garde son écart C21', () => {
  assert.deepEqual(c21(false), [['v2']]);
});

test('C21 garde l’écart du même Trait quand les tailles de Signe ont des maîtres distincts', () => {
  const constats = c21(true);
  assert.deepEqual(constats, [['v2']]);
});

