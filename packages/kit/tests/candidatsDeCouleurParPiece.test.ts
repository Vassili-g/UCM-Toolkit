/**
 * Les candidats de couleur suivent la pièce : deux calques de même nom, instances de deux pièces différentes avec les mêmes valeurs,
 * doivent recevoir chacun les candidats de couleur de leur propre pièce (C80).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerCouches, proposerLesCorrections,
  type CatalogueDeReference, type Constat, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';

const peinture: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } };

const CELLULE = 'StressTest/Info/Cellule/Color/Selected/background';
const LIGNE = 'StressTest/Info/Ligne/Color/Selected/background';
const MOTS = { '.Cellule/Selected': { true: 'Selected' }, '.Ligne/Selected': { true: 'Selected' } };

function jeton(nom: string): VariableDuCatalogue {
  return { cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'theme/primary' } } };
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
    { cle: 'theme', nom: 'theme', role: 'theme', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
  ],
  variables: [{ cle: 'theme/primary', nom: 'theme/primary', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: { r: 0, g: 0, b: 0, a: 1 } } } }, jeton(CELLULE), jeton(LIGNE)],
  motsDesVariants: MOTS,
};

function instance(id: string, nom: string, cle: string, piece: string): LayerLu {
  return {
    id, nom, type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 },
    peintures: [peinture], valeursEnDur: [],
    instanceDe: { cle, nom: piece, distante: false, pilotee: null, valeurs: { Selected: 'true', Size: 'Small' } },
    liaisons: [{ champ: 'fills', indice: 0, porteur: id, variable: { id: 'theme/primary', cle: 'theme/primary', nom: 'theme/primary', collection: 'theme', distante: false } }],
  };
}

function wrapper(id: string, cle: string, nom: string) {
  return {
    id, cle, nom,
    proprietes: [
      { nom: 'Selected', type: 'VARIANT', valeurs: ['false', 'true'], defaut: 'false' },
      { nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' },
    ],
    variants: [
      { id: `${id}-faux`, nom: 'Selected=false, Size=Small', valeurs: { Selected: 'false', Size: 'Small' }, liaisons: [] },
      { id: `${id}-vrai`, nom: 'Selected=true, Size=Small', valeurs: { Selected: 'true', Size: 'Small' }, liaisons: [] },
    ],
  };
}

function releve(layers: LayerLu[]): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'StressTest', id: 'StressTest', nom: 'StressTest' },
    proprietes: [
      { nom: 'Variant', type: 'VARIANT', valeurs: ['Success', 'Warning', 'Info'], defaut: 'Info' },
      { nom: 'Size', type: 'VARIANT', valeurs: ['M'], defaut: 'M' },
    ],
    variants: [{ id: 'info', nom: 'Variant=Info, Size=M', valeurs: { Variant: 'Info', Size: 'M' }, modesEffectifs: {}, layers }],
    wrappers: [wrapper('w1', 'cle-cellule', '.Cellule'), wrapper('w2', 'cle-ligne', '.Ligne')],
    lecture: { layersLus: layers.length, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as ReleveDeComposant;
}

function proposes(r: ReleveDeComposant, layerId: string): string[] {
  const c80 = controlerCouches(r, catalogue).filter((constat: Constat) => constat.code === 'C80');
  const corriges = proposerLesCorrections(r, catalogue, c80);
  const du = corriges.find((constat) => constat.layers[0] === layerId);
  assert.ok(du, `un C80 sur ${layerId}`);
  if (du.correction) return [(du.correction.apres as { nom: string }).nom];
  return (du.question?.candidats ?? []).map((candidat) => candidat.nom);
}

test('témoin : le calque de .Ligne seul, ou renommé, reçoit le token de .Ligne', () => {
  assert.deepEqual(proposes(releve([instance('ligne', 'Item', 'cle-ligne', '.Ligne')]), 'ligne'), [LIGNE]);
  assert.deepEqual(proposes(releve([instance('cellule', 'Item', 'cle-cellule', '.Cellule'), instance('ligne', 'Autre', 'cle-ligne', '.Ligne')]), 'ligne'), [LIGNE]);
});

test('deux calques « Item » de pièces différentes : chacun reçoit le token de sa pièce', () => {
  const r = releve([instance('cellule', 'Item', 'cle-cellule', '.Cellule'), instance('ligne', 'Item', 'cle-ligne', '.Ligne')]);
  assert.deepEqual(proposes(r, 'cellule'), [CELLULE]);
  assert.deepEqual(proposes(r, 'ligne'), [LIGNE]);
});
