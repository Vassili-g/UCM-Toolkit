// Registre des passes : une ligne par passe complète, empreinte des fichiers lus, fichiers changés depuis.
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ETAT } from './chemins.mjs';
const executer = promisify(execFile);
export async function lirePasses({ dossier = ETAT } = {}) {
  try { return (await readFile(join(dossier, 'registre.jsonl'), 'utf8')).split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
// L'appelant tient le verrou quand il modifie plusieurs fichiers d'état.
export async function ajouterPasse(passe, { dossier = ETAT } = {}) {
  await mkdir(dossier, { recursive: true });
  await appendFile(join(dossier, 'registre.jsonl'), `${JSON.stringify(passe)}\n`);
}
export async function empreintes(clone, chemins) {
  return Object.fromEntries(await Promise.all(chemins.map(async chemin => {
    try { return [chemin, createHash('sha1').update(await readFile(join(clone, chemin))).digest('hex')]; }
    catch (e) { if (e.code === 'ENOENT') return [chemin, null]; throw e; }
  })));
}
// Une passe partielle transmet ses fichiers lus à la suivante de la même unité et de la même lentille, tant qu'ils n'ont pas changé.
export function dejaLus(passes, unite, lentille, empreintesActuelles) {
  const derniere = passes.filter(p => p.unite === unite && p.lentille === lentille).at(-1);
  if (derniere?.statut !== 'partiel') return [];
  return (derniere.lus ?? []).filter(c => empreintesActuelles[c] != null && empreintesActuelles[c] === derniere.empreintes[c]);
}
export function etatUnite(unite, passes, empreintesActuelles) {
  const completes = passes.filter(p => p.unite === unite.id && p.statut === 'complet').sort((a, b) => String(a.fin).localeCompare(String(b.fin)));
  const resultat = { etat: 'jamais', passes: completes.length, lentillesFaites: [...new Set(completes.map(p => p.lentille))] };
  if (!completes.length) return resultat;
  const derniere = completes.at(-1);
  resultat.derniere = derniere.fin;
  resultat.etat = unite.fichiers.some(c => empreintesActuelles[c] == null || empreintesActuelles[c] !== derniere.empreintes[c]) ? 'perimee' : 'lue';
  return resultat;
}
export async function commitsRecents(clone, chemins, jours = 90) {
  if (!chemins.length) return 0;
  const { stdout } = await executer('git', ['-C', clone, 'log', `--since=${jours}.days`, '--format=%H', '--', ...chemins], { maxBuffer: 32 * 1024 * 1024 });
  let nombre = 0;
  for (const hash of new Set(stdout.split(/\r?\n/).filter(Boolean))) {
    const { stdout: fichiers } = await executer('git', ['-C', clone, 'diff-tree', '--root', '--no-commit-id', '--name-only', '-r', '-m', '-z', hash], { maxBuffer: 32 * 1024 * 1024 });
    if (new Set(fichiers.split('\0').filter(Boolean)).size <= 200) nombre++;
  }
  return nombre;
}

// Un seul `git log` pour toute la carte : un appel par unité et par commit prendrait des minutes.
export async function chaudsParUnite(clone, carte, jours = 90) {
  const { stdout } = await executer('git', ['-C', clone, 'log', `--since=${jours}.days`, '--name-only', '--format=@@%H'], { maxBuffer: 64 * 1024 * 1024 });
  const commits = [];
  for (const bloc of stdout.split('@@').slice(1)) {
    const fichiers = bloc.split(/\r?\n/).slice(1).filter(Boolean);
    if (fichiers.length <= 200) commits.push(new Set(fichiers));
  }
  return Object.fromEntries(carte.unites.map(u => [u.id, commits.filter(c => u.fichiers.some(f => c.has(f))).length]));
}
