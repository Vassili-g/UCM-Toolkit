/**
 * `aliasAvecOpacite` reconnaît la valeur que Figma rend pour un alias de
 * couleur qui porte sa propre opacité : `{ color: VariableAlias, opacity }`,
 * opacité de 0 à 100, que `@figma/plugin-typings` ne déclare pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { aliasAvecOpacite, firstVariableAlias } from '../src/composant/variables';

const cible = { type: 'VARIABLE_ALIAS', id: 'VariableID:1:2' };

test('une valeur { color, opacity } rend l’alias et l’opacité en fraction', () => {
  assert.deepEqual(aliasAvecOpacite({ color: cible, opacity: 70 }), { alias: cible, opacite: 0.7 });
});

test('une opacité de 0 reste une opacité', () => {
  assert.deepEqual(aliasAvecOpacite({ color: cible, opacity: 0 }), { alias: cible, opacite: 0 });
});

test('une opacité de 100 vaut 1', () => {
  assert.deepEqual(aliasAvecOpacite({ color: cible, opacity: 100 }), { alias: cible, opacite: 1 });
});

test('un objet sans color n’est pas un alias avec opacité', () => {
  assert.equal(aliasAvecOpacite({ opacity: 70 }), null);
});

test('un color qui n’est pas un alias n’en fait pas un', () => {
  assert.equal(aliasAvecOpacite({ color: { r: 1, g: 0, b: 0 }, opacity: 70 }), null);
  assert.equal(aliasAvecOpacite({ color: { type: 'VARIABLE_ALIAS' }, opacity: 70 }), null);
  assert.equal(aliasAvecOpacite({ color: 'VariableID:1:2', opacity: 70 }), null);
});

test('une opacité non numérique, absente ou non finie est refusée', () => {
  assert.equal(aliasAvecOpacite({ color: cible, opacity: '70' }), null);
  assert.equal(aliasAvecOpacite({ color: cible }), null);
  assert.equal(aliasAvecOpacite({ color: cible, opacity: Number.NaN }), null);
  assert.equal(aliasAvecOpacite({ color: cible, opacity: Number.POSITIVE_INFINITY }), null);
});

test('une opacité hors de 0 à 100 est ramenée dans l’intervalle', () => {
  assert.equal(aliasAvecOpacite({ color: cible, opacity: 130 })?.opacite, 1);
  assert.equal(aliasAvecOpacite({ color: cible, opacity: -5 })?.opacite, 0);
});

test('un alias simple, une couleur, null et un tableau ne sont pas un alias avec opacité', () => {
  assert.equal(aliasAvecOpacite(cible), null);
  assert.equal(aliasAvecOpacite({ r: 1, g: 0, b: 0, a: 1 }), null);
  assert.equal(aliasAvecOpacite(null), null);
  assert.equal(aliasAvecOpacite(undefined), null);
  assert.equal(aliasAvecOpacite(12), null);
  assert.equal(aliasAvecOpacite([{ color: cible, opacity: 70 }]), null);
});

test('firstVariableAlias ne reconnaît pas cette forme : les deux fonctions se partagent les cas', () => {
  assert.equal(firstVariableAlias({ color: cible, opacity: 70 }), null);
});
