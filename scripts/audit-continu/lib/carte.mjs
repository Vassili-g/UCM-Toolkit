// Inventaire des fichiers suivis du clone, et contrôle que chacun appartient à une seule unité de la carte.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const executer = promisify(execFile);
export async function inventaire(clone) {
  const { stdout } = await executer('git', ['-C', clone, 'ls-files', '-z'], { maxBuffer: 32 * 1024 * 1024 });
  const chemins = stdout.split('\0').filter(c => /^(?:packages\/[^/]+\/src\/|scripts\/).+\.(?:ts|tsx|mjs|cjs|js)$/.test(c));
  return Promise.all(chemins.map(async chemin => {
    const contenu = await readFile(join(clone, chemin), 'utf8');
    return { chemin, lignes: contenu === '' ? 0 : contenu.split('\n').length - Number(contenu.endsWith('\n')) };
  }));
}
export function verifierCouverture(carte, inventaire) {
  const declares = new Set(carte.unites.flatMap(u => u.fichiers));
  const presents = new Set(inventaire.map(f => f.chemin));
  return { orphelins: [...presents].filter(c => !declares.has(c)), absents: [...declares].filter(c => !presents.has(c)) };
}
