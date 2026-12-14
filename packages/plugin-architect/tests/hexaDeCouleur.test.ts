/** `hexaDeCouleur` du noyau est une copie de `hexaDeFigma` du kit : les deux écrivent la même couleur, bornes comprises. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { hexaDeFigma } from '@ucm-kit/core/emplois';
import { hexaDeCouleur } from '../src/modele';

const COMPOSANTES = [-0.2, 0, 0.001, 0.2, 0.4999, 0.5, 0.5001, 0.75, 0.998, 1, 1.002, 1.02];
const ALPHAS = [0, 0.4, 0.5, 0.999, 1, 1.5];

test('hexaDeCouleur écrit comme hexaDeFigma, canaux hors de [0, 1] et alpha compris', () => {
  for (const r of COMPOSANTES) {
    for (const g of [0.25, r]) {
      for (const b of [0, r]) {
        for (const a of ALPHAS) assert.equal(hexaDeCouleur({ r, g, b, a }).hexa, hexaDeFigma({ r, g, b, a }, { alpha: true }), JSON.stringify({ r, g, b, a }));
      }
    }
  }
});

test('un canal au-delà de 1 s\'écrit FF, jamais sur trois chiffres', () => {
  assert.equal(hexaDeCouleur({ r: 1.02, g: 0, b: 0, a: 1 }).hexa, '#FF0000');
  assert.equal(hexaDeCouleur({ r: 1.02, g: 0, b: 0, a: 1 }).arrondi, true);
});
