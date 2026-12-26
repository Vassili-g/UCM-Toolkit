import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { construirePrompt, construireSortie, preparerPrompt } from '../lib/prompts.mjs';

async function contexte(t, { carteUnite = {}, constats = [], comportements = [], progression, pistes } = {}) {
  const dossier = await mkdtemp(join(tmpdir(), 'audit-prompts-'));
  t.after(() => rm(dossier, { recursive: true, force: true }));
  const clone = join(dossier, 'clone');
  await mkdir(clone, { recursive: true });
  await writeFile(join(clone, 'a.ts'), 'un\ndeux\ntrois\n');
  const unite = { id: 'u1', promesse: 'La promesse.', niveau: 1, fichiers: ['a.ts'], tests: ['t.test.ts'], references: ['FORMAT.md#x'], lignes: 3, ...carteUnite };
  await writeFile(join(dossier, 'carte.json'), JSON.stringify({ unites: [unite] }));
  await mkdir(join(dossier, 'constats'), { recursive: true });
  for (const c of constats) await writeFile(join(dossier, 'constats', `${c.id}.json`), JSON.stringify(c));
  await writeFile(join(dossier, 'comportements-voulus.json'), JSON.stringify(comportements));
  if (pistes) await writeFile(join(dossier, 'pistes.json'), JSON.stringify(pistes));
  if (progression) {
    await mkdir(join(dossier, 'progression'), { recursive: true });
    await writeFile(join(dossier, 'progression', 'passage__u1__conformite.json'), JSON.stringify(progression));
  }
  return { dossier, clone, maintenant: () => new Date(2026, 11, 21, 10, 0) };
}
const constat = (id, statut, extra = {}) => ({ id, unite: 'u1', lentille: 'ecriture', categorie: 'bug', lieu: 'a.ts:2', scenario: { entree: 'x', observe: 'y', attendu: 'z' }, effet: `effet ${id}`, trouve: { moteur: 'codex', modele: 'm', tache: 't', date: '2026-12-20' }, statut, jugements: [], ...extra });
const passage = { id: 'passage:u1:conformite', type: 'passage', unite: 'u1', lentille: 'conformite', moteur: 'codex', modele: 'm' };

