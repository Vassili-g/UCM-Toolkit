/** Régression de l'audit architect-ui-structure-corrections-011. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { indexer } from '../src/indexation';
import { rampeDeLaPalette } from '../src/ui/structure/lecture';
import { constructeur } from './fixtures';

const gris = (g: number) => ({ M: { nature: 'couleur' as const, couleur: { r: g, g, b: g, a: 1 } } });

test('la rampe d’une palette écrite en PascalCase par Palettes ne montre que la branche Light', () => {
  const c = constructeur('Rampes');
  c.collection('p', 'primitives', ['M']);
  c.variable('l50', 'p', 'Color/Poppy/Light/50', 'COLOR', gris(1));
  c.variable('l900', 'p', 'Color/Poppy/Light/900', 'COLOR', gris(0));
  c.variable('d50', 'p', 'Color/Poppy/Dark/50', 'COLOR', gris(0.1));
  c.variable('d900', 'p', 'Color/Poppy/Dark/900', 'COLOR', gris(0.9));
  const index = indexer(c.releve());
  assert.deepEqual(rampeDeLaPalette(index, 'Poppy'), ['#FFFFFF', '#000000']);
});

test('la rampe d’une palette avec profils ne mêle pas les profils à la branche Light sans profil', () => {
  const c = constructeur('Rampes');
  c.collection('p', 'primitives', ['M']);
  c.variable('l50', 'p', 'color/poppy/light/50', 'COLOR', gris(1));
  c.variable('l900', 'p', 'color/poppy/light/900', 'COLOR', gris(0));
  c.variable('s50', 'p', 'color/poppy/soft/light/50', 'COLOR', gris(0.9));
  c.variable('s900', 'p', 'color/poppy/soft/light/900', 'COLOR', gris(0.1));
  const index = indexer(c.releve());
  assert.deepEqual(rampeDeLaPalette(index, 'poppy'), ['#FFFFFF', '#000000']);
});
