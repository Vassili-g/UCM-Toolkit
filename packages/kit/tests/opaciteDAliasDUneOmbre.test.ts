/**
 * L'opacité d'un alias se multiplie à l'alpha de la couleur résolue
 * quand C95 cherche les variables de même valeur qu'une couleur d'ombre en dur.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesStyles, type CatalogueDeReference, type StyleDOmbreLu, type VariableDuCatalogue } from '../src/controles/index.js';

const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'teintes', nom: 'Teintes', role: null, modes: [{ id: 'cl', nom: 'Clair' }], etat: 'lue' }],
  variables,
});
const cat = (): CatalogueDeReference => catalogue([
  { cle: 'black', nom: 'black', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: { cl: { valeur: { r: 0, g: 0, b: 0, a: 1 } } } },
  { cle: 'ambient', nom: 'shadow/ambient', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: { cl: { alias: 'black', opacite: { fraction: 0.2 } } } },
]);
const ombre = (a: number): StyleDOmbreLu => ({
  sorte: 'ombre', id: 'S:2', nom: 'Ombre/Ambiante',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0, a }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }],
});
const candidatsDeLaCouleur = (a: number): string[] => {
  const constat = controlerLesStyles({ styles: [ombre(a)], catalogue: cat(), architecture: 'libre' }).find(({ code }) => code === 'C95');
  return constat?.champsDeStyle?.find(({ cle }) => cle === 'couleur')?.candidats.map(({ cle }) => cle) ?? [];
};

test('une ombre noire à 20 % trouve l’alias shadow/ambient (noir à 20 %)', () => {
  assert.deepEqual(candidatsDeLaCouleur(0.2), ['ambient']);
});

test('une ombre noire opaque ne se voit pas proposer shadow/ambient', () => {
  assert.deepEqual(candidatsDeLaCouleur(1), ['black']);
});

test('le C95 d’une ombre à 20 % reste à corriger : un candidat existe', () => {
  const constat = controlerLesStyles({ styles: [ombre(0.2)], catalogue: cat(), architecture: 'libre' }).find(({ code }) => code === 'C95');
  assert.equal(constat?.type, 'corriger');
});
