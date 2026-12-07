/** La bande de section et le sommaire de puces : un clic demande l'état inverse, une puce active porte `aria-pressed`, la bande tenue n'a pas de bouton. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerBande, creerBandeEnCours, creerBandeTenue, creerGroupeDePuces, creerPuce } from '../src/ui/Bande';
import { comme, poserLeDom } from './aides/domDeTest';

poserLeDom();

function signe() {
  const noeud = document.createElement('span');
  noeud.className = 'signe';
  return noeud;
}

test('la bande est un bouton : signe, titre, nombre, chevron, sous `aria-expanded`', () => {
  const bande = comme(creerBande({ signe: signe(), libelle: 'Couleurs', nombre: 3, nomAccessible: 'Couleurs, 3 points', ouverte: false }, () => {}));
  assert.equal(bande.tagName, 'BUTTON');
  assert.ok(bande.classes.has('bande-element'));
  assert.equal(bande.getAttribute('aria-expanded'), 'false');
  assert.equal(bande.getAttribute('aria-label'), 'Couleurs, 3 points');
  assert.deepEqual(bande.children.map((enfant) => [...enfant.classes][0]), ['signe', 'titre', 'nombre', 'chevron-svg']);
  assert.equal(bande.querySelector('.titre')?.textContent, 'Couleurs');
  assert.equal(bande.querySelector('.nombre')?.textContent, '3');
});

test('un clic sur la bande demande l’état inverse', () => {
  const demandes: boolean[] = [];
  const fermee = comme(creerBande({ signe: signe(), libelle: 'Couleurs', nombre: 3, ouverte: false }, (o) => demandes.push(o)));
  const ouverte = comme(creerBande({ signe: signe(), libelle: 'Couleurs', nombre: 3, ouverte: true }, (o) => demandes.push(o)));
  fermee.clic();
  ouverte.clic();
  assert.deepEqual(demandes, [true, false]);
  assert.equal(ouverte.getAttribute('aria-expanded'), 'true');
});

test('une bande sans nom accessible n’en pose pas, et la variante compacte ajoute `.compacte`', () => {
  const bande = comme(creerBande({ signe: signe(), libelle: 'Informations', nombre: 1, ouverte: false, compacte: true }, () => {}));
  assert.equal(bande.getAttribute('aria-label'), null);
  assert.ok(bande.classes.has('bande-element') && bande.classes.has('compacte'));
  assert.ok(!comme(creerBande({ signe: signe(), libelle: 'x', nombre: 0, ouverte: false }, () => {})).classes.has('compacte'));
});

test('la bande tenue n’a pas de bouton ni de chevron : signe, titre, coche Tenu', () => {
  const bande = comme(creerBandeTenue(signe(), 'Layout', 'Layout, tenu'));
  assert.equal(bande.tagName, 'DIV');
  assert.ok(bande.classes.has('bande-element') && bande.classes.has('tenue'));
  assert.equal(bande.getAttribute('role'), 'group');
  assert.equal(bande.getAttribute('aria-label'), 'Layout, tenu');
  assert.equal(bande.querySelectorAll('button').length, 0);
  assert.equal(bande.querySelectorAll('.chevron-svg').length, 0);
  assert.deepEqual(bande.children.map((enfant) => [...enfant.classes][0]), ['signe', 'titre', 'ico']);
});

test('la bande en cours n’a que le signe et le titre, occupée', () => {
  const bande = comme(creerBandeEnCours(signe(), 'Texte'));
  assert.equal(bande.tagName, 'DIV');
  assert.ok(bande.classes.has('en-cours'));
  assert.equal(bande.getAttribute('aria-busy'), 'true');
  assert.equal(bande.getAttribute('aria-label'), 'Texte');
  assert.deepEqual(bande.children.map((enfant) => [...enfant.classes][0]), ['signe', 'titre']);
});

function puce(actif: boolean, choisir: (id: string) => void = () => {}) {
  return creerPuce({ id: 'couleurs', libelle: 'Couleurs', nombre: 2, nomAccessible: 'Couleurs, 2', signe: signe(), actif }, choisir);
}

test('une puce active porte `aria-pressed="true"` et `.actif`, une puce inactive `aria-pressed="false"`', () => {
  const active = comme(puce(true));
  const inactive = comme(puce(false));
  assert.equal(active.getAttribute('aria-pressed'), 'true');
  assert.ok(active.classes.has('actif'));
  assert.equal(inactive.getAttribute('aria-pressed'), 'false');
  assert.ok(!inactive.classes.has('actif'));
  assert.equal(active.tagName, 'BUTTON');
  assert.ok(active.classes.has('puce-element'));
});

test('une puce dit son signe, son nom, son icône éventuelle et son nombre, et un clic rend son id', () => {
  const choisies: string[] = [];
  const avecIcone = comme(creerPuce({ id: 'tout', libelle: 'Tout', nombre: 5, nomAccessible: 'Tout, 5', signe: null, icone: signe(), actif: false }, (id) => choisies.push(id)));
  assert.equal(avecIcone.dataset.element, 'tout');
  assert.equal(avecIcone.getAttribute('aria-label'), 'Tout, 5');
  assert.deepEqual(avecIcone.children.map((enfant) => enfant.textContent || [...enfant.classes][0]), ['Tout', 'signe', '5']);
  avecIcone.clic();
  assert.deepEqual(choisies, ['tout']);
  assert.deepEqual(comme(puce(false)).children.map((enfant) => [...enfant.classes][0] ?? ''), ['signe', '', 'nombre']);
});

test('le sommaire est un groupe nommé qui porte ses puces ; la variante compacte ajoute `.compact`', () => {
  const sommaire = comme(creerGroupeDePuces('Éléments', [puce(true), puce(false)]));
  assert.ok(sommaire.classes.has('sommaire-elements'));
  assert.equal(sommaire.getAttribute('role'), 'group');
  assert.equal(sommaire.getAttribute('aria-label'), 'Éléments');
  assert.equal(sommaire.children.length, 2);
  assert.ok(!sommaire.classes.has('compact'));
  assert.ok(comme(creerGroupeDePuces('Changements', [puce(true)], true)).classes.has('compact'));
});
