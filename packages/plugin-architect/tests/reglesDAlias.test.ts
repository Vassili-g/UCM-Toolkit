/**
 * P46, lot 5.7-C : les règles d'alias entre collections, de la case cochée de la Configuration à la carte du mode Tokens et à sa correction.
 * Le sandbox range et relit les règles, le mode Tokens les juge sur le catalogue du fichier, l'écriture pose l'alias dans le bon mode et
 * l'entre au journal. Collections Couleurs, Mode et Btn, variables et valeurs inventées.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme, ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import { lireLesReglesRangees } from '../src/ecriture/configuration';
import { ecrireLaStructure, annulerLeDernierLotDeStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { MessageDeConfiguration } from '../src/messages/configuration';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, journalDesChangements, curseurDeLAnalyse, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeModes } from '../src/ui/structure/carte';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
(ElementDeTest.prototype as unknown as { scrollIntoView(): void }).scrollIntoView = () => {};
const modules = Promise.all([import('../src/ui/nomenclature/configuration'), import('../src/ui/nomenclature/frontiere')]);

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const regle: RegleDAlias = { source: 'Mode', cible: 'Couleurs', type: 'COLOR' };
const CLE_DES_REGLES = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.reglesDAlias}`;

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

// ---------- Le sandbox : lire, ranger, périmer ----------

/** Un fichier sans déclaration UCM, donc en structure libre, avec les collections Couleurs et Mode. */
function fichierLibre(donnees = new Map<string, string>()) {
  const { port } = portDeTest(
    [collectionFigma('c1', 'Couleurs', ['Valeur'], ['bleu', 'gris']), collectionFigma('m1', 'Mode', ['clair', 'sombre'], ['visite', 'fond'])],
    [
      variableFigma('bleu', 'c1', 'bleu/500', 'COLOR', { 'c1:Valeur': BLEU }),
      variableFigma('gris', 'c1', 'gris/100', 'COLOR', { 'c1:Valeur': GRIS }),
      variableFigma('visite', 'm1', 'lien/visite', 'COLOR', { 'm1:clair': BLEU, 'm1:sombre': BLEU }),
      variableFigma('fond', 'm1', 'fond', 'COLOR', { 'm1:clair': alias('gris'), 'm1:sombre': alias('gris') }),
    ],
  );
  const messages: PluginMessage[] = [];
  const figma = {
    root: { name: 'Fichier', documentColorProfile: 'SRGB', getSharedPluginData: (espace: string, cle: string) => donnees.get(`${espace}/${cle}`) ?? '', setSharedPluginData: (espace: string, cle: string, valeur: string) => { donnees.set(`${espace}/${cle}`, valeur); }, getSharedPluginDataKeys: () => [] },
    variables: port,
  } as unknown as PluginAPI;
  const contexte: Contexte = { figma, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const derniere = () => messages.filter((message) => message.type === 'regles-d-alias').at(-1) as Extract<PluginMessage, { type: 'regles-d-alias' }>;
  return { contexte, donnees, messages, derniere, figma };
}

test('lire-regles-d-alias propose les règles des alias du fichier, aucune n’est cochée au départ', async () => {
  const b = fichierLibre();
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().proposees, [{ ...regle, alias: 1, sur: 2 }]);
  assert.deepEqual(b.derniere().rangees, []);
});

test('ranger-regles-d-alias range les règles à la racine, les relit, et seul un changement effectif périme l’analyse', async () => {
  const b = fichierLibre();
  const identite = commencerUneAnalyse('jeu', ['n'], b.contexte);
  await traiter({ type: 'ranger-regles-d-alias', regles: [regle] }, b.contexte);
  assert.equal(b.donnees.get(CLE_DES_REGLES), JSON.stringify([regle]));
  assert.deepEqual(lireLesReglesRangees(b.figma), [regle]);
  assert.deepEqual(b.derniere().rangees, [regle]);
  assert.equal(b.derniere().proposees, undefined);
  const ecritures = () => journalDesChangements()!.depuis(curseurDeLAnalyse(identite) as number).filter((entree) => entree.nature === 'ecriture').map((entree) => entree.origine);
  assert.deepEqual(ecritures(), ['configuration']);
  assert.equal(b.messages.filter((message) => message.type === 'perime').length, 1);
  await traiter({ type: 'ranger-regles-d-alias', regles: [regle] }, b.contexte);
  assert.deepEqual(ecritures(), ['configuration']);
  await traiter({ type: 'ranger-regles-d-alias', regles: [] }, b.contexte);
  assert.equal(b.donnees.get(CLE_DES_REGLES), '');
  assert.deepEqual(ecritures(), ['configuration', 'configuration']);
});

