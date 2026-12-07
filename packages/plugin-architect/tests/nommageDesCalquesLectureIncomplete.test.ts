/** N-T2-3 côté panneau : une carte C89, C90 ou C91 d'un relevé borné dit de réduire le composant et de relancer l'analyse. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { carteDAFaire } from '../src/ui/ignores/modele';

const contexte = { composant: 'Alert', variants: [], layers: new Map<string, string>() };
const constat = (code: 'C89' | 'C90' | 'C91', faits: Constat['faits']): Constat => ({
  id: `${code}:Alert`, code, type: code === 'C89' ? 'corriger' : 'verifier', famille: 'export', variants: [], layers: [], faits: { proprietaire: 'Alert', lectureIncomplete: 1, ...faits },
});

test('N-T2-3 : les trois cartes d’un relevé borné ajoutent la phrase de relecture', () => {
  const cartes = [
    carteDAFaire(constat('C89', { calques: 1, calque1: 'Frame 12', type1: 'FRAME' }), contexte),
    carteDAFaire(constat('C90', { textes: 1, texte1: 'Click me', reference1: 'Label#1:0', variants1: 'a' }), contexte),
    carteDAFaire(constat('C91', { references: 1, reference1: 'Icone#1:0', noms1: 1, 'nom1-1': 'Icon', 'variants1-1': 'a' }), contexte),
  ];
  for (const carte of cartes) assert.ok(carte.phrase.endsWith('Réduisez le composant, puis relancez l’analyse.'), carte.phrase);
});

test('N-T2-3 : une carte d’un relevé lu en entier ne porte pas cette phrase', () => {
  const carte = carteDAFaire({ ...constat('C89', { calques: 1, calque1: 'Frame 12', type1: 'FRAME' }), faits: { proprietaire: 'Alert', calques: 1, calque1: 'Frame 12', type1: 'FRAME' } }, contexte);
  assert.ok(!carte.phrase.includes('Réduisez'));
});
