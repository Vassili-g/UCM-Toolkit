/**
 * Case 14 de P36 : une propriété de variant à une seule valeur, ou qui garde le nom par défaut de Figma (`Property 1`), donne une
 * information C63, sans correction ni question. Le cas réel est un composant `Ring` dont `Property 1` n'a qu'une valeur.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLaStructure, type CatalogueDeReference, type ReleveDeComposant } from '../src/controles/index.js';

type Axe = readonly [nom: string, valeurs: readonly string[]];

function releve(axes: readonly Axe[]): ReleveDeComposant {
  const [premier] = axes;
  return {
    version: 1, jeu: { cle: 'anneau', id: 'anneau', nom: 'Anneau' },
    proprietes: axes.map(([nom, valeurs]) => ({ nom, type: 'VARIANT' as const, valeurs: [...valeurs], defaut: valeurs[0] })),
    variants: premier[1].map((valeur, rang) => ({ id: `v${rang}`, nom: `${premier[0]}=${valeur}`, valeurs: { [premier[0]]: valeur }, modesEffectifs: {}, layers: [] })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }], etat: 'lue' }],
  variables: [],
};

const infos = (axes: readonly Axe[]) => controlerLaStructure(releve(axes), catalogue).filter(({ code, faits }) => code === 'C63' && faits.genre === 'propriete-par-defaut');

test('une propriété à une seule valeur et au nom par défaut de Figma donne une seule information', () => {
  const [info, ...reste] = infos([['Property 1', ['Default']]]);
  assert.equal(reste.length, 0);
  assert.deepEqual([info.type, info.famille, info.correction, info.question], ['info', 'variants', undefined, undefined]);
  assert.deepEqual(info.faits, { genre: 'propriete-par-defaut', propriete: 'Property 1', valeur: 'Default', nomParDefaut: 1 });
});

test('le nom par défaut et la valeur unique se signalent chacun seuls', () => {
  assert.deepEqual(infos([['Property 2', ['Small', 'Large']]]).map(({ faits }) => faits), [{ genre: 'propriete-par-defaut', propriete: 'Property 2', nomParDefaut: 1 }]);
  assert.deepEqual(infos([['Size', ['Large']]]).map(({ faits }) => faits), [{ genre: 'propriete-par-defaut', propriete: 'Size', valeur: 'Large' }]);
});

test('une propriété nommée, à plusieurs valeurs, ne donne aucune information', () => {
  assert.deepEqual(infos([['Size', ['Small', 'Large']], ['Property', ['On', 'Off']]]), []);
});
