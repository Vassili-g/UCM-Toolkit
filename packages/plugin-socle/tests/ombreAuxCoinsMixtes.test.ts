/** Un cadre et son fond aux mêmes coins, coin par coin, dessinent la même ombre, même quand Figma rend `figma.mixed`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { ombreNonDessinee } from '../src/composant/contract/ombresNonDessinees';

const MIXED = Symbol('mixed'); // figma.mixed est un symbole unique, partagé par tous les nœuds.
const BLANC = { type: 'SOLID', color: { r: 1, g: 1, b: 1 } };
const coins = { topLeftRadius: 8, topRightRadius: 0, bottomRightRadius: 0, bottomLeftRadius: 0 };

const enfant = (champs: Record<string, unknown>) => ({
  type: 'RECTANGLE', id: '1:2', name: 'Fond', visible: true, width: 100, height: 40, fills: [BLANC], strokes: [], ...champs,
}) as unknown as SceneNode;
const cadre = (champs: Record<string, unknown>) => ({
  type: 'FRAME', id: '1:1', name: 'Card', visible: true, width: 100, height: 40, clipsContent: true, fills: [], strokes: [],
  effects: [{ type: 'DROP_SHADOW', visible: true, spread: 0 }], ...champs,
}) as unknown as SceneNode;

test('témoin : un rayon unique identique ne signale rien', () => {
  assert.equal(ombreNonDessinee(cadre({ cornerRadius: 8, children: [enfant({ cornerRadius: 8 })] })), null);
});

test('des coins mixtes identiques coin par coin ne signalent rien', () => {
  const node = cadre({ cornerRadius: MIXED, ...coins, children: [enfant({ cornerRadius: MIXED, ...coins })] });
  assert.equal(ombreNonDessinee(node), null);
});
