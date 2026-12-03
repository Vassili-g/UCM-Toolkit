/** Une occurrence de pièce ne publie que ce qu'elle change, jusque dans les instances imbriquées du maître. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { idDeCopie } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

test('un tracé d’une instance imbriquée que l’occurrence ne change pas ne donne aucune perte à l’occurrence', async () => {
  const doc = dessinerLaboratoire('glyphe-sans-regles');
  assert.ok(doc.noeuds.some(n => n.id === idDeCopie('pose', idDeCopie('glyphe-0', 'trace-0'))), 'une copie du tracé vit sous l’occurrence');
  const { contrat } = await analyserLeDessin(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'vectorPaths');
  assert.ok(pertes.length > 0, 'la pièce nomme la perte de son tracé');
  assert.deepEqual(pertes.filter((d: any) => /\.pieces\[\d+\]$/.test(d.contractPath ?? '')).map((d: any) => d.contractPath), []);
});

test('la perte des tracés d’un VECTOR nomme vector paths, jamais le texte sur un tracé', async () => {
  const { contrat } = await analyserLeDessin(dessinerLaboratoire('glyphe-sans-regles'));
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'vectorPaths');
  assert.ok(pertes.length > 0);
  for (const perte of pertes) {
    assert.match(perte.message, /^vector paths /);
    assert.doesNotMatch(perte.message, /text on path/);
  }
});
