/**
 * Une correction `nom-de-calque` (C89, C90, C91, ou la réponse admise à une saisie) a sa carte dans Corrections, se coche,
 * mais « Appliquer » ne l'envoie jamais au sandbox : `ecritLaLigne` (ui/corrections/index.ts) oublie la sorte. Noms inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec, type Ecritures } from '../src/sandbox/corrections';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { monterLesCorrections } from '../src/ui/corrections';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import { etatInitial } from '../src/ui/etat';

const IDENTITE = { sujet: 'Pastille', generation: 1 };
const variants = [{ id: 'v1', nom: 'State=Default' }, { id: 'v2', nom: 'State=Hover' }];

const renommer: Correction = {
  id: 'C90:Pastille:l1', sorte: 'nom-de-calque', cible: { layer: 'l1', layers: ['l1', 'l2'] }, avant: 'Click me', apres: { nom: 'Label' },
  aRelire: { regle: 'Un texte piloté par une propriété prend le nom de la propriété.', avant: 'Click me', reference: 'Label#1:0' },
};
const c90: Constat = {
  id: 'C90:Pastille', code: 'C90', type: 'verifier', famille: 'export', variants: ['v1', 'v2'], layers: ['l1'],
  faits: { proprietaire: 'Pastille', textes: 1, texte1: 'Click me (Label#1:0)', variants1: 'State=Default, State=Hover' }, corrections: [renommer],
};
const contexte: ContexteDeCartes = { composant: 'Pastille', variants, layers: new Map(), library: null, constats: [c90] };

beforeEach(() => reinitialiserLAnalyse());

test('une correction nom-de-calque cochée part au sandbox quand le designer clique Appliquer, qui la remet à l’écriture du lot', async () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [c90], lecture: null, variants, sansTokens: false });
  const analyse = etat.analyse!;
  const cartes = cartesDeCorrections([c90], contexte);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].lignes[0].correction.sorte, 'nom-de-calque');
  const envois: string[][] = [];
  const corrections = monterLesCorrections({ appliquer: (ids) => envois.push([...ids]), selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse, contexte, cartes });
  corrections.commencer();
  // Une case redessine la carte : elle se retrouve dans son hôte, comme dans le panneau.
  const hote = comme(document.createElement('div'));
  hote.append(...(corrections.cartes(cartes) as never[]));
  const carte = (): ElementDeTest => comme(hote.children[0]);
  const caseDeLaLigne = carte().querySelectorAll('.carte-constat-case input').find((element) => element.type === 'checkbox');
  assert.ok(caseDeLaLigne, 'la ligne de l’encart a une case');
  caseDeLaLigne.clic();
  const bouton = carte().querySelectorAll('button').find((element) => element.textContent === 'Appliquer');
  assert.ok(bouton, 'la carte a un bouton Appliquer');
  assert.equal(bouton.disabled, false, 'la ligne cochée active le bouton');
  bouton.clic();
  assert.deepEqual(envois, [['C90:Pastille:l1']], 'la correction cochée doit partir au sandbox');

  const envoyes: PluginMessage[] = [];
  const contexteDuSandbox: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  const identite = commencerUneAnalyse('Pastille', ['jeu', 'variant'], contexteDuSandbox);
  retenirLesCorrections(identite, [c90]);
  const lots: string[][] = [];
  const ecritures: Ecritures = {
    async lot(corrections) {
      lots.push(corrections.map(({ id }) => id));
      return { ecrites: corrections.map(({ id }) => id), sautees: [], calques: 2 };
    },
    async selectionner() {},
  };
  await traiterAvec(ecritures)({ type: 'appliquer-corrections', analyse: identite, ids: envois[0] }, contexteDuSandbox);
  assert.deepEqual(lots, [['C90:Pastille:l1']], 'le lot d’écriture reçoit la correction de nom');
  const rendu = envoyes.find((message) => message.type === 'corrections-appliquees');
  assert.equal(rendu?.type === 'corrections-appliquees' ? rendu.ecrites : -1, 1);
});

test('la case de la ligne de l’encart coche et décoche sa correction, avec un nom accessible, et règle Appliquer', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [c90], lecture: null, variants, sansTokens: false });
  const cartes = cartesDeCorrections([c90], contexte);
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse: etat.analyse!, contexte, cartes });
  corrections.commencer();
  const hote = comme(document.createElement('div'));
  hote.append(...(corrections.cartes(cartes) as never[]));
  const carte = (): ElementDeTest => comme(hote.children[0]);
  const caseDeLaLigne = (): ElementDeTest => comme(carte().querySelectorAll('.carte-constat-case input').find((element) => element.type === 'checkbox'));
  const appliquer = (): ElementDeTest => comme(carte().querySelectorAll('button').find((element) => element.textContent === 'Appliquer'));
  assert.ok(caseDeLaLigne().getAttribute('aria-label'), 'la case a un nom accessible');
  assert.equal(carte().querySelectorAll('.carte-constat-tete input').length, 0, 'la case a quitté la tête');
  assert.equal(appliquer().disabled, true, 'rien de coché : Appliquer est inactif');
  caseDeLaLigne().clic();
  assert.equal(appliquer().disabled, false);
  caseDeLaLigne().clic();
  assert.equal(appliquer().disabled, true);
});
