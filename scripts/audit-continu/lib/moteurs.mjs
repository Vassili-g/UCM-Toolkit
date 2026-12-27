// Claude et Codex par TeamClaude : quotas, commande d'une session sans droit d'écriture Git, lancement, arrêt,
// et lecture de l'épuisement du quota dans le seul message d'erreur final.
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { closeSync, mkdirSync, openSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ETAT, DUREE_SESSION_MS } from './chemins.mjs';
import { journal } from './etat.mjs';

const require = createRequire(import.meta.url);
const MARGE_MS = 5 * 60_000;
const TAILLE_SORTIE = 20_000;

function dossierTC(dossierTeamClaude) {
  return dossierTeamClaude || process.env.AUDIT_TEAMCLAUDE || join(process.env.LOCALAPPDATA || '', 'TeamClaude', 'assistant');
}
const message = e => (e && e.message) || String(e);

export async function lireQuotas({ dossierTeamClaude } = {}) {
  const dossier = dossierTC(dossierTeamClaude);
  const resultat = { claude: { utilisable: false }, codex: { utilisable: false, remises: 0 } };
  try {
    const q = await require(join(dossier, 'mcp.cjs')).getQuotas();
    if (q.recommendation === 'continue') resultat.claude = { utilisable: true };
    else resultat.claude = { utilisable: false, raison: `recommandation « ${q.recommendation} »${q.retry_at ? `, reprise ${q.retry_at}` : ''}` };
  } catch (e) { resultat.claude = { utilisable: false, raison: `lecture des quotas Claude impossible : ${message(e)}` }; }
  try {
    const q = await require(join(dossier, 'codex.cjs')).getQuotas();
    const vides = (q.windows || []).filter(f => !(f.remaining_percent > 0)).map(f => f.window);
    resultat.codex.remises = q.free_resets || 0;
    if (q.usable && vides.length === 0) resultat.codex.utilisable = true;
    else resultat.codex.raison = vides.length ? `fenêtre ${vides.join(', ')} à 0 %` : `Codex indisponible${q.blocked_by ? ` (${q.blocked_by})` : ''}`;
  } catch (e) { resultat.codex = { utilisable: false, raison: `lecture des quotas Codex impossible : ${message(e)}`, remises: 0 }; }
  return resultat;
}

export async function utiliserRemiseCodex({ dossierTeamClaude, dossier = ETAT } = {}) {
  try {
    const codex = require(join(dossierTC(dossierTeamClaude), 'codex.cjs'));
    const q = await codex.getQuotas();
    const semaine = (q.windows || []).find(f => f.window === '7d');
    if (!semaine || semaine.remaining_percent > 0 || !(q.free_resets > 0)) return false;
    await codex.useReset();
    return true;
  } catch (e) {
    await journal('erreur', `Remise Codex non utilisée : ${message(e)}`, { dossier });
    return false;
  }
}

export async function resoudreTeamClaude({ dossierTeamClaude } = {}) {
  const dossier = dossierTC(dossierTeamClaude);
  const rt = require(join(dossier, 'runtime.json'));
  const backend = require(join(dossier, 'backend.cjs'));
  const conn = await backend.connection(backend.findCli(rt.cliPath));
  await backend.start(conn, dirname(rt.claudePath));
  return { claudePath: rt.claudePath, configDir: rt.configDir, url: conn.url, key: conn.key, codexPath: require(join(dossier, 'codex.cjs')).findCodex() };
}

const AUTORISES = ['Read', 'Grep', 'Glob', 'Write(_local/audit-sortie/**)', 'Edit(_local/audit-sortie/**)', 'Bash(npx tsx:*)', 'Bash(node:*)', 'Bash(npm test:*)', 'Bash(git log:*)', 'Bash(git diff:*)', 'Bash(git show:*)', 'Bash(git blame:*)', 'Bash(rg:*)', 'Bash(mkdir:*)', 'Bash(ls:*)', 'Bash(wc:*)', 'Bash(cat:*)', 'Bash(head:*)', 'Bash(tail:*)'];
const REFUSES = ['Bash(git push:*)', 'Bash(git commit:*)', 'Bash(git checkout:*)', 'Bash(git stash:*)', 'Bash(git restore:*)', 'Bash(npm publish:*)'];

