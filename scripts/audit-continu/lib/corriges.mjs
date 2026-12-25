// Rejoue la preuve de chaque constat confirmé sur le dépôt de travail : une preuve qui échouait et qui passe désigne un défaut corrigé.
// Le constat prend alors le statut `corrige`, et l'audit ne le compte plus parmi les défauts ouverts.
import { access, readdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { DEPOT, ETAT } from './chemins.mjs';
import { avecVerrou, ecrireJsonAtomique, lireJson } from './etat.mjs';

const EN_PARALLELE = 3;
const DUREE_MAX_MS = 180_000;
// Node charge deux fois un module quand la lettre du lecteur change de casse : des tests échouent alors à tort.
const RACINE = DEPOT.replace(/^[a-z]:/, lettre => lettre.toUpperCase());

/** Vrai quand au moins un test a tourné et que tous passent. */
export const toutPasse = (code, sortie) => code === 0 && Number(/^# pass (\d+)/m.exec(sortie)?.[1] ?? 0) > 0;

export const jouerLaPreuve = chemin => new Promise(rendre => {
  execFile(process.execPath, [join(RACINE, 'node_modules', 'tsx', 'dist', 'cli.mjs'), '--test', '--test-reporter=tap', chemin],
    { cwd: RACINE, timeout: DUREE_MAX_MS, maxBuffer: 32 * 1024 * 1024 }, (erreur, sortie) => rendre(toutPasse(erreur ? 1 : 0, sortie)));
});

/** Rend `{ corriges, ouverts, sansPreuve }`. Une preuve de performance dépend de la charge de la machine : son constat se clôt à la main. */
export async function relireLesConfirmes({ dossier = ETAT, jouer = jouerLaPreuve, commit = '', maintenant = () => new Date().toISOString() } = {}) {
  const racine = dossier.replace(/^[a-z]:/, lettre => lettre.toUpperCase());
  const fichiers = (await readdir(join(racine, 'constats'))).filter(f => f.endsWith('.json')).sort();
  const file = [];
  const bilan = { corriges: [], ouverts: [], sansPreuve: [] };
  for (const f of fichiers) {
    const c = await lireJson(join(racine, 'constats', f), {});
    if (!['confirme', 'confirme-sans-test'].includes(c.statut)) continue;
    const preuve = join(racine, 'preuves', `${c.id}.test.ts`);
    const jouable = c.categorie !== 'performance' && await access(preuve).then(() => true, () => false);
    if (jouable) file.push({ id: c.id, fichier: join(racine, 'constats', f), preuve });
    else bilan.sansPreuve.push(c.id);
  }
  const travailler = async () => {
    for (let t = file.shift(); t; t = file.shift()) {
      if (!await jouer(t.preuve)) { bilan.ouverts.push(t.id); continue; }
      await clore(t.fichier, { dossier: racine, commit, date: maintenant() });
      bilan.corriges.push(t.id);
    }
  };
  await Promise.all(Array.from({ length: EN_PARALLELE }, travailler));
  for (const liste of Object.values(bilan)) liste.sort();
  return bilan;
}

/** Clôt un constat : `corrige` garde la date et le commit, les jugements restent. */
export async function clore(fichier, { dossier = ETAT, commit = '', date = new Date().toISOString() } = {}) {
  await avecVerrou(async () => {
    const c = await lireJson(fichier);
    if (!c) throw new Error(`Constat introuvable : ${fichier}`);
    await ecrireJsonAtomique(fichier, { ...c, statut: 'corrige', corrige: { date, commit } });
  }, { dossier });
}
