/**
 * `galerie/etats.cjs` d'Exporter compile ses seize modules dans des fichiers
 * `dist/galerie-<nom>.cjs` communs à tous les processus. `npm test` lance les fichiers de test en parallèle,
 * et quatre d'entre eux chargent `etats.cjs`. Le comportement attendu : plusieurs processus qui chargent
 * `etats.cjs` en même temps réussissent tous, comme un processus seul.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const etats = path.resolve(ici, '../galerie/etats.cjs');

/** Un processus Node qui charge `etats.cjs` comme le font les tests du paquet, et dit s'il a reçu les états. */
function chargerDansUnProcessus(): Promise<{ code: number | null; erreur: string }> {
  const script = `const { ETATS } = require(${JSON.stringify(etats)}); if (!Array.isArray(ETATS) || ETATS.length === 0) { console.error('ETATS vide'); process.exit(2); }`;
  return new Promise((resoudre) => {
    const enfant = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'ignore', 'pipe'] });
    let erreur = '';
    enfant.stderr.on('data', (morceau) => { erreur += String(morceau); });
    enfant.on('close', (code) => resoudre({ code, erreur }));
  });
}

test('quatre processus qui chargent etats.cjs en même temps réussissent tous', { timeout: 300_000 }, async () => {
  const echecs: string[] = [];
  const manches = 6;
  const processus = 4;
  for (let manche = 0; manche < manches; manche += 1) {
    const resultats = await Promise.all(Array.from({ length: processus }, () => chargerDansUnProcessus()));
    for (const { code, erreur } of resultats) {
      if (code !== 0) echecs.push(erreur.split('\n').find((ligne) => /Error|vide|not a function|undefined/.test(ligne)) ?? `code ${code}`);
    }
  }
  assert.deepEqual(echecs, [], `${echecs.length} chargements sur ${manches * processus} ont échoué : ${echecs.slice(0, 3).join(' | ')}`);
});
