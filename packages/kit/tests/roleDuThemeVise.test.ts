/**
 * C17 et C24 : un layer que son nom désigne (`Divider`, `Ring`) accepte un token d'un autre nom de rôle quand ce token vise, dans chaque mode,
 * la variable du thème de ce rôle (`page/divider`, `ring`). La couleur est celle du rôle ; seul le dernier segment du token diffère.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, type CatalogueDeReference, type LayerLu, type ReleveDeComposant } from '../src/controles/index.js';

const GRIS = { r: 0.2, g: 0.2, b: 0.2, a: 1 };

function releve(nom: string): ReleveDeComposant {
  const layers: LayerLu[] = [
    { id: 'root', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, peintures: [], liaisons: [], valeursEnDur: [] },
    {
      id: 'trait', nom, type: 'RECTANGLE', parent: 'root', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 1 },
      peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: GRIS }],
      liaisons: [{ champ: 'fills', indice: 0, porteur: 'trait', variable: { id: 'fond', cle: 'fond', nom: 'Boite/Info/Divider/Color/background', collection: 'components', distante: false } }],
      valeursEnDur: [],
    },
  ];
  return {
    version: 1, jeu: { cle: 'boite', id: 'boite', nom: 'Boite' },
    proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Info'], defaut: 'Info' }],
    variants: [{ id: 'v1', nom: 'Variant=Info', valeurs: { Variant: 'Info' }, modesEffectifs: {}, layers }],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

function catalogue(cibleDuTheme: string, opacite?: { fraction: number } | { alias: string }): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [
      { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: 'c', nom: 'Default' }], etat: 'lue' },
      { cle: 'theme', nom: 'Theme', role: 'theme', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
    ],
    variables: [
      { cle: 'fond', nom: 'Boite/Info/Divider/Color/background', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { c: { alias: 'theme-cible', ...(opacite ? { opacite } : {}) } } },
      { cle: 'theme-cible', nom: cibleDuTheme, collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: GRIS }, d: { valeur: GRIS } } },
    ],
  };
}

const c17 = (nom: string, cible: string, opacite?: { fraction: number } | { alias: string }) => controlerMapping(releve(nom), catalogue(cible, opacite)).filter(({ code }) => code === 'C17');

test('un layer Divider lié à un token background qui vise le divider du thème ne reçoit pas C17', () => {
  assert.deepEqual(c17('Divider', 'Neutral/Page/divider'), []);
  assert.deepEqual(c17('Divider', 'Neutral/Surface/divider'), []);
});

test('un layer Divider lié à un token qui vise le fond du thème reçoit toujours C17', () => {
  assert.equal(c17('Divider', 'Neutral/Page/background').length, 1);
});

test('un layer Ring lié à un token qui vise le ring du thème ne reçoit pas C17, mais un Divider qui vise le ring si', () => {
  assert.deepEqual(c17('Ring', 'Primary/ring'), []);
  assert.equal(c17('Divider', 'Primary/ring').length, 1);
});

test('un token dont la valeur de mode porte une opacité garde son alias : C17 juge la variable du thème visée', () => {
  assert.deepEqual(c17('Divider', 'Neutral/Page/divider', { fraction: 0.5 }), []);
  assert.equal(c17('Divider', 'Neutral/Page/background', { alias: 'voile' }).length, 1);
});
