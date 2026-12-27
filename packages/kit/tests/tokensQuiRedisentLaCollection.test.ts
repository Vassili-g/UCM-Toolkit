/** Un token nommé `components/Button/…` est un token de Button. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { cheminDansLaCollection, type CatalogueDeReference } from '../src/controles/catalogue.js';
import { tokensDuComposant } from '../src/controles/nommage.js';
import { controlerOublis } from '../src/controles/oublis.js';
import type { ReleveDeComposant } from '../src/controles/releve.js';

for (const nom of ['Button/Color/background', 'components/Button/Color/background']) {
  test(`C32 inutilisé pour ${nom}`, () => {
    const catalogue: CatalogueDeReference = {
      version: 1, library: null,
      collections: [{ cle: 'c', nom: 'components', role: 'components', etat: 'lue', modes: [{ id: 'm', nom: 'Light' }] }],
      variables: [{ cle: 't', nom, collection: 'c', type: 'COLOR', etat: 'presente' }],
    };
    const releve: ReleveDeComposant = {
      version: 1, jeu: { cle: 'button', id: 'b', nom: 'Button' }, proprietes: [],
      variants: [{ id: 'v', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [] }],
      lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
    };
    assert.deepEqual(cheminDansLaCollection(catalogue.variables[0], catalogue), ['Button', 'Color', 'background']);
    assert.deepEqual(tokensDuComposant(releve, catalogue).map((t) => t.variable.cle), ['t']);
    assert.deepEqual(controlerOublis(releve, catalogue).map((c) => c.code), ['C32']);
  });
}
