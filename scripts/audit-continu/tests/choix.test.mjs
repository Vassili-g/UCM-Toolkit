import { test } from 'node:test';
import assert from 'node:assert/strict';
const u = (id = 'u', niveau = 1) => ({ id, niveau, fichiers: [id] });
const p = (id = 'u', lentille = 'conformite', fin = '2026-01-01') => ({ unite: id, lentille, statut: 'complet', empreintes: { [id]: 'x' }, fin });
const c = (moteur = 'claude') => ({ id: 'u-001', unite: 'u', statut: 'a-juger', trouve: { moteur, date: '2026-01-01' }, jugements: [] });
const base = () => ({ carte: { unites: [u()] }, passes: [], constats: [], reservations: {}, echecs: {}, empreintesActuelles: { u: 'x', v: 'x' }, chauds: {}, moteur: 'codex', relireInchange: true, maintenant: new Date('2026-01-02T12:00:00Z') });
const { LENTILLES: TOUTES } = await import('../lib/chemins.mjs');
const TOUT_BLOQUE = Object.fromEntries(TOUTES.map(l => [`passage:u:${l}`, 2]));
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
test('choisirTache ne rend jamais une tâche à deux échecs', async () => assert.equal(await choisir({ echecs: TOUT_BLOQUE }), null));
test('choisirTache première lentille non faite', async () => assert.equal((await choisir({ passes: [p()] })).lentille, 'lecteurs-multiples'));
test('choisirTache toutes faites prend la lentille la moins récemment passée', async () => {
  const { LENTILLES } = await import('../lib/chemins.mjs');
  const passes = LENTILLES.map((l, i) => p('u', l, `2026-01-${String(i + 1).padStart(2, '0')}`)); passes.push(p('u', 'conformite', '2026-02-01'));
  assert.equal((await choisir({ passes })).lentille, 'lecteurs-multiples');
});
test('choisirTache null quand rien disponible', async () => assert.equal(await choisir({ carte: { unites: [] } }), null));
test('choisirTache ignore un jugement réservé ou bloqué', async () => {
  assert.equal((await choisir({ constats: [c()], reservations: { 'jugement:u-001': { ...reservation, type: 'jugement', constat: 'u-001', unite: undefined } } })).type, 'passage');
  assert.equal((await choisir({ constats: [c()], echecs: { 'jugement:u-001': 2 } })).type, 'passage');
});
test('choisirTache ne reprend jamais une réservation à deux échecs', async () => assert.equal(await choisir({ reservations: { 'passage:u:conformite': { ...reservation, debut: '2026-01-02T09:00:00Z' } }, echecs: TOUT_BLOQUE }), null));
test('choisirTache Claude juge son propre constat avec Opus, une seule fois', async () => {
  const t = await choisir({ moteur: 'claude', carte: { unites: [u('u', 3)] }, constats: [c('claude')] });
  assert.equal(t.type, 'jugement'); assert.equal(t.modele, 'opus');
  assert.equal((await choisir({ moteur: 'claude', constats: [{ ...c('claude'), statut: 'a-valider', jugements: [{ moteur: 'claude' }] }] })).type, 'passage');
});
test('choisirTache Codex donne le second avis sur un bloquant que Claude a trouvé et jugé', async () => {
  const seul = (gravite, extra = []) => ({ ...c('claude'), statut: 'confirme', jugements: [{ moteur: 'claude', statut: 'confirme', gravite }, ...extra] });
  assert.equal((await choisir({ constats: [seul('bloquant')] })).type, 'jugement');
  assert.equal((await choisir({ constats: [seul('majeur')] })).type, 'passage');
  assert.equal((await choisir({ constats: [seul('bloquant', [{ moteur: 'codex', gravite: 'bloquant' }])] })).type, 'passage');
  assert.equal((await choisir({ moteur: 'claude', constats: [seul('bloquant')] })).type, 'passage');
  assert.equal((await choisir({ constats: [{ ...seul('bloquant'), trouve: { moteur: 'codex', date: '2026-01-01' } }] })).type, 'passage');
});
test('choisirTache reprend une tâche coupée avant un nouveau jugement', async () => assert.deepEqual((await choisir({ constats: [c()], reservations: { 'jugement:u-009': { type: 'jugement', unite: 'u', constat: 'u-009', moteur: 'codex', modele: 'm', debut: '2026-01-02T09:00:00Z' } } })).constats, ['u-009']));
test('choisirTache juge ensemble cinq constats au plus d’une même unité, les plus graves d’abord', async () => {
  const k = (id, categorie, unite = 'u') => ({ ...c('claude'), id, unite, categorie });
  const constats = [k('u-1', 'dette'), k('v-1', 'bug', 'v'), ...[2, 3, 4, 5, 6].map(n => k(`u-${n}`, 'bug'))];
  const carte = { unites: [u(), u('v', 2)] };
  const t = await choisir({ carte, constats });
  assert.equal(t.id, 'jugement:u-2'); assert.deepEqual(t.constats, ['u-2', 'u-3', 'u-4', 'u-5', 'u-6']);
  const reservations = { [t.id]: { ...t, moteur: 'claude', debut: '2026-01-02T11:30:00Z' } };
  assert.deepEqual((await choisir({ carte, constats, reservations })).constats, ['v-1'], 'un bug de niveau 2 passe avant une dette de niveau 1');
});
test('choisirTache ne relit pas une unité de niveau 3 inchangée, sauf réglage', async () => {
  const carte = { unites: [u('u', 3)] };
  assert.equal(await choisir({ carte, passes: [p()], relireInchange: false }), null);
  assert.equal((await choisir({ carte, passes: [p()], relireInchange: false, empreintesActuelles: { u: 'y' } })).unite, 'u');
  assert.equal((await choisir({ carte, relireInchange: false })).unite, 'u');
});
test('choisirTache donne toutes ses lentilles à une unité critique inchangée, puis s’arrête', async () => {
  const { lentillesDe } = await import('../lib/chemins.mjs');
  const passes = [];
  for (const attendue of lentillesDe('u')) {
    const t = await choisir({ carte: { unites: [u('u', 2)] }, passes, relireInchange: false });
    assert.equal(t.lentille, attendue);
    passes.push(p('u', attendue));
  }
  assert.equal(await choisir({ carte: { unites: [u('u', 2)] }, passes, relireInchange: false }), null);
});
test('choisirTache passe à la lentille suivante quand une passe est bloquée', async () => {
  const echecs = { 'passage:u:lecteurs-multiples': 2 };
  assert.equal((await choisir({ echecs, relireInchange: false })).lentille, 'conformite');
});
test('choisirTache alterne recherche critique et jugements secondaires, jamais avant un défaut critique', async () => {
  const carte = { unites: [u(), u('v', 3)] };
  const juge = { ...c('claude'), id: 'v-009', unite: 'v', statut: 'confirme', jugements: [{ moteur: 'claude', date: '2026-01-02' }] };
  const secondaire = { ...c('claude'), id: 'v-001', unite: 'v', categorie: 'bug' };
  const passe = fin => [{ ...p('u', 'conformite', fin), moteur: 'claude' }];
  const options = { moteur: 'claude', carte, relireInchange: false };
  assert.equal((await choisir({ ...options, constats: [juge, secondaire], passes: passe('2026-01-01') })).type, 'passage');
  assert.equal((await choisir({ ...options, constats: [juge, secondaire], passes: passe('2026-01-03') })).type, 'jugement');
  assert.equal((await choisir({ ...options, constats: [juge, secondaire, { ...c('claude'), categorie: 'bug' }], passes: passe('2026-01-01') })).id, 'jugement:u-001');
});
test('elaguer retire d’une réservation les constats déjà jugés', async () => {
  const { elaguer } = await import('../lib/choix.mjs');
  const r = { type: 'jugement', unite: 'u', moteur: 'claude', constats: ['u-001', 'u-002'] };
  const constats = [c(), { ...c(), id: 'u-002', statut: 'rejete' }];
  assert.deepEqual(elaguer({ a: r, b: { ...r, constats: ['u-002'] }, c: reservation, d: { type: 'jugement', unite: 'u', moteur: 'claude', constat: 'u-001' } }, constats),
    { a: { ...r, constats: ['u-001'] }, c: reservation, d: { type: 'jugement', unite: 'u', moteur: 'claude', constats: ['u-001'] } });
});
test('choisirTache fait relire par Codex, sans passe neuve à faire, ce que Claude seul a lu', async () => {
  const { convientA, lentillesDe, LENTILLES_CROISEES } = await import('../lib/chemins.mjs');
  const passes = lentillesDe('u').map(l => ({ ...p('u', l), moteur: 'claude' }));
  const options = { passes, relireInchange: false };
  const t = await choisir(options);
  assert.equal(t.id, `relecture:u:${LENTILLES_CROISEES.find(l => convientA(l, 'u'))}`); assert.equal(t.croisee, true); assert.equal(t.type, 'passage');
  assert.equal(await choisir({ ...options, carte: { unites: [u('u', 3)] } }), null);
  assert.equal(await choisir({ ...options, passes: [...passes, ...LENTILLES_CROISEES.map(l => ({ ...p('u', l), moteur: 'codex' }))] }), null);
  assert.equal((await choisir({ ...options, reservations: { [t.id]: { ...t, debut: '2026-01-02T09:00:00Z' } } })).croisee, true, 'une relecture coupée reste une relecture');
});
test('choisirTache fait relire par Opus chaque unité critique, une lentille après l’autre, puis s’arrête', async () => {
  const { convientA, lentillesDe, LENTILLES_APPROFONDIES } = await import('../lib/chemins.mjs');
  const passes = lentillesDe('u').map(l => ({ ...p('u', l), moteur: 'claude' }));
  const options = { moteur: 'claude', relireInchange: false };
  assert.equal((await choisir({ ...options, passes: passes.slice(1) })).modele, 'sonnet', 'une passe neuve passe avant');
  assert.ok(!convientA('parcours', 'u'), 'une lentille réservée ne relit que ses unités');
  for (const lentille of LENTILLES_APPROFONDIES.filter(l => convientA(l, 'u'))) {
    const t = await choisir({ ...options, passes });
    assert.deepEqual([t.id, t.lentille, t.modele, t.croisee, t.approfondie], [`approfondie:u:${lentille}`, lentille, 'opus', true, true]);
    assert.equal((await choisir({ ...options, passes, reservations: { [t.id]: { ...t, debut: '2026-01-02T09:00:00Z' } } })).approfondie, true, 'une relecture coupée reste approfondie');
    passes.push({ ...p('u', lentille), moteur: 'claude', croisee: true, approfondie: true });
  }
  assert.equal(await choisir({ ...options, passes }), null);
  assert.equal(await choisir({ ...options, carte: { unites: [u('u', 3)] }, passes: passes.slice(0, 1) }), null);
});
