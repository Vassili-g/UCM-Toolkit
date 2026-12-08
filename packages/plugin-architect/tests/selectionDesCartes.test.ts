/**
 * Le bouton Sélectionner des cartes du panneau des constats, monté sur le DOM réduit : la ligne d'actions d'une carte de constat, le corps
 * déplié d'une carte de correction, la ligne d'une question. Après le clic le bouton dit « Sélectionnés » et se désactive, jusqu'à ce que
 * la sélection de Figma change ; ouvrir une carte ne sélectionne rien.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { monterLePanneau, type PanneauDesConstats } from '../src/ui/analyse';
import type { AnalyseRecue } from '../src/ui/composant/analyse';

const { constatsDeQuestions } = require('../galerie/etats/questions.cjs') as { constatsDeQuestions: Constat[] };
const { alertCorrections } = require('../galerie/etats/corrections.cjs') as { alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const BORDURE = 'C41:bordure';
const CONTAINER = 'alert:l:container';

interface Banc {
  panneau: PanneauDesConstats;
  racine: ElementDeTest;
  /** Les layers de chaque appel à `app.selectionner`, dans l'ordre. */
  selections: Array<readonly string[]>;
}

function monter(constats: readonly Constat[] = constatsDeQuestions.map((constat) => (constat.id === BORDURE ? { ...constat, layers: [CONTAINER] } : constat)), surcharge: Partial<AnalyseRecue> = {}): Banc {
  const selections: Banc['selections'] = [];
  const analyse = {
    identite: { sujet: 'Alert', generation: 1 }, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, selectionner: (layers: readonly string[]) => selections.push(layers),
    appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { panneau, racine: comme(panneau.element), selections };
}

const choisir = (banc: Banc, id: string): void => {
  const puce = banc.racine.querySelectorAll('.puce-element').find((candidate) => candidate.dataset.element === id);
  comme(puce).clic();
};
/** La carte de constat à faire qui vise le container : le Bloquant, en tête de « Tout ». C'est la carte commune du socle. */
const carteDeConstat = (banc: Banc): ElementDeTest => comme(banc.racine.querySelector('.en-tete-bloquants .carte-constat'));
const boutonDe = (carte: ElementDeTest): ElementDeTest => comme(carte.querySelector('.bouton-selectionner') ?? carte.querySelector('.carte-constat-actions button'));

test('une carte de constat qui vise des layers a son bouton Sélectionner dans la rangée d’actions, dernière place de la carte', () => {
  const carte = carteDeConstat(monter());
  const ligne = comme(carte.querySelector('.carte-constat-actions'));
  assert.equal(carte.children[carte.children.length - 1], ligne, 'la rangée est la dernière place de la carte');
  assert.equal(ligne.parent, carte);
  const bouton = boutonDe(carte);
  assert.equal(bouton.parent, ligne);
  assert.equal(bouton.textContent, 'Sélectionner');
  assert.equal(bouton.disabled, false);
  assert.match(bouton.getAttribute('aria-label') ?? '', /^Sélectionner : /);
  assert.equal(carte.querySelector('.chevron-svg'), null, 'la carte commune n’a pas de chevron');
});

test('une carte de constat sans layer n’a pas de bouton Sélectionner : sa rangée ne porte qu’Ignorer', () => {
  const carte = carteDeConstat(monter(constatsDeQuestions));
  assert.equal(carte.querySelector('.bouton-selectionner'), null);
  assert.deepEqual(carte.querySelectorAll('.carte-constat-actions button').map((bouton) => bouton.textContent), ['Ignorer']);
});

test('le clic envoie les layers de la carte, puis le bouton dit « Sélectionnés » et se désactive', () => {
  const banc = monter();
  boutonDe(carteDeConstat(banc)).clic();
  assert.deepEqual(banc.selections, [[CONTAINER]]);
  const bouton = boutonDe(carteDeConstat(banc));
  assert.equal(bouton.textContent, 'Sélectionnés');
  assert.equal(bouton.disabled, true);
  assert.match(bouton.getAttribute('aria-label') ?? '', /^Sélectionnés : /);
  bouton.clic();
  assert.equal(banc.selections.length, 1, 'un bouton désactivé n’envoie rien');
});

test('le bouton redevient actif quand la sélection de Figma change', () => {
  const banc = monter();
  boutonDe(carteDeConstat(banc)).clic();
  banc.panneau.oublierLaSelection();
  banc.panneau.mettreAJour();
  const bouton = boutonDe(carteDeConstat(banc));
  assert.equal(bouton.textContent, 'Sélectionner');
  assert.equal(bouton.disabled, false);
});

test('une analyse périmée désactive Sélectionner', () => {
  const banc = monter(undefined, { perimee: true, statut: 'provisoire' });
  assert.equal(boutonDe(carteDeConstat(banc)).disabled, true);
});

test('une carte de correction porte Sélectionner dans sa rangée d’actions, après Appliquer, et la montrer ne sélectionne rien', () => {
  const banc = monter();
  choisir(banc, 'tailles');
  const carte = (): ElementDeTest => comme(banc.racine.querySelector('.section-element .carte-constat'));
  const selectionner = (): ElementDeTest => comme(carte().querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent === 'Sélectionner'));
  assert.deepEqual(carte().querySelectorAll('.carte-constat-actions button').map((bouton) => bouton.textContent), ['Appliquer', 'Sélectionner', '⋯', 'Ne plus proposer pour ces 2 layers']);
  assert.equal(carte().querySelector('.carte-constat-tete .bouton-selectionner'), null);
  assert.deepEqual(banc.selections, []);
  selectionner().clic();
  assert.equal(banc.selections.length, 1);
  assert.deepEqual([...banc.selections[0]].sort(), ['alert:l:gauche', 'alert:l:haut']);
  assert.equal(carte().querySelectorAll('.carte-constat-actions button')[1]?.textContent, 'Sélectionnés');
});

test('une carte de correction sans layer n’a pas de bouton', () => {
  const banc = monter();
  choisir(banc, 'regles');
  assert.equal(banc.racine.querySelector('.section-element .bouton-selectionner'), null);
});

test('une question qui vise un layer a Sélectionner dans sa ligne d’actions', () => {
  const banc = monter();
  choisir(banc, 'couleurs');
  const cartes = banc.racine.querySelectorAll('.carte-constat').filter((carte) => carte.dataset.question !== undefined && carte.querySelectorAll('button').some((bouton) => bouton.textContent === 'Sélectionner'));
  assert.equal(cartes.length >= 1, true);
  const pied = comme(cartes[0].querySelector('.carte-constat-actions'));
  const selectionner = comme(pied.querySelectorAll('button').find((bouton) => bouton.textContent === 'Sélectionner'));
  selectionner.clic();
  assert.deepEqual(banc.selections, [['alert:l:title']]);
});
