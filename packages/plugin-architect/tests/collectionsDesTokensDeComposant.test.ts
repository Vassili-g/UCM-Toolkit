/**
 * La section « Collections des tokens de composant » de la Configuration (P46, 3.3) : visible seulement quand le sandbox envoie la
 * liste (structure libre), une case par collection du fichier ou de la library, et une case cochée range le choix par `ranger-collections`.
 * `montrerLesCollectionsDesTokens` rend l'onglet Réglages et amène l'intertitre de la section dans la vue.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLeDom, comme, ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import type { CollectionConfiguree, MessageDeConfiguration } from '../src/messages/configuration';
import { creerApplication } from '../src/ui/application';
import { etatInitial } from '../src/ui/etat';
import { TEXTES } from '../src/ui/textes/nomenclature';

poserLeDom();
const envoyes: { type: string; noms?: readonly string[] }[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (message: { pluginMessage: (typeof envoyes)[number] }) => envoyes.push(message.pluginMessage) } });
const defilements: ElementDeTest[] = [];
(ElementDeTest.prototype as unknown as { scrollIntoView(this: ElementDeTest): void }).scrollIntoView = function (this: ElementDeTest) { defilements.push(this); };

/** Les modules de l'écran se chargent après le DOM de test. */
const modules = Promise.all([import('../src/ui/nomenclature/configuration'), import('../src/ui/nomenclature/frontiere')]);

async function banc() {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0;
  defilements.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({
    frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }),
  } as never);
  const section = () => comme(configuration.querySelectorAll('h2').find((titre) => titre.textContent === TEXTES.collectionsDesTokensDeComposant)!.parent);
  const lignes = () => section().querySelectorAll('label');
  const envoyer = (collections?: readonly CollectionConfiguree[]) => montee.recevoirConfiguration({
    type: 'configuration', library: null, candidates: [], niveau: 'AA', ...(collections ? { collections } : {}),
  } as MessageDeConfiguration);
  const panneauDesReglages = comme(configuration.children[3]);
  const ongletHistorique = comme(configuration.children[1]).children[1];
  return { montee, section, lignes, envoyer, panneauDesReglages, ongletHistorique, configuration };
}

const COLLECTIONS: readonly CollectionConfiguree[] = [
  { nom: 'Btn', library: null, cochee: true },
  { nom: 'Couleurs', library: null, cochee: false },
  { nom: 'Tokens', library: 'Atelier', cochee: false },
];

test('la section se place juste après la Library de tokens et reste cachée sans liste : en structure UCM, le sandbox n’en envoie pas', async () => {
  const b = await banc();
  const intertitres = b.panneauDesReglages.children.map((section) => section.children[0].textContent);
  assert.equal(intertitres.indexOf(TEXTES.collectionsDesTokensDeComposant), intertitres.indexOf(TEXTES.libraryDeTokens) + 1);
  assert.equal(b.section().hidden, true, 'avant tout message');
  b.envoyer();
  assert.equal(b.section().hidden, true, 'un message sans liste (structure UCM)');
  b.envoyer(COLLECTIONS);
  assert.equal(b.section().hidden, false, 'une liste (structure libre)');
  b.envoyer();
  assert.equal(b.section().hidden, true, 'le fichier redevient UCM');
});

test('la section montre l’aide, une rangée par collection avec son nom et son origine, et la case cochée du choix rangé', async () => {
  const b = await banc();
  b.envoyer(COLLECTIONS);
  assert.equal(b.section().children[1].textContent, 'Architect cherche les tokens d’un composant dans les collections cochées. Sans case cochée, il cherche le nom du composant dans toutes les collections.');
  assert.deepEqual(b.lignes().map((ligne) => [ligne.children[1].tagName, ligne.children[1].textContent, ligne.children[2].textContent, ligne.children[0].checked]), [
    ['CODE', 'Btn', 'Ce fichier', true], ['CODE', 'Couleurs', 'Ce fichier', false], ['CODE', 'Tokens', 'Atelier', false],
  ]);
});

test('sans collection, la section le dit et ne montre aucune liste', async () => {
  const b = await banc();
  b.envoyer([]);
  const [, , vide, liste] = b.section().children;
  assert.equal(vide.textContent, 'Ce fichier et sa library n’ont aucune collection de variables.');
  assert.equal(vide.hidden, false);
  assert.equal(liste.hidden, true);
  b.envoyer(COLLECTIONS);
  assert.equal(vide.hidden, true);
  assert.equal(liste.hidden, false);
});

