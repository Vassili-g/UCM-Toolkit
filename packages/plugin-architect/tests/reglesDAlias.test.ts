/**
 * P46, lot 5.7-C : les règles d'alias entre collections, de la case cochée de la Configuration à la carte du mode Tokens et à sa correction.
 * Le sandbox range et relit les règles, le mode Tokens les juge sur le catalogue du fichier, l'écriture pose l'alias dans le bon mode et
 * l'entre au journal. Collections Couleurs, Mode et Btn, variables et valeurs inventées.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { lireLesReglesRangees } from '../src/ecriture/configuration';
import { ecrireLaStructure, annulerLeDernierLotDeStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { MessageDeConfiguration } from '../src/messages/configuration';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, journalDesChangements, curseurDeLAnalyse, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { carteDeModes } from '../src/ui/structure/carte';
import { lireLesConstats } from '../src/ui/structure/lecture';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';
import { bancDeLaConfiguration, envoyes, figmaLibre } from './outils/configurationDeTest';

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
  const { contexte, messages, figma } = figmaLibre(port, donnees);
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
  assert.deepEqual(b.derniere().comptes, [{ source: 'Mode', type: 'COLOR', alias: 1, sur: 2 }]);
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

test('la carte du mode Tokens a la phrase, le geste et les lignes de la correction, sans pastille', async () => {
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
  assert.equal(texte.includes('"cochee":false'), true, 'la carte rendue sans case cochée porte chaque ligne décochée ; l’arrivée cochée se prouve dans sortiesDesAliasAttendus.test.ts');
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
  assert.ok(texte.includes('est un alias d’une variable hors de '));
  assert.ok(texte.includes('dans le mode clair.'));
  assert.ok(texte.includes('Vous avez choisi que chaque couleur de '));
  assert.ok(texte.includes('"chemin":"Couleurs"'));
  assert.equal(constat.statut, 'Remplacez l’alias par un alias de Couleurs dans ce mode ou cliquez sur « Garder tel quel » si cette valeur est voulue');
});

test('un alias interne hors des collections choisies nomme toutes les cibles sans valeur saisie', async () => {
  const c = catalogue();
  c.variables.find(({ cle }) => cle === 'fond')!.valeurs = { clair: { valeur: BLEU }, sombre: { valeur: BLEU } };
  c.variables.find(({ cle }) => cle === 'visite')!.valeurs = { clair: { alias: 'fond' }, sombre: { alias: 'b500' } };
  const { message } = await lire({ reglesDAlias: () => [regle], catalogueLibre: async () => c });
  const [constat] = attendus(message);
  assert.ok(constat);
  const [carte] = lireLesConstats([{ ...constat, faits: { ...constat.faits, cibles: 'Azur, Ocre', nombreDeCibles: 2 } }], { nom: () => null, cle: () => null });
  const texte = carte.phrase.map((morceau) => typeof morceau === 'string' ? morceau : morceau.chemin).join('');
  assert.ok(texte.includes('Cette couleur est un alias d’une variable hors de Azur et Ocre dans le mode clair.'), texte);
  assert.ok(texte.includes('Vous avez choisi que chaque couleur de Mode soit un alias d’une variable de Azur ou de Ocre.'), texte);
  assert.equal(texte.includes('valeur saisie'), false);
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

test('l’Historique annule le dernier lot d’alias d’un fichier en structure libre (P46 5.17)', async () => {
  reinitialiserLAnalyse();
  const cible = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const source = { id: 's', key: 'cle-visite', name: 'lien/visite', collection: 'm1', valuesByMode: { clair: BLEU, sombre: BLEU } };
  const atelier = atelierDEcriture({ locales: [cible, source], declaration: texteDeLArchitectureDuFichier(false) });
  const figma = atelier.api as unknown as PluginAPI;
  const constat = (await lire({ reglesDAlias: () => [regle] })).message.constats.find(({ faits }) => faits.genre === 'alias-attendu')!;
  const corrections = (constat.corrections ?? []).map((correction) => ({ ...correction, cible: { ...correction.cible, variable: source.key }, apres: { ...correction.apres, cle: cible.key } }));
  await ecrireLaStructure(corrections, { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(figma), nomsLus: new Map(corrections.map(({ id }) => [id, source.name])), heure: () => 'h', lot: () => 'lot' });
  assert.deepEqual(atelier.variable('s')!.valuesByMode.clair, alias('b'));
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma, envoyer: (m) => messages.push(m), surveillerLeDocument() {} };
  await traiter({ type: 'annuler-structure', demande: 7 }, contexte);
  const annulee = messages.find((m) => m.type === 'structure-annulee') as Extract<PluginMessage, { type: 'structure-annulee' }>;
  assert.deepEqual([annulee.refus, annulee.defaites], [null, 2]);
  assert.deepEqual(atelier.variable('s')!.valuesByMode.clair, BLEU);
  reinitialiserLAnalyse();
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

test('5.7-C : la Configuration a Réglages, Composants, Library et Historique hors UCM, et ni Composants ni Library en UCM', async () => {
  const b = await bancDeLaConfiguration(); b.configurer();
  assert.deepEqual(b.configuration.querySelectorAll('[role="tab"]').filter((e) => !e.hidden).map((e) => e.textContent), ['Réglages', 'Composants', 'Library', 'Historique']);
  b.configurer({});
  assert.deepEqual(b.configuration.querySelectorAll('[role="tab"]').filter((e) => !e.hidden).map((e) => e.textContent), ['Réglages', 'Historique']);
});

test('5.7-C : l’onglet Library demande les règles, nomme sa phrase et liste les règles toutes décochées avec leur détail', async () => {
  const b = await bancDeLaConfiguration(); b.configurer();
  b.onglet('Library').clic();
  assert.deepEqual(envoyes.at(-1), { type: 'lire-regles-d-alias' });
  assert.equal(b.configuration.querySelector('.subtitle')!.textContent, 'Les règles que suivent les variables de la library.');
  b.recevoir({ proposees: propositions });
  const lignes = b.panneau().querySelectorAll('.config-ligne');
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-phrase')!.textContent), ['Chaque couleur de Mode est un alias d’une variable de Couleurs', 'Chaque variable de Btn est un alias d’une variable de Mode']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('.config-detail')!.textContent), ['412 alias sur 499', '36 alias sur 40']);
  assert.deepEqual(lignes.map((ligne) => ligne.querySelector('input')!.checked), [false, false]);
  assert.ok(b.panneau().textContent.includes('Aucune règle n’est cochée au départ.'));
});

test('5.7-C : cocher une règle envoie la liste des règles cochées ; une règle rangée arrive cochée', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ proposees: propositions, rangees: [{ source: 'Btn', cible: 'Mode', type: null }] });
  const cases = b.panneau().querySelectorAll('.config-ligne input');
  assert.deepEqual(cases.map((c) => c.checked), [false, true]);
  cases[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [{ source: 'Btn', cible: 'Mode', type: null }, { source: 'Mode', cible: 'Couleurs', type: 'COLOR' }] });
  cases[1].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }] });
});

test('5.7-C : sans règle proposée, la section le dit', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ proposees: [] });
  assert.ok(b.panneau().textContent.includes('Aucune collection de ce fichier ni de sa library n’a d’alias vers une autre collection.'));
  assert.equal(b.panneau().querySelector('.config-liste')!.hidden, true);
});

// ---------- La question à plusieurs candidates (5.17) ----------

const reglePourInterface: RegleDAlias = { source: 'Interface', cible: 'Teintes', type: 'COLOR' };
const catalogueAvecDeuxCandidates = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Teintes'), collection('Interface', modes)],
  variables: [
    variable('cle-azur', 'azur/500', 'Teintes', { m: { valeur: BLEU } }), variable('cle-bleu', 'bleu/500', 'Teintes', { m: { valeur: BLEU } }),
    variable('cle-accent', 'fond/accent', 'Interface', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
  ],
});

test('5.17 : deux variables de même valeur donnent une carte alias-attendu qui pose la question, sans correction', async () => {
  const { message } = await lire({ reglesDAlias: () => [reglePourInterface], catalogueLibre: async () => catalogueAvecDeuxCandidates() });
  const [constat] = attendus(message);
  assert.equal(constat.faits.genre, 'alias-attendu');
  assert.deepEqual(constat.question?.candidats, [{ cle: 'cle-azur', nom: 'Teintes/azur/500' }, { cle: 'cle-bleu', nom: 'Teintes/bleu/500' }]);
  assert.deepEqual(message.corrections, []);
});

test('5.17 : répondre rend une seule carte alias-attendu à corriger, avec une correction par mode saisi vers la variable choisie', async () => {
  const { message, traiter: relancer } = await lire({ reglesDAlias: () => [reglePourInterface], catalogueLibre: async () => catalogueAvecDeuxCandidates() });
  const [constat] = attendus(message);
  const rendus = await relancer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'cle-bleu' });
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  const cartes = attendus(apres);
  assert.equal(cartes.length, 1, 'une seule carte alias-attendu, pas de carte en plus');
  assert.equal(cartes[0].id, constat.id);
  assert.equal(cartes[0].faits.genre, 'alias-attendu');
  assert.equal(cartes[0].question, undefined);
  assert.deepEqual(cartes[0].corrections?.map(({ sorte, cible, apres: vers }) => [sorte, cible.variable, cible.mode, vers?.cle, vers?.nom]), [
    ['alias-de-mode', 'cle-accent', 'clair', 'cle-bleu', 'Teintes/bleu/500'], ['alias-de-mode', 'cle-accent', 'sombre', 'cle-bleu', 'Teintes/bleu/500'],
  ]);
  assert.deepEqual(apres.corrections.map(({ id }) => id), cartes[0].corrections!.map(({ id }) => id));
});

test('5.17 : une réponse hors des candidates laisse la question', async () => {
  const { message, traiter: relancer } = await lire({ reglesDAlias: () => [reglePourInterface], catalogueLibre: async () => catalogueAvecDeuxCandidates() });
  const [constat] = attendus(message);
  const rendus = await relancer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'cle-inconnue' });
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.deepEqual(attendus(apres).map(({ question }) => question?.candidats.length), [2]);
  assert.deepEqual(apres.corrections, []);
});

test('5.17 : Appliquer écrit l’alias choisi dans chaque mode du double de Figma', async () => {
  const azur = { id: 'a', key: 'cle-azur', name: 'azur/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const bleu = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const accent = { id: 's', key: 'cle-accent', name: 'fond/accent', collection: 'm1', valuesByMode: { clair: BLEU, sombre: BLEU } };
  const atelier = atelierDEcriture({ locales: [azur, bleu, accent], declaration: '' });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const { message, traiter: relancer } = await lire({
    reglesDAlias: () => [reglePourInterface], catalogueLibre: async () => catalogueAvecDeuxCandidates(),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { api: atelier.api as unknown as ApiDeStructure, stockage, nomsLus, heure: () => 'h', lot: () => 'lot' }),
  });
  const [constat] = attendus(message);
  const reponse = (await relancer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'cle-azur' })).find((m): m is Structure => m.type === 'structure')!;
  const ids = reponse.corrections.map(({ id }) => id);
  const rendus = await relancer({ type: 'appliquer-structure', demande: 3, ids });
  const appliquee = rendus.find((m) => m.type === 'structure-appliquee') as Extract<PluginMessage, { type: 'structure-appliquee' }>;
  assert.deepEqual([appliquee.ecrites, appliquee.sautees], [2, []]);
  const lue = atelier.variable('s')!;
  assert.deepEqual(lue.valuesByMode.clair, alias('a'));
  assert.deepEqual(lue.valuesByMode.sombre, alias('a'));
});


test('L8 la Configuration groupe trois cibles et garde la source à cible unique', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ proposees: [propositions[0], { ...propositions[0], cible: 'Mode', alias: 64 }, { ...propositions[0], cible: 'Marques', alias: 3 }, propositions[1]], comptes: [{ source: 'Mode', type: 'COLOR', alias: 476, sur: 499 }] });
  const lignes = b.panneau().querySelectorAll('.config-ligne');
  assert.equal(lignes.length, 5);
  assert.equal(lignes[0].querySelector('.config-phrase')!.textContent, 'Chaque couleur de Mode est un alias d’une variable des collections cochées');
  assert.ok(lignes[2].textContent.includes('Mode (la même collection)'));
  assert.ok(lignes[4].textContent.includes('Chaque variable de Btn est un alias d’une variable de Mode'));
});

test('L7 les cartes avec et sans correction partagent les groupes de modes', async () => {
  const { grouperLesAliasAttendus } = await import('../src/ui/structure/carte');
  const modes = ['marque-a', 'marque-b', 'marque-c', 'marque-d'];
  const cartes = ['marque-b, marque-c', 'marque-d', 'marque-d'].map((modesSaisis, i) => ({
    constat: { id: String(i), faits: { genre: 'alias-attendu', collection: 'Mode', modes: modesSaisis, ordreDesModes: modes.join(', ') } } as unknown as Constat,
    carte: { cle: String(i), creer: () => document.createElement('div') },
  }));
  const groupes = grouperLesAliasAttendus(cartes);
  assert.deepEqual(groupes.filter((carte) => carte.intertitre).map((carte) => carte.creer().textContent), ['Saisies dans marque-d (2 variables)', 'Saisies dans marque-b et marque-c (1 variable)']);
});


test('L8 cocher la source retient les cibles les plus suivies, retirer la dernière décoche la source', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  const cibles = [propositions[0], { ...propositions[0], cible: 'Mode', alias: 64 }, { ...propositions[0], cible: 'Marques', alias: 3 }];
  b.recevoir({ proposees: cibles });
  b.panneau().querySelectorAll('.config-ligne input')[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [regle] });
  b.recevoir({ proposees: cibles, rangees: [regle] });
  const cases = b.panneau().querySelectorAll('.config-ligne input');
  cases[1].clic();
  assert.equal(cases[0].checked, false);
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-alias', regles: [] });
});

test('L7 les groupes de même effectif suivent l’ordre des modes de la collection', async () => {
  const { grouperLesAliasAttendus } = await import('../src/ui/structure/carte');
  const cartes = ['marque-d', 'marque-b, marque-c'].map((modes, i) => ({
    constat: { id: String(i), faits: { genre: 'alias-attendu', collection: 'Mode', modes, ordreDesModes: 'marque-a, marque-b, marque-c, marque-d' } } as unknown as Constat,
    carte: { cle: String(i), creer: () => document.createElement('div') },
  }));
  assert.deepEqual(grouperLesAliasAttendus(cartes).filter((carte) => carte.intertitre).map((carte) => carte.creer().textContent), ['Saisies dans marque-b et marque-c (1 variable)', 'Saisies dans marque-d (1 variable)']);
});
