/** Architect garde les témoins de couleur et signale le dégradé non transmis par C42. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserDocument } from './generateur/analyserDocument';
import { etatDeLaPeintureDInstance } from '@ucm-kit/core/controles';
import { document, TRACE } from '../../plugin-socle/tests/dessinDuTraceDeDependance';

async function constats(cas: 'libre' | 'masquee' | 'gradient' | 'liee' | 'image') {
  const doc = document(cas === 'image' ? 'gradient' : cas);
  if (cas === 'image') for (const n of doc.noeuds) for (const p of n.props.fills ?? []) if (p.type === 'GRADIENT_LINEAR') { for (const cle of ['gradientTransform', 'gradientStops']) delete p[cle]; Object.assign(p, { type: 'IMAGE', scaleMode: 'FILL', imageHash: 'abc' }); }
  doc.selection = ['cellule-0'];
  const r: any = await analyserDocument(doc, { hotes: true });
  assert.equal(r.statut, 'complete');
  return r.constats.filter((c: any) => (['C87', 'C88', 'C92'].includes(c.code) && c.id.includes(TRACE))
    || (c.code === 'C42' && /dégradé|gradient|image/i.test(`${c.faits.titre ?? ''} ${c.faits.impact ?? ''} ${c.faits.manque ?? ''}`)));
}

test('témoin : le tracé lié reçoit C92 seul, le tracé repeint en dur reçoit C88 seul', async () => {
  assert.deepEqual((await constats('liee')).map((c: any) => c.code), ['C92']);
  assert.deepEqual((await constats('libre')).map((c: any) => c.code), ['C88']);
});

test('témoin : une peinture masquée ne demande aucune liaison', async () => {
  assert.deepEqual(await constats('masquee'), []);
});

test('une peinture visible remplacée par un dégradé ne disparaît pas de l’analyse', async () => {
  const p: any = { peinture: { champ: 'fills', indice: 0, type: 'GRADIENT_LINEAR', visible: true, opacite: 1 }, liaison: null };
  assert.equal(etatDeLaPeintureDInstance(p, null), 'inconnue');
  const c = await constats('gradient');
  assert.ok(c.length > 0);
  assert.ok(c.every((constat: any) => constat.code === 'C42'));
});


test("une image posée sur le tracé d'une dépendance reçoit C42, comme un dégradé", async () => {
  const c = await constats('image');
  assert.ok(c.length > 0, "l'image disparaît sans constat");
  assert.ok(c.every((constat: any) => constat.code === 'C42'));
});
