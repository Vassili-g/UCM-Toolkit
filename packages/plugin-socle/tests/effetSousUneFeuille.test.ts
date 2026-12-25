/**
 * Constat contrat-structure-slots-006 : un effect style posé sur un calque situé sous une feuille
 * entre dans les porteurs d'effets, ou sa perte se dit.
 * Témoin : le même rectangle, enfant direct du composant, est bien un porteur.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractLayout } from '../src/composant/contract/extractLayout';
import type { EffectCarrier } from '../src/composant/contract/effectStyles';

const findAllOn = (enfants: unknown[]) => (predicat: (node: never) => boolean) =>
  enfants.filter(predicat as (node: unknown) => boolean);
const resolver = { resolve: async () => null };

const ombre = {
  type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0, a: 0.25 },
  offset: { x: 0, y: 2 }, radius: 4, spread: 0, showShadowBehindNode: false,
};

function glow() {
  return {
    type: 'RECTANGLE', id: 'glow', name: 'Glow', visible: true, boundVariables: {},
    fills: [], strokes: [], effects: [ombre], effectStyleId: 'S:ombre,1:1',
  };
}

test('témoin : le rectangle à effect style, enfant direct, est un porteur d’effets', async () => {
  const rectangle = glow();
  const racine = {
    type: 'COMPONENT', id: 'root', name: 'Card', layoutMode: 'HORIZONTAL', boundVariables: {}, visible: true,
    children: [rectangle], findAll: findAllOn([rectangle]),
  };
  (rectangle as { parent?: unknown }).parent = racine;
  const porteurs: EffectCarrier[] = [];
  await extractLayout(racine as unknown as SceneNode, resolver, [], new Map(), new Set(), racine as unknown as SceneNode, true, new Map(), new Set(), new Map(), porteurs);
  assert.deepEqual(porteurs.map((p) => p.node.id), ['glow']);
});

test('le rectangle à effect style sous un cadre « Badge » sans autre information est un porteur, ou sa perte se dit', async () => {
  const rectangle = glow();
  const badge = {
    type: 'FRAME', id: 'badge', name: 'Badge', visible: true, boundVariables: {}, fills: [], strokes: [], effects: [],
    children: [rectangle], findAll: findAllOn([rectangle]),
  };
  (rectangle as { parent?: unknown }).parent = badge;
  const racine = {
    type: 'COMPONENT', id: 'root', name: 'Card', layoutMode: 'HORIZONTAL', boundVariables: {}, visible: true,
    children: [badge], findAll: findAllOn([badge, rectangle]),
  };
  (badge as { parent?: unknown }).parent = racine;
  const porteurs: EffectCarrier[] = [];
  const warnings: string[] = [];
  await extractLayout(racine as unknown as SceneNode, resolver, warnings, new Map(), new Set(), racine as unknown as SceneNode, true, new Map(), new Set(), new Map(), porteurs);
  const porte = porteurs.some((p) => p.node.id === 'glow');
  const dit = warnings.some((w) => /Glow/.test(w) && /effet|ombre|effect/i.test(w));
  assert.ok(porte || dit, `porteurs=${JSON.stringify(porteurs.map((p) => p.node.id))} warnings=${JSON.stringify(warnings)}`);
});
