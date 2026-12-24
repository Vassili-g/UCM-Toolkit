import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';

async function depotDEssai(t, fichiers) {
  const depot = await mkdtemp(join(tmpdir(), 'audit-carte-'));
  t.after(() => rm(depot, { recursive: true, force: true }));
  for (const [chemin, contenu] of Object.entries(fichiers)) { await mkdir(dirname(join(depot, chemin)), { recursive: true }); await writeFile(join(depot, chemin), contenu); }
  const git = (...a) => execFileSync('git', ['-C', depot, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' });
  git('init', '-q'); git('add', '.'); git('commit', '-q', '-m', 'init');
  return depot;
}
test('verifierCouverture détecte un orphelin et un absent', async () => {
  const { verifierCouverture } = await import('../lib/carte.mjs');
  assert.deepEqual(verifierCouverture({ unites: [{ fichiers: ['a', 'absent'] }] }, [{ chemin: 'a' }, { chemin: 'orphelin' }]), { orphelins: ['orphelin'], absents: ['absent'] });
});

test('uniteDuNouveau : mots communs, puis nombre de voisins, puis dossier parent', async () => {
  const { uniteDuNouveau } = await import('../lib/carte.mjs');
  const u = (id, niveau, ...fichiers) => ({ id, niveau, fichiers });
  const unites = [u('alias', 2, 'packages/k/src/c/remplacantDAlias.ts'), u('noms', 2, 'packages/k/src/c/nommage.ts', 'packages/k/src/c/oublis.ts'), u('autre', 1, 'packages/z/src/a.ts')];
  assert.equal(uniteDuNouveau('packages/k/src/c/remplacantDeStyle.ts', unites), 'alias');
  assert.equal(uniteDuNouveau('packages/k/src/c/divers.ts', unites), 'noms');
  assert.equal(uniteDuNouveau('packages/k/src/neuf/divers.ts', unites), 'noms');
  assert.equal(uniteDuNouveau('packages/neuf/src/a.ts', unites), null);
});
test('construireCarte : chaque fichier du périmètre a une seule unité, même nouveau', async t => {
  const { construireCarte } = await import('../carte-definition.mjs');
  const depot = await depotDEssai(t, { 'packages/k/src/a.ts': 'a', 'packages/k/src/neuf.ts': 'n', 'packages/k/tests/a.test.ts': 't', 'packages/neuf/src/x.ts': 'x', 'docs/notes/m.js': 'm' });
  const definition = [{ id: 'k', niveau: 1, promesse: 'p', fichiers: ['packages/k/src/a', 'packages/k/src/parti'], references: [] }, { id: 'vide', niveau: 3, promesse: 'p', fichiers: ['scripts/'], references: [] }];
  const { carte, rattaches, motifsVides } = construireCarte(depot, definition);
  assert.deepEqual(carte.unites.map(u => [u.id, u.fichiers]), [['k', ['packages/k/src/a.ts', 'packages/k/src/neuf.ts']], ['nouveau-neuf', ['packages/neuf/src/x.ts']]]);
  assert.deepEqual(rattaches.map(r => r.unite), ['k', 'nouveau-neuf']);
  assert.deepEqual(motifsVides, ['k : packages/k/src/parti', 'vide : scripts/']);
});
test('la carte réelle couvre chaque fichier suivi du dépôt', async () => {
  const { construireCarte } = await import('../carte-definition.mjs');
  const { inventaire, verifierCouverture } = await import('../lib/carte.mjs');
  const { DEPOT } = await import('../lib/chemins.mjs');
  const { carte } = construireCarte(DEPOT);
  assert.deepEqual(verifierCouverture(carte, await inventaire(DEPOT)), { orphelins: [], absents: [] });
});
test('sansLogique : fichier généré et réexport seulement', async () => {
  const { sansLogique } = await import('../lib/carte.mjs');
  assert.equal(sansLogique('/**\n * Fichier généré par `x.ts` : ne pas modifier.\n */\nexport const A = 1;\n'), true);
  assert.equal(sansLogique("/** Porte. */\nexport * from './a.js';\nexport type { B,\n  C } from './b.js'; // note\n"), true);
  assert.equal(sansLogique("export * from './a.js';\nexport const x = 1;\n"), false);
  assert.equal(sansLogique("const entete = 'Fichier généré par y';\n"), false);
  assert.equal(sansLogique(''), false);
});
