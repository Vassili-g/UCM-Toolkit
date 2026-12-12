/** Le menu et les sources du produit restent indépendants du banc de vitesse retiré. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

test('le manifeste ne déclare aucune commande du banc de vitesse', () => {
  const manifeste = JSON.parse(readFileSync(join(__dirname, '../manifest.json'), 'utf8'));
  assert.doesNotMatch(JSON.stringify(manifeste.menu ?? []), /banc|vitesse|p48/i);
  assert.equal(manifeste.main, 'dist/code.js');
});

test('aucune source du produit importe banc/', () => {
  const dossier = join(__dirname, '../src');
  for (const fichier of readdirSync(dossier, { recursive: true })) {
    if (typeof fichier !== 'string' || !/\.[cm]?[jt]sx?$/.test(fichier)) continue;
    const source = readFileSync(join(dossier, fichier), 'utf8');
    assert.doesNotMatch(source, /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"][^'"]*\bbanc\//, fichier);
  }
});
