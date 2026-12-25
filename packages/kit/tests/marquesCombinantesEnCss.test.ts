/** Une marque combinante fait partie de la lettre qu'elle modifie : elle ne coupe pas le nom CSS d'un token. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenCssVariable } from '../src/format/names';

// La règle : « accents retirés » puis « toute suite qui n'est ni lettre ni chiffre devient un tiret ».
// Une marque combinante fait partie de la lettre qu'elle modifie : elle ne doit pas couper le segment.
const segmentEntier = (nom: string): void => assert.match(nom, /^--a-[^-]+$/u, nom);

test('une marque de voisement japonaise ne coupe pas le segment (ガイド)', () => {
  segmentEntier(tokenCssVariable('a.ガイド'));
});

test("ガ composé ne devient pas カ suivi d'un tiret", () => {
  // Avant le retrait des accents (07f9a7b1d), ガ restait une lettre entière.
  segmentEntier(tokenCssVariable('a.ガカ'));
});

test('une voyelle dépendante devanagari ne coupe pas le segment (हिंदी)', () => {
  segmentEntier(tokenCssVariable('a.हिंदी'));
});

test('une voyelle arabe ne coupe pas le segment (كَتَبَ)', () => {
  segmentEntier(tokenCssVariable('a.كَتَبَ'));
});

test('le retrait des accents latins reste tel quel', () => {
  assert.equal(tokenCssVariable('Couleur.Été'), '--couleur-ete');
});
