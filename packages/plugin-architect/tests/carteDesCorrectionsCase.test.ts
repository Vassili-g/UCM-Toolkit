/**
 * La case de tête d'une carte de corrections vient de `creerCaseACocher` du socle (classe `case`, nom accessible) : elle coche les
 * lignes de la carte, active Appliquer, et la tête déplie le corps. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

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

test('la case de la carte coche et décoche ses corrections, et la tête déplie le corps', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [c90], lecture: null, variants, sansTokens: false });
  const cartes = cartesDeCorrections([c90], contexte);
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, auChangement() {}, redessiner() {} });
  corrections.poser({ analyse: etat.analyse!, contexte, cartes });
  corrections.commencer();
  const carte = comme(corrections.cartes(cartes)[0]);
  const caseDeCarte = carte.querySelectorAll('input').find((element) => element.type === 'checkbox' && element.className === 'case');
  assert.ok(caseDeCarte, 'la carte a une case de classe case');
  assert.ok(caseDeCarte.getAttribute('aria-label'), 'la case a un nom accessible');
  const appliquer = carte.querySelectorAll('button').find((element) => element.textContent === 'Appliquer');
  assert.ok(appliquer);
  assert.equal(appliquer.disabled, true, 'rien de coché : Appliquer est inactif');
  caseDeCarte.checked = true;
  caseDeCarte.dispatchEvent(new Event('change'));
  assert.equal(appliquer.disabled, false);
  caseDeCarte.checked = false;
  caseDeCarte.dispatchEvent(new Event('change'));
  assert.equal(appliquer.disabled, true);
});