// Skills, agents, serveurs MCP, hooks et guides du dépôt pesaient 44 000 jetons, relus à chaque tour. Le prompt porte les règles utiles.
const ALLEGEE = ['--bare', '--strict-mcp-config', '--disable-slash-commands', '--tools', 'Read,Grep,Glob,Bash,Write,Edit'];

/** Rejoue un test de preuve dans le clone : `echoue`, `passe`, `absent`, `illisible` (import cassé), ou `null` s'il n'a pas pu tourner. */
export function eprouver(clone, chemin, dureeMs = 120_000) {
  if (!existsSync(chemin)) return Promise.resolve('absent');
  // Hérité d'un test, NODE_TEST_CONTEXT ferait sortir en 0 un test qui échoue.
  const { NODE_TEST_CONTEXT: _, ...env } = process.env;
  return new Promise(resolve => {
    execFile(process.execPath, [join(clone, 'node_modules', 'tsx', 'dist', 'cli.mjs'), '--test', chemin], { cwd: clone, env, timeout: dureeMs, windowsHide: true, maxBuffer: 32 << 20 }, (erreur, sortie, plainte) => {
      if (!erreur) return resolve('passe');
      if (erreur.killed || typeof erreur.code !== 'number') return resolve(null);
      resolve(/ERR_MODULE_NOT_FOUND|Cannot find module|TransformError/.test(`${sortie}${plainte}`) ? 'illisible' : 'echoue');
    });
  });
}

export function commande(tache, { clone, teamclaude, dossier = ETAT }) {
  const npmrc = join(dossier, 'npmrc-vide');
  if (!existsSync(npmrc)) { mkdirSync(dossier, { recursive: true }); writeFileSync(npmrc, ''); }
  // Une session de Claude Code qui lance l'audit transmettrait ses propres réglages aux sessions de l'audit.
  const base = { ...Object.fromEntries(Object.entries(process.env).filter(([nom]) => !/^CLAUDE(?:_|CODE)/.test(nom))), NPM_CONFIG_USERCONFIG: npmrc, GH_TOKEN: '', GITLAB_TOKEN: '', GIT_TERMINAL_PROMPT: '0' };
  if (tache.moteur === 'codex') {
    return {
      exe: teamclaude.codexPath,
      args: ['exec', '--json', '-c', 'sandbox_mode="danger-full-access"', '-m', tache.modele, '-c', 'model_reasoning_effort="medium"', '-'],
      env: base, cwd: clone,
    };
  }
  return {
    exe: teamclaude.claudePath,
    args: ['-p', '--output-format', 'json', '--model', tache.modele, '--max-turns', '200', ...(tache.approfondie ? ['--effort', 'high'] : []), ...ALLEGEE, '--permission-mode', 'dontAsk', '--allowedTools', ...AUTORISES, '--disallowedTools', ...REFUSES],
    env: { ...base, ANTHROPIC_BASE_URL: teamclaude.url, ANTHROPIC_API_KEY: teamclaude.key || 'teamclaude-local', CLAUDE_CONFIG_DIR: teamclaude.configDir, CLAUDECODE: '', ELECTRON_RUN_AS_NODE: '' },
    cwd: clone,
  };
}

