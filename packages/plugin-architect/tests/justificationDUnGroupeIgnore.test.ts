/**
 * La carte ignorée d'un groupe de constats, tous justifiés par le même texte,
 * n'affiche ce texte qu'une fois.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { monterAFaire } from '../src/ui/ignores';
import { cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';

const CONTEXTE: ContexteDAFaire = { composant: 'Jauge', variants: [], layers: new Map() };
const c32 = (token: string): Constat => ({ id: `C32:${token}`, code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token, motif: 'nom-illisible', taille: 1 } });
const groupe = ['Jauge/Size/xx', 'Jauge/Size/yy', 'Jauge/Size/zz', 'Jauge/Size/ww'].map(c32);

test('la carte ignorée d’un groupe de 4 constats montre une seule fois la justification commune', () => {
  assert.equal(cartesDAFaire(groupe, CONTEXTE).length, 1, 'les quatre constats forment une carte');
  const texte = 'Hérité du fichier source';
  const justifications = Object.fromEntries(groupe.map(({ id }) => [id, { texte, date: '2026-12-01T00:00:00.000Z' }]));
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  panneau.poser({ analyse: { identite: { sujet: 'Jauge', generation: 1 }, statut: 'complete', perimee: false, ecriture: null, justifications } as never, contexte: CONTEXTE });
  const elements = panneau.ignores(groupe).map((element) => comme(element));
  const cartes = elements.filter((element) => element.classes.has('carte-constat'));
  assert.equal(cartes.length, 1, 'une seule carte ignorée');
  const paragraphes = cartes[0].querySelectorAll('.carte-constat-justification').filter((p) => p.textContent === texte);
  assert.equal(paragraphes.length, 1, `la justification paraît ${paragraphes.length} fois`);
});
