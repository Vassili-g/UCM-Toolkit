// Met le clone de l'audit au niveau de `main`, réinstalle et reconstruit le kit si besoin. L'appelant garantit qu'aucune session ne le lit.
import { exec, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const executer = promisify(execFile);
const dansLeShell = promisify(exec);
const existe = c => access(c).then(() => true, () => false);
const git = async (clone, ...args) => (await executer('git', ['-C', clone, ...args], { maxBuffer: 32 * 1024 * 1024 })).stdout.trim();
const npm = (clone, commande) => dansLeShell(`npm ${commande}`, { cwd: clone, maxBuffer: 32 * 1024 * 1024, windowsHide: true });

/** Vrai quand `main` du dépôt a des commits que le clone n'a pas, sans toucher aux fichiers du clone. */
export async function mainAAvance(clone) {
  const { stdout } = await executer('git', ['-C', clone, 'ls-remote', 'origin', 'refs/heads/main']);
  const distant = stdout.split(/\s/)[0];
  return Boolean(distant) && distant !== await git(clone, 'rev-parse', 'HEAD');
}

/**
 * Rend le commit lu. `clone-pret.txt` porte le dernier commit installé et construit : une préparation coupée se refait au tour suivant.
 * Un historique réécrit refuse l'avance rapide. Le clone est alors recalé, seulement s'il est propre et sans commit à lui.
 */
export async function actualiserClone({ clone, dossier, lancerNpm = npm }) {
  const ancien = await git(clone, 'rev-parse', 'origin/main').catch(() => null);
  await git(clone, 'fetch', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  try { await git(clone, 'merge', '--ff-only', 'origin/main'); }
  catch (e) {
    const propre = !(await git(clone, 'status', '--porcelain', '--untracked-files=no'));
    if (!propre || await git(clone, 'rev-parse', 'HEAD') !== ancien) throw new Error(`avance rapide refusée, et le clone porte un travail à lui : ${e.message.split('\n')[0]}`);
    await git(clone, 'reset', '--hard', 'origin/main');
  }
  const commit = await git(clone, 'rev-parse', 'HEAD');
  const marque = join(dossier, 'clone-pret.txt');
  const pret = (await readFile(marque, 'utf8').catch(() => '')).trim();
  if (pret === commit) return { commit, change: false };
  const touches = pret ? await git(clone, 'diff', '--name-only', pret, commit).then(s => s.split('\n'), () => null) : null;
  const touche = motif => !touches || touches.some(f => motif.test(f));
  const installer = await existe(join(clone, 'package-lock.json')) && touche(/^package-lock\.json$/);
  if (installer) await lancerNpm(clone, 'ci');
  if (await existe(join(clone, 'packages', 'kit', 'package.json')) && (installer || touche(/^packages\/kit\//))) await lancerNpm(clone, 'run build -w @ucm-kit/core');
  await mkdir(dossier, { recursive: true });
  await writeFile(marque, `${commit}\n`);
  return { commit, change: true };
}
