/** La bascule de deux choix : `aria-pressed` suit le choix, le choix actif ne rappelle rien. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerBascule } from '../src/ui/Bascule';
import { comme, poserLeDom } from './aides/domDeTest';

poserLeDom();

type Mode = 'large' | 'etroite';

function creer(actif?: Mode) {
  const appels: Mode[] = [];
  const bascule = creerBascule<Mode>({
    etiquette: 'Mode',
    choix: [
      { valeur: 'large', libelle: 'Tokens', infobulle: 'Tous les tokens' },
      { valeur: 'etroite', libelle: 'Composant' },
    ],
    actif,
    auClic: (valeur) => appels.push(valeur),
  });
  const large = comme(bascule.boutons.get('large'));
  const etroite = comme(bascule.boutons.get('etroite'));
  return { bascule, appels, large, etroite };
}

test('la bascule est un groupe nommé de deux boutons que `.bascule` et `.bascule-choix` dessinent', () => {
  const { bascule, large, etroite } = creer();
  const groupe = comme(bascule.element);
  assert.equal(groupe.getAttribute('role'), 'group');
  assert.equal(groupe.getAttribute('aria-label'), 'Mode');
  assert.ok(groupe.classes.has('bascule'));
  assert.equal(groupe.children.length, 2);
  for (const bouton of [large, etroite]) {
    assert.equal(bouton.type, 'button');
    assert.ok(bouton.classes.has('bascule-choix'));
  }
  assert.equal(large.textContent, 'Tokens');
  assert.equal(large.title, 'Tous les tokens');
  assert.equal(etroite.title, '');
});

test('aria-pressed suit le choix posé : absent au départ sans choix actif, un seul bouton pressé ensuite', () => {
  const { bascule, large, etroite } = creer();
  assert.equal(large.getAttribute('aria-pressed'), null);
  bascule.poser('etroite');
  assert.deepEqual([large.getAttribute('aria-pressed'), etroite.getAttribute('aria-pressed')], ['false', 'true']);
  bascule.poser('large');
  assert.deepEqual([large.getAttribute('aria-pressed'), etroite.getAttribute('aria-pressed')], ['true', 'false']);
});

test('le choix actif donné à la création est pressé d’emblée', () => {
  const { large, etroite } = creer('large');
  assert.deepEqual([large.getAttribute('aria-pressed'), etroite.getAttribute('aria-pressed')], ['true', 'false']);
});

test('un clic sur le choix actif n’appelle rien', () => {
  const { bascule, appels, large } = creer('large');
  large.clic();
  assert.deepEqual(appels, []);
  bascule.poser('etroite');
  comme(bascule.boutons.get('etroite')).clic();
  assert.deepEqual(appels, []);
});

test('un clic sur l’autre choix appelle le rappel avec ce choix, sans presser le bouton lui-même', () => {
  const { appels, large, etroite } = creer('large');
  etroite.clic();
  assert.deepEqual(appels, ['etroite']);
  assert.equal(etroite.getAttribute('aria-pressed'), 'false', 'le choix se pose par `poser`, quand l’état suit');
  assert.equal(large.getAttribute('aria-pressed'), 'true');
});

test('poser ne rappelle rien', () => {
  const { bascule, appels } = creer('large');
  bascule.poser('etroite');
  assert.deepEqual(appels, []);
});
