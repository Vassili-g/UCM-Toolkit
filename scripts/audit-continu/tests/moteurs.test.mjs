import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { lancer } from '../lib/moteurs.mjs';
async function temporaire(t) { const d = await mkdtemp(join(tmpdir(), 'audit-')); t.after(() => rm(d, { recursive: true, force: true })); return d; }
const local = (a, m, j, h, mi) => new Date(a, m - 1, j, h, mi, 0, 0);
const MAINTENANT = local(2026, 12, 21, 10, 0);
const MARGE = 5 * 60_000;

test('detecterEpuisement rend null sans mention de limite', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  assert.equal(detecterEpuisement('tout va bien, resets 3:45pm', MAINTENANT), null);
  assert.equal(detecterEpuisement('', MAINTENANT), null);
});
test('detecterEpuisement lit « resets 3:45pm » et vise le jour même', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  const d = detecterEpuisement("You've hit your session limit · resets 3:45pm", MAINTENANT);
  assert.equal(d.getTime(), local(2026, 12, 21, 15, 45).getTime() + MARGE);
});
test('detecterEpuisement vise le lendemain quand l’heure est passée', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  const d = detecterEpuisement('Weekly limit reached, resets 9am', MAINTENANT);
  assert.equal(d.getTime(), local(2026, 12, 22, 9, 0).getTime() + MARGE);
});
test('detecterEpuisement lit « resets at 15:45 » et « try again at 5:12 PM »', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  assert.equal(detecterEpuisement('usage limit, resets at 15:45', MAINTENANT).getTime(), local(2026, 12, 21, 15, 45).getTime() + MARGE);
  assert.equal(detecterEpuisement('Rate limit. Try again at 5:12 PM', MAINTENANT).getTime(), local(2026, 12, 21, 17, 12).getTime() + MARGE);
});
test('detecterEpuisement lit une durée relative', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  assert.equal(detecterEpuisement('rate limit, try again in 2 hours 13 minutes', MAINTENANT).getTime(), MAINTENANT.getTime() + (133 * 60_000) + MARGE);
  assert.equal(detecterEpuisement('limit reached, in 45 minutes', MAINTENANT).getTime(), MAINTENANT.getTime() + 45 * 60_000 + MARGE);
});
test('detecterEpuisement lit un horodatage ISO et un resets_at Unix', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  assert.equal(detecterEpuisement('usage limit, resets 2026-12-22T08:00:00Z', MAINTENANT).getTime(), Date.parse('2026-12-22T08:00:00Z') + MARGE);
  assert.equal(detecterEpuisement('{"error":"rate limit","resets_at":1766400000}', MAINTENANT).getTime(), 1766400000_000 + MARGE);
});
test('detecterEpuisement ajoute une heure sans heure lisible', async () => {
  const { detecterEpuisement } = await import('../lib/moteurs.mjs');
  assert.equal(detecterEpuisement('You hit your usage limit', MAINTENANT).getTime(), MAINTENANT.getTime() + 3600_000);
});

const TC = { claudePath: 'C:/x/claude.exe', configDir: 'C:/cfg', url: 'http://127.0.0.1:1', key: 'k', codexPath: 'C:/x/codex.exe' };
test('commande Codex', async t => {
  const { commande } = await import('../lib/moteurs.mjs'); const d = await temporaire(t);
  const c = commande({ moteur: 'codex', modele: 'gpt-6.1-sol' }, { clone: 'C:/clone', teamclaude: TC, dossier: d });
  assert.equal(c.exe, TC.codexPath);
  assert.deepEqual(c.args, ['exec', '--json', '-c', 'sandbox_mode="danger-full-access"', '-m', 'gpt-6.1-sol', '-c', 'model_reasoning_effort="medium"', '-']);
  assert.equal(c.cwd, 'C:/clone');
  assert.equal(c.env.GH_TOKEN, ''); assert.equal(c.env.GITLAB_TOKEN, ''); assert.equal(c.env.GIT_TERMINAL_PROMPT, '0');
  assert.equal(c.env.NPM_CONFIG_USERCONFIG, join(d, 'npmrc-vide'));
  assert.equal((await stat(join(d, 'npmrc-vide'))).size, 0);
});
test('commande Claude', async t => {
  const { commande } = await import('../lib/moteurs.mjs'); const d = await temporaire(t);
  const c = commande({ moteur: 'claude', modele: 'opus' }, { clone: 'C:/clone', teamclaude: TC, dossier: d });
  assert.equal(c.exe, TC.claudePath); assert.equal(c.cwd, 'C:/clone');
  const i = c.args.indexOf('--permission-mode');
  assert.equal(c.args[i + 1], 'dontAsk');
  assert.equal(c.args[c.args.indexOf('--model') + 1], 'opus');
  const refus = c.args.slice(c.args.indexOf('--disallowedTools'));
  for (const r of ['Bash(git push:*)', 'Bash(git commit:*)', 'Bash(npm publish:*)']) assert.ok(refus.includes(r), r);
  for (const a of ['Bash(mkdir:*)', 'Bash(ls:*)', 'Bash(wc:*)', 'Bash(cat:*)']) assert.ok(c.args.includes(a), a);
  assert.ok(c.args.includes('--bare'));
  assert.ok(!c.args.includes('bypassPermissions'));
  assert.ok(!c.args.includes('--effort'));
  const profonde = commande({ moteur: 'claude', modele: 'opus', approfondie: true }, { clone: 'C:/clone', teamclaude: TC, dossier: d }).args;
  assert.equal(profonde[profonde.indexOf('--effort') + 1], 'high');
  assert.equal(c.env.ANTHROPIC_BASE_URL, TC.url); assert.equal(c.env.ANTHROPIC_API_KEY, 'k');
  assert.equal(c.env.CLAUDE_CONFIG_DIR, TC.configDir);
  assert.equal(c.env.GH_TOKEN, ''); assert.equal(c.env.GITLAB_TOKEN, ''); assert.equal(c.env.GIT_TERMINAL_PROMPT, '0');
  assert.equal(c.env.NPM_CONFIG_USERCONFIG, join(d, 'npmrc-vide'));
});

