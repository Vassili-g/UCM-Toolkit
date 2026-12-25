/**
 * Une carte de corrections à plusieurs lignes dont les constats portent le même
 * `autresEcarts` ou le même `masque` dit chaque phrase une seule fois.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';

import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { carteDeCorrection } from '../src/ui/corrections/carte';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';

const JAUGE = [{ id: 'small', nom: 'Size=Small' }, { id: 'medium', nom: 'Size=Medium' }, { id: 'large', nom: 'Size=Large' }, { id: 'extra', nom: 'Size=Extra Large' }];
const TAILLES = [['medium', 'md'], ['large', 'lg'], ['extra', 'xl']] as const;
const liaison = (variant: string, taille: string): Correction => ({
  id: `cor:${variant}`, sorte: 'liaison', cible: { layer: `${variant}:cadre`, champ: 'height' }, avant: null,
  apres: { cle: `k-${taille}`, nom: `layout/size/${taille}`, collection: 'Layout', valeur: 40 }, aRelire: { regle: `La taille ${taille} se lie à son token.`, avant: null },
});
const constats = (faits: Constat['faits']): Constat[] => TAILLES.map(([variant, taille]): Constat => ({
  id: `C24:${variant}`, code: 'C24', type: 'corriger', famille: 'liaisons', variants: [variant], layers: [`${variant}:cadre`],
  faits: { modele: 'small', calque: 'Cadre', champ: 'height', ...faits }, correction: liaison(variant, taille),
}));

const occurrences = (texte: string, motif: RegExp): number => (texte.match(motif) ?? []).length;
const texteDeLaMeta = (meta: readonly unknown[]): string => meta.map((m) => (typeof m === 'string' ? m : '')).join('');

test('« règle aussi State=disabled » paraît une fois sur une carte de 3 lignes au même écart', () => {
  const lus = constats({ autresEcarts: 'State=disabled' });
  const contexte: ContexteDeCartes = { composant: 'Jauge', variants: JAUGE, layers: new Map(), library: null, constats: lus };
  const cartes = cartesDeCorrections(lus, contexte);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].lignes.length, 3);
  const meta = texteDeLaMeta(cartes[0].meta);
  assert.equal(occurrences(meta, /règle aussi/g), 1, `meta : ${meta}`);
});

test('la carte rendue ne répète pas la phrase de l’écart', () => {
  const lus = constats({ autresEcarts: 'State=disabled' });
  const contexte: ContexteDeCartes = { composant: 'Jauge', variants: JAUGE, layers: new Map(), library: null, constats: lus };
  const [carte] = cartesDeCorrections(lus, contexte);
  const { carte: donnees } = carteDeCorrection(carte, contexte, { cochees: new Set(), selectionnes: [], inactif: false });
  const dite = `${donnees.meta ?? ''} ${aplatirLesMorceaux(donnees.consequence ?? [])}`;
  assert.equal(occurrences(dite, /règle aussi/g), 1, dite);
});
