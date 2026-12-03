/**
 * C15 et C22 sur un chemin groupé par variant (`Boite/Info/Cadre/Size/gap`), que la grammaire ne lit pas et que C32 accepte : le layer du
 * variant Success lié au token d'Info reçoit C22, dont la correction vise le token de Success quand il existe.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, proposerLesCorrections, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariableDuCatalogue } from '../src/controles/index.js';

const MODE = 'm';
const variable = (cle: string, nom: string, valeur: number): VariableDuCatalogue => ({ cle, nom, collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur } } });

function catalogue(avecSuccess: boolean): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'Components', role: 'components', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' }],
    variables: [
      variable('info-gap', 'Boite/Info/Cadre/Size/gap', 8),
      ...(avecSuccess ? [variable('success-gap', 'Boite/Success/Cadre/Size/gap', 8)] : []),
    ],
  };
}

function cadre(variant: string, cle: string, nom: string): LayerLu {
  return {
    id: `${variant}-cadre`, nom: 'Cadre', type: 'FRAME', parent: `${variant}-root`, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 20 }, peintures: [], valeursEnDur: [],
    liaisons: [{ champ: 'itemSpacing', porteur: `${variant}-cadre`, variable: { id: cle, cle, nom, collection: 'components', distante: false } }],
  };
}

function releve(): ReleveDeComposant {
  const racine = (variant: string): LayerLu => ({ id: `${variant}-root`, nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 20 }, peintures: [], liaisons: [], valeursEnDur: [] });
  return {
    version: 1, jeu: { cle: 'boite', id: 'boite', nom: 'Boite' },
    proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Info', 'Success'], defaut: 'Info' }],
    variants: [
      { id: 'v-info', nom: 'Variant=Info', valeurs: { Variant: 'Info' }, modesEffectifs: {}, layers: [racine('info'), cadre('info', 'info-gap', 'Boite/Info/Cadre/Size/gap')] },
      // Le variant Success garde la liaison d'Info : l'oubli que la carte doit montrer.
      { id: 'v-success', nom: 'Variant=Success', valeurs: { Variant: 'Success' }, modesEffectifs: {}, layers: [racine('success'), cadre('success', 'info-gap', 'Boite/Info/Cadre/Size/gap')] },
    ],
    lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const c22 = (c: CatalogueDeReference) => {
  const r = releve();
  return proposerLesCorrections(r, c, controlerMapping(r, c)).filter(({ code }) => code === 'C22');
};

test('le layer de Success lié au token groupé d’Info reçoit C22, corrigé vers le token de Success', () => {
  const constats = c22(catalogue(true));
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].variants, ['v-success']);
  assert.deepEqual([constats[0].faits.valeur, constats[0].faits.segment], ['Success', 'Info']);
  assert.equal(constats[0].correction?.apres.nom, 'Boite/Success/Cadre/Size/gap');
});

test('sans token groupé de Success, les variants partagent le token d’Info : aucun C22', () => {
  assert.deepEqual(c22(catalogue(false)), []);
});

test('le layer d’Info lié au token groupé d’Info ne reçoit rien', () => {
  assert.ok(c22(catalogue(true)).every(({ variants }) => !variants.includes('v-info')));
});

test('le token de Success que la library inventorie sans valeurs lues reste le candidat de la correction', () => {
  const c = catalogue(true);
  const nonCharge: CatalogueDeReference = { ...c, variables: c.variables.map((v) => (v.cle === 'success-gap' ? { cle: v.cle, nom: v.nom, collection: v.collection, type: v.type, etat: 'non-chargee' as const } : v)) };
  const [constat] = c22(nonCharge);
  assert.deepEqual(constat.correction?.apres, { cle: 'success-gap', nom: 'Boite/Success/Cadre/Size/gap' });
});
