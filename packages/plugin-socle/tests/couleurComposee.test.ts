/**
 * `couleurComposee` reconnaît la valeur que Figma rend pour une couleur
 * composée (`VariableComposedColor`) : `{ color, opacity }`, où `color` est un
 * alias ou une couleur brute, et `opacity` un alias ou un nombre de 0 à 100.
 * Au moins l'un des deux est un alias.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { couleurComposee, firstVariableAlias } from '../src/composant/variables';

const cible = { type: 'VARIABLE_ALIAS', id: 'VariableID:1:2' };
const opacite = { type: 'VARIABLE_ALIAS', id: 'VariableID:3:4' };

test('une couleur liée et une opacité en nombre rendent l’alias et la fraction', () => {
  assert.deepEqual(couleurComposee({ color: cible, opacity: 70 }), {
    couleur: { alias: cible },
    opacite: { fraction: 0.7 },
  });
});

test('une opacité de 0 et une opacité de 100 restent des opacités', () => {
  assert.deepEqual(couleurComposee({ color: cible, opacity: 0 })?.opacite, { fraction: 0 });
  assert.deepEqual(couleurComposee({ color: cible, opacity: 100 })?.opacite, { fraction: 1 });
});

test('une couleur brute et une opacité liée rendent la couleur et l’alias', () => {
  assert.deepEqual(couleurComposee({ color: { r: 1, g: 0.5, b: 0 }, opacity: opacite }), {
    couleur: { rgba: { r: 1, g: 0.5, b: 0, a: 1 } },
    opacite: { alias: opacite },
  });
  assert.deepEqual(couleurComposee({ color: { r: 1, g: 0.5, b: 0, a: 0.4 }, opacity: opacite })?.couleur, {
    rgba: { r: 1, g: 0.5, b: 0, a: 0.4 },
  });
});

test('une couleur liée et une opacité liée rendent les deux alias', () => {
  assert.deepEqual(couleurComposee({ color: cible, opacity: opacite }), {
    couleur: { alias: cible },
    opacite: { alias: opacite },
  });
});

test('une couleur brute avec une opacité en nombre n’a aucun alias : elle est refusée', () => {
  assert.equal(couleurComposee({ color: { r: 1, g: 0, b: 0 }, opacity: 70 }), null);
});

test('un objet sans color ou sans opacity est refusé', () => {
  assert.equal(couleurComposee({ opacity: 70 }), null);
  assert.equal(couleurComposee({ color: cible }), null);
});

test('un color qui n’est ni un alias ni une couleur est refusé', () => {
  assert.equal(couleurComposee({ color: { type: 'VARIABLE_ALIAS' }, opacity: 70 }), null);
  assert.equal(couleurComposee({ color: 'VariableID:1:2', opacity: 70 }), null);
  assert.equal(couleurComposee({ color: { r: 1, g: 0 }, opacity: opacite }), null);
  assert.equal(couleurComposee({ color: { r: 1, g: 0, b: 0, a: 'x' }, opacity: opacite }), null);
  assert.equal(couleurComposee({ color: [cible], opacity: 70 }), null);
});

test('une opacité non numérique, non finie ou sans id est refusée', () => {
  assert.equal(couleurComposee({ color: cible, opacity: '70' }), null);
  assert.equal(couleurComposee({ color: cible, opacity: Number.NaN }), null);
  assert.equal(couleurComposee({ color: cible, opacity: Number.POSITIVE_INFINITY }), null);
  assert.equal(couleurComposee({ color: cible, opacity: { type: 'VARIABLE_ALIAS' } }), null);
});

test('une opacité hors de 0 à 100 est ramenée dans l’intervalle', () => {
  assert.deepEqual(couleurComposee({ color: cible, opacity: 130 })?.opacite, { fraction: 1 });
  assert.deepEqual(couleurComposee({ color: cible, opacity: -5 })?.opacite, { fraction: 0 });
});

test('un alias simple, une couleur, null et un tableau ne sont pas une couleur composée', () => {
  assert.equal(couleurComposee(cible), null);
  assert.equal(couleurComposee({ r: 1, g: 0, b: 0, a: 1 }), null);
  assert.equal(couleurComposee(null), null);
  assert.equal(couleurComposee(undefined), null);
  assert.equal(couleurComposee(12), null);
  assert.equal(couleurComposee([{ color: cible, opacity: 70 }]), null);
});

test('firstVariableAlias ne reconnaît pas cette forme : les deux fonctions se partagent les cas', () => {
  assert.equal(firstVariableAlias({ color: cible, opacity: 70 }), null);
});