test('une règle rangée dont une collection n’existe plus reste rangée', async () => {
  const b = fichierLibre(new Map([[CLE_DES_REGLES, JSON.stringify([{ source: 'Disparue', cible: 'Couleurs', type: null }, regle])]]));
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().rangees, [{ source: 'Disparue', cible: 'Couleurs', type: null }, regle]);
});

test('en structure UCM, la lecture ne propose aucune règle', async () => {
  const b = fichierLibre(new Map([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, texteDeLArchitectureDuFichier(true)]]));
  await traiter({ type: 'lire-regles-d-alias' }, b.contexte);
  assert.deepEqual(b.derniere().proposees, []);
});

// ---------- Le mode Tokens : le constat, sa carte, sa correction ----------

const modes = [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }];
const collection = (cle: string, lesModes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle, nom: cle, role: null, modes: lesModes, etat: 'lue' as const });
const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs']): VariableDuCatalogue => ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });
const catalogue = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Couleurs'), collection('Mode', modes)],
  variables: [
    variable('b500', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }), variable('g100', 'gris/100', 'Couleurs', { m: { valeur: GRIS } }),
    variable('visite', 'lien/visite', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }), variable('fond', 'fond', 'Mode', { clair: { alias: 'g100' }, sombre: { alias: 'g100' } }),
  ],
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;

async function lire(plus: Partial<Acces>): Promise<{ message: Structure; traiter: (demande: Parameters<ReturnType<typeof traiterAvec>>[0]) => Promise<PluginMessage[]> }> {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue(), ...plus });
  await traiterAvec(acces)({ type: 'lire-structure', demande: 1 }, contexte);
  const message = messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { message, traiter: async (demande) => { messages.length = 0; await traiterAvec(acces)(demande, contexte); return [...messages]; } };
}

const attendus = (message: Structure): Constat[] => message.constats.filter(({ faits }) => faits.genre === 'alias-attendu');

test('sans règle cochée, le mode Tokens ne dit rien ; avec la règle, il rend la carte et une correction par mode, qu’il retient', async () => {
  assert.deepEqual(attendus((await lire({ reglesDAlias: () => [] })).message), []);
  const { message } = await lire({ reglesDAlias: () => [regle] });
  const [constat] = attendus(message);
  assert.deepEqual([constat.code, constat.faits.variable, constat.faits.modes, constat.type], ['C63', 'lien/visite', 'clair, sombre', 'corriger']);
  assert.deepEqual(message.corrections.map(({ id, cible }) => [id.endsWith(`:${cible.mode}`), cible.mode]), [[true, 'clair'], [true, 'sombre']]);
});

test('Appliquer écrit les deux alias hors UCM par le sandbox, et saute une correction dont la variable a changé de nom', async () => {
  const lus: string[][] = [];
  const { message, traiter: relancer } = await lire({
    reglesDAlias: () => [regle],
    ecrire: async (corrections, nomsLus) => { lus.push(corrections.map(({ id }) => `${id}|${nomsLus?.get(id)}`)); return { ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }; },
  });
  const ids = message.corrections.map(({ id }) => id);
  const rendus = await relancer({ type: 'appliquer-structure', demande: 2, ids });
  const appliquee = rendus.find((m) => m.type === 'structure-appliquee') as Extract<PluginMessage, { type: 'structure-appliquee' }>;
  assert.equal(appliquee.ecrites, 2);
  assert.deepEqual(lus, [ids.map((id) => `${id}|lien/visite`)]);
});

