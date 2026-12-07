/** La jauge rend sa valeur ou son mode indéterminé, l'état vide rend son texte et son pictogramme éventuel. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerEtatVide } from '../src/ui/EtatVide';
import { creerJauge } from '../src/ui/Jauge';
import { comme, poserLeDom } from './aides/domDeTest';

poserLeDom();

test('la jauge déterminée porte son rôle, sa valeur, ses bornes et son nom', () => {
  const jauge = comme(creerJauge({ valeur: 0.25, nomAccessible: 'Lecture, 1 sur 4' }));
  assert.ok(jauge.classes.has('jauge'));
  assert.equal(jauge.getAttribute('role'), 'progressbar');
  assert.equal(jauge.getAttribute('aria-valuenow'), '0.25');
  assert.equal(jauge.getAttribute('aria-valuemin'), '0');
  assert.equal(jauge.getAttribute('aria-valuemax'), '1');
  assert.equal(jauge.getAttribute('aria-label'), 'Lecture, 1 sur 4');
  assert.equal(jauge.querySelector('.jauge-remplissage')?.style.width, '25%');
});

test('une valeur hors de 0 à 1 est ramenée dans la piste', () => {
  assert.equal(comme(creerJauge({ valeur: 3, nomAccessible: 'x' })).getAttribute('aria-valuenow'), '1');
  assert.equal(comme(creerJauge({ valeur: -2, nomAccessible: 'x' })).getAttribute('aria-valuenow'), '0');
});

test('la jauge indéterminée n’a pas d’`aria-valuenow` et porte `.indeterminee`', () => {
  const jauge = comme(creerJauge({ valeur: null, nomAccessible: 'Lecture' }));
  assert.equal(jauge.getAttribute('role'), 'progressbar');
  assert.equal(jauge.getAttribute('aria-valuenow'), null);
  assert.equal(jauge.getAttribute('aria-valuemax'), '1');
  assert.ok(jauge.classes.has('indeterminee'));
  assert.ok(jauge.querySelector('.jauge-remplissage'));
});

test('l’état vide rend son texte, avec ou sans pictogramme', () => {
  const sans = comme(creerEtatVide('Sélectionnez un composant', false));
  assert.ok(sans.classes.has('vc-vide'));
  assert.equal(sans.querySelector('p')?.textContent, 'Sélectionnez un composant');
  assert.equal(sans.querySelector('svg'), null);
  const avec = comme(creerEtatVide('Rien ici', true));
  assert.equal(avec.querySelector('p')?.textContent, 'Rien ici');
  assert.ok(avec.querySelector('svg'));
});
