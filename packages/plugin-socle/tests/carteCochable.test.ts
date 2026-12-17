/** La carte cochable et ses rangées : la case ne déplie pas, la tête déplie, une rangée verrouillée ignore le clic. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerCarteCochable, creerRangee } from '../src/ui/CarteCochable';
import { appuyer, comme, poserLeDom } from './aides/domDeTest';

poserLeDom();

function creer(options: { depliable?: boolean; deplie?: boolean } = {}) {
  const coches: boolean[] = [];
  const depliages: boolean[] = [];
  const carte = creerCarteCochable({
    libelleDeLaCase: 'Exporter theme',
    auChangement: (coche) => coches.push(coche),
    depliable: options.depliable ?? true,
    deplie: options.deplie,
    auDepliage: (deplie) => depliages.push(deplie),
    pile: [document.createElement('span')],
    droite: [document.createElement('span')],
  });
  return { carte, coches, depliages, element: comme(carte.element), caseACocher: comme(carte.caseACocher), bouton: comme(carte.bouton), corps: comme(carte.corps) };
}

test('la carte est `.carte > .tete > .case + .tete-bouton(.pile, .droite)`, suivie de son corps replié', () => {
  const { element, caseACocher, bouton, corps } = creer();
  assert.ok(element.classes.has('carte'));
  const [tete, suite] = element.children;
  assert.ok(tete.classes.has('tete'));
  assert.ok(corps.classes.has('noms-corps'));
  assert.equal(suite, corps);
  assert.deepEqual(tete.children, [caseACocher, bouton]);
  assert.ok(caseACocher.classes.has('case'));
  assert.equal(caseACocher.type, 'checkbox');
  assert.equal(caseACocher.getAttribute('aria-label'), 'Exporter theme');
  assert.equal(bouton.tagName, 'BUTTON');
  assert.ok(bouton.classes.has('tete-bouton'));
  assert.deepEqual(bouton.children.map((enfant) => [...enfant.classes][0]), ['pile', 'droite']);
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  assert.equal(corps.hidden, true);
});

test('le chevron du socle ferme la droite de la tête, après ce que la carte y pose', () => {
  const { carte } = creer();
  const droite = comme(carte.droite);
  assert.equal(droite.children.length, 2);
  assert.ok(droite.children[1].classes.has('chevron-svg'));
});

test('le clic sur la case ne déplie pas la carte et annonce l’état coché', () => {
  const { caseACocher, bouton, corps, coches, depliages } = creer();
  caseACocher.clic();
  assert.deepEqual(coches, [true]);
  assert.deepEqual(depliages, []);
  assert.equal(corps.hidden, true);
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  caseACocher.clic();
  assert.deepEqual(coches, [true, false]);
});

test('le clic sur la tête déplie la carte, puis la replie', () => {
  const { bouton, corps, coches, depliages } = creer();
  bouton.clic();
  assert.equal(corps.hidden, false);
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
  bouton.clic();
  assert.equal(corps.hidden, true);
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(depliages, [true, false]);
  assert.deepEqual(coches, []);
});

test('une carte créée dépliée montre son corps sans appeler `auDepliage`', () => {
  const { bouton, corps, depliages } = creer({ deplie: true });
  assert.equal(corps.hidden, false);
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
  assert.deepEqual(depliages, []);
});

test('`deplier` déplie ou replie depuis le code et le dit à `auDepliage`', () => {
  const { carte, corps, depliages } = creer();
  carte.deplier(true);
  assert.equal(corps.hidden, false);
  carte.deplier(false);
  assert.equal(corps.hidden, true);
  assert.deepEqual(depliages, [true, false]);
});

test('la case suit l’état posé : coché, décoché, à moitié coché', () => {
  const { carte, caseACocher } = creer();
  carte.poserLEtat('coche');
  assert.deepEqual([caseACocher.checked, caseACocher.indeterminate], [true, false]);
  carte.poserLEtat('partiel');
  assert.deepEqual([caseACocher.checked, caseACocher.indeterminate], [false, true]);
  carte.poserLEtat('vide');
  assert.deepEqual([caseACocher.checked, caseACocher.indeterminate], [false, false]);
});

test('une carte écartée porte `.ecartee` tant qu’on ne la rétablit pas', () => {
  const { carte, element } = creer();
  carte.poserEcartee(true);
  assert.ok(element.classes.has('ecartee'));
  assert.ok(element.classes.has('carte'));
  carte.poserEcartee(false);
  assert.ok(!element.classes.has('ecartee'));
});

test('une carte qui ne se déplie pas a une tête sans bouton, sans chevron ni `aria-expanded`', () => {
  const { carte, bouton, corps, depliages } = creer({ depliable: false });
  assert.equal(bouton.tagName, 'DIV');
  assert.equal(bouton.getAttribute('aria-expanded'), null);
  assert.equal(comme(carte.droite).children.length, 1);
  bouton.clic();
  assert.equal(corps.hidden, true);
  assert.deepEqual(depliages, []);
});

test('l’espace coche la case qui a le focus, et la carte reste repliée', () => {
  const { caseACocher, corps, coches } = creer();
  caseACocher.focus();
  appuyer(' ');
  assert.equal(caseACocher.checked, true);
  assert.deepEqual(coches, [true]);
  assert.equal(corps.hidden, true);
  appuyer(' ');
  assert.deepEqual(coches, [true, false]);
});

test('une rangée est une case et un libellé suivi de son nombre en gris', () => {
  const appels: boolean[] = [];
  const rangee = creerRangee({ libelle: 'background', nombre: '32', coche: true, auChangement: (coche) => appels.push(coche) });
  const element = comme(rangee.element);
  assert.ok(element.classes.has('rang'));
  assert.equal(element.tagName, 'LABEL');
  const caseACocher = comme(rangee.caseACocher);
  assert.ok(caseACocher.classes.has('case'));
  assert.equal(caseACocher.checked, true);
  assert.deepEqual(element.children[0], caseACocher);
  assert.equal(element.textContent, 'background32');
  assert.equal(element.querySelector('.compte')?.textContent, '32');
  caseACocher.clic();
  assert.deepEqual(appels, [false]);
});

test('une rangée sans nombre n’a pas de `.compte`', () => {
  const rangee = creerRangee({ libelle: 'Dark', coche: false, auChangement: () => undefined });
  assert.equal(comme(rangee.element).querySelector('.compte'), null);
  assert.equal(comme(rangee.caseACocher).checked, false);
});

test('une rangée verrouillée est grisée, dit sa raison au survol et ignore le clic', () => {
  const appels: boolean[] = [];
  const rangee = creerRangee({
    libelle: 'Light', nombre: 'par défaut', coche: true, verrouillee: 'Le mode par défaut porte la valeur de chaque token.',
    auChangement: (coche) => appels.push(coche),
  });
  const element = comme(rangee.element);
  const caseACocher = comme(rangee.caseACocher);
  assert.equal(caseACocher.disabled, true);
  assert.equal(element.title, 'Le mode par défaut porte la valeur de chaque token.');
  assert.equal(caseACocher.title, 'Le mode par défaut porte la valeur de chaque token.');
  caseACocher.clic();
  caseACocher.focus();
  appuyer(' ');
  assert.deepEqual(appels, []);
  assert.equal(caseACocher.checked, true);
});

test('`poser` change la case d’une rangée sans appeler le rappel', () => {
  const appels: boolean[] = [];
  const rangee = creerRangee({ libelle: 'chart', coche: true, auChangement: (coche) => appels.push(coche) });
  rangee.poser(false);
  assert.equal(comme(rangee.caseACocher).checked, false);
  assert.deepEqual(appels, []);
});

test('un constat ouvre la carte, sauf quand le designer l’a repliée, et une puce orange signale les constats à vérifier', () => {
  const carte = (replie: boolean) => creerCarteCochable({
    libelleDeLaCase: 'Exporter theme', auChangement: () => {}, depliable: true, replie, aVerifier: 2, titreDesAVerifier: '2 constats à vérifier',
    pile: [document.createElement('span')], droite: [document.createElement('span')], constat: document.createElement('div'),
  });
  assert.equal(comme(carte(false).corps).hidden, false);
  const repliee = carte(true);
  assert.equal(comme(repliee.corps).hidden, true);
  const puces = comme(repliee.droite).querySelectorAll('.puce-constat');
  assert.deepEqual(puces.map((p) => [p.classList.contains('ton-verifier'), p.getAttribute('aria-label'), p.textContent]), [[true, '2 constats à vérifier', '']]);
  repliee.poserLesComptes({ aVerifier: 0 });
  assert.equal(comme(repliee.droite).querySelectorAll('.puce-constat').length, 0);
});