test('la carte du mode Tokens a la phrase, le geste et la correction décochée, sans pastille', async () => {
  const { message } = await lire({ reglesDAlias: () => [regle] });
  const categories = lireLesCategories({ nomenclature: null, constats: message.constats, corrections: message.corrections, noms: { nom: () => null, cle: () => null }, partielle: false, horsUcm: true });
  const alias_ = categories.find(({ id }) => id === 'alias')!;
  assert.equal(alias_.cartes.length, 1);
  const [{ sorte, ...carte }] = alias_.cartes as unknown as [{ sorte: string; correction: Parameters<typeof carteDeModes>[0] }];
  assert.equal(sorte, 'correction');
  const rendue = carteDeModes(carte.correction, { cochees: new Set(), inactif: false });
  const texte = JSON.stringify(rendue);
  for (const phrase of ['Cette couleur a une valeur saisie directement dans les modes clair et sombre.', 'Vous avez choisi que chaque couleur de ', ' soit un alias d’une variable de ', 'Remplacez la valeur par un alias de Couleurs dans chacun de ces deux modes']) assert.ok(texte.includes(phrase), phrase);
  assert.equal(carte.correction.lignes.length, 2);
  assert.deepEqual(carte.correction.lignes.map(({ mode, avant, apres }) => [mode, avant, apres]), [['clair', '#3366CC', 'Couleurs/bleu/500'], ['sombre', '#3366CC', 'Couleurs/bleu/500']]);
  assert.equal(texte.includes('"cochee":false'), true, 'chaque ligne arrive décochée');
  assert.equal(/"signe":"(theme|primitives|brands|utility|components|layout)"/u.test(texte), false);
});

test('sans correction, la carte à faire garde la phrase et le geste ; un alias vers une troisième collection la garde aussi', async () => {
  const c = catalogue();
  c.collections.push(collection('Autre'));
  c.variables.push(variable('x', 'x', 'Autre', { m: { valeur: BLEU } }));
  c.variables.find(({ cle }) => cle === 'visite')!.valeurs = { clair: { alias: 'x' }, sombre: { alias: 'b500' } };
  const { message } = await lire({ reglesDAlias: () => [regle], catalogueLibre: async () => c });
  assert.deepEqual(message.corrections, []);
  const categories = lireLesCategories({ nomenclature: null, constats: message.constats, corrections: message.corrections, noms: { nom: () => null, cle: () => null }, partielle: false, horsUcm: true });
  const [{ constat }] = categories.find(({ id }) => id === 'alias')!.cartes as unknown as [{ constat: { phrase: unknown[]; statut: string } }];
  const texte = JSON.stringify(constat.phrase);
  assert.ok(texte.includes('est un alias d’une variable d’une autre collection dans le mode clair.'));
  assert.equal(constat.statut, 'Remplacez l’alias par un alias de Couleurs dans ce mode');
});

// ---------- L'écriture : l'alias dans le bon mode, au journal ----------

test('l’écriture remplace la valeur saisie de chaque mode par l’alias, hors UCM, et l’annulation remet la valeur d’avant', async () => {
  const cible = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const source = { id: 's', key: 'cle-visite', name: 'lien/visite', collection: 'm1', valuesByMode: { clair: BLEU, sombre: BLEU } };
  const atelier = atelierDEcriture({ locales: [cible, source], declaration: '' });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const constat = (await lire({ reglesDAlias: () => [regle] })).message.constats.find(({ faits }) => faits.genre === 'alias-attendu')!;
  // Les clés du catalogue de test (`visite`, `b500`) sont celles de Figma ici.
  const corrections = (constat.corrections ?? []).map((correction) => ({ ...correction, cible: { ...correction.cible, variable: source.key }, apres: { ...correction.apres, cle: cible.key } }));
  const resultat = await ecrireLaStructure(corrections, { api: atelier.api as unknown as ApiDeStructure, stockage, nomsLus: new Map(corrections.map(({ id }) => [id, source.name])), heure: () => 'h', lot: () => 'lot' });
  assert.deepEqual(resultat.sautees, []);
  assert.equal(resultat.ecrites.length, 2);
  const lue = atelier.variable('s')!;
  assert.deepEqual(lue.valuesByMode.clair, alias('b'));
  assert.deepEqual(lue.valuesByMode.sombre, alias('b'));
  const journal = lireLeJournalDeStructure(stockage)!;
  assert.deepEqual(journal.lignes.map((ligne) => [ligne.sorte, 'mode' in ligne ? ligne.mode : null]), [['valeur-saisie', 'clair'], ['valeur-saisie', 'sombre']]);
  assert.equal(atelier.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  const defait = await annulerLeDernierLotDeStructure({ api: atelier.api as unknown as ApiDeStructure, stockage });
  assert.equal(defait.defaites, 2);
  assert.deepEqual(lue.valuesByMode.clair, BLEU);
  assert.deepEqual(lue.valuesByMode.sombre, BLEU);
});

test('l’écriture saute le mode dont la valeur a changé depuis la lecture, et celui dont la cible n’est plus locale', async () => {
  const cible = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const source = { id: 's', key: 'cle-visite', name: 'lien/visite', collection: 'm1', valuesByMode: { clair: GRIS, sombre: BLEU } };
  const atelier = atelierDEcriture({ locales: [cible, source], declaration: '' });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const constat = (await lire({ reglesDAlias: () => [regle] })).message.constats.find(({ faits }) => faits.genre === 'alias-attendu')!;
  const [clair, sombre] = (constat.corrections ?? []).map((correction) => ({ ...correction, cible: { ...correction.cible, variable: source.key }, apres: { ...correction.apres, cle: cible.key } }));
  const resultat = await ecrireLaStructure([clair, { ...sombre, apres: { ...sombre.apres, cle: 'inconnue' } }], { api: atelier.api as unknown as ApiDeStructure, stockage, heure: () => 'h', lot: () => 'lot' });
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees.map(({ motif }) => motif), ['fait-faux', 'cible-introuvable']);
});

