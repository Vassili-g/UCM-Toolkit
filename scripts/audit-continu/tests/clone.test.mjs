import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { actualiserClone, mainAAvance } from '../lib/clone.mjs';

async function monde(t) {
  const racine = await mkdtemp(join(tmpdir(), 'audit-clone-'));
  t.after(() => rm(racine, { recursive: true, force: true }));
  const depot = join(racine, 'depot'), clone = join(racine, 'clone'), dossier = join(racine, 'etat');
  const git = (ou, ...a) => execFileSync('git', ['-C', ou, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe', encoding: 'utf8' }).trim();
  const commettre = async (ou, chemin, contenu, ...options) => {
    await mkdir(dirname(join(ou, chemin)), { recursive: true }); await writeFile(join(ou, chemin), contenu);
    git(ou, 'add', '.'); git(ou, 'commit', '-q', '-m', chemin, ...options);
  };
  await mkdir(depot); git(depot, 'init', '-q', '-b', 'main');
  await writeFile(join(depot, 'package-lock.json'), '{}');
  await commettre(depot, 'packages/kit/package.json', '{}');
  execFileSync('git', ['clone', '-q', depot, clone], { stdio: 'pipe' });
  const npm = [];
  const suivre = (lancerNpm = async (_, c) => { npm.push(c); }) => actualiserClone({ clone, dossier, lancerNpm });
  return { depot, clone, dossier, git, commettre, npm, suivre, tete: ou => git(ou, 'rev-parse', 'HEAD') };
}
const BUILD = 'run build -w @ucm-kit/core';

test('le clone rejoint main et refait seulement ce qui a changé', async t => {
  const w = await monde(t);
  assert.equal((await w.suivre()).change, true);
  assert.deepEqual(w.npm.splice(0), ['ci', BUILD]);
  assert.equal((await w.suivre()).change, false);
  await w.commettre(w.depot, 'scripts/a.mjs', 'a');
  assert.equal(await mainAAvance(w.clone), true);
  await w.suivre();
  assert.equal(await mainAAvance(w.clone), false);
  assert.deepEqual(w.npm, []);
  await w.commettre(w.depot, 'packages/kit/src/a.ts', 'a');
  await w.suivre();
  assert.deepEqual(w.npm, [BUILD]);
  assert.equal(w.tete(w.clone), w.tete(w.depot));
});
test('un historique réécrit recale un clone sans travail à lui', async t => {
  const w = await monde(t);
  await w.commettre(w.depot, 'a.txt', '1'); await w.suivre();
  await w.commettre(w.depot, 'a.txt', '2', '--amend');
  await w.suivre();
  assert.equal(w.tete(w.clone), w.tete(w.depot));
});
test('un historique réécrit laisse intact un clone qui porte un commit ou une modification', async t => {
  const w = await monde(t);
  await w.commettre(w.depot, 'a.txt', '1'); await w.suivre();
  await writeFile(join(w.clone, 'a.txt'), 'modifié');
  await w.commettre(w.depot, 'a.txt', '2', '--amend');
  await assert.rejects(w.suivre(), /travail à lui/);
  assert.equal(await readFile(join(w.clone, 'a.txt'), 'utf8'), 'modifié');
  const v = await monde(t);
  await v.commettre(v.depot, 'a.txt', '1'); await v.suivre();
  await v.commettre(v.clone, 'b.txt', 'b');
  const sien = v.tete(v.clone);
  await v.commettre(v.depot, 'a.txt', '2', '--amend');
  await assert.rejects(v.suivre(), /travail à lui/);
  assert.equal(v.tete(v.clone), sien);
});
test('une préparation coupée se refait', async t => {
  const w = await monde(t);
  await assert.rejects(w.suivre(async () => { throw new Error('réseau'); }));
  await w.suivre();
  assert.deepEqual(w.npm, ['ci', BUILD]);
});
