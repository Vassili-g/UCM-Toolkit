/**
 * P40 (C93, vérification T1) : une liaison que C93 retire ne sert pas de modèle à la propagation (C81, C24) et ne reçoit pas la
 * correction de mapping (C15 puis C22) sur le même champ. Une seule garde, `liaisonSansEffet`, les écarte. Composant inventé : Jauge.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, controlerMapping, proposerLaPropagation, proposerLesCorrections, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariantLu } from '../src/controles/index';

const N = { small: 'jauge/size/small/radius', large: 'jauge/size/large/radius' };
function racine(id: string, lie?: { cle: string; nom: string }): LayerLu {
  return {
    id, nom: 'Jauge', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 },
    peintures: [], effetVisible: false, decoupe: false, valeursEnDur: [],
    liaisons: lie ? [{ champ: 'cornerRadius', porteur: id, variable: { id: lie.cle, cle: lie.cle, nom: lie.nom, collection: 'components', distante: false } }] : [],
  };
}
const variant = (id: string, valeurs: Record<string, string>, layers: LayerLu[]): VariantLu =>
  ({ id, nom: Object.entries(valeurs).map(([k, v]) => `${k}=${v}`).join(', '), valeurs, modesEffectifs: {}, layers });
const releve = (variants: VariantLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'jauge-set', id: 'jauge-set', nom: 'Jauge' },
  proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' }],
  variants, lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const v = (cle: string, nom: string) => ({ cle, nom, collection: 'components', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: 6 } } });
const CATALOGUE: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' }],
  variables: [v('k-small', N.small), v('k-large', N.large)],
};

// Le variant Small lie, sur une racine qui ne dessine rien, un rayon : le modèle de la propagation (Small) ou le reste d'une duplication.
const POUR_LE_MODELE = releve([
  variant('m', { Size: 'Small' }, [racine('m-1', { cle: 'k-small', nom: N.small })]),
  variant('v', { Size: 'Large' }, [racine('v-1')]),
]);
const POUR_LE_MAPPING = releve([
  variant('s', { Size: 'Small' }, [racine('s-1', { cle: 'k-large', nom: N.large })]),
  variant('l', { Size: 'Large' }, [racine('l-1', { cle: 'k-large', nom: N.large })]),
]);

test('témoin : le rayon du modèle est une liaison sans effet (C93)', () => {
  const codes = controlerCouches(POUR_LE_MODELE, CATALOGUE).map((c) => c.code);
  assert.ok(codes.includes('C93'), codes.join(','));
});

test('une liaison sans effet n’est pas proposée comme modèle (C81)', () => {
  const c81 = controlerCouches(POUR_LE_MODELE, CATALOGUE).filter((c) => c.code === 'C81');
  assert.deepEqual(c81.map((c) => c.faits.lignes), []);
});

test('« Servir de modèle » ne recopie pas une liaison sans effet (C24)', () => {
  const c24 = proposerLaPropagation(POUR_LE_MODELE, CATALOGUE, 'm');
  assert.deepEqual(c24.map((c) => [c.layers, c.correction?.apres.nom]), []);
});

test('une liaison que C93 retire ne reçoit aucune autre correction sur le même champ (C15, C22)', () => {
  const couches = controlerCouches(POUR_LE_MAPPING, CATALOGUE);
  const c93 = couches.filter((c) => c.code === 'C93' && c.layers.includes('s-1'));
  assert.equal(c93.length, 1, 'témoin : C93 sur la racine de Small');
  const corrigees = proposerLesCorrections(POUR_LE_MAPPING, CATALOGUE, [...controlerMapping(POUR_LE_MAPPING, CATALOGUE), ...couches]);
  const autres = corrigees.filter((c) => c.code !== 'C93' && c.correction && c.correction.cible.layer === 's-1' && c.correction.cible.champ === 'cornerRadius');
  assert.deepEqual(autres.map((c) => [c.code, c.correction!.sorte, c.correction!.apres.nom]), []);
});
