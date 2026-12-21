import { test } from 'node:test';
import assert from 'node:assert/strict';
const u = (id = 'u', niveau = 1) => ({ id, niveau, fichiers: [id] });
const p = (id = 'u', lentille = 'conformite', fin = '2026-01-01') => ({ unite: id, lentille, statut: 'complet', empreintes: { [id]: 'x' }, fin });
const c = (moteur = 'claude') => ({ id: 'u-001', unite: 'u', statut: 'a-juger', trouve: { moteur, date: '2026-01-01' }, jugements: [] });
const base = () => ({ carte: { unites: [u()] }, passes: [], constats: [], reservations: {}, echecs: {}, empreintesActuelles: { u: 'x', v: 'x' }, chauds: {}, moteur: 'codex', maintenant: new Date('2026-01-02T12:00:00Z') });
async function choisir(options = {}) { return (await import('../lib/choix.mjs')).choisirTache({ ...base(), ...options }); }
test('choisirTache jugement avant passage', async () => assert.equal((await choisir({ constats: [c()] })).type, 'jugement'));
test('choisirTache Codex ne juge jamais son constat', async () => assert.equal((await choisir({ constats: [c('codex')] })).type, 'passage'));
for (const [moteur, niveau, modele] of [['claude', 1, 'opus'], ['claude', 2, 'sonnet'], ['codex', 1, 'gpt-6.1-sol']]) test(`choisirTache jugement ${moteur} niveau ${niveau} modèle ${modele}`, async () => assert.equal((await choisir({ moteur, carte: { unites: [u('u', niveau)] }, constats: [c(moteur === 'codex' ? 'claude' : 'codex')] })).modele, modele));
test('choisirTache utilise le dernier jugement pour alterner', async () => assert.equal((await choisir({ constats: [{ ...c('codex'), statut: 'a-valider', jugements: [{ moteur: 'claude' }] }] })).type, 'jugement'));
test('choisirTache jamais lues dans l’ordre des niveaux', async () => assert.equal((await choisir({ carte: { unites: [u('v', 2), u()] } })).unite, 'u'));
test('choisirTache niveau 3 jamais lu avant une seconde passe de niveau 1', async () => assert.equal((await choisir({ carte: { unites: [u(), u('v', 3)] }, passes: [p()] })).unite, 'v'));
test('choisirTache niveau 1 revient avant niveau 2 à passes égales', async () => assert.equal((await choisir({ carte: { unites: [u('v', 2), u()] }, passes: [p(), p('v')] })).unite, 'u'));
test('choisirTache niveau 1 à quatre passes avant niveau 3 à une, pas à cinq', async () => {
  const quatre = [1, 2, 3, 4].map(() => p()); const cinq = [...quatre, p()];
  assert.equal((await choisir({ carte: { unites: [u('v', 3), u()] }, passes: [...quatre, p('v')] })).unite, 'u');
  assert.equal((await choisir({ carte: { unites: [u('v', 3), u()] }, passes: [...cinq, p('v')] })).unite, 'v');
});
test('choisirTache au plus deux jugements par constat', async () => assert.equal((await choisir({ constats: [{ ...c('codex'), statut: 'a-valider', jugements: [{ moteur: 'codex' }, { moteur: 'claude' }] }] })).type, 'passage'));
test('choisirTache jamais avant perimee', async () => assert.equal((await choisir({ carte: { unites: [u(), u('v')] }, passes: [p()], empreintesActuelles: { u: 'y' } })).unite, 'v'));
test('choisirTache perimee avant lue', async () => assert.equal((await choisir({ carte: { unites: [u(), u('v')] }, passes: [p(), p('v')], empreintesActuelles: { u: 'x', v: 'y' } })).unite, 'v'));
test('choisirTache moins de passes avant chauds', async () => assert.equal((await choisir({ carte: { unites: [u(), u('v')] }, passes: [p(), p(), p('v')], chauds: { u: 99 } })).unite, 'v'));
test('choisirTache plus de chauds à état et passes égaux', async () => assert.equal((await choisir({ carte: { unites: [u(), u('v')] }, chauds: { v: 10 } })).unite, 'v'));
const reservation = { type: 'passage', unite: 'u', lentille: 'conformite', moteur: 'codex', modele: 'gpt-6.1-sol', debut: '2026-01-02T11:00:00Z' };
test('choisirTache saute une unité réservée', async () => assert.equal(await choisir({ reservations: { 'passage:u:conformite': reservation } }), null));
test('choisirTache reprend une réservation de plus de 2 heures avec le même moteur', async () => assert.equal((await choisir({ reservations: { 'passage:u:conformite': { ...reservation, debut: '2026-01-02T09:00:00Z' } } })).id, 'passage:u:conformite'));
test('choisirTache ne reprend pas une réservation de l’autre moteur', async () => assert.equal(await choisir({ reservations: { 'passage:u:conformite': { ...reservation, moteur: 'claude', debut: '2026-01-02T09:00:00Z' } } }), null));
test('choisirTache ne rend jamais une tâche à deux échecs', async () => assert.equal(await choisir({ echecs: { 'passage:u:conformite': 2 } }), null));
test('choisirTache première lentille non faite', async () => assert.equal((await choisir({ passes: [p()] })).lentille, 'cas-limites'));
test('choisirTache toutes faites prend la lentille la moins récemment passée', async () => {
  const { LENTILLES } = await import('../lib/chemins.mjs');
  const passes = LENTILLES.map((l, i) => p('u', l, `2026-01-${String(i + 1).padStart(2, '0')}`)); passes.push(p('u', 'conformite', '2026-02-01'));
  assert.equal((await choisir({ passes })).lentille, 'cas-limites');
});
test('choisirTache null quand rien disponible', async () => assert.equal(await choisir({ carte: { unites: [] } }), null));
test('choisirTache ignore un jugement réservé ou bloqué', async () => {
  assert.equal((await choisir({ constats: [c()], reservations: { 'jugement:u-001': { ...reservation, type: 'jugement', constat: 'u-001', unite: undefined } } })).type, 'passage');
  assert.equal((await choisir({ constats: [c()], echecs: { 'jugement:u-001': 2 } })).type, 'passage');
});
test('choisirTache ne reprend jamais une réservation à deux échecs', async () => assert.equal(await choisir({ reservations: { 'passage:u:conformite': { ...reservation, debut: '2026-01-02T09:00:00Z' } }, echecs: { 'passage:u:conformite': 2 } }), null));
