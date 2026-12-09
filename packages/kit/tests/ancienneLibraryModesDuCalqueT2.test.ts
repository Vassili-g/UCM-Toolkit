/** D-T2-1 : C86 compare le candidat dans le mode que le calque subit, pas dans celui du variant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes } from '../src/controles/ancienneLibrary.js';
import { combinaisonDuLayer } from '../src/controles/accessibilite.js';
import type { CatalogueDeReference, ReleveDeComposant } from '../src/controles/index.js';

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'active', nom: 'Components', role: 'components', etat: 'lue', modes: [{ id: 'm1', nom: 'Fin' }, { id: 'm2', nom: 'Epais' }] }],
  variables: [{ cle: 'neuve', nom: 'Aigrette/Size/base/stroke-weight', collection: 'active', type: 'FLOAT', etat: 'presente', valeurs: { m1: { valeur: 1 }, m2: { valeur: 4 } } }],
  librariesActives: {
    collections: [{ cle: 'active', nom: 'Components', library: 'Atelier Aigrette', lue: true }],
    variables: [{ cle: 'neuve', nom: 'Aigrette/Size/base/stroke-weight', type: 'FLOAT', collection: 'active' }],
  },
};
function releve(force: boolean): ReleveDeComposant {
  return {
    version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Aigrette' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'v', nom: 'Etat=Base', valeurs: { Etat: 'Base' }, modesEffectifs: { Components: 'Fin' }, layers: [{
      id: 'racine', nom: 'Aigrette', type: 'COMPONENT', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [],
    }, {
      id: 'trait', nom: 'bordure', type: 'RECTANGLE', parent: 'racine', visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 },
      peintures: [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } }],
      strokeWeight: 1, valeursEnDur: [], ...(force ? { modesExplicites: { Components: 'Epais' } } : {}),
      liaisons: [{ champ: 'strokeTopWeight', porteur: 'trait', variable: { id: 'ancienne', cle: 'ancienne', nom: 'Aigrette/Size/base/trait', collection: 'Components', collectionCle: 'obsolete', distante: true } }],
    }] }],
  };
}
test('temoin : le candidat de meme valeur dans le mode herite donne une question C86', () => {
  const [c] = controlerLesLibrariesAnciennes(releve(false), catalogue);
  assert.equal(c.question?.candidats[0].cle, 'neuve');
});
test('D-T2-1 : le candidat a 4 px dans le mode du calque ne remplace pas son trait de 1 px', () => {
  const r = releve(true);
  const v = r.variants[0];
  const modes = combinaisonDuLayer(v, v.layers[1], { modes: new Map(), etiquette: '' }, catalogue);
  assert.equal(modes.modes.get('active'), 'm2', 'le lecteur du kit prouve le mode effectif du calque');
  const [c] = controlerLesLibrariesAnciennes(r, catalogue);
  assert.equal(c.question, undefined, JSON.stringify(c.question));
});

// Même défaut sur la branche COLOR : le candidat noir en Fin est rouge en Epais, et le calque force Epais.
const catalogueCouleur: CatalogueDeReference = {
  ...catalogue,
  variables: [{ cle: 'neuve', nom: 'Aigrette/Color/base/trait-actif', collection: 'active', type: 'COLOR', etat: 'presente',
    valeurs: { m1: { valeur: { r: 0, g: 0, b: 0, a: 1 } }, m2: { valeur: { r: 1, g: 0, b: 0, a: 1 } } } }],
  librariesActives: {
    collections: catalogue.librariesActives!.collections,
    variables: [{ cle: 'neuve', nom: 'Aigrette/Color/base/trait-actif', type: 'COLOR', collection: 'active' }],
  },
};
function releveCouleur(force: boolean): ReleveDeComposant {
  const r = releve(force);
  const trait = r.variants[0].layers[1];
  trait.liaisons = [{ champ: 'strokes', indice: 0, porteur: 'trait', variable: { id: 'ancienne', cle: 'ancienne', nom: 'Aigrette/Color/base/trait', collection: 'Components', collectionCle: 'obsolete', distante: true } }];
  return r;
}
test('temoin : le candidat de même couleur dans le mode hérité donne une question C86', () => {
  const [c] = controlerLesLibrariesAnciennes(releveCouleur(false), catalogueCouleur);
  assert.equal(c.question?.candidats[0].cle, 'neuve');
});
test('D-T2-1 : la couleur du candidat dans le mode du calque ne remplace pas celle du trait', () => {
  const [c] = controlerLesLibrariesAnciennes(releveCouleur(true), catalogueCouleur);
  assert.equal(c.question, undefined, JSON.stringify(c.question));
});
