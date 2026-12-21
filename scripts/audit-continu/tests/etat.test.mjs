import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile, utimes, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
async function temporaire(t) { const d = await mkdtemp(join(tmpdir(), 'audit-')); t.after(() => rm(d, { recursive: true, force: true })); return d; }
test('ecrireJsonAtomique ne laisse aucun fichier temporaire', async t => {
  const { ecrireJsonAtomique, lireJson } = await import('../lib/etat.mjs'); const d = await temporaire(t);
  await ecrireJsonAtomique(join(d, 'etat.json'), { n: 1 });
  assert.deepEqual(await lireJson(join(d, 'etat.json')), { n: 1 });
  assert.deepEqual(await readdir(d), ['etat.json']);
  assert.equal(await lireJson(join(d, 'absent'), null), null);
});
test('avecVerrou sérialise deux incréments concurrents', async t => {
  const { avecVerrou, lireJson, ecrireJsonAtomique } = await import('../lib/etat.mjs'); const dossier = await temporaire(t); const f = join(dossier, 'n.json');
  const incrementer = () => avecVerrou(async () => { const n = await lireJson(f, 0); await new Promise(r => setTimeout(r, 80)); await ecrireJsonAtomique(f, n + 1); }, { dossier });
  await Promise.all([incrementer(), incrementer()]); assert.equal(await lireJson(f), 2);
});
test('avecVerrou casse un verrou de plus de 60 secondes', async t => {
  const { avecVerrou } = await import('../lib/etat.mjs'); const dossier = await temporaire(t); const f = join(dossier, 'verrou-etat');
  await writeFile(f, 'ancien'); const date = new Date(Date.now() - 61_000); await utimes(f, date, date);
  assert.equal(await avecVerrou(() => 42, { dossier }), 42);
});
test('journal écrit une date ISO et le niveau', async t => {
  const { journal } = await import('../lib/etat.mjs'); const dossier = await temporaire(t);
  await journal('INFO', 'essai', { dossier }); assert.match(await readFile(join(dossier, 'JOURNAL.txt'), 'utf8'), /^\d{4}-.*Z \| INFO \| essai\n$/);
});

test('lireJson accepte une marque d’ordre d’octets', async t => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises'); const { tmpdir } = await import('node:os'); const { join } = await import('node:path');
  const d = await mkdtemp(join(tmpdir(), 'bom-')); t.after(() => rm(d, { recursive: true, force: true }));
  await writeFile(join(d, 'a.json'), '\uFEFF{"a":1}');
  const { lireJson } = await import('../lib/etat.mjs');
  assert.deepEqual(await lireJson(join(d, 'a.json')), { a: 1 });
});
