/** La carte C20 d'À faire dans Figma : la phrase dit quelle liaison franchit quelle collection, le lieu donne le nombre de variants et leurs puces sans répéter le layer racine. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import { mentionDeVariantes } from '@ucm-kit/core/referentiel';

import { carteDAFaire, cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { jeuDeMention } from '../src/ui/mentions';
import { statutDe } from './outils/statutDeCarte';

const contexte: ContexteDAFaire = {
  composant: 'TileLink',
  variants: [{ id: 'v1', nom: 'Variant=Info, State=Default' }],
  layers: new Map([['v1', 'Variant=Info, State=Default'], ['l2', 'icon']]),
};

/** Le variant du constat, cité par la mention du kit : le composant, puis ses deux valeurs. */
const MENTION_DU_VARIANT = { mention: mentionDeVariantes(jeuDeMention('TileLink', contexte.variants)!, [{ valeurs: { Variant: 'Info', State: 'Default' } }]) };

const c20 = (faits: Constat['faits'], layer = 'v1'): Constat => ({ id: 'C20:x', code: 'C20', type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: [layer], faits });

test('un token de components qui vise une primitive nomme sa cible et demande de la changer', () => {
  const carte = carteDAFaire(c20({ token: 'TileLink/Size/width', couche: 'primitives', nature: 'dimension', admises: 'theme,layout,typography', cible: 'dimension/40' }), contexte);
  assert.equal(carte.phrase, 'Ce token est lié à `dimension/40` de la collection `primitives`.');
  assert.equal(statutDe(carte), 'Dans la fenêtre Variables, liez TileLink/Size/width à une variable de theme, layout ou typography');
});

test('un layer lié hors de components demande un token de components', () => {
  const carte = carteDAFaire(c20({ token: 'color/blue/500', couche: 'primitives', nature: 'couleur', admises: 'theme' }, 'l2'), contexte);
  assert.equal(carte.phrase, 'Ce layer est lié à `color/blue/500`, de la collection `primitives`.');
  assert.equal(statutDe(carte), 'Liez-le à un token de components, ou de theme');
  assert.deepEqual(carte.lieu.slice(0, 2), [MENTION_DU_VARIANT, ', ']);
  const layer = carte.lieu[2];
  assert.equal(typeof layer === 'object' && 'mention' in layer && layer.mention.sorte, 'layer');
  assert.deepEqual(typeof layer === 'object' && 'mention' in layer ? layer.mention.segments.map((s) => s.texte) : [], ['icon']);
});

test('le layer racine d’un variant ne répète pas son nom dans le lieu', () => {
  assert.deepEqual(carteDAFaire(c20({ token: 'dimension/40', couche: 'primitives', nature: 'dimension', admises: 'layout' }), contexte).lieu, [MENTION_DU_VARIANT]);
});

test('la carte d’un alias partagé indique le nombre de layers concernés', () => {
  const constat = c20({ token: 'TileLink/Size/width', couche: 'primitives', admises: 'layout', cible: 'dimension/40', nombreDeCalques: 3 }, 'l2');
  assert.deepEqual(carteDAFaire(constat, contexte).lieu, [MENTION_DU_VARIANT, ', ', '3 layers concernés']);
});

test('C20 réunit les alias qui demandent la même correction de collection et garde chaque cible', () => {
  const largeur = c20({ token: 'Panel/Size/width', couche: 'Primitives', admises: 'theme,layout', cible: 'dimension/40', nombreDeCalques: 3 });
  const hauteur = { ...c20({ token: 'Panel/Size/height', couche: 'Primitives', admises: 'layout,theme', cible: 'dimension/20' }, 'l2'), id: 'C20:y' };
  const couleur = { ...c20({ token: 'Panel/Color/background', couche: 'Primitives', admises: 'theme', cible: 'blue/500' }), id: 'C20:z' };
  const liaison = { ...c20({ token: 'blue/600', couche: 'Primitives', admises: 'theme' }), id: 'C20:w' };
  const cartes = cartesDAFaire([largeur, hauteur, couleur, liaison], contexte);
  assert.equal(cartes.length, 3);
  const [groupe] = cartes;
  assert.deepEqual(groupe.groupe.map(({ id }) => id), ['C20:x', 'C20:y']);
  assert.deepEqual(groupe.aSelectionner, ['v1', 'l2']);
  assert.match(groupe.phrase, /2 tokens.+Primitives/);
  assert.deepEqual(groupe.details, [{
    sorte: 'alias',
    lignes: ['`Panel/Size/width` → `dimension/40` (3 layers concernés)', '`Panel/Size/height` → `dimension/20`'],
  }]);
});
