/**
 * C21 range une liaison de surcharge par sa place dans l'instance, pas par le nom du calque peint : une icône bicolore dont deux tracés
 * s'appellent tous deux « Vector » ne fait aucun écart quand les variants les lient pareil (T4-A-3).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerMapping,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariableDuCatalogue, type VariantLu,
} from '../src/controles/index.js';

const liaison = (instance: string, interne: string, nom: string, token: string): LiaisonLue => ({
  champ: 'fills', indice: 0, porteur: instance,
  variable: { id: `id:${token}`, cle: token, nom: token, collection: 'components', distante: false },
  surcharge: { id: `I${instance};${interne}`, nom, type: 'VECTOR' },
});

function releve(nomDuSecond: string): ReleveDeComposant {
  const variants: VariantLu[] = ['Small', 'Medium', 'Large'].map((taille, i) => {
    const racine: LayerLu = { id: `v${i}`, nom: `Size=${taille}`, type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], valeursEnDur: [], liaisons: [] };
    const icone: LayerLu = {
      id: `icone-${i}`, nom: 'Icon', type: 'INSTANCE', parent: `v${i}`, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 },
      peintures: [], valeursEnDur: [],
      liaisons: [liaison(`icone-${i}`, '10:1', 'Vector', 'button/icon/primary'), liaison(`icone-${i}`, '10:2', nomDuSecond, 'button/icon/accent')],
      instanceDe: { cle: 'duo', nom: 'Duotone', distante: false, pilotee: null },
    };
    return { id: `v${i}`, nom: `Size=${taille}`, valeurs: { Size: taille }, layers: [racine, icone], modesEffectifs: {} };
  });
  return {
    version: 1, jeu: { cle: 'button', id: 'jeu', nom: 'Button' },
    proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Medium', 'Large'], defaut: 'Small' }], variants,
    lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as ReleveDeComposant;
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' },
    { cle: 'theme', nom: 'theme', role: 'theme', modes: [], etat: 'lue' },
  ],
  variables: [
    ...['theme/primary', 'theme/accent'].map((nom): VariableDuCatalogue => ({ cle: nom, nom, collection: 'theme', type: 'COLOR', etat: 'presente' })),
    { cle: 'button/icon/primary', nom: 'button/icon/primary', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: 'theme/primary' } } },
    { cle: 'button/icon/accent', nom: 'button/icon/accent', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: 'theme/accent' } } },
  ],
} as CatalogueDeReference;

const c21 = (nomDuSecond: string) => controlerMapping(releve(nomDuSecond), catalogue).filter((constat) => constat.code === 'C21').map(({ id }) => id);

test('témoin : deux tracés de noms distincts, liés pareil dans les trois variants, ne font aucun C21', () => {
  assert.deepEqual(c21('Vector 2'), []);
});

test('deux tracés homonymes « Vector », liés pareil dans les trois variants, ne font aucun C21', () => {
  assert.deepEqual(c21('Vector'), []);
});

test('sans identifiant de layer dans celui de la surcharge, deux tracés homonymes se distinguent par leur rang', () => {
  const r = releve('Vector');
  for (const variant of r.variants) {
    for (const layer of variant.layers) for (const lie of layer.liaisons) if (lie.surcharge) lie.surcharge.id = `autre;${lie.surcharge.id.split(';')[1]}`;
  }
  assert.deepEqual(controlerMapping(r, catalogue).filter((constat) => constat.code === 'C21'), []);
});

test('un tracé réellement écarté de ses variants reste accusé', () => {
  const r = releve('Vector');
  const dernier = r.variants[2].layers[1].liaisons[1];
  dernier.variable = { id: 'id:button/icon/primary', cle: 'button/icon/primary', nom: 'button/icon/primary', collection: 'components', distante: false };
  const c21 = controlerMapping(r, catalogue).filter((constat) => constat.code === 'C21');
  assert.deepEqual(c21.map(({ variants }) => variants), [['v2']]);
});
