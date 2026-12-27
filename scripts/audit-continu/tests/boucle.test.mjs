import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { creerBoucle } from '../lib/boucle.mjs';

const git = (clone, ...args) => execFileSync('git', ['-C', clone, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { stdio: 'pipe' });
const existe = async c => access(c).then(() => true, () => false);
const lire = async c => JSON.parse(await readFile(c, 'utf8'));
const brut = { categorie: 'bug', lieu: 'a.ts:1', scenario: { entree: 'x', observe: 'y', attendu: 'z' }, effet: 'perte' };
const attendre = () => new Promise(r => setImmediate(r));

async function monde(t, { heure = [10, 0], sansHeure = false, sansUnite = false } = {}) {
  const racine = await mkdtemp(join(tmpdir(), 'audit-boucle-'));
  t.after(() => rm(racine, { recursive: true, force: true }));
  const dossier = join(racine, 'etat'), clone = join(racine, 'clone');
  await mkdir(dossier, { recursive: true }); await mkdir(clone, { recursive: true });
  git(clone, 'init', '-q');
  await writeFile(join(clone, 'a.ts'), 'a\n'); await writeFile(join(clone, 'b.ts'), 'b\n');
  git(clone, 'add', '.'); git(clone, 'commit', '-q', '-m', 'init');
  const unite = (id, niveau, f) => ({ id, promesse: `Promesse ${id}.`, niveau, fichiers: [f], tests: [], references: [], lignes: 1 });
  await writeFile(join(dossier, 'carte.json'), JSON.stringify({ commit: 'x', unites: sansUnite ? [] : [unite('u1', 1, 'a.ts'), unite('u2', 2, 'b.ts')] }));
  const m = { now: new Date(2026, 11, 21, ...heure) };
  const quotas = { claude: { utilisable: true }, codex: { utilisable: true, remises: 0 } };
  const lances = [], arretes = [], ouverts = new Map();
  let concurrents = 0, maxConcurrents = 0, remisesUtilisees = 0;
  const moteurs = {
    async lireQuotas() { concurrents++; maxConcurrents = Math.max(maxConcurrents, concurrents); await attendre(); await attendre(); concurrents--; return structuredClone(quotas); },
    async utiliserRemiseCodex() { remisesUtilisees++; return true; },
    async resoudreTeamClaude() { return { claudePath: 'c', configDir: 'd', url: 'u', key: 'k', codexPath: 'x' }; },
    async lancer(tache, prompt, opts) {
      assert.ok(!ouverts.has(tache.id), `tâche ${tache.id} lancée deux fois`);
      let fin; const promesse = new Promise(r => { fin = r; });
      const session = { tache, prompt, opts, progressionRecue: await readFile(join(opts.sortie, 'progression.json'), 'utf8').catch(() => null), resoudre: fin, processus: { pid: lances.length + 1 } };
      ouverts.set(tache.id, session); lances.push(session);
      return { processus: session.processus, fin: promesse.then(r => { ouverts.delete(tache.id); return r; }) };
    },
    async arreter(p) { arretes.push(p); },
  };
  let termine = 0;
  const suivi = { retard: false, suivis: 0, panne: false, enRetard: async () => suivi.retard,
    suivre: async () => { suivi.suivis++; if (suivi.panne) throw new Error('npm ci'); suivi.retard = false; return { commit: 'c'.repeat(40), change: false }; } };
  const boucle = creerBoucle({ moteurs, suivi, maintenant: () => m.now, dossier, clone, terminer: () => { termine++; }, ecrire: () => {}, heureDernierLancement: sansHeure ? null : '19:00', heureArret: sansHeure ? null : '19:20' });
  return { boucle, dossier, clone, m, suivi, quotas, lances, arretes, moteurs, ouverts, etat: { get termine() { return termine; }, get max() { return maxConcurrents; }, get remises() { return remisesUtilisees; } },
    parMoteur: moteur => lances.filter(l => l.tache.moteur === moteur) };
}
const fin = (extra = {}) => ({ code: 0, sortie: '', epuisement: null, depassement: false, ...extra });
const reservations = async w => lire(join(w.dossier, 'reservations.json')).catch(() => ({}));

test('deux places remplies au premier tour, réservations écrites', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  assert.deepEqual(w.lances.map(l => l.tache.moteur).sort(), ['claude', 'codex']);
  const r = await reservations(w);
  assert.equal(Object.keys(r).length, 2);
  for (const l of w.lances) { assert.equal(r[l.tache.id].moteur, l.tache.moteur); assert.ok(r[l.tache.id].debut); assert.ok(r[l.tache.id].pid); }
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.lances.length, 2);
});
test('aucune tâche lancée à 19 h 05', async t => {
  const w = await monde(t, { heure: [19, 5] });
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.lances.length, 0);
  assert.equal(w.etat.termine, 0);
});
test('à 19 h 20 les sessions sont arrêtées, réservations et progression gardées', async t => {
  const w = await monde(t, { heure: [18, 0] });
  await w.boucle.tour(); await w.boucle.pret();
  for (const l of w.lances) await writeFile(join(l.opts.sortie, 'progression.json'), JSON.stringify({ fichiers_lus: [], constats: [], note: `n-${l.tache.moteur}` }));
  w.m.now = new Date(2026, 11, 21, 19, 20);
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.arretes.length, 2);
  for (const l of w.lances) l.resoudre(fin({ code: 1 }));
  await attendre(); await w.boucle.pret();
  const r = await reservations(w);
  assert.equal(Object.keys(r).length, 2);
  for (const l of w.lances) assert.equal((await lire(join(w.dossier, 'progression', `${l.tache.id.replaceAll(':', '__')}.json`))).note, `n-${l.tache.moteur}`);
  assert.equal(await existe(join(w.dossier, 'echecs.json')), false);
  assert.equal(await existe(join(w.dossier, 'rapport.html')), true);
  assert.equal(w.etat.termine, 1);
  assert.equal(w.lances.length, 2);
});
test('un moteur en pause n’est pas lancé', async t => {
  const w = await monde(t);
  await writeFile(join(w.dossier, 'pause-codex.txt'), new Date(2026, 11, 21, 12, 0).toISOString());
  await w.boucle.tour(); await w.boucle.pret();
  assert.deepEqual(w.lances.map(l => l.tache.moteur), ['claude']);
});
test('une remise Codex est utilisée quand la semaine est épuisée', async t => {
  const w = await monde(t);
  w.quotas.codex = { utilisable: false, raison: 'semaine épuisée', remises: 1 };
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.etat.remises, 1);
});
test('fin avec épuisement : pause écrite, réservation gardée', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  const codex = w.parMoteur('codex')[0];
  const reprise = new Date(2026, 11, 21, 15, 30);
  w.quotas.claude.utilisable = false;
  codex.resoudre(fin({ code: 1, epuisement: reprise }));
  await attendre(); await w.boucle.pret();
  assert.equal(new Date((await readFile(join(w.dossier, 'pause-codex.txt'), 'utf8')).trim()).getTime(), reprise.getTime());
  assert.ok((await reservations(w))[codex.tache.id]);
  assert.equal(await existe(join(w.dossier, 'echecs.json')), false);
  assert.equal(w.parMoteur('codex').length, 1);
});
test('fin avec un passage valide : passe, constats, réservation retirée, rapport', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  const codex = w.parMoteur('codex')[0];
  assert.equal(codex.tache.type, 'passage');
  const fichier = codex.tache.unite === 'u1' ? 'a.ts' : 'b.ts';
  await writeFile(join(codex.opts.sortie, 'passage.json'), JSON.stringify({ fichiers_lus: [fichier], constats: [{ ...brut, lieu: `${fichier}:1` }] }));
  w.quotas.codex.utilisable = false;
  codex.resoudre(fin());
  await attendre(); await w.boucle.pret();
  const passes = (await readFile(join(w.dossier, 'registre.jsonl'), 'utf8')).trim().split('\n').map(l => JSON.parse(l));
  assert.equal(passes.length, 1);
  assert.equal(passes[0].tache, codex.tache.id);
  assert.equal(passes[0].statut, 'complet');
  assert.match(passes[0].commit, /^[0-9a-f]{40}$/);
  const c = await lire(join(w.dossier, 'constats', `${codex.tache.unite}-001.json`));
  assert.equal(c.statut, 'a-juger');
  assert.equal((await reservations(w))[codex.tache.id], undefined);
  assert.match(await readFile(join(w.dossier, 'rapport.html'), 'utf8'), /<html/);
});
test('fin sans sortie : un échec compté, réservation retirée', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  const codex = w.parMoteur('codex')[0];
  w.quotas.codex.utilisable = false;
  codex.resoudre(fin({ code: 1 }));
  await attendre(); await w.boucle.pret();
  assert.equal((await lire(join(w.dossier, 'echecs.json')))[codex.tache.id], 1);
  assert.equal((await reservations(w))[codex.tache.id], undefined);
  assert.match(await readFile(join(w.dossier, 'JOURNAL.txt'), 'utf8'), /ERREUR/);
});
test('une sortie mal formée compte un seul échec', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  const codex = w.parMoteur('codex')[0];
  await writeFile(join(codex.opts.sortie, 'passage.json'), '{ tronqué');
  w.quotas.codex.utilisable = false;
  codex.resoudre(fin());
  await attendre(); await w.boucle.pret();
  assert.equal((await lire(join(w.dossier, 'echecs.json')))[codex.tache.id], 1);
});
test('la progression est recopiée dans la sortie d’une tâche reprise', async t => {
  const w = await monde(t);
  const id = 'passage:u1:conformite';
  await mkdir(join(w.dossier, 'progression'), { recursive: true });
  await writeFile(join(w.dossier, 'progression', 'passage__u1__conformite.json'), JSON.stringify({ fichiers_lus: ['a.ts'], constats: [], note: 'REPRISE' }));
  await writeFile(join(w.dossier, 'reservations.json'), JSON.stringify({ [id]: { type: 'passage', unite: 'u1', lentille: 'conformite', moteur: 'codex', modele: 'gpt-6.1-sol', debut: new Date(2026, 11, 21, 6, 0).toISOString(), pid: 1 } }));
  await w.boucle.tour(); await w.boucle.pret();
  const reprise = w.lances.find(l => l.tache.id === id);
  assert.ok(reprise);
  assert.match(reprise.progressionRecue, /REPRISE/);
  assert.match(reprise.prompt, /REPRISE/);
});
test('deux fins simultanées : un tour à la fois, aucune tâche réservée deux fois', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  const [a, b] = w.lances;
  a.resoudre(fin({ code: 1 })); b.resoudre(fin({ code: 1 }));
  await attendre(); await w.boucle.pret();
  assert.equal(w.etat.max, 1);
  const r = await reservations(w);
  const ids = Object.keys(r);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(w.ouverts.size, ids.length);
});
test('le clone suit main entre deux sessions, jamais pendant une session', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.suivi.suivis, 1);
  const [a, b] = w.lances;
  w.suivi.retard = true;
  a.resoudre(fin({ code: 1 })); await attendre(); await w.boucle.pret();
  assert.equal(w.suivi.suivis, 1);
  assert.equal(w.lances.length, 3, 'avant une heure, le moteur libre repart');
  w.m.now = new Date(2026, 11, 21, 11, 1);
  w.lances[2].resoudre(fin({ code: 1 })); await attendre(); await w.boucle.pret();
  assert.equal(w.lances.length, 3, 'passé une heure, il attend l’autre session');
  assert.equal(w.suivi.suivis, 1);
  b.resoudre(fin({ code: 1 })); await attendre(); await w.boucle.pret();
  assert.equal(w.suivi.suivis, 2);
  assert.equal(w.lances.length, 5, 'la journée reprend ; la tâche échouée deux fois laisse la place à la lentille suivante');
});
test('sans avance de main, un moteur libre n’attend pas', async t => {
  const w = await monde(t);
  await w.boucle.tour(); await w.boucle.pret();
  w.m.now = new Date(2026, 11, 21, 11, 1);
  w.lances[0].resoudre(fin({ code: 1 })); await attendre(); await w.boucle.pret();
  assert.equal(w.lances.length, 3);
});
test('un clone non préparé ne lance aucune session', async t => {
  const w = await monde(t);
  w.suivi.panne = true;
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.lances.length, 0);
  w.suivi.panne = false;
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.lances.length, 2);
});
test('une préparation ratée retient les sessions même quand la synthèse tourne', async t => {
  const w = await monde(t);
  await mkdir(join(w.dossier, 'constats'), { recursive: true });
  await writeFile(join(w.dossier, 'constats', 'u1-001.json'), JSON.stringify({ id: 'u1-001', unite: 'u1', ...brut, trouve: { moteur: 'claude', date: '2026-12-20' }, statut: 'confirme', jugements: [] }));
  w.suivi.panne = true;
  await w.boucle.demarrer(); await w.boucle.pret();
  assert.deepEqual(w.lances.map(({ tache }) => tache.type), ['synthese']);
  w.suivi.panne = false;
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(w.lances.length, 1);
  w.lances[0].resoudre(fin()); await attendre(); await w.boucle.pret();
  assert.ok(w.lances.length > 1);
  await w.boucle.interrompre('fin du test');
});
async function avecLot(t) {
  const w = await monde(t, { heure: [18, 0] });
  await mkdir(join(w.dossier, 'constats'), { recursive: true });
  for (const n of [1, 2]) await writeFile(join(w.dossier, 'constats', `u1-00${n}.json`), JSON.stringify({ id: `u1-00${n}`, unite: 'u1', ...brut, trouve: { moteur: 'claude', date: '2026-12-20' }, statut: 'a-juger', jugements: [] }));
  w.quotas.codex.utilisable = false;
  await w.boucle.tour(); await w.boucle.pret();
  const [s] = w.lances;
  assert.deepEqual(s.tache.constats, ['u1-001', 'u1-002']);
  await writeFile(join(s.opts.sortie, 'u1-001.jugement.json'), JSON.stringify({ statut: 'rejete', raison: 'r' }));
  return { w, s, statut: async n => (await lire(join(w.dossier, 'constats', `u1-00${n}.json`))).statut };
}
test('un lot coupé garde ses verdicts finis et ne réserve que les autres', async t => {
  const { w, s, statut } = await avecLot(t);
  w.m.now = new Date(2026, 11, 21, 19, 20);
  await w.boucle.tour(); await w.boucle.pret();
  assert.equal(await statut(1), 'rejete'); assert.equal(await statut(2), 'a-juger');
  assert.deepEqual((await reservations(w))[s.tache.id].constats, ['u1-002']);
});
test('un lot fini sans tous ses verdicts compte un échec au constat manquant seulement', async t => {
  const { w, s, statut } = await avecLot(t);
  w.quotas.claude.utilisable = false;
  s.resoudre(fin());
  await attendre(); await w.boucle.pret();
  assert.equal(await statut(1), 'rejete');
  assert.deepEqual(await lire(join(w.dossier, 'echecs.json')), { 'jugement:u1-002': 1 });
  assert.deepEqual(await reservations(w), {});
});

test('sans heure réglée, la journée s’arrête quand aucun moteur n’a de tâche, et attend un moteur en pause', async t => {
  const fini = await monde(t, { sansHeure: true, sansUnite: true });
  await fini.boucle.tour(); await fini.boucle.pret();
  assert.equal(fini.etat.termine, 1);
  const enPause = await monde(t, { sansHeure: true, sansUnite: true });
  enPause.quotas.codex.utilisable = false;
  await enPause.boucle.tour(); await enPause.boucle.pret();
  assert.equal(enPause.etat.termine, 0);
});
