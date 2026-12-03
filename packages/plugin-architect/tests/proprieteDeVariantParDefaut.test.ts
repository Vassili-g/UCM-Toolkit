/**
 * Case 14 de P36 : la propriété de variant à une seule valeur, ou au nom par défaut de Figma, arrive dans la section Informations, avec
 * une phrase et sans geste. Le constat vient du kit, comme dans l'analyse.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLaStructure, type CatalogueDeReference, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { estUneInformation } from '../src/ui/panneau/elements';

function releve(nom: string, valeurs: string[]): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'anneau', id: 'anneau', nom: 'Anneau' },
    proprietes: [{ nom, type: 'VARIANT', valeurs, defaut: valeurs[0] }],
    variants: valeurs.map((valeur, rang) => ({ id: `v${rang}`, nom: `${nom}=${valeur}`, valeurs: { [nom]: valeur }, modesEffectifs: {}, layers: [] })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }], etat: 'lue' }],
  variables: [],
};

function phrase(nom: string, valeurs: string[]): string {
  const constat = controlerLaStructure(releve(nom, valeurs), catalogue).find(({ faits }) => faits.genre === 'propriete-par-defaut')!;
  assert.ok(estUneInformation(constat));
  return ligneDInformation(constat, { composant: 'Anneau', variants: [], layers: new Map() }).phrase;
}

test('la phrase nomme le nom par défaut et la valeur unique, chacun dans sa phrase', () => {
  assert.equal(phrase('Property 1', ['Default']), 'La propriété `Property 1` garde le nom que Figma lui donne par défaut. Elle n’a qu’une valeur, `Default`.');
  assert.equal(phrase('Property 1', ['Small', 'Large']), 'La propriété `Property 1` garde le nom que Figma lui donne par défaut.');
  assert.equal(phrase('Size', ['Large']), 'La propriété `Size` n’a qu’une valeur, `Large`.');
});
