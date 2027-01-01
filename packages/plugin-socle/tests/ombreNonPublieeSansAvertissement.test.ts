/** L'avertissement d'ombre non dessinée ne vise qu'une ombre que le contrat publie (règle `ecartDeLOmbre`). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { extractEffectStyles } from '../src/composant/contract/effectStyles';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const resolver = { resolve: async (a: { id: string } | null | undefined) => (a ? `token.${a.id}` : null) };
const ombre = (o: Record<string, unknown> = {}) => ({
  type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 2 }, radius: 4,
  spread: 0, showShadowBehindNode: false, boundVariables: { color: alias('c'), offsetY: alias('y'), radius: alias('r') }, ...o,
});

async function extraire(style: { name: string; effects: unknown[] }, champs: Record<string, unknown>) {
  const sty = { id: 'S', type: 'EFFECT', ...style };
  const node = { id: 'n', name: 'Card', type: 'FRAME', effectStyleId: 'S', effects: style.effects, strokes: [], children: [], ...champs } as unknown as SceneNode;
  const warnings: string[] = [];
  const r = await extractEffectStyles(new Map([[{ id: 'comp' } as unknown as ComponentNode, [{ node, slotPath: [] }]]]), resolver as never, warnings, async () => sty as never);
  return { publie: JSON.stringify(r.effectStyles), warnings };
}

const plein = [{ type: 'SOLID', visible: true }];

test('témoin : une ombre normale avec spread sans « Clip content » avertit', async () => {
  const { warnings } = await extraire({ name: 'Seule', effects: [ombre({ spread: 4 })] }, { fills: plein, clipsContent: false });
  assert.ok(warnings.some((m) => m.includes('spread')), warnings.join('\n'));
});

test('cas 1 : le spread d’une ombre en Multiply, que le contrat ne publie pas, n’avertit pas', async () => {
  const { publie, warnings } = await extraire({ name: 'Mix', effects: [ombre({ blendMode: 'MULTIPLY', spread: 4 }), ombre()] }, { fills: plein, clipsContent: false });
  assert.ok(!publie.includes('"spread":4') && !publie.includes('MULTIPLY'), publie);
  assert.ok(!warnings.some((m) => m.includes('ne dessine pas le spread')), warnings.join('\n'));
});

test('cas 2 : une ombre visible derrière le calque, que le contrat ne publie pas, n’avertit pas de son contour', async () => {
  const flou = { type: 'BACKGROUND_BLUR', visible: true, blurType: 'NORMAL', radius: 8, boundVariables: { radius: alias('b') } };
  const { publie, warnings } = await extraire(
    { name: 'Glass', effects: [ombre({ showShadowBehindNode: true }), flou] },
    { fills: [], clipsContent: false, children: [{ type: 'TEXT', visible: true }] },
  );
  assert.ok(!publie.includes('DROP_SHADOW') && !publie.toLowerCase().includes('shadow'), publie);
  assert.ok(!warnings.some((m) => m.includes('l’ombre suivra le contour')), warnings.join('\n'));
});