async function fauxTeamClaude(t, { claude, codex, resetOk = true } = {}) {
  const d = await temporaire(t);
  await writeFile(join(d, 'mcp.cjs'), `exports.getQuotas = async () => { ${claude ?? 'return { recommendation: "continue", accounts: [] };'} };`);
  await writeFile(join(d, 'codex.cjs'), `exports.getQuotas = async () => { ${codex ?? 'return { usable: true, windows: [{window:"5h",remaining_percent:50},{window:"7d",remaining_percent:40}], free_resets: 1 };'} };
exports.useReset = async () => { require('node:fs').appendFileSync(__dirname + '/reset.txt', 'x'); return { ok: true }; };`);
  return d;
}
test('lireQuotas : tout utilisable', async t => {
  const { lireQuotas } = await import('../lib/moteurs.mjs'); const d = await fauxTeamClaude(t);
  const q = await lireQuotas({ dossierTeamClaude: d });
  assert.equal(q.claude.utilisable, true); assert.equal(q.codex.utilisable, true); assert.equal(q.codex.remises, 1);
});
test('lireQuotas : non utilisable avec raison', async t => {
  const { lireQuotas } = await import('../lib/moteurs.mjs');
  const d = await fauxTeamClaude(t, {
    claude: 'return { recommendation: "wait", retry_at: "2026-12-22T08:00:00Z", accounts: [] };',
    codex: 'return { usable: true, windows: [{window:"5h",remaining_percent:50},{window:"7d",remaining_percent:0}], free_resets: 0 };' });
  const q = await lireQuotas({ dossierTeamClaude: d });
  assert.equal(q.claude.utilisable, false); assert.match(q.claude.raison, /wait/);
  assert.equal(q.codex.utilisable, false); assert.match(q.codex.raison, /7d/);
});
test('lireQuotas : une exception devient une raison', async t => {
  const { lireQuotas } = await import('../lib/moteurs.mjs');
  const d = await fauxTeamClaude(t, { claude: 'throw new Error("boum");', codex: 'throw new Error("paf");' });
  const q = await lireQuotas({ dossierTeamClaude: d });
  assert.equal(q.claude.utilisable, false); assert.match(q.claude.raison, /boum/);
  assert.equal(q.codex.utilisable, false); assert.match(q.codex.raison, /paf/);
  const vide = await lireQuotas({ dossierTeamClaude: join(d, 'absent') });
  assert.equal(vide.claude.utilisable, false);
});
test('utiliserRemiseCodex agit seulement à 0 % avec une remise', async t => {
  const { utiliserRemiseCodex } = await import('../lib/moteurs.mjs');
  const cas = [
    ['{window:"7d",remaining_percent:0}', 1, true],
    ['{window:"7d",remaining_percent:0}', 0, false],
    ['{window:"7d",remaining_percent:30}', 1, false],
  ];
  for (const [fenetre, remises, attendu] of cas) {
    const d = await fauxTeamClaude(t, { codex: `return { usable: false, windows: [${fenetre}], free_resets: ${remises} };` });
    assert.equal(await utiliserRemiseCodex({ dossierTeamClaude: d, dossier: d }), attendu);
    let appele = true; try { await readFile(join(d, 'reset.txt')); } catch { appele = false; }
    assert.equal(appele, attendu);
  }
});

