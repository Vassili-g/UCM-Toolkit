import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const unite = { id: 'u', fichiers: ['a'] };
const passe = { unite: 'u', statut: 'complet', empreintes: { a: 'x' }, lentille: 'conformite', fin: '2026-01-01' };
for (const [nom, passes, actuelles, attendu] of [
  ['jamais sans passe', [], { a: 'x' }, { etat: 'jamais', passes: 0, lentillesFaites: [] }],
  ['perimee quand une empreinte diffère', [passe], { a: 'y' }, { etat: 'perimee', passes: 1, lentillesFaites: ['conformite'], derniere: passe.fin }],
  ['perimee quand une empreinte vaut null', [passe], { a: null }, { etat: 'perimee', passes: 1, lentillesFaites: ['conformite'], derniere: passe.fin }],
  ['lue avec deux passes complètes identiques', [passe, passe], { a: 'x' }, { etat: 'lue', passes: 2, lentillesFaites: ['conformite'], derniere: passe.fin }],
  ['partiel ne compte ni dans passes ni dans lentillesFaites', [{ ...passe, statut: 'partiel' }], { a: 'x' }, { etat: 'jamais', passes: 0, lentillesFaites: [] }],
]) test(`etatUnite ${nom}`, async () => { const { etatUnite } = await import('../lib/registre.mjs'); assert.deepEqual(etatUnite(unite, passes, actuelles), attendu); });
test('inventaire et commitsRecents lisent un dépôt Git temporaire avec deux commits', async t => {
  const { inventaire } = await import('../lib/carte.mjs'); const { commitsRecents, empreintes } = await import('../lib/registre.mjs');
  const d = await mkdtemp(join(tmpdir(), 'audit-git-')); t.after(() => rm(d, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', d, ...args], { stdio: 'pipe' });
  git('init'); await mkdir(join(d, 'packages/p/src'), { recursive: true }); await mkdir(join(d, 'scripts'));
  await writeFile(join(d, 'packages/p/src/a.ts'), 'a\nb\n'); await writeFile(join(d, 'scripts/a.mjs'), 'a'); await writeFile(join(d, 'scripts/a.md'), 'ignoré');
  git('add', '.'); git('-c', 'user.name=Audit', '-c', 'user.email=audit@example.test', 'commit', '-m', 'un');
  await writeFile(join(d, 'packages/p/src/a.ts'), 'c\n'); git('add', '.'); git('-c', 'user.name=Audit', '-c', 'user.email=audit@example.test', 'commit', '-m', 'deux');
  assert.deepEqual(await inventaire(d), [{ chemin: 'packages/p/src/a.ts', lignes: 1 }, { chemin: 'scripts/a.mjs', lignes: 1 }]);
  assert.equal(await commitsRecents(d, ['packages/p/src/a.ts', 'scripts/a.mjs']), 2);
  const { chaudsParUnite } = await import('../lib/registre.mjs');
  assert.deepEqual(await chaudsParUnite(d, { unites: [{ id: 'x', fichiers: ['packages/p/src/a.ts', 'scripts/a.mjs'] }, { id: 'vide', fichiers: ['absent.ts'] }] }), { x: 2, vide: 0 });
  assert.equal(await commitsRecents(d, []), 0);
  const e = await empreintes(d, ['packages/p/src/a.ts', 'absent']); assert.match(e['packages/p/src/a.ts'], /^[a-f0-9]{40}$/); assert.equal(e.absent, null);
});
test('ajouterPasse et lirePasses conservent les lignes JSON', async t => {
  const { ajouterPasse, lirePasses } = await import('../lib/registre.mjs'); const dossier = await mkdtemp(join(tmpdir(), 'audit-')); t.after(() => rm(dossier, { recursive: true, force: true }));
  assert.deepEqual(await lirePasses({ dossier }), []); await ajouterPasse(passe, { dossier }); await ajouterPasse(passe, { dossier }); assert.deepEqual(await lirePasses({ dossier }), [passe, passe]);
});
test('commitsRecents exclut les commits de plus de 200 fichiers', async t => {
  const { commitsRecents } = await import('../lib/registre.mjs');
  const d = await mkdtemp(join(tmpdir(), 'audit-masse-')); t.after(() => rm(d, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', d, ...args], { stdio: 'pipe' });
  git('init'); await mkdir(join(d, 'scripts'));
  await Promise.all(Array.from({ length: 201 }, (_, i) => writeFile(join(d, `scripts/${i}.js`), 'x')));
  git('add', '.'); git('-c', 'user.name=Audit', '-c', 'user.email=audit@example.test', 'commit', '-m', 'masse');
  assert.equal(await commitsRecents(d, ['scripts/0.js']), 0);
  await writeFile(join(d, 'scripts/0.js'), 'y'); git('add', '.'); git('-c', 'user.name=Audit', '-c', 'user.email=audit@example.test', 'commit', '-m', 'ciblé');
  assert.equal(await commitsRecents(d, ['scripts/0.js']), 1);
});
