/** Un motif aux valeurs de départ de Figma ne perd que son type. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { reglagesVisuelsNonPortes, unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { poserUnCalque } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { doubleDuDocument } from './generateur/double';

// Les champs que plugin-api.d.ts (PatternPaint, l. 4784-4812) déclare obligatoires, à leurs valeurs de départ.
const MOTIF = {
  type: 'PATTERN', sourceNodeId: 'source-inventee', tileType: 'RECTANGULAR', scalingFactor: 1,
  spacing: { x: 0, y: 0 }, horizontalAlignment: 'START', visible: true, opacity: 1, blendMode: 'NORMAL',
};

const calque = (champ: 'fills' | 'strokes', peinture: Record<string, unknown>) => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'peinture', name: 'Peinture', type: 'RECTANGLE', props: { [champ]: [peinture] } });
  return doubleDuDocument(doc).calque('peinture');
};

test('témoin : sans les réglages, le motif ne nomme que son type', () => {
  assert.deepEqual(unsupportedPropertyWarnings(calque('fills', { type: 'PATTERN', sourceNodeId: 'source-inventee' })).map(p => p.propriete), ['fills.PATTERN']);
});

test('un fill PATTERN aux valeurs de départ de Figma ne nomme que son type', () => {
  assert.deepEqual(unsupportedPropertyWarnings(calque('fills', MOTIF)).map(p => p.propriete), ['fills.PATTERN']);
});

test('les valeurs publiées d’un fill PATTERN aux valeurs de départ se réduisent au type', () => {
  assert.deepEqual(reglagesVisuelsNonPortes(calque('fills', MOTIF)).map(r => r.propriete).filter(p => p.startsWith('fills.')), ['fills.PATTERN']);
});

test('un réglage changé reste une perte', () => {
  assert.ok(unsupportedPropertyWarnings(calque('fills', { ...MOTIF, tileType: 'HORIZONTAL_HEXAGONAL' })).map(p => p.propriete).includes('fills.PATTERN.tileType'));
});
