/**
 * Un texte posé sur un tracé (`TEXT_PATH`, outil Text on a path) est un texte : son fill admet `foreground` et `text`, comme un `TEXT`.
 * Le rapport de StressTest du 17 décembre rendait C19 sur le texte courbe `bonjour`, dont le fill lié au token `text` passait pour un
 * `background`, le rôle par défaut d'un type inconnu. Le témoin `FRAME` garde `background`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { LayerLu } from '../src/controles/index.js';
import { rolesAdmisDuLayer } from '../src/controles/mapping.js';

const calque = (type: string): LayerLu => ({
  id: 'c', nom: 'bonjour', type, parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 12 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } }],
  liaisons: [], valeursEnDur: [],
});

test('le fill d’un texte sur un tracé admet les rôles d’un texte', () => {
  assert.deepEqual(rolesAdmisDuLayer(calque('TEXT_PATH'), 'fills'), rolesAdmisDuLayer(calque('TEXT'), 'fills'));
  assert.deepEqual(rolesAdmisDuLayer(calque('TEXT_PATH'), 'fills'), ['foreground', 'text']);
});

test('témoin : le fill d’un cadre reste un background', () => {
  assert.deepEqual(rolesAdmisDuLayer(calque('FRAME'), 'fills'), ['background']);
});
