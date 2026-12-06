/**
 * L'identifiant d'un C21 porte l'indice et la plage que le groupe compare : deux écarts d'un même fond, à deux indices, restent deux
 * constats distincts, que le designer ignore l'un sans l'autre (T4-A-4).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerMapping,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariableDuCatalogue, type VariantLu,
} from '../src/controles/index.js';

const liaison = (indice: number, token: string): LiaisonLue => ({
  champ: 'fills', indice, porteur: 'fond', variable: { id: `id:${token}`, cle: token, nom: token, collection: 'components', distante: false },
});

const PAIRES: Array<[string, string]> = [['button/a', 'button/b'], ['button/a', 'button/b'], ['button/a', 'button/b'], ['button/c', 'button/d']];

function releve(paires: Array<[string, string]>): ReleveDeComposant {
  const variants: VariantLu[] = paires.map(([bas, haut], i) => {
    const fond: LayerLu = {
      id: `fond-${i}`, nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
      peintures: [0, 1].map((indice) => ({ champ: 'fills', indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } })),
      valeursEnDur: [], liaisons: [liaison(0, bas), liaison(1, haut)],
    };
    return { id: `v${i}`, nom: `v${i}`, valeurs: {}, layers: [fond], modesEffectifs: {} };
  });
  return { version: 1, jeu: { cle: 'button', id: 'jeu', nom: 'Button' }, proprietes: [], variants, lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' } as ReleveDeComposant;
}

const cibles: Record<string, string> = { 'button/a': 'theme/un', 'button/b': 'theme/deux', 'button/c': 'theme/trois', 'button/d': 'theme/quatre' };
const catalogue = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' }, { cle: 'theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' }],
  variables: [
    ...Object.values(cibles).map((nom): VariableDuCatalogue => ({ cle: nom, nom, collection: 'theme', type: 'COLOR', etat: 'presente' })),
    ...Object.entries(cibles).map(([nom, cible]): VariableDuCatalogue => ({ cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: cible } } })),
  ],
} as CatalogueDeReference;

test('les deux écarts du même fond, aux indices 0 et 1, portent deux identifiants distincts', () => {
  const c21 = controlerMapping(releve(PAIRES), catalogue).filter((constat) => constat.code === 'C21');
  assert.equal(c21.length, 2, `deux écarts attendus : ${JSON.stringify(c21.map(({ id, faits }) => [id, faits.nom]))}`);
  assert.equal(new Set(c21.map(({ id }) => id)).size, 2, `identifiants : ${JSON.stringify(c21.map(({ id }) => id))}`);
});
