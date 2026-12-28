/**
 * `npm test` lance les fichiers de test en parallèle, et trois d'entre eux chargent la galerie de Palettes. Chaque processus compile ses
 * modules dans des fichiers à son numéro : plusieurs chargements simultanés réussissent tous, sans laisser de fichier dans `dist/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const paquet = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Charge un module de la galerie dans un processus Node, et rend son erreur ou une chaîne vide. */
function charger(module: string, attendu: string): Promise<{ pid: number | undefined; erreur: string }> {
  const script = `const v = require(${JSON.stringify(path.join(paquet, 'galerie', module))})[${JSON.stringify(attendu)}]; if (!Array.isArray(v) || v.length === 0) { console.error('export vide'); process.exit(2); }`;
  return new Promise((resoudre) => {
    const enfant = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'ignore', 'pipe'], cwd: paquet });
    let erreur = '';
    enfant.stderr.on('data', (morceau) => { erreur += String(morceau); });
    enfant.on('close', (code) => resoudre({ pid: enfant.pid, erreur: code === 0 ? '' : erreur || `code ${code}` }));
  });
}

test('quatre processus qui chargent la galerie en même temps réussissent tous', { timeout: 300_000 }, async () => {
  for (let manche = 0; manche < 6; manche += 1) {
    const resultats = await Promise.all([charger('etats.cjs', 'ETATS'), charger('etats.cjs', 'ETATS'), charger('build-galerie.cjs', 'GALERIES'), charger('build-galerie.cjs', 'GALERIES')]);
    assert.deepEqual(resultats.map(({ erreur }) => erreur), ['', '', '', '']);
    const restes = readdirSync(path.join(paquet, 'dist')).filter((nom) => resultats.some(({ pid }) => nom.includes(`.${pid}.`)));
    assert.deepEqual(restes, []);
  }
});
