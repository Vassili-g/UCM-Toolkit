import assert from 'node:assert/strict';
import test from 'node:test';
import { resolverFor } from '../../plugin-exporter/tests/aides/nodesLitteraux';
import { resolveContainerSizing } from '../src/composant/contract/nodeBindings';
import { fixedDimensions } from '../src/composant/contract/flexLayout';

/**
 * Une racine auto layout tournée d'un quart de tour. Figma rend FIXED dans le menu d'un auto layout tourné
 * (flexLayout.ts:470-472, invariants/layout.md) ; les modes de ses axes disent lequel suit son contenu.
 */
const racineTournee = (layoutMode: 'HORIZONTAL' | 'VERTICAL') => ({
  type: 'COMPONENT', id: 'root', name: 'Root', rotation: 90, layoutMode,
  primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'FIXED',
  layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED',
  boundVariables: {}, children: [],
}) as unknown as SceneNode;

test('témoin : fixedDimensions rend le Hug de la racine tournée dans ses propres axes', () => {
  assert.deepEqual(fixedDimensions(racineTournee('VERTICAL')), { width: true, height: false });
  assert.deepEqual(fixedDimensions(racineTournee('HORIZONTAL')), { width: false, height: true });
});

test('structure.sizing publie fit-content sur l’axe propre qui suit son contenu (auto layout vertical tourné)', async () => {
  const sizing = await resolveContainerSizing(racineTournee('VERTICAL'), resolverFor({}), []);
  assert.deepEqual(sizing, { width: 'stretch', height: 'fit-content' });
});

test('structure.sizing publie fit-content sur l’axe propre qui suit son contenu (auto layout horizontal tourné)', async () => {
  const sizing = await resolveContainerSizing(racineTournee('HORIZONTAL'), resolverFor({}), []);
  assert.deepEqual(sizing, { width: 'fit-content', height: 'stretch' });
});
