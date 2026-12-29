/** C81 : une liaison que C93 retire ne compte pas dans l'élection du variant modèle. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidatsDeModele, proposerLaPropagation, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariantLu } from '../src/controles/index.js';

const contour = { champ: 'strokes' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' };
const trait = { cle: 'k-trait', nom: 'alert/size/stroke-weight' };
const calque = (id: string, nom: string, avecContour: boolean, lie: boolean): LayerLu => ({
  id, nom, type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 },
  peintures: avecContour ? [contour] : [], valeursEnDur: [],
  liaisons: lie ? [{ champ: 'strokeWeight', porteur: id, variable: { id: trait.cle, cle: trait.cle, nom: trait.nom, collection: 'components', distante: false } }] : [],
});
const variant = (id: string, valeurs: Record<string, string>, layers: LayerLu[]): VariantLu => ({ id, nom: id, valeurs, modesEffectifs: {}, layers });

// A : deux épaisseurs liées sur des layers sans contour (C93 les retire). B : une épaisseur liée saine. C : épaisseurs en dur, contour visible.
const A = variant('A', { Severity: 'info', Variant: 'standard' }, [calque('a1', 'x', false, true), calque('a2', 'y', false, true)]);
const B = variant('B', { Severity: 'info', Variant: 'standard' }, [calque('b1', 'x', true, true), calque('b2', 'y', true, false)]);
const C = variant('C', { Severity: 'error', Variant: 'outlined' }, [calque('c1', 'x', true, false), calque('c2', 'y', true, false)]);
const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 's', id: 's', nom: 'Alert' },
  proprietes: [
    { nom: 'Severity', type: 'VARIANT', valeurs: ['info', 'error'], defaut: 'info' },
    { nom: 'Variant', type: 'VARIANT', valeurs: ['standard', 'outlined'], defaut: 'standard' },
  ],
  variants: [A, B, C], lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' }],
  variables: [{ cle: trait.cle, nom: trait.nom, collection: 'components', type: 'FLOAT', etat: 'presente' }],
} as CatalogueDeReference;

test('préalable : B propage sa liaison saine, A ne propage rien (C93 retire ses liaisons)', () => {
  assert.equal(proposerLaPropagation(releve, catalogue, 'B').length, 1);
  assert.equal(proposerLaPropagation(releve, catalogue, 'A').length, 0);
});

test('C81 « Tailles » : une liaison que C93 retire ne sert pas de modèle, B est proposé', () => {
  const tailles = candidatsDeModele(releve, catalogue).filter(({ sorte }) => sorte === 'tailles');
  assert.equal(tailles.length, 1, 'aucune carte Tailles : A, élu sur ses liaisons retirées par C93, masque B');
  assert.equal(tailles[0].modele, 'B');
});