test('un passage rend un texte sans marqueur, avec lignes et lentille', async t => {
  const c = await contexte(t);
  const texte = construirePrompt(passage, c);
  assert.ok(!texte.includes('{{'));
  assert.match(texte, /- a\.ts \(3 lignes\)/);
  assert.match(texte, /_local\/audit-sortie\/passage__u1__conformite/);
  assert.match(texte, /Comparer le code aux règles écrites/);
});
test('un jugement rend un texte sans marqueur et sans les jugements du constat', async t => {
  const c = await contexte(t, { constats: [constat('u1-001', 'a-juger', { jugements: [{ moteur: 'claude', statut: 'a-valider', raison: 'RAISON-PRECEDENTE' }] })] });
  const texte = construirePrompt({ id: 'jugement:u1-001', type: 'jugement', unite: 'u1', constat: 'u1-001', moteur: 'claude', modele: 'opus' }, c);
  assert.ok(!texte.includes('{{'));
  assert.match(texte, /"id": "u1-001"/);
  assert.match(texte, /RAISON-PRECEDENTE/);
  assert.equal((texte.match(/RAISON-PRECEDENTE/g) ?? []).length, 1);
});
test('une synthèse rend un texte sans marqueur', async t => {
  const c = await contexte(t, { constats: [constat('u1-001', 'confirme'), constat('u1-002', 'rejete')] });
  const texte = construirePrompt({ id: 'synthese:2026-12-21', type: 'synthese', moteur: 'claude', modele: 'sonnet' }, c);
  assert.ok(!texte.includes('{{'));
  assert.match(texte, /2026-12-21/);
  assert.match(texte, /u1-001/);
  assert.doesNotMatch(texte, /u1-002/);
});
test('une liste vide s’écrit « Aucun. »', async t => {
  const c = await contexte(t, { carteUnite: { tests: [] } });
  const texte = construirePrompt(passage, c);
  assert.match(texte, /\n {0,2}Aucun\.\n/);
  assert.match(texte, /Constats ouverts[^]*\nAucun\.\n/);
});
test('les constats ouverts de l’unité et les comportements voulus (unité ou sans unité) sont listés', async t => {
  const c = await contexte(t, {
    constats: [constat('u1-001', 'confirme'), constat('u1-002', 'rejete'), constat('u1-003', 'question')],
    comportements: [{ id: 'c1', unite: 'u1', description: 'DE-U1', source: 's1' }, { id: 'c2', description: 'SANS-UNITE', source: 's2' }, { id: 'c3', unite: 'autre', description: 'AUTRE', source: 's3' }],
  });
  const texte = construirePrompt(passage, c);
  assert.match(texte, /- u1-001, bug, a\.ts:2 : effet u1-001/);
  assert.match(texte, /- u1-003, bug/);
  assert.doesNotMatch(texte, /u1-002/);
  assert.match(texte, /DE-U1/);
  assert.match(texte, /SANS-UNITE/);
  assert.doesNotMatch(texte, /AUTRE/);
});
test('la progression présente est reprise, absente elle est signalée', async t => {
  const avec = await contexte(t, { progression: { fichiers_lus: ['a.ts'], constats: [], note: 'NOTE-COUPEE' } });
  const t1 = construirePrompt(passage, avec);
  assert.match(t1, /Une session précédente a été coupée\. Reprends à partir de cet état :/);
  assert.match(t1, /NOTE-COUPEE/);
  const sans = await contexte(t);
  const t2 = construirePrompt(passage, sans);
  assert.match(t2, /Aucune session précédente\./);
  assert.doesNotMatch(t2, /a été coupée/);
});
test('une tâche inconnue ou un modèle avec un marqueur inconnu lève une erreur', async t => {
  const c = await contexte(t);
  assert.throws(() => construirePrompt({ ...passage, type: 'inconnu' }, c), /type/i);
  assert.throws(() => construirePrompt(passage, { ...c, modeles: { passage: 'Texte {{inconnu}}' } }), /inconnu/);
});
test('construireSortie donne le chemin relatif sans deux-points', () => {
  assert.equal(construireSortie('jugement:u1-001'), '_local/audit-sortie/jugement__u1-001');
});
test('un passage marque les fichiers déjà lus par une passe partielle', async t => {
  const c = await contexte(t, { carteUnite: { fichiers: ['a.ts', 'b.ts'] } });
  await writeFile(join(c.clone, 'b.ts'), 'un\n');
  const sha = createHash('sha1').update('un\ndeux\ntrois\n').digest('hex');
  await writeFile(join(c.dossier, 'registre.jsonl'), `${JSON.stringify({ unite: 'u1', lentille: 'conformite', statut: 'partiel', lus: ['a.ts'], empreintes: { 'a.ts': sha } })}\n`);
  const texte = construirePrompt(passage, c);
  assert.match(texte, /- a\.ts \(3 lignes\), déjà lu/);
  assert.match(texte, /- b\.ts \(1 lignes\), fourni\n/);
  assert.match(texte, /<fichier chemin="b\.ts">\n1\tun\n<\/fichier>/);
  assert.doesNotMatch(texte, /<fichier chemin="a\.ts">/);
  assert.deepEqual(preparerPrompt(passage, c).fournis, ['b.ts']);
});
test('un lot de jugements porte chaque constat et un seul extrait pour deux lieux voisins', async t => {
  const c = await contexte(t, { constats: [constat('u1-001', 'a-juger'), constat('u1-002', 'a-juger', { lieu: 'a.ts:3' })] });
  const texte = construirePrompt({ id: 'jugement:u1-001', type: 'jugement', unite: 'u1', constats: ['u1-001', 'u1-002'], moteur: 'claude', modele: 'opus' }, c);
  assert.match(texte, /"id": "u1-002"/);
  assert.equal(texte.match(/<extrait /g).length, 1);
  assert.match(texte, /<extrait chemin="a\.ts" lignes="1-4">\n1\tun\n2\tdeux/);
});
test('une relecture croisée ne montre pas les constats ouverts et fournit tout le code', async t => {
  const c = await contexte(t, { constats: [constat('u1-001', 'confirme')] });
  const empreinte = createHash('sha1').update('un\ndeux\ntrois\n').digest('hex');
  await writeFile(join(c.dossier, 'registre.jsonl'), `${JSON.stringify({ unite: 'u1', lentille: 'conformite', statut: 'partiel', lus: ['a.ts'], empreintes: { 'a.ts': empreinte } })}\n`);
  assert.match(construirePrompt(passage, c), /u1-001/);
  const { prompt, fournis } = preparerPrompt({ ...passage, id: 'relecture:u1:conformite', croisee: true }, c);
  assert.doesNotMatch(prompt, /u1-001/); assert.deepEqual(fournis, ['a.ts']);
});
test('la méthode approfondie et les défauts prouvés ailleurs ne vont qu’aux relectures qui les demandent', async t => {
  const c = await contexte(t, { constats: [constat('u2-001', 'corrige', { unite: 'u2', lieu: 'b.ts:9' }), constat('u2-002', 'rejete', { unite: 'u2', lieu: 'c.ts:9' }), constat('u1-001', 'confirme')] });
  const texte = construirePrompt({ ...passage, id: 'approfondie:u1:variantes', lentille: 'variantes', moteur: 'claude', modele: 'opus', croisee: true, approfondie: true }, c);
  assert.match(texte, /## Relecture approfondie/); assert.match(texte, /b\.ts:9 : y Effet : effet u2-001/);
  assert.doesNotMatch(texte, /c\.ts:9/); assert.doesNotMatch(texte, /effet u1-001/);
  assert.doesNotMatch(construirePrompt(passage, c), /Relecture approfondie|b\.ts:9/);
});