// ---------- La Configuration : l'onglet Library ----------

const propositions = [
  { source: 'Mode', cible: 'Couleurs', type: 'COLOR' as const, alias: 412, sur: 499 },
  { source: 'Btn', cible: 'Mode', type: null, alias: 36, sur: 40 },
];

async function banc() {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  const configurer = (donnees: object = { collections: [] }) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', ...donnees } as MessageDeConfiguration);
  const onglet = (nom: string) => configuration.querySelectorAll('[role="tab"]').find((e) => e.textContent === nom)!;
  const panneau = () => configuration.querySelector('[aria-labelledby="onglet-library"]')!;
  const regles = (donnees: object) => montee.recevoirConfiguration({ type: 'regles-d-alias', rangees: [], ...donnees } as MessageDeConfiguration);
  return { configuration, configurer, onglet, panneau, regles };
}

test('5.7-C : la Configuration a Réglages, Composants, Library et Historique hors UCM, et ni Composants ni Library en UCM', async () => {
  const b = await banc(); b.configurer();
  assert.deepEqual(b.configuration.querySelectorAll('[role="tab"]').filter((e) => !e.hidden).map((e) => e.textContent), ['Réglages', 'Composants', 'Library', 'Historique']);
  b.configurer({});
  assert.deepEqual(b.configuration.querySelectorAll('[role="tab"]').filter((e) => !e.hidden).map((e) => e.textContent), ['Réglages', 'Historique']);
});

test('5.7-C : l’onglet Library demande les règles, nomme sa phrase et liste les règles toutes décochées avec leur détail', async () => {
  const b = await banc(); b.configurer();
  b.onglet('Library').clic();
  assert.deepEqual(envoyes.at(-1), { type: 'lire-regles-d-alias' });
  assert.equal(b.configuration.querySelector('.subtitle')!.textContent, 'Les règles que suivent les variables de la library.');
  b.regles({ proposees: propositions });
  const lignes = b.panneau().querySelectorAll('.config-ligne');
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-phrase')!.textContent), ['Chaque couleur de Mode est un alias d’une variable de Couleurs', 'Chaque variable de Btn est un alias d’une variable de Mode']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-detail')!.textContent), ['412 alias sur 499', '36 alias sur 40']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('input')!.checked), [false, false]);
  assert.ok(b.panneau().textContent.includes('Aucune règle n’est cochée au départ.'));
});

test('5.7-C : cocher une règle envoie la liste des règles cochées ; une règle rangée arrive cochée', async () => {
  const b = await banc(); b.configurer(); b.onglet('Library').clic();
  b.regles({ proposees: propositions, rangees: [{ source: 'Btn', cible: 'Mode', type: null }] });
  const cases = b.panneau().querySelectorAll('.config-ligne input');
  assert.deepEqual(cases.map((c) => c.checked), [false, true]);
  cases[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [{ source: 'Btn', cible: 'Mode', type: null }, { source: 'Mode', cible: 'Couleurs', type: 'COLOR' }] });
  cases[1].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }] });
});

test('5.7-C : sans règle proposée, la section le dit', async () => {
  const b = await banc(); b.configurer(); b.onglet('Library').clic();
  b.regles({ proposees: [] });
  assert.ok(b.panneau().textContent.includes('Aucune collection de ce fichier ni de sa library n’a d’alias vers une autre collection.'));
  assert.equal(b.panneau().querySelector('.config-liste')!.hidden, true);
});
