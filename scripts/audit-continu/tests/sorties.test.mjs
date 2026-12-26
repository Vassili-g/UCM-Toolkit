import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const unite = { id: 'u', fichiers: ['a.ts', 'b.ts'] };
const brut = { categorie: 'bug', lieu: 'a.ts:1', scenario: { entree: 'x', observe: 'y', attendu: 'z' }, effet: 'perte' };
const passage = () => ({ fichiers_lus: ['a.ts', 'b.ts'], constats: [brut] });
for (const [nom, json, ok] of [
  ['refuse sans fichiers_lus', { constats: [] }, false],
  ['refuse lieu hors unité', { ...passage(), constats: [{ ...brut, lieu: 'c.ts:1' }] }, false],
  ['refuse plus de cinq constats', { ...passage(), constats: Array(6).fill(brut) }, false],
  ['refuse catégorie inconnue', { ...passage(), constats: [{ ...brut, categorie: 'inconnue' }] }, false],
  ['accepte sans constat', { fichiers_lus: ['a.ts'], constats: [] }, true],
  ['accepte un test et une référence lus', { ...passage(), fichiers_lus: ['a.ts', 'b.ts', 'tests/a.test.ts', 'docs/FORMAT.md'] }, true],
  ['accepte un lieu en plage', { ...passage(), constats: [{ ...brut, lieu: 'a.ts:12-30' }] }, true],
  ['refuse scénario incomplet', { ...passage(), constats: [{ ...brut, scenario: {} }] }, false],
]) test(`validerPassage ${nom}`, async () => assert.equal((await import('../lib/sorties.mjs')).validerPassage(json, unite).ok, ok));
async function contexte(t) {
  const dossier = await mkdtemp(join(tmpdir(), 'audit-sortie-')); t.after(() => rm(dossier, { recursive: true, force: true }));
  await writeFile(join(dossier, 'carte.json'), JSON.stringify({ unites: [unite] }));
  return { dossier, commit: 'abc', empreintes: { 'a.ts': 'x', 'b.ts': 'y' }, debut: '2026-01-01', fin: '2026-01-02', moteur: 'codex', modele: 'gpt-6.1-sol' };
}
const tache = { id: 'passage:u:conformite', type: 'passage', unite: 'u', lentille: 'conformite' };
test('integrerPassage numérote les constats à la suite des existants', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, passage(), ctx); await integrerPassage(tache, passage(), ctx);
  for (const id of ['u-001', 'u-002']) { const c = JSON.parse(await readFile(join(ctx.dossier, 'constats', `${id}.json`), 'utf8')); assert.equal(c.id, id); assert.equal(c.statut, 'a-juger'); }
});
test('integrerPassage marque partiel quand un fichier manque', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const { lirePasses } = await import('../lib/registre.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, { ...passage(), fichiers_lus: ['a.ts'] }, ctx); assert.equal((await lirePasses(ctx))[0].statut, 'partiel');
});
test('integrerPassage rejette une sortie invalide sans inscrire de passe', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const { lirePasses } = await import('../lib/registre.mjs'); const ctx = await contexte(t);
  await assert.rejects(integrerPassage(tache, {}, ctx)); assert.deepEqual(await lirePasses(ctx), []);
  assert.equal(JSON.parse(await readFile(join(ctx.dossier, 'echecs.json'), 'utf8'))[tache.id], 1);
});
test('integrerJugement copie preuve et patch et fixe le statut', async t => {
  const { integrerPassage, integrerJugement } = await import('../lib/sorties.mjs'); const ctx = await contexte(t); await integrerPassage(tache, passage(), ctx);
  const dossierSortie = join(ctx.dossier, 'sortie'); await mkdir(dossierSortie); await writeFile(join(dossierSortie, 'u-001.test.ts'), 'preuve'); await writeFile(join(dossierSortie, 'u-001.patch'), 'patch');
  await integrerJugement({ constat: 'u-001' }, { statut: 'confirme', raison: 'test exécuté' }, { ...ctx, dossierSortie, moteur: 'claude', modele: 'opus', date: ctx.fin });
  assert.equal(await readFile(join(ctx.dossier, 'preuves/u-001.test.ts'), 'utf8'), 'preuve'); assert.equal(await readFile(join(ctx.dossier, 'patchs/u-001.patch'), 'utf8'), 'patch');
  const c = JSON.parse(await readFile(join(ctx.dossier, 'constats/u-001.json'), 'utf8')); assert.equal(c.statut, 'confirme'); assert.equal(c.jugements[0].preuve, 'preuves/u-001.test.ts');
});
test('integrerJugement ajoute le deuxième jugement sans écraser le premier', async t => {
  const { integrerPassage, integrerJugement } = await import('../lib/sorties.mjs'); const ctx = await contexte(t); await integrerPassage(tache, passage(), ctx);
  await integrerJugement({ constat: 'u-001' }, { statut: 'a-valider', raison: 'doute' }, ctx);
  await integrerJugement({ constat: 'u-001' }, { statut: 'rejete', raison: 'preuve' }, ctx);
  const c = JSON.parse(await readFile(join(ctx.dossier, 'constats/u-001.json'), 'utf8')); assert.equal(c.jugements.length, 2); assert.equal(c.jugements[0].statut, 'a-valider'); assert.equal(c.statut, 'rejete');
});
test('integrerSynthese rejette le doublon avec sa raison et remplace la question', async t => {
  const { integrerPassage, integrerSynthese } = await import('../lib/sorties.mjs'); const ctx = await contexte(t); await integrerPassage(tache, { ...passage(), constats: [brut, brut] }, ctx);
  const question = { situation: 's', exemple: 'e', comportementA: 'a', comportementB: 'b', recommandation: 'a' };
  await integrerSynthese({ pistes: [], doublons: [['u-001', 'u-002']], questions: { 'u-001': question } }, ctx);
  const lire = async id => JSON.parse(await readFile(join(ctx.dossier, `constats/${id}.json`), 'utf8'));
  assert.equal((await lire('u-002')).statut, 'rejete'); assert.equal((await lire('u-002')).raison, 'doublon de u-001'); assert.deepEqual((await lire('u-001')).question, question);
});
test('integrerSynthese refuse une piste mal formée sans modifier les constats', async t => {
  const { integrerPassage, integrerSynthese } = await import('../lib/sorties.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, { ...passage(), constats: [brut, brut] }, ctx);
  await assert.rejects(integrerSynthese({ pistes: [null], doublons: [['u-001', 'u-002']], questions: {} }, ctx));
  assert.equal(JSON.parse(await readFile(join(ctx.dossier, 'constats/u-002.json'), 'utf8')).statut, 'a-juger');
});
test('integrerJugement refuse une sortie mal formée et compte un échec', async t => {
  const { integrerPassage, integrerJugement } = await import('../lib/sorties.mjs'); const ctx = await contexte(t); await integrerPassage(tache, passage(), ctx);
  await assert.rejects(integrerJugement({ id: 'jugement:u-001', constat: 'u-001' }, { statut: 'question', raison: 'doute' }, ctx));
  assert.equal(JSON.parse(await readFile(join(ctx.dossier, 'echecs.json'), 'utf8'))['jugement:u-001'], 1);
  assert.equal(JSON.parse(await readFile(join(ctx.dossier, 'constats/u-001.json'), 'utf8')).jugements.length, 0);
});

test('normaliser déballe les listes de ConvertTo-Json', async () => {
  const { normaliser } = await import('../lib/sorties.mjs');
  assert.deepEqual(normaliser({ fichiers_lus: { value: ['a.ts'], Count: 1 }, constats: { value: [{ x: { value: [1], Count: 1 } }], Count: 1 }, autre: { value: 2, n: 1 } }),
    { fichiers_lus: ['a.ts'], constats: [{ x: [1] }], autre: { value: 2, n: 1 } });
});

test('normaliser aplatit une enveloppe en tête de liste', async () => {
  const { normaliser } = await import('../lib/sorties.mjs');
  assert.deepEqual(normaliser({ fichiers_lus: [{ value: ['a.ts', 'b.ts'], Count: 2 }, 'c.test.ts'] }), { fichiers_lus: ['a.ts', 'b.ts', 'c.test.ts'] });
});

test('integrerPassage cumule les fichiers lus des passes partielles', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const { lirePasses } = await import('../lib/registre.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, { fichiers_lus: ['a.ts'], constats: [] }, ctx);
  await integrerPassage(tache, { fichiers_lus: ['b.ts'], constats: [] }, ctx);
  assert.deepEqual((await lirePasses(ctx)).map(p => p.statut), ['partiel', 'complet']);
});
test('integrerPassage oublie un fichier lu qui a changé depuis', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const { lirePasses } = await import('../lib/registre.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, { fichiers_lus: ['a.ts'], constats: [] }, ctx);
  await integrerPassage(tache, { fichiers_lus: ['b.ts'], constats: [] }, { ...ctx, empreintes: { 'a.ts': 'change', 'b.ts': 'y' } });
  assert.equal((await lirePasses(ctx))[1].statut, 'partiel');
});
test('integrerPassage compte un échec quand une passe partielle ne lit aucun fichier nouveau', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const ctx = await contexte(t);
  const lire = async () => { try { return JSON.parse(await readFile(join(ctx.dossier, 'echecs.json'), 'utf8'))[tache.id]; } catch { return undefined; } };
  await integrerPassage(tache, { fichiers_lus: ['a.ts'], constats: [] }, ctx);
  assert.equal(await lire(), undefined);
  await integrerPassage(tache, { fichiers_lus: ['a.ts'], constats: [] }, ctx);
  assert.equal(await lire(), 1);
});
for (const [resultat, categorie, statut] of [['echoue', 'bug', 'confirme'], ['passe', 'bug', 'a-valider'], ['absent', 'bug', 'a-valider'], ['illisible', 'bug', 'a-valider'], [null, 'bug', 'confirme'], ['absent', 'dette', 'confirme']])
  test(`integrerJugement rejoue la preuve : ${resultat} pour ${categorie} donne ${statut}`, async t => {
    const { integrerPassage, integrerJugement } = await import('../lib/sorties.mjs'); const ctx = await contexte(t);
    await integrerPassage(tache, { ...passage(), constats: [{ ...brut, categorie }] }, ctx);
    const c = await integrerJugement({ id: 'jugement:u-001', constat: 'u-001' }, { statut: 'confirme', raison: 'prouvé' }, { ...ctx, dossierSortie: ctx.dossier, eprouver: async () => resultat });
    assert.equal(c.statut, statut);
  });
