/**
 * sur une carte de règles C45 qui porte des cases et Ignorer, le designer ouvre le champ
 * Justification, écrit, puis coche une case : le champ reste ouvert et garde le texte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { monterLesCorrections } from '../src/ui/corrections';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { TEXTES } from '../src/ui/textes';
import { constats } from './outils/reglesManquantes';

const CONTEXTE: ContexteDeCartes = { composant: 'Button', variants: [], layers: new Map(), library: null, constats };
const IDENTITE = { sujet: 'Button', generation: 1 };

test('cocher une case d’une carte de règles garde la justification en cours de saisie', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats, lecture: null, variants: [], sansTokens: false });
  const cartes = cartesDeCorrections(constats, CONTEXTE);
  assert.equal(cartes.length, 1);
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse: etat.analyse!, contexte: CONTEXTE, cartes });
  corrections.commencer();
  const hote = comme(document.createElement('div'));
  hote.append(...(corrections.cartes(cartes) as never[]));
  const carte = (): ElementDeTest => comme(hote.children[0]);
  const ignorer = carte().querySelectorAll('button').find((bouton) => bouton.textContent === TEXTES.aFaireDuComposant.ignorer);
  assert.ok(ignorer, 'la carte de règles porte Ignorer');
  comme(ignorer).clic();
  const saisie = carte().querySelector('textarea') as unknown as { value: string; dispatchEvent(evenement: Event): boolean };
  saisie.value = 'Règle volontairement absente';
  saisie.dispatchEvent(new Event('input'));
  const cases = carte().querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres')).map((ligne) => comme(ligne.querySelector('input')));
  assert.ok(cases.length > 0, 'la carte a des cases');
  const avant = carte().querySelector('label.carte-constat-justification') as unknown as { hidden: boolean } | null;
  assert.equal(avant?.hidden, false, 'avant la case, le premier clic a ouvert le champ');
  const elementAvant = carte();
  cases[0].clic();
  assert.notEqual(carte(), elementAvant, 'la case a redessiné la carte');
  const champ = carte().querySelector('label.carte-constat-justification') as unknown as { hidden: boolean } | null;
  const apres = carte().querySelector('textarea') as unknown as { value: string } | null;
  assert.equal(champ?.hidden, false, 'le champ Justification reste ouvert');
  assert.equal(apres?.value, 'Règle volontairement absente', 'la saisie reste');
});
