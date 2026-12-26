// Point d'entrée de l'audit continu, sans modèle : `jour` lance la journée jusqu'à la fin des tâches, l'heure d'arrêt réglée ou Ctrl+C.
// `corriges` rejoue les preuves des constats confirmés et clôt ceux qui passent ; suivi d'identifiants, il clôt ces constats sans rejouer.
// `etat` affiche la couverture de chaque unité, `carte` compare la carte aux fichiers suivis du clone, `rapport` réécrit la page.
import { readFile, writeFile, rm } from 'node:fs/promises';
import { rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { CLONE, DEPOT, ETAT } from './lib/chemins.mjs';
import { inventaire, verifierCouverture } from './lib/carte.mjs';
import { chargerEtat, calculerEtats, empreintesDeLaCarte, ecrireRapport, creerBoucle } from './lib/boucle.mjs';

const moteurs = () => import('./lib/moteurs.mjs');
const vit = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

async function quotas() {
  try {
    const q = await (await moteurs()).lireQuotas();
    const ligne = (nom, m) => `${nom} : ${m.utilisable ? 'utilisable' : `indisponible (${m.raison ?? '?'})`}${m.remises !== undefined ? `, ${m.remises} remise(s)` : ''}`;
    return [ligne('Claude', q.claude), ligne('Codex', q.codex)];
  } catch (e) { return [`Quotas illisibles : ${e.message}`]; }
}

async function etat() {
  const { carte, passes, constats } = await chargerEtat(ETAT);
  const etats = calculerEtats(carte, passes, await empreintesDeLaCarte(CLONE, carte));
  console.log(`Carte : ${carte.unites.length} unités, ${passes.length} passes (${passes.filter(p => p.statut === 'complet').length} complètes).`);
  for (const niveau of [1, 2, 3]) {
    const n = { jamais: 0, perimee: 0, lue: 0 };
    for (const u of carte.unites.filter(u => u.niveau === niveau)) n[etats[u.id].etat]++;
    console.log(`Niveau ${niveau} : ${n.jamais} jamais lues, ${n.perimee} périmées, ${n.lue} lues.`);
  }
  const parStatut = {};
  for (const c of constats) parStatut[c.statut] = (parStatut[c.statut] ?? 0) + 1;
  console.log(`Constats : ${constats.length ? Object.entries(parStatut).map(([s, n]) => `${n} ${s}`).join(', ') : 'aucun'}.`);
  for (const [titre, croisees] of [['Relectures croisées par Codex', passes.filter(p => p.croisee && !p.approfondie)], ['Relectures approfondies par Opus', passes.filter(p => p.approfondie)]]) {
    if (!croisees.length) continue;
    const nouveaux = croisees.flatMap(p => p.constats), confirmes = constats.filter(c => nouveaux.includes(c.id) && ['confirme', 'corrige'].includes(c.statut));
    console.log(`${titre} : ${croisees.length}, ${croisees.flatMap(p => p.retrouves ?? []).length} constat(s) déjà ouvert(s) retrouvé(s), ${nouveaux.length} nouveau(x) dont ${confirmes.length} confirmé(s) par un test.`);
  }
  for (const l of await quotas()) console.log(l);
}

async function carteCommande() {
  const carte = JSON.parse(await readFile(join(ETAT, 'carte.json'), 'utf8'));
  const { orphelins, absents } = verifierCouverture(carte, await inventaire(CLONE));
  console.log(`${orphelins.length} orphelin(s), ${absents.length} absent(s).`);
  for (const o of orphelins) console.log(`  orphelin : ${o}`);
  for (const a of absents) console.log(`  absent : ${a}`);
  process.exitCode = orphelins.length || absents.length ? 1 : 0;
}

async function jour() {
  const pidFichier = join(ETAT, 'orchestrateur.pid');
  try {
    const pid = Number((await readFile(pidFichier, 'utf8')).trim());
    if (pid && pid !== process.pid && vit(pid)) { console.log(`Un orchestrateur tourne déjà (processus ${pid}).`); return; }
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await writeFile(pidFichier, String(process.pid));
  const sortir = async () => { await rm(pidFichier, { force: true }); process.exit(0); };
  const boucle = creerBoucle({ moteurs: await moteurs(), terminer: sortir });
  for (const signal of ['SIGINT', 'SIGBREAK', 'SIGHUP']) process.on(signal, () => { boucle.interrompre(signal); });
  process.on('exit', () => { rmSync(pidFichier, { force: true }); });
  await boucle.demarrer();
}

async function corriges() {
  const { clore, relireLesConfirmes } = await import('./lib/corriges.mjs');
  const commit = execFileSync('git', ['-C', DEPOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  const ids = process.argv.slice(3);
  for (const id of ids) await clore(join(ETAT, 'constats', `${id}.json`), { commit });
  const bilan = ids.length ? { corriges: ids, ouverts: [], sansPreuve: [] } : await relireLesConfirmes({ commit });
  console.log(`${bilan.corriges.length} corrigé(s), ${bilan.ouverts.length} encore ouvert(s), ${bilan.sansPreuve.length} sans preuve à rejouer.`);
  for (const [titre, liste] of Object.entries(bilan)) if (liste.length) console.log(`${titre} : ${liste.join(', ')}`);
  await ecrireRapport(ETAT, CLONE);
}

const commandes = { jour, etat, corriges, carte: carteCommande, rapport: () => ecrireRapport(ETAT, CLONE).then(() => console.log(`Rapport écrit : ${join(ETAT, 'rapport.html')}`)) };
const commande = commandes[process.argv[2]];
if (!commande) { console.error(`Commandes : ${Object.keys(commandes).join(' | ')}`); process.exitCode = 2; }
else await commande();