test('cocher ou décocher une case envoie les noms cochés par ranger-collections', async () => {
  const b = await banc();
  b.envoyer(COLLECTIONS);
  b.lignes()[2].children[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', noms: ['Btn', 'Tokens'] });
  b.lignes()[0].children[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', noms: ['Tokens'] });
  b.lignes()[2].children[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', noms: [] }, 'toutes décochées : le choix s’efface');
});

test('deux rangées de même nom, dans le fichier et dans la library, se cochent ensemble : le choix rangé porte des noms', async () => {
  const b = await banc();
  b.envoyer([{ nom: 'Tokens', library: null, cochee: false }, { nom: 'Tokens', library: 'Atelier', cochee: false }]);
  b.lignes()[1].children[0].clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', noms: ['Tokens'] });
  assert.deepEqual(b.lignes().map((ligne) => ligne.children[0].checked), [true, true]);
});

test('la réponse du sandbox garde les rangées quand la liste est la même, et les refait quand elle change', async () => {
  const b = await banc();
  b.envoyer(COLLECTIONS);
  const avant = b.lignes();
  b.envoyer(COLLECTIONS.map((collection) => ({ ...collection, cochee: !collection.cochee })));
  assert.deepEqual(b.lignes().map((ligne) => ligne.children[0].checked), [false, true, true]);
  assert.ok(b.lignes().every((ligne, rang) => ligne === avant[rang]), 'le focus de la case reste');
  b.envoyer(COLLECTIONS.slice(0, 2));
  assert.equal(b.lignes().length, 2);
});

test('montrerLesCollectionsDesTokens ouvre l’onglet Réglages et amène l’intertitre dans la vue', async () => {
  const b = await banc();
  b.envoyer(COLLECTIONS);
  b.ongletHistorique.clic();
  assert.equal(b.panneauDesReglages.hidden, true, 'l’onglet Historique est actif');
  b.montee.montrerLesCollectionsDesTokens();
  assert.equal(b.panneauDesReglages.hidden, false);
  const intertitre = comme(b.section().children[0]);
  assert.equal((globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement, intertitre);
  assert.deepEqual(defilements, [intertitre]);
});

test('montrerLesCollectionsDesTokens attend la liste quand le sandbox ne l’a pas encore envoyée, et ne revient pas ensuite', async () => {
  const b = await banc();
  b.montee.montrerLesCollectionsDesTokens();
  assert.deepEqual(defilements, [], 'la section est cachée : rien à amener');
  b.envoyer(COLLECTIONS);
  assert.deepEqual(defilements, [comme(b.section().children[0])]);
  b.envoyer(COLLECTIONS);
  assert.equal(defilements.length, 1, 'une seule fois');
});

test('l’application ouvre le choix des collections par son branchement ; sans lui, elle ouvre la Configuration seulement si elle est fermée', () => {
  const appels: string[] = [];
  const avec = creerApplication(etatInitial(), () => ({ ouvrirLaConfiguration: () => appels.push('configuration'), ouvrirLesCollectionsDesTokens: () => appels.push('collections') }) as never);
  avec.ouvrirLesCollectionsDesTokens();
  assert.deepEqual(appels, ['collections']);
  appels.length = 0;
  let ouverte = false;
  const sans = creerApplication(etatInitial(), () => ({ ouvrirLaConfiguration: () => { ouverte = true; appels.push('configuration'); }, fermerLaConfiguration: () => appels.push('fermee'), configurationOuverte: () => ouverte }) as never);
  sans.ouvrirLesCollectionsDesTokens();
  sans.ouvrirLesCollectionsDesTokens();
  assert.deepEqual(appels, ['configuration'], 'la Configuration ouverte ne se referme pas');
});

const { ETATS: ETATS_DU_COMPOSANT } = require('../galerie/etats/composant.cjs') as { ETATS: { id: string; atteinte: { message?: MessageDeConfiguration | { type: string } }[] }[] };
const { ETATS: ETATS_DE_L_ANALYSE } = require('../galerie/etats/analyse.cjs') as { ETATS: { id: string; atteinte: { message?: { type: string }; clic?: string }[] }[] };
const configurationDe = (etats: typeof ETATS_DU_COMPOSANT, id: string) => etats.find((etat) => etat.id === id)!.atteinte.map((etape) => etape.message).find((message) => message?.type === 'configuration') as MessageDeConfiguration;

test('galerie : l’état de la Configuration en structure libre rend la liste, avec une case cochée', async () => {
  const b = await banc();
  b.montee.recevoirConfiguration(configurationDe(ETATS_DU_COMPOSANT, 'configuration-collections-des-tokens'));
  assert.deepEqual(b.lignes().map((ligne) => [ligne.children[1].textContent, ligne.children[2].textContent, ligne.children[0].checked]), [
    ['Btn', 'Ce fichier', true], ['Couleurs', 'Ce fichier', false], ['Tokens', 'Atelier', false],
  ]);
});

test('galerie : l’état sans collection rend la phrase d’absence', async () => {
  const b = await banc();
  b.montee.recevoirConfiguration(configurationDe(ETATS_DU_COMPOSANT, 'configuration-collections-sans-collection'));
  assert.equal(b.section().hidden, false);
  assert.equal(b.section().children[2].hidden, false);
  assert.equal(b.lignes().length, 0);
});

test('galerie : l’état t-libre-changer clique « Choisir les collections », puis la Configuration reçoit la liste des collections du fichier', async () => {
  const etat = ETATS_DE_L_ANALYSE.find(({ id }) => id === 't-libre-changer')!;
  assert.ok(etat.atteinte.some((etape) => etape.clic === '[data-action="changer-les-collections"]'));
  const b = await banc();
  b.montee.recevoirConfiguration(configurationDe(ETATS_DE_L_ANALYSE as never, 't-libre-changer'));
  assert.deepEqual(b.lignes().map((ligne) => ligne.children[0].checked), [true, true, false]);
});