export function arreter(processus) {
  return new Promise(resolve => {
    if (processus.exitCode !== null || processus.signalCode !== null) return resolve();
    if (process.platform === 'win32') {
      const k = spawn('taskkill', ['/PID', String(processus.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      k.on('error', () => resolve()); k.on('close', () => resolve());
    } else {
      try { processus.kill('SIGKILL'); } catch { /* déjà mort */ }
      resolve();
    }
  });
}

const aucuneHeure = Symbol('aucune');
function heureDeReprise(texte, maintenant) {
  let m = texte.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/);
  if (m) { const t = Date.parse(m[0]); if (!Number.isNaN(t)) return new Date(t); }
  m = texte.match(/resets_at\D{0,5}(\d{10,13})\b/i);
  if (m) return new Date(m[1].length === 10 ? Number(m[1]) * 1000 : Number(m[1]));
  m = texte.match(/\bin\s+(\d+)\s*hours?(?:\s*(?:and\s+)?(\d+)\s*minutes?)?/i) || texte.match(/\bin\s+()(\d+)\s*minutes?/i);
  if (m) return new Date(maintenant.getTime() + ((Number(m[1] || 0) * 60) + Number(m[2] || 0)) * 60_000);
  for (const c of texte.matchAll(/(?:resets?|try again)\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/gi)) {
    if (c[2] === undefined && !c[3]) continue;
    let h = Number(c[1]); const mi = Number(c[2] || 0); const ap = (c[3] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || mi > 59) continue;
    const d = new Date(maintenant); d.setHours(h, mi, 0, 0);
    if (d <= maintenant) d.setDate(d.getDate() + 1);
    return d;
  }
  return aucuneHeure;
}

export function detecterEpuisement(texte, maintenant) {
  if (!/session limit|weekly limit|usage limit|rate limit|limit reached|hit your (?:usage )?limit/i.test(texte)) return null;
  const heure = heureDeReprise(texte, maintenant);
  if (heure === aucuneHeure) return new Date(maintenant.getTime() + 3600_000);
  return new Date(heure.getTime() + MARGE_MS);
}

// Seul le message d'erreur final compte : le journal contient aussi le code lu par l'agent,
// où « rate limit » apparaît (forges GitHub et GitLab) sans que la session soit limitée.
export function texteDErreur(journalSession, code) {
  const lignes = journalSession.split(/\r?\n/).filter(l => l.trim().startsWith('{'));
  const erreursCodex = [];
  for (let i = lignes.length - 1; i >= 0; i--) {
    let o; try { o = JSON.parse(lignes[i]); } catch { continue; }
    if (o.type === 'result') return o.is_error ? `${o.result ?? ''} ${JSON.stringify(o.error ?? '')} ${o.subtype ?? ''}` : '';
    if (o.type === 'error' || o.type === 'turn.failed') erreursCodex.push(o.message || o.error?.message || JSON.stringify(o));
    if (o.type === 'turn.completed') break;
  }
  if (erreursCodex.length) return erreursCodex.join(' ');
  return code === 0 ? '' : journalSession.slice(-2000);
}

export function lancer(tache, prompt, { clone, dossier = ETAT, teamclaude, dureeMs = DUREE_SESSION_MS, maintenant = () => new Date(), commande: construire = commande } = {}) {
  const c = construire(tache, { clone, teamclaude, dossier });
  const dossierSessions = join(dossier, 'sessions');
  mkdirSync(dossierSessions, { recursive: true });
  const chemin = join(dossierSessions, `${String(tache.id).replace(/:/g, '__')}.log`);
  // Le journal garde les sessions passées de la même tâche : seule la part écrite par cette session est lue.
  const debutJournal = existsSync(chemin) ? statSync(chemin).size : 0;
  const fichier = openSync(chemin, 'a');
  const processus = spawn(c.exe, c.args, { cwd: c.cwd, env: c.env, windowsHide: true, stdio: ['pipe', fichier, fichier] });
  let depassement = false;
  const minuteur = setTimeout(() => { depassement = true; void arreter(processus); }, dureeMs);
  processus.stdin.on('error', () => {});
  processus.stdin.end(prompt);
  const fin = new Promise(resolve => {
    let termine = false;
    const finir = async code => {
      if (termine) return; termine = true;
      clearTimeout(minuteur);
      if (depassement) await arreter(processus);
      closeSync(fichier);
      const journalSession = await readFile(chemin).then(b => b.subarray(debutJournal).toString('utf8')).catch(() => '');
      const sortie = journalSession.slice(-TAILLE_SORTIE);
      resolve({ code, sortie, epuisement: detecterEpuisement(texteDErreur(journalSession, code), maintenant()), depassement });
    };
    processus.on('error', e => { writeFileSync(chemin, `${message(e)}\n`, { flag: 'a' }); void finir(-1); });
    processus.on('close', code => void finir(code));
  });
  return { processus, fin };
}
