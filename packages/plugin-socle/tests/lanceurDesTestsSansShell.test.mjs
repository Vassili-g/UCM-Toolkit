// Le lanceur des plugins passe par Node, sans shell : cmd.exe coupait la ligne des 250 fichiers d'Architect (8 191 caractères).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { commandeDesTests } = require('../build/run-tests.cjs');
const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('les fichiers de test passent à Node sans shell, quelle que soit leur longueur cumulée', () => {
  const fichiers = Array.from({ length: 400 }, (_, i) => `tests/unFichierDeTestAuNomAssezLong${i}.test.ts`);
  const { commande, args } = commandeDesTests(racine, fichiers);
  assert.equal(commande, process.execPath);
  assert.ok(existsSync(args[0]), `binaire de tsx introuvable : ${args[0]}`);
  assert.deepEqual(args.slice(1), ['--test', ...fichiers]);
  assert.ok(fichiers.join(' ').length > 8191);
});
