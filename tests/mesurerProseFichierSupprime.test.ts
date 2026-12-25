/**
 * Un fichier suivi par Git puis supprimé du disque, sans
 * commit, ne doit pas faire planter `scripts/mesurer-prose.mjs`.
 * Le script calcule sa racine depuis son emplacement : le test le copie, avec
 * `controle-style.mjs` qu'il importe, dans un dépôt Git temporaire, comme
 * tests/hooksDesAgents.test.mjs le fait pour les hooks. Le vrai dépôt n'est pas touché.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('un fichier suivi puis supprimé sans commit ne fait pas planter la mesure', t => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ucm-prose-'));
  t.after(() => fs.rmSync(dossier, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dossier, 'scripts'));
  for (const script of ['mesurer-prose.mjs', 'controle-style.mjs']) fs.copyFileSync(path.join(RACINE, 'scripts', script), path.join(dossier, 'scripts', script));
  fs.writeFileSync(path.join(dossier, 'garde.md'), '# Titre\n\nUne phrase.\n');
  fs.writeFileSync(path.join(dossier, 'fantome.md'), '# Fantôme\n');
  const git = (...args: string[]) => execFileSync('git', ['-C', dossier, ...args], { stdio: 'pipe' });
  git('init', '-q');
  // Indexer sans commit suffit : `git ls-files` lit l'index.
  git('update-index', '--add', 'garde.md', 'fantome.md', 'scripts/mesurer-prose.mjs', 'scripts/controle-style.mjs');
  fs.rmSync(path.join(dossier, 'fantome.md'));
  assert.match(git('ls-files').toString(), /fantome\.md/, 'Git liste encore le fichier supprimé');

  const r = spawnSync(process.execPath, [path.join(dossier, 'scripts', 'mesurer-prose.mjs')], { cwd: dossier, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const releve = JSON.parse(r.stdout);
  assert.equal(releve.markdown.fichiers, 1);
});
