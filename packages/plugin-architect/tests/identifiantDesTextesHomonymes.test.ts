/** Deux textes distincts, « Header/Title » à la racine et « Title » dans le cadre « Header », reçoivent chacun leur identifiant de constat. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { LayerLu, ReleveDeComposant, VariantLu } from '@ucm-kit/core/controles';

import { controlerLesTextesSansPropriete } from '../src/textesSansPropriete';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const texte = (id: string, parent: string, nom: string, contenu: string): LayerLu => layer(id, parent, nom, 'TEXT', { texte: { style: null, plages: [], contenu } });
const variant = (id: string, layers: LayerLu[]): VariantLu => ({ id, nom: `Type=${id}`, valeurs: { Type: id }, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: 'jeu', nom: 'Alert' }, proprietes: [], variants, wrappers: [],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

test('deux textes de chemins distincts ont deux identifiants de constat et deux questions distinctes', () => {
  const lu = releve([variant('a', [
    layer('ra', null, 'Root', 'FRAME', { autoLayout: true }),
    texte('t1', 'ra', 'Header/Title', 'Titre A'),
    layer('h', 'ra', 'Header', 'FRAME'),
    texte('t2', 'h', 'Title', 'Titre B'),
  ])]);
  const constats = controlerLesTextesSansPropriete(lu).filter((constat) => constat.code === 'C104');
  assert.equal(constats.length, 2);
  assert.deepEqual(constats.map((constat) => constat.layers), [['t1'], ['t2']]);
  assert.equal(new Set(constats.map((constat) => constat.id)).size, 2, `identifiants : ${JSON.stringify(constats.map((constat) => constat.id))}`);
  assert.equal(new Set(constats.map((constat) => constat.question?.id)).size, 2);
});
