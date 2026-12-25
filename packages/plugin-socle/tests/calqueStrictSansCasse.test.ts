/** La réponse stricte s'écrit sur le calque que la lecture de l'export rapproche, quelle que soit sa casse. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

type Faux = { id: string; name: string; type: string; visible: boolean; children: Faux[]; findOne: (p: (n: Faux) => boolean) => Faux | null; findAll: (p: (n: Faux) => boolean) => Faux[] };
const tous = (n: Faux): Faux[] => n.children.flatMap((e) => [e, ...tous(e)]);
function noeud(id: string, name: string, type: string, children: Faux[] = [], visible = true): Faux {
  const n: Faux = { id, name, type, visible, children,
    findOne: (p) => tous(n).find(p) ?? null,
    findAll: (p) => tous(n).filter(p) };
  return n;
}

test('la réponse stricte s’écrit sur un calque « Strict » que la lecture de l’export rapproche', async () => {
  const strict = noeud('1:3', 'Strict', 'FRAME', [], false);
  const regle = noeud('1:1', 'Rule', 'INSTANCE', [noeud('1:2', 'modifiable', 'FRAME'), strict, noeud('1:4', 'OR', 'FRAME')]);
  const index = new Map(tous(regle).concat(regle).map((n) => [n.id, n]));
  (globalThis as Record<string, unknown>).figma = { getNodeByIdAsync: async (id: string) => index.get(id) ?? null };
  const { remplirLeChoixIcone } = await import('../src/composant/template/ecriture');
  await remplirLeChoixIcone(regle as never, 'icone', 'strict');
  assert.equal(strict.visible, true);
});
