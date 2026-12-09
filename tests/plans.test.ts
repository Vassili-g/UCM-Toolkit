/**
 * Lecture des plans : lots, marques, groupe, état, lot suivant et date du dernier lot.
 * `PLAN-INVENTAIRE.md` sert de plan réel : ses cases indentées ne sont pas des lots.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { dateDuDernierLot, etapesEnCours, etatDuPlan, lireLePlan, lotEstPret, lotSuivant, lotsEnCours } from '../docs/inventaire/plans';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAN_INVENTAIRE = path.join(RACINE, 'docs/notes/Recherches/Evolutions globales/PLAN-INVENTAIRE.md');

test('un hash local, le numéro et le texte sont lus', () => {
  const [lot] = lireLePlan('- [x] 3 (bd04e26a). Texte.');
  assert.deepEqual(
    { numero: lot.numero, fait: lot.fait, hashes: lot.hashes, marque: lot.marque, texte: lot.texte },
    { numero: '3', fait: true, hashes: [{ depot: null, hash: 'bd04e26a' }], marque: null, texte: 'Texte.' },
  );
});

test('un hash de dépôt garde le nom du dépôt', () => {
  const [lot] = lireLePlan('- [x] 1 (intencial-library@62d32976). Socle.');
  assert.deepEqual(lot.hashes, [{ depot: 'intencial-library', hash: '62d32976' }]);
});

test('une parenthèse de hash seuls, ailleurs dans la case, est lue ; une parenthèse mêlée de texte ne l’est pas', () => {
  const [lot] = lireLePlan('- [x] 4.1 Documents. Dépend de : 3.2 (Q1). (3be281e8, faa53edc)');
  assert.deepEqual(lot.hashes, [{ depot: null, hash: '3be281e8' }, { depot: null, hash: 'faa53edc' }]);
  const [mele] = lireLePlan('- [x] 4.3 Publication (run 4768353166, core 0.19.42).');
  assert.deepEqual(mele.hashes, []);
});

test("le texte de la parenthèse qui n'est pas une marque est ignoré", () => {
  const [lot] = lireLePlan('- [x] 8 (21b78694, publiés : core 0.17.1). Publication.');
  assert.deepEqual(lot.hashes, [{ depot: null, hash: '21b78694' }]);
  assert.equal(lot.marque, null);
  assert.equal(lot.texte, 'Publication.');
});

test('mainteneur et attend Pn sont des marques', () => {
  const [a, b] = lireLePlan('- [ ] 0.7 (mainteneur). Relire.\n- [ ] 2 (attend P1). Contrat.');
  assert.equal(a.marque, 'mainteneur');
  assert.equal(a.numero, '0.7');
  assert.deepEqual(b.marque, { attend: 'P1' });
});

test('« en cours : qui » est une marque de lancement, seule ou combinée aux autres morceaux de la parenthèse', () => {
  const [seule, anonyme, attend, hash, sans] = lireLePlan([
    '- [ ] 1.6 (en cours : implementeur-exigeant) Filtre.',
    '- [ ] 1.7 (en cours) Rendu.',
    '- [ ] 1.8 (en cours : Codex, attend 1.6) Suite.',
    '- [x] 1.9 (en cours : Codex, abcdef0) Fait.',
    '- [ ] 2 Rien.',
  ].join('\n'));
  assert.equal(seule.lance, 'implementeur-exigeant');
  assert.equal(seule.marque, null);
  assert.equal(anonyme.lance, '');
  assert.equal(attend.lance, 'Codex');
  assert.deepEqual(attend.dependances, ['1.6']);
  assert.equal(hash.lance, 'Codex');
  assert.equal(hash.fait, true);
  assert.deepEqual(hash.hashes, [{ depot: null, hash: 'abcdef0' }]);
  assert.equal(sans.lance, null);
});

test('un lot lancé n’est pas prêt et compte comme en cours, comme son étape', () => {
  const lots = lireLePlan(['## Étape 1', '- [ ] 1 (en cours : Codex) A.', '- [ ] 2 B.', '## Étape 2', '- [ ] 3 C.'].join('\n'));
  assert.equal(lotEstPret(lots[0], lots), false);
  assert.equal(lotSuivant(lots)?.numero, '2');
  assert.deepEqual(lotsEnCours(lots), [{ numero: '1', faits: 0, total: 0 }]);
  assert.deepEqual(etapesEnCours(lots).map((etape) => etape.groupe), ['Étape 1']);
});

test("le point final du numéro, les noms d'agents de tête et les liens sont retirés", () => {
  const lots = lireLePlan([
    '- [ ] 4. Texte.',
    '- [ ] 1.1 `implementeur`. Lecture des plans. Commit : `…`',
    '- [ ] 0.1 Décision du mainteneur. Valeurs neutres.',
    '- [ ] 5 `implementeur-exigeant`. [Le lien](x.md) seul.',
  ].join('\n'));
  assert.deepEqual(lots.map((l) => [l.numero, l.texte]), [['4', 'Texte.'], ['1.1', 'Lecture des plans.'], ['0.1', 'Valeurs neutres.'], ['5', 'Le lien seul.']]);
});

test('un texte de plus de 90 caractères est coupé avec une ellipse', () => {
  const [lot] = lireLePlan(`- [ ] 1 ${'mot '.repeat(40)}fin.`);
  assert.equal(lot.texte.length, 90);
  assert.ok(lot.texte.endsWith('…'));
});

test('une case indentée ne compte pas : PLAN-INVENTAIRE donne 8 lots sur 8', () => {
  assert.equal(lireLePlan('- [x] 1 (abcdef0). Lot.\n  - [ ] 1.1. Étape.').length, 1);
  assert.deepEqual(etatDuPlan(lireLePlan(readFileSync(PLAN_INVENTAIRE, 'utf8'))), { faits: 8, total: 8, livre: true });
});

test('une case dans un bloc de code ne compte pas, [X] et * [ ] comptent', () => {
  const lots = lireLePlan('```\n- [ ] 1 exemple\n```\n~~~\n## Titre\n- [ ] 2 exemple\n~~~\n- [X] 3 Un.\n* [ ] 4 Deux.\n+ [ ] 5 Trois.');
  assert.deepEqual(lots.map((l) => [l.numero, l.fait]), [['3', true], ['4', false], ['5', false]]);
});

test('le groupe est le dernier titre ## avant la case, sans son numéro', () => {
  const lots = lireLePlan('- [ ] 0 Avant.\n## Vague 2\n- [ ] 1 A.\n### Sous-titre\n- [ ] 2 B.\n## 3. Suite\n- [ ] 3 C.');
  assert.deepEqual(lots.map((l) => l.groupe), ['', 'Vague 2', 'Vague 2', 'Suite']);
});

test("un plan sans lot n'est pas livré", () => {
  assert.deepEqual(etatDuPlan([]), { faits: 0, total: 0, livre: false });
});

test("lotSuivant saute un lot marqué et rend null s'il n'en reste aucun", () => {
  const lots = lireLePlan('- [x] 1 (abcdef0). Fait.\n- [ ] 2 (mainteneur). Relire.\n- [ ] 3 (attend P1). Attendre.\n- [ ] 4 À faire.');
  assert.equal(lotSuivant(lots)?.numero, '4');
  assert.equal(lotSuivant(lots.slice(0, 3)), null);
});

test('dateDuDernierLot ignore un hash de dépôt et un lot non fait', () => {
  const lots = lireLePlan('- [x] 1 (aaaaaaa). A.\n- [x] 2 (bbbbbbb, dep@ccccccc). B.\n- [ ] 3 (ddddddd). C.');
  const dates: Record<string, string> = { aaaaaaa: '2026-11-01', bbbbbbb: '2026-11-05', ccccccc: '2026-12-01', ddddddd: '2026-12-02' };
  assert.equal(dateDuDernierLot(lots, (h) => dates[h] ?? null), '2026-11-05');
  assert.equal(dateDuDernierLot(lireLePlan('- [ ] 1 (aaaaaaa). A.'), () => '2026-11-01'), null);
});

test('PLAN-INVENTAIRE : groupes, hash et textes des lots réels', () => {
  const plan = lireLePlan(readFileSync(PLAN_INVENTAIRE, 'utf8'));
  assert.deepEqual(
    plan.slice(0, 3).map((l) => [l.numero, l.groupe]),
    [['R1', 'Phase R : refonte de la page locale'], ['R2', 'Phase R : refonte de la page locale'], ['C1', 'Phase C : catalogues dans le code']],
  );
  assert.equal(plan[2].hashes[0].hash, '0822b7eb');
  assert.ok(plan.every((l) => l.texte !== ''));
});

test("un hash en fin de case, hors parenthèse, est lu et le texte s'arrête avant « Commit : »", () => {
  const [lot] = lireLePlan('- [x] 1.1 `implementeur-exigeant`. Juge du kit et dérogation des constats du code. Commit : `354ef421`');
  assert.deepEqual(lot.hashes, [{ depot: null, hash: '354ef421' }]);
  assert.equal(lot.texte, 'Juge du kit et dérogation des constats du code.');
  const [deux] = lireLePlan('- [x] 2 Texte sans point Commit : `abcdef0, dep@1234567`');
  assert.deepEqual(deux.hashes, [{ depot: null, hash: 'abcdef0' }, { depot: 'dep', hash: '1234567' }]);
  assert.equal(deux.texte, 'Texte sans point');
});

test("Commit : `…` et Commit : avec 4.1 n'ajoutent aucun hash", () => {
  const lots = lireLePlan(['- [ ] 1.1 `implementeur`. Lecture des plans. Commit : `…`', '- [ ] 2 Texte. Commit : avec 4.1'].join('\n'));
  assert.deepEqual(lots.map((l) => l.hashes), [[], []]);
  assert.equal(lots[0].texte, 'Lecture des plans.');
});

test('PLAN P6 : les lots 0.20, 0.21, 1.1 à 1.3 ont chacun un hash', () => {
  const plan = lireLePlan(readFileSync(path.join(RACINE, 'docs/notes/Recherches/Linter Dev/PLAN-IMPLEMENTATION-P6-KIT.md'), 'utf8'));
  for (const numero of ['0.20', '0.21', '1.1', '1.2', '1.3']) {
    assert.equal(plan.find((l) => l.numero === numero)?.hashes.length, 1, numero);
  }
});

const PLAN_EN_COURS = [
  '- [x] 0.1 (mainteneur). Avant.',
  '## Étape 1. Banc',
  '- [x] 1.1 (aaaaaaa). Fait.',
  '  - Dépend de : rien. Agent : `implementeur`.',
  '- [ ] 1.2 (mainteneur). Relire.',
  '- [ ] 1.3 (attend 1.2). Attend un lot du plan.',
  '- [ ] 1.4 (attend P7). Attend une piste.',
  '- [ ] 1.5 Dépend du 1.2.',
  '  - Dépend de : 1.2, 9.9. Agent : `implementeur`.',
  '## Étape 2. Moteur',
  '- [x] 2.1 (bbbbbbb). Fait.',
  '- [ ] 2.2 À faire.',
  '  - Dépend de : 2.1. Agent : `implementeur`.',
  '  - [x] 2.2a Un.',
  '  - [ ] 2.2b. Deux.',
  '  - [ ] 2.2c Trois. Dépend de : 1.2.',
  '## Étape 3. Suite',
  '- [x] 3.1 (ccccccc). Fait.',
  '- [ ] 3.2 Prêt. Dépend de : 3.1, 2.1.',
  '- [ ] 3.3 Retenu par 3.2.',
  '  - Dépend de : 3.2. Et 1.1 ne compte pas : après le point.',
  '## Étape 4. Sans fait',
  '- [ ] 4.1 Prêt, mais seul.',
  '## Étape 5. Fin',
  '- [ ] 5.1 Dépend de : 3.3, 4.1.',
].join('\n');

const lotsDuPlan = lireLePlan(PLAN_EN_COURS);
const lot = (numero: string) => lotsDuPlan.find((l) => l.numero === numero)!;

test('lireLePlan relève les sous-lots et les dépendances, sans changer le compte des lots', () => {
  assert.equal(lotsDuPlan.length, 13);
  assert.deepEqual(lot('2.2').sousLots, [{ numero: '2.2a', fait: true }, { numero: '2.2b', fait: false }, { numero: '2.2c', fait: false }]);
  assert.deepEqual(lot('1.1').sousLots, []);
  assert.deepEqual(etatDuPlan(lotsDuPlan), { faits: 4, total: 13, livre: false });
  assert.deepEqual(lot('1.1').dependances, []);
  assert.deepEqual(lot('1.3').dependances, ['1.2']);
  assert.deepEqual(lot('1.4').dependances, []);
  assert.deepEqual(lot('1.4').marque, { attend: 'P7' });
  assert.deepEqual(lot('1.5').dependances, ['1.2'], 'un numéro hors du plan (9.9) est ignoré');
  assert.deepEqual(lot('2.2').dependances, ['2.1', '1.2'], 'la ligne indentée et un sous-lot comptent');
  assert.deepEqual(lot('3.2').dependances, ['3.1', '2.1']);
  assert.deepEqual(lot('3.3').dependances, ['3.2'], 'un numéro après le point de la phrase ne compte pas');
});

test('un lot est prêt quand il est à faire, sans marque, et que ses dépendances sont faites', () => {
  const prets = lotsDuPlan.filter((l) => lotEstPret(l, lotsDuPlan)).map((l) => l.numero);
  assert.deepEqual(prets, ['3.2', '4.1']);
  assert.equal(lotSuivant(lotsDuPlan)?.numero, '3.2');
});

test('etapesEnCours : un lot fait et un lot prêt, ou un lot en cours ; elle nomme les lots prêts', () => {
  assert.deepEqual(etapesEnCours(lotsDuPlan), [
    { groupe: 'Étape 2. Moteur', faits: 1, total: 2, prets: [] },
    { groupe: 'Étape 3. Suite', faits: 1, total: 3, prets: ['3.2'] },
  ]);
});

test('etapesEnCours : sans étape commencée, la première étape qui a un lot prêt est en cours', () => {
  const plan = [
    '## Étape 1. Finie',
    '- [x] 1.1 (aaaaaaa). Fait.',
    '- [ ] 1.2 (mainteneur). Capturer.',
    '## Étape 2. Suivante',
    '- [ ] 2.1 Prêt.',
    '- [ ] 2.2 Dépend de : 2.1.',
    '## Étape 3. Plus loin',
    '- [ ] 3.1 Prêt aussi.',
  ].join('\n');
  assert.deepEqual(etapesEnCours(lireLePlan(plan)), [{ groupe: 'Étape 2. Suivante', faits: 0, total: 2, prets: ['2.1'] }]);
});

test('lotsEnCours ne rend que les lots dont une partie des sous-lots est cochée', () => {
  assert.deepEqual(lotsEnCours(lotsDuPlan), [{ numero: '2.2', faits: 1, total: 3 }]);
  assert.deepEqual(lotsEnCours(lireLePlan(['- [ ] 1 A.', '  - [x] 1a Un.', '  - [x] 1b Deux.', '- [ ] 2 B.', '  - [ ] 2a Un.'].join('\n'))), []);
});

test("`npm run piste` range les lots lancés en premier, rang « En cours », avec leur porteur", () => {
  const racineEssai = mkdtempSync(path.join(tmpdir(), 'piste-'));
  try {
    const dossier = path.join(racineEssai, 'docs/notes/Recherches/Evolutions globales');
    mkdirSync(dossier, { recursive: true });
    writeFileSync(path.join(dossier, 'pistes.json'), JSON.stringify({ pistes: [{ id: 'P99', titreCourt: 'Essai', plan: 'PLAN.md' }] }));
    writeFileSync(path.join(racineEssai, 'PLAN.md'), ['## Étape', '- [ ] 1 Prête.', '- [ ] 2 (en cours : implementeur-exigeant) Lancée.', '- [ ] 3 (en cours : Codex, attend 1) Lancée et attend.'].join('\n'));
    const sortie = execFileSync(process.execPath, [path.join(RACINE, 'scripts/etat-de-piste.mjs'), 'P99'], { cwd: RACINE, encoding: 'utf8', env: { ...process.env, UCM_RACINE: racineEssai } });
    const ordre = sortie.split('\n').filter((ligne) => /^(En cours|Prêtes)/.test(ligne));
    assert.deepEqual(ordre, ['En cours :', 'Prêtes :']);
    assert.match(sortie, /En cours :\n {2}2 \(en cours : implementeur-exigeant\) Lancée\.\n {2}3 \(en cours : Codex\) Lancée et attend\.\n\nPrêtes :\n {2}1 Prête\./);
  } finally {
    rmSync(racineEssai, { recursive: true, force: true });
  }
});
