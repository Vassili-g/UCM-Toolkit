/** Ignorer : portées, constat limite, hors UCM, Ne plus ignorer, identité périmée, filtre de l’analyse suivante. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { cleDUnRoleIgnore, constatsIgnores, ignorerUnConstat, ignorerUnRole, lireLesIgnores, nePlusIgnorer, retablirUnRole, rolesIgnoresDe, separerLesIgnores, type PortDIgnores } from '../src/ecriture/ignores';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections, surSelection } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma, traiterAvec } from '../src/sandbox/ignores';
import { atelierDEcriture } from './figmaDeTest';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { creerCarteAvecJustification, monterAFaire } from '../src/ui/ignores';
import { lireLesJustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import { lireLesConstats, lireLesCorrections } from '../src/ui/structure/lecture';
import { monterLesCorrections } from '../src/ui/structure/corrections';

const correction: Correction = { id: 'C22:a', sorte: 'liaison', cible: { layer: '1:1', champ: 'fills', indice: 0 }, avant: 'x', apres: { cle: 'k', nom: 'y' }, aRelire: { regle: 'r', avant: 'x' } };
const avecCorrection: Constat = { id: 'C22:a', code: 'C22', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits: {}, correction };
const sansProposition: Constat = { id: 'C30:b', code: 'C30', type: 'verifier', famille: 'tailles', variants: [], layers: [], faits: {} };
const limite: Constat = { id: 'C99:l', code: 'C42', type: 'verifier', famille: 'export', variants: [], layers: [], faits: {}, limite: true };

const nomIllisible: Constat = { id: 'C32:nom', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { motif: 'nom-illisible' } };

test('un C32 de nommage sans justification refuse sans écriture', () => {
  for (const texte of [undefined, '', '   ']) {
    const a = atelierDEcriture();
    const resultat = ignorerUnConstat(a.api as never, nomIllisible, 'constat', texte);
    assert.equal(resultat.ecrit, false);
    assert.deepEqual(a.journal, []);
  }
});

test('un C32 justifié conserve la liste des ignorés et range le texte daté séparément', () => {
  const a = atelierDEcriture();
  assert.equal(ignorerUnConstat(a.api as never, nomIllisible, 'constat', '  Terme métier partagé.  ').ecrit, true);
  assert.deepEqual(lireLesIgnores(a.api as never), [nomIllisible.id]);
  const justifications = JSON.parse(a.donnees.get(`${ESPACE_ARCHITECT}/justifications-des-ignores`) ?? '{}');
  assert.equal(justifications[nomIllisible.id]?.texte, 'Terme métier partagé.');
  assert.ok(Number.isFinite(Date.parse(justifications[nomIllisible.id]?.date)));
});

test('Ne plus ignorer retire aussi la justification', () => {
  const a = atelierDEcriture();
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, 'justifications-des-ignores', JSON.stringify({ [nomIllisible.id]: { texte: 'Terme métier.', date: '2026-01-01T00:00:00.000Z' } }));
  ignorerUnConstat(a.api as never, nomIllisible, 'constat', 'Terme métier.');
  assert.equal(nePlusIgnorer(a.api as never, nomIllisible.id).ecrit, true);
  assert.deepEqual(lireLesIgnores(a.api as never), []);
  assert.deepEqual(JSON.parse(a.donnees.get(`${ESPACE_ARCHITECT}/justifications-des-ignores`) ?? '{}'), {});
});

test('un C80 reste ignorable sans justification', () => {
  const a = atelierDEcriture();
  assert.equal(ignorerUnConstat(a.api as never, { ...nomIllisible, id: 'C80:libre', code: 'C80' }, 'constat').ecrit, true);
});

test('Ignorer reste inactif pour une justification vide ou faite d’espaces', () => {
  poserLeDom();
  const demandes: string[] = [];
  const carte = creerCarteAvecJustification({ id: 'nom', tete: { gravite: 'verifier' }, ou: [], actions: [{ id: 'ignorer', libelle: 'Ignorer' }] }, {}, [nomIllisible], (texte) => demandes.push(texte));
  const bouton = carte.querySelector('button')!;
  const saisie = carte.querySelector('textarea')!;
  const champ = carte.querySelector('.carte-constat-justification') as HTMLElement;
  // Le champ reste caché jusqu'au premier clic sur Ignorer, qui l'ouvre sans rien ignorer.
  assert.equal(champ.hidden, true);
  assert.equal(bouton.disabled, false);
  comme(bouton).clic();
  assert.equal(champ.hidden, false);
  assert.deepEqual(demandes, []);
  assert.equal(bouton.disabled, true);
  for (const valeur of ['   ', 'Terme métier.']) {
    saisie.value = valeur;
    saisie.dispatchEvent(new Event('input'));
    assert.equal(bouton.disabled, !valeur.trim());
    comme(bouton).clic();
  }
  assert.deepEqual(demandes, ['Terme métier.']);
});

test('un C32 forme à remplacer et le C94 du mode Tokens exigent une justification', () => {
  for (const constat of [{ ...nomIllisible, faits: { motif: 'forme-a-remplacer' } }, { ...nomIllisible, code: 'C94' as const }]) {
    const a = atelierDEcriture();
    assert.equal(ignorerUnConstat(a.api as never, constat, 'constat').ecrit, false);
    assert.equal(ignorerUnConstat(a.api as never, constat, 'constat', 'Terme métier.').ecrit, true);
  }
});

test('le sandbox transmet puis retire les justifications avec les ignorés', async () => {
  const b = banc();
  retenirLesCorrections(b.analyse, [nomIllisible]);
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: nomIllisible.id, portee: 'constat', justification: 'Terme métier.' }, b.contexte);
  const message = b.envoyes.at(-1);
  assert.equal(message?.type, 'ignores');
  if (message?.type !== 'ignores') return;
  assert.equal(message.justifications?.[nomIllisible.id].texte, 'Terme métier.');
  await b.traiter({ type: 'ne-plus-ignorer', analyse: b.analyse, constat: nomIllisible.id }, b.contexte);
  assert.deepEqual(lireLesJustificationsDesIgnores(b.a.api as never), {});
});

test('la carte ignorée affiche la justification relue du fichier', () => {
  poserLeDom();
  const a = atelierDEcriture();
  const constat = { ...nomIllisible, faits: { ...nomIllisible.faits, token: 'alert/colors/signal/standard/background' } };
  ignorerUnConstat(a.api as never, constat, 'constat', 'Terme métier.');
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  panneau.poser({ analyse: { identite: { sujet: 'Alert', generation: 1 }, statut: 'complete', perimee: false, ecriture: null, justifications: lireLesJustificationsDesIgnores(a.api as never) } as never, contexte: { composant: 'Alert', variants: [], layers: new Map() } });
  assert.ok(panneau.ignores([constat]).some((element) => element.textContent?.includes('Terme métier.')));
});

test('un refus de la clé ignorer restaure la justification précédente', () => {
  const a = atelierDEcriture();
  const port: PortDIgnores = { root: {
    getSharedPluginData: (espace, cle) => a.api.root.getSharedPluginData(espace, cle),
    setSharedPluginData(espace, cle, valeur) {
      if (cle === CLES_D_ARCHITECT.ignorer) throw new Error('Écriture refusée');
      a.api.root.setSharedPluginData(espace, cle, valeur);
    },
  } };
  assert.equal(ignorerUnConstat(port, nomIllisible, 'constat', 'Terme métier.').ecrit, false);
  assert.deepEqual(lireLesIgnores(port), []);
  assert.deepEqual(lireLesJustificationsDesIgnores(port), {});
});

test('la correction C94 du mode Tokens exige une justification avant Ignorer', () => {
  poserLeDom();
  const constat: Constat = { ...nomIllisible, id: 'C94:nom', code: 'C94', faits: { genre: 'vocabulaire-du-nom', variable: 'alert/colors/main/background' }, correction: { id: 'C94:nom', sorte: 'variable', cible: { variable: 'v' }, avant: 'alert/colors/main/background', apres: { nom: 'alert/colors/primary/background' }, aRelire: { regle: 'nom', avant: 'alert/colors/main/background' } } };
  const noms = { nom: () => null, cle: () => null } as never;
  const lecture = lireLesCorrections([constat.correction!], noms, [constat]);
  const hotes = { manquantes: document.createElement('div'), crans: document.createElement('div'), modes: document.createElement('div'), scopes: document.createElement('div'), rangement: document.createElement('div') };
  const envoyes: string[] = [];
  const cartes = monterLesCorrections({ element: document.createElement('div'), hotes, auChangement() {}, ignorer: (_constats, texte) => envoyes.push(texte) });
  cartes.poser(lecture);
  const saisie = hotes.rangement.querySelector('textarea')!;
  assert.ok(saisie);
  const bouton = Array.from(hotes.rangement.querySelectorAll('button')).find((element) => element.textContent === 'Ignorer')!;
  comme(bouton).clic();
  assert.deepEqual(envoyes, []);
  assert.equal(bouton.disabled, true);
  saisie.value = 'Terme métier.';
  saisie.dispatchEvent(new Event('input'));
  comme(bouton).clic();
  assert.deepEqual(envoyes, ['Terme métier.']);
  const ignore = lireLesConstats([{ ...constat, correction: undefined }], noms)[0];
  assert.equal(ignore.constat?.id, constat.id);
});

function banc(declaration?: string) {
  const a = atelierDEcriture(declaration === undefined ? {} : { declaration });
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: a.api as never, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const traiter = traiterAvec(() => rangementDeFigma(a.api as unknown as PortDIgnores));
  const analyse = commencerUneAnalyse('Alert', ['jeu'], contexte);
  retenirLesCorrections(analyse, [avecCorrection, sansProposition, limite]);
  return { a, envoyes, contexte, traiter, analyse };
}
const rangees = (a: ReturnType<typeof atelierDEcriture>) => JSON.parse(a.donnees.get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.ignorer}`) ?? '[]');

beforeEach(() => reinitialiserLAnalyse());

test('Ignorer range l’id du constat à la racine, retire sa correction du lot et rend la liste', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C22:a', portee: 'constat' }, b.contexte);
  assert.deepEqual(rangees(b.a), ['C22:a']);
  assert.deepEqual(b.envoyes, [{ type: 'ignores', analyse: b.analyse, constats: ['C22:a'] }]);
  assert.equal(correctionsDeLAnalyse(b.analyse)?.has('C22:a'), false);
});

test('Ne plus proposer range l’id de la proposition : le constat n’est pas listé comme ignoré', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C22:a', portee: 'proposition' }, b.contexte);
  assert.deepEqual(rangees(b.a), ['proposition:C22:a']);
  assert.deepEqual(b.envoyes, [{ type: 'ignores', analyse: b.analyse, constats: [], propositions: ['C22:a'] }]);
  assert.equal(correctionsDeLAnalyse(b.analyse)?.has('C22:a'), false);
});

test('Ne plus proposer sans proposition n’écrit rien', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C30:b', portee: 'proposition' }, b.contexte);
  assert.deepEqual(b.a.journal, []);
});

test('un constat limite ne s’ignore pas : refusé, rien n’est écrit', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C99:l', portee: 'constat' }, b.contexte);
  assert.deepEqual(b.a.journal, []);
  assert.deepEqual(b.envoyes, [{ type: 'ignores', analyse: b.analyse, constats: [] }]);
});

test('hors UCM, rien ne s’écrit', async () => {
  const b = banc(texteDeLArchitectureDuFichier(false));
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C22:a', portee: 'constat' }, b.contexte);
  assert.deepEqual(b.a.journal, []);
  assert.equal(correctionsDeLAnalyse(b.analyse)?.has('C22:a'), true);
});

test('Ne plus ignorer retire les clés et remet la correction dans le lot', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C22:a', portee: 'constat' }, b.contexte);
  await b.traiter({ type: 'ne-plus-ignorer', analyse: b.analyse, constat: 'C22:a' }, b.contexte);
  assert.deepEqual(rangees(b.a), []);
  assert.deepEqual(b.envoyes.at(-1), { type: 'ignores', analyse: b.analyse, constats: [] });
  assert.equal(correctionsDeLAnalyse(b.analyse)?.get('C22:a'), correction);
});

test('une identité périmée ou un constat inconnu est ignoré sans écriture ni réponse', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: { sujet: 'Alert', generation: b.analyse.generation - 1 }, constat: 'C22:a', portee: 'constat' }, b.contexte);
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'inconnu', portee: 'constat' }, b.contexte);
  assert.deepEqual(b.a.journal, []);
  assert.deepEqual(b.envoyes, []);
});

test('QV-2 : sur une analyse périmée, Ignorer et Ne plus ignorer n’écrivent rien et ne répondent pas', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C22:a', portee: 'constat' }, b.contexte);
  surSelection('Autre', 'figma', b.contexte);
  b.envoyes.length = 0;
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: 'C30:b', portee: 'constat' }, b.contexte);
  await b.traiter({ type: 'ne-plus-ignorer', analyse: b.analyse, constat: 'C22:a' }, b.contexte);
  assert.deepEqual(rangees(b.a), ['C22:a']);
  assert.deepEqual(b.envoyes.filter((message) => message.type === 'ignores'), []);
});

test('l’analyse suivante filtre les constats ignorés et retire la proposition de ceux dont elle est rangée', () => {
  const { visibles, ignores } = separerLesIgnores([avecCorrection, sansProposition, limite], ['C30:b', 'proposition:C22:a']);
  assert.deepEqual(ignores, ['C30:b']);
  assert.deepEqual(visibles.map((c) => [c.id, c.correction === undefined]), [['C22:a', true], ['C99:l', true]]);
});

test('une donnée illisible ne donne aucune clé', () => {
  const a = atelierDEcriture();
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, '{pas du json');
  assert.deepEqual(lireLesIgnores(a.api.root as never), []);
  assert.equal(ignorerUnConstat(a.api as never, limite, 'constat').ecrit, false);
});

test('l’analyse d’un composant lit les ignorés en mode strict : une donnée illisible, qui n’est pas une liste, ou une lecture qui lève, lève', () => {
  const api = (lire: () => string) => ({ root: { getSharedPluginData: lire } }) as never;
  assert.deepEqual(lireLesIgnores(api(() => '["C30:b"]'), true), ['C30:b']);
  assert.deepEqual(lireLesIgnores(api(() => ''), true), []);
  for (const lire of [() => '{pas du json', () => '{"cle":"x"}', () => { throw new Error('Figma refuse la lecture'); }]) {
    assert.deepEqual(lireLesIgnores(api(lire)), [], 'hors du mode strict, aucune clé');
    assert.throws(() => lireLesIgnores(api(lire), true));
  }
});

test('un rôle ignoré a sa clé, que les constats ne comptent pas et que rolesIgnoresDe retrouve', () => {
  assert.equal(cleDUnRoleIgnore('surface/subtle'), 'role-ucm:surface/subtle');
  const cles = ['C22:a', 'proposition:C22:b', 'role-ucm:surface/subtle', 'role-ucm:surface/inconnu'];
  assert.deepEqual(rolesIgnoresDe(cles), ['surface/subtle']);
  assert.deepEqual(constatsIgnores(cles), ['C22:a']);
  assert.deepEqual(separerLesIgnores([avecCorrection], cles).ignores, ['C22:a']);
});

test('ignorer puis rétablir un rôle range et retire sa clé, sans doublon', () => {
  const a = atelierDEcriture();
  assert.equal(ignorerUnRole(a.api as never, 'surface/subtle').ecrit, true);
  assert.equal(ignorerUnRole(a.api as never, 'surface/subtle').ecrit, true);
  assert.deepEqual(rangees(a), ['role-ucm:surface/subtle']);
  assert.equal(retablirUnRole(a.api as never, 'surface/subtle').ecrit, true);
  assert.deepEqual(rangees(a), []);
});

test('hors UCM, ignorer ou rétablir un rôle refuse en non-ucm sans rien écrire', () => {
  const a = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(false) });
  assert.deepEqual(ignorerUnRole(a.api as never, 'surface/subtle'), { ecrit: false, cles: [], motif: 'non-ucm' });
  assert.deepEqual(retablirUnRole(a.api as never, 'surface/subtle'), { ecrit: false, cles: [], motif: 'non-ucm' });
  assert.deepEqual(a.journal, []);
});
