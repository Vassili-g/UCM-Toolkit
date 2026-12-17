/**
 * C66 `couleur-hors-premier-plan` lit le rôle d'un token groupé par variant (`StressTest/Info/Puce/Color/icon`), que la grammaire ne lit
 * pas : son rôle est son dernier segment, sa famille l'avant-dernier. Le rapport de StressTest du 17 décembre rendait « n'est pas un
 * foreground » pour une icône liée à `…/Color/icon`. Le témoin lié à `…/Color/background` garde le constat.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLaTypographie, type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant } from '../src/controles/index.js';

const NOMS = ['StressTest/Info/Puce/Color/icon', 'StressTest/Info/Puce/Color/background', 'Button/Color/foreground'];
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'Components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' }],
  variables: NOMS.map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente' as const })),
};

const lien = (nom: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } });

function releve(variable: string): ReleveDeComposant {
  const icone: LayerLu = {
    id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 },
    peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } }],
    liaisons: [lien(variable)], valeursEnDur: [], instanceDe: { cle: 'lib', nom: 'Icon', distante: true, pilotee: null },
  };
  const racine: LayerLu = { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 24 }, peintures: [], liaisons: [], valeursEnDur: [] };
  return {
    version: 1, jeu: { cle: 'cle-stress', id: 'id-stress', nom: 'StressTest' },
    proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Info', 'Success'], defaut: 'Info' }],
    variants: [{ id: 'vi', nom: 'Variant=Info', valeurs: { Variant: 'Info' }, modesEffectifs: {}, layers: [racine, icone] }],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const horsPremierPlan = (variable: string) => controlerLaTypographie(releve(variable), catalogue)
  .filter(({ code, faits }) => code === 'C66' && faits.motif === 'couleur-hors-premier-plan').map(({ faits }) => String(faits.variable));

test('C66 : une icône liée au token groupé par variant `…/Color/icon` de son composant est au premier plan', () => {
  assert.deepEqual(horsPremierPlan('StressTest/Info/Puce/Color/icon'), []);
});

test('C66 : le témoin lié au token groupé `…/Color/background` reste hors du premier plan', () => {
  assert.deepEqual(horsPremierPlan('StressTest/Info/Puce/Color/background'), ['StressTest/Info/Puce/Color/background']);
});
