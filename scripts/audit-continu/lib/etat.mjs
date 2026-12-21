// Lecture des fichiers d'état, écriture atomique, journal et verrou partagé entre les deux moteurs.
import { readFile, writeFile, mkdir, rename, rm, open, stat, appendFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { ETAT } from './chemins.mjs';
let numero = 0;
export async function lireJson(chemin, defaut) {
  // Codex écrit souvent par PowerShell, qui ajoute une marque d'ordre d'octets en tête.
  try { return JSON.parse((await readFile(chemin, 'utf8')).replace(/^\uFEFF/, '')); }
  catch (erreur) { if (erreur.code === 'ENOENT') return defaut; throw erreur; }
}
export async function ecrireJsonAtomique(chemin, valeur) {
  await mkdir(dirname(chemin), { recursive: true });
  const temporaire = `${chemin}.tmp-${process.pid}-${++numero}`;
  try { await writeFile(temporaire, `${JSON.stringify(valeur, null, 2)}\n`, { flag: 'wx' }); await rename(temporaire, chemin); }
  finally { await rm(temporaire, { force: true }); }
}
export async function journal(niveau, message, { dossier = ETAT } = {}) {
  await mkdir(dossier, { recursive: true });
  await appendFile(join(dossier, 'JOURNAL.txt'), `${new Date().toISOString()} | ${niveau} | ${message.replace(/[\r\n]+/g, ' ')}\n`);
}
export async function avecVerrou(fn, { dossier = ETAT } = {}) {
  await mkdir(dossier, { recursive: true });
  const chemin = join(dossier, 'verrou-etat');
  const jeton = `${process.pid}-${Date.now()}-${++numero}`;
  for (;;) {
    let fichier;
    try { fichier = await open(chemin, 'wx'); }
    catch (erreur) {
      if (erreur.code !== 'EEXIST') throw erreur;
      try { if (Date.now() - (await stat(chemin)).mtimeMs > 60_000) await rm(chemin, { force: true }); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
      await setTimeout(50); continue;
    }
    try { await fichier.writeFile(jeton); } finally { await fichier.close(); }
    break;
  }
  try { return await fn(); }
  finally {
    try { if (await readFile(chemin, 'utf8') === jeton) await rm(chemin, { force: true }); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}