const NODE = { moteur: 'codex', modele: 'm', id: 'cas-limites:u1' };
async function lancerFaux(t, script, options = {}) {
  const { lancer } = await import('../lib/moteurs.mjs');
  const d = await temporaire(t); const clone = await temporaire(t);
  const fauxScript = join(d, 'faux.mjs'); await writeFile(fauxScript, script);
  const commande = () => ({ exe: process.execPath, args: [fauxScript], env: process.env, cwd: clone });
  return { d, ...(await lancer(NODE, 'bonjour', { clone, dossier: d, teamclaude: TC, commande, ...options })) };
}
test('lancer écrit le journal de session et détecte l’épuisement', async t => {
  const r = await lancerFaux(t, `let s=''; process.stdin.on('data',c=>s+=c); process.stdin.on('end',()=>{ console.log('recu:'+s); console.log("You've hit your session limit · resets 3:45pm"); process.exitCode = 1; });`,
    { maintenant: () => MAINTENANT });
  const f = await r.fin;
  assert.equal(f.code, 1); assert.equal(f.depassement, false);
  assert.match(f.sortie, /recu:bonjour/);
  assert.equal(f.epuisement.getTime(), local(2026, 12, 21, 15, 45).getTime() + MARGE);
  assert.match(await readFile(join(r.d, 'sessions', 'cas-limites__u1.log'), 'utf8'), /session limit/);
});
test('lancer arrête le processus au dépassement de durée', async t => {
  const r = await lancerFaux(t, `setInterval(()=>{}, 1000);`, { dureeMs: 300 });
  const f = await r.fin;
  assert.equal(f.depassement, true);
  assert.throws(() => process.kill(r.processus.pid, 0));
});

test('texteDErreur ignore « rate limit » dans un résultat Claude réussi', async () => {
  const { texteDErreur } = await import('../lib/moteurs.mjs');
  const j = 'lecture de github.ts : rate limit\n{"type":"result","is_error":false,"result":"passage écrit"}\n';
  assert.equal(texteDErreur(j, 0), '');
});
test('texteDErreur rend le résultat Claude en erreur', async () => {
  const { texteDErreur, detecterEpuisement } = await import('../lib/moteurs.mjs');
  const j = '{"type":"result","is_error":true,"result":"You\'ve hit your session limit · resets 3:45pm"}\n';
  assert.ok(detecterEpuisement(texteDErreur(j, 1), new Date(2026, 11, 21, 10, 0)));
});
test('texteDErreur rend un turn.failed de Codex et ignore ses messages d’agent', async () => {
  const { texteDErreur } = await import('../lib/moteurs.mjs');
  const ok = '{"type":"item.completed","item":{"type":"agent_message","text":"le code gère le rate limit"}}\n{"type":"turn.completed"}\n';
  assert.equal(texteDErreur(ok, 0), '');
  const ko = '{"type":"item.completed","item":{"type":"agent_message","text":"x"}}\n{"type":"turn.failed","error":{"message":"You\'ve hit your usage limit. Try again at 5:12 PM"}}\n';
  assert.match(texteDErreur(ko, 1), /usage limit/);
});
test('texteDErreur sans JSON ne lit la fin du journal que sur un code non nul', async () => {
  const { texteDErreur } = await import('../lib/moteurs.mjs');
  assert.equal(texteDErreur('rate limit', 0), '');
  assert.equal(texteDErreur('rate limit', 1), 'rate limit');
});
test('eprouver distingue un test qui échoue, qui passe, absent ou illisible', async () => {
  const { eprouver } = await import('../lib/moteurs.mjs'); const { DEPOT } = await import('../lib/chemins.mjs');
  const d = await mkdtemp(join(tmpdir(), 'audit-preuve-'));
  try {
    await writeFile(join(d, 'non.test.ts'), "import test from 'node:test'; import assert from 'node:assert/strict'; test('x', () => assert.equal(1, 2));");
    await writeFile(join(d, 'oui.test.ts'), "import test from 'node:test'; test('x', () => {});");
    await writeFile(join(d, 'casse.test.ts'), "import './rien'; import test from 'node:test'; test('x', () => {});");
    assert.deepEqual(await Promise.all(['non', 'oui', 'casse', 'rien'].map(n => eprouver(DEPOT, join(d, `${n}.test.ts`)))), ['echoue', 'passe', 'illisible', 'absent']);
  } finally { await rm(d, { recursive: true, force: true }); }
});

const tache = { id: 'passage:x:y', moteur: 'claude', modele: 'sonnet' };

function faux(script) {
  return () => ({ exe: process.execPath, args: ['-e', script], env: process.env, cwd: process.cwd() });
}

test('une session dépassée ne reprend pas l’épuisement du quota de la session précédente', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'ucm-moteurs-'));
  try {
    const maintenant = () => new Date('2026-12-26T10:00:00Z');
    const ligne = JSON.stringify({ type: 'result', is_error: true, result: 'You have hit your usage limit, try again in 2 hours' });
    const premier = lancer(tache, '', { clone: process.cwd(), dossier, teamclaude: {}, dureeMs: 30_000, maintenant, commande: faux(`console.log(${JSON.stringify(ligne)})`) });
    const r1 = await premier.fin;
    assert.ok(r1.epuisement instanceof Date, 'la première session est bien limitée');

    const second = lancer(tache, '', { clone: process.cwd(), dossier, teamclaude: {}, dureeMs: 800, maintenant, commande: faux('setTimeout(() => {}, 60000)') });
    const r2 = await second.fin;
    assert.equal(r2.depassement, true);
    assert.equal(r2.epuisement, null, `épuisement hérité de la session précédente : ${r2.epuisement}`);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});
