// Périmètre de l'audit, inventaire de ses fichiers suivis, et rattachement d'un fichier nouveau à une unité de la carte.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const executer = promisify(execFile);
// Tout le code suivi des paquets, des scripts et des pages générées. Les tests servent de preuve à leur unité, et docs/notes garde des maquettes datées. Le hub est abandonné.
export const dansLePerimetre = c => /^(?:packages\/(?!hub\/)[^/]+\/|scripts\/|docs\/inventaire\/|docs\/marque\/).*\.(?:ts|tsx|mjs|cjs|js)$/.test(c) && !/(?:^|\/)tests\//.test(c);
// Un fichier généré ou fait seulement de réexports n'a rien à auditer : les agents ne le lisent pas en entier, et sa passe restait partielle.
export function sansLogique(contenu) {
  if (/^\s*(?:\/\*+[\s*]*|\/\/\s*)Fichier généré par/.test(contenu)) return true;
  const code = contenu.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').trim();
  return code !== '' && code.replace(/export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+['"][^'"]+['"]\s*;?[ \t]*(?:\/\/.*)?/g, '').trim() === '';
}
export async function inventaire(clone) {
  const { stdout } = await executer('git', ['-C', clone, 'ls-files', '-z'], { maxBuffer: 32 * 1024 * 1024 });
  const fichiers = await Promise.all(stdout.split('\0').filter(dansLePerimetre).map(async chemin => {
    const contenu = await readFile(join(clone, chemin), 'utf8');
    return sansLogique(contenu) ? null : { chemin, lignes: contenu === '' ? 0 : contenu.split('\n').length - Number(contenu.endsWith('\n')) };
  }));
  return fichiers.filter(Boolean);
}
export function verifierCouverture(carte, inventaire) {
  const declares = new Set(carte.unites.flatMap(u => u.fichiers));
  const presents = new Set(inventaire.map(f => f.chemin));
  return { orphelins: [...presents].filter(c => !declares.has(c)), absents: [...declares].filter(c => !presents.has(c)) };
}

const dossierDe = c => c.slice(0, c.lastIndexOf('/') + 1);
const racineDe = c => c.split('/').slice(0, /^(?:packages|docs)\//.test(c) ? 2 : 1).join('/') + '/';
const mots = c => new Set(c.slice(c.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(m => m.length >= 5));
/**
 * L'unité d'un fichier qu'aucun motif ne prend : dans le dossier le plus proche qui a une unité, celle dont les noms partagent le plus de mots,
 * puis celle qui y a le plus de fichiers, puis le niveau le plus critique. `null` quand le paquet n'a aucune unité.
 */
export function uniteDuNouveau(chemin, unites) {
  const racine = racineDe(chemin), siens = mots(chemin);
  for (let d = dossierDe(chemin); d.startsWith(racine); d = dossierDe(d.slice(0, -1))) {
    const candidates = unites.map(u => {
      const voisins = u.fichiers.filter(f => f.startsWith(d));
      return { u, voisins: voisins.length, communs: voisins.reduce((n, f) => n + [...mots(f)].filter(m => siens.has(m)).length, 0) };
    }).filter(c => c.voisins);
    if (candidates.length) return candidates.sort((a, b) => b.communs - a.communs || b.voisins - a.voisins || a.u.niveau - b.u.niveau || a.u.id.localeCompare(b.u.id))[0].u.id;
  }
  return null;
}
export const uniteDuPaquetNouveau = chemin => {
  const racine = racineDe(chemin).slice(0, -1);
  return { id: `nouveau-${racine.split('/').at(-1)}`, niveau: 2, promesse: `Le code de ${racine} fait ce que ses en-têtes et son guide annoncent.`, references: [`${racine}/AGENTS.md`] };
};