test('integrerPassage d’une relecture croisée note le défaut déjà ouvert et ne garde que le nouveau', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const { lirePasses } = await import('../lib/registre.mjs'); const ctx = await contexte(t);
  await integrerPassage(tache, passage(), { ...ctx, moteur: 'claude' });
  const relecture = { ...tache, id: 'relecture:u:conformite', croisee: true };
  await integrerPassage(relecture, { ...passage(), constats: [{ ...brut, lieu: 'a.ts:16' }, { ...brut, lieu: 'a.ts:17' }, { ...brut, lieu: 'b.ts:1' }] }, ctx);
  const passe = (await lirePasses(ctx))[1];
  assert.deepEqual(passe.retrouves.map(r => r.id), ['u-001']); assert.deepEqual(passe.constats, ['u-002', 'u-003']); assert.equal(passe.statut, 'complet');
});
test('integrerPassage range le constat d’un parcours dans l’unité du fichier fautif', async t => {
  const { integrerPassage } = await import('../lib/sorties.mjs'); const ctx = await contexte(t);
  await writeFile(join(ctx.dossier, 'carte.json'), JSON.stringify({ unites: [unite, { id: 'v', fichiers: ['c.ts'] }] }));
  const constats = [{ ...brut, lieu: 'c.ts:4' }, brut];
  const passe = await integrerPassage({ ...tache, id: 'passage:u:parcours', lentille: 'parcours' }, { ...passage(), constats }, ctx);
  assert.deepEqual(passe.constats, ['v-001', 'u-001']);
  assert.equal(JSON.parse(await readFile(join(ctx.dossier, 'constats/v-001.json'), 'utf8')).unite, 'v');
  await assert.rejects(integrerPassage(tache, { ...passage(), constats }, ctx), 'une autre lentille reste dans son unité');
});
