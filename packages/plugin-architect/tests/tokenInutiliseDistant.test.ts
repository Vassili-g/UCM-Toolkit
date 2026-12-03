/** Le token inutilisé (C32) d'une library : sa carte dit de le supprimer dans le fichier de cette library, pas dans celui du composant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { carteDAFaire } from '../src/ui/ignores/modele';

const contexte = { composant: 'Boite', variants: [], layers: new Map<string, string>() };
const c32 = (faits: Constat['faits']): Constat => ({ id: 'C32:tag', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token: 'Boite/Info/Tag/Color/text', motif: 'inutilise', ...faits } });

test('la carte du token inutilisé nomme le fichier de sa library, ou se tait sur le lieu pour un token local', () => {
  assert.equal(carteDAFaire(c32({ distant: 1, library: 'Atlas' }), contexte).statut, 'Liez-le, ou supprimez-le dans le fichier de la library Atlas');
  assert.equal(carteDAFaire(c32({ distant: 1 }), contexte).statut, 'Liez-le, ou supprimez-le dans le fichier de sa library');
  assert.equal(carteDAFaire(c32({}), contexte).statut, 'Liez-le, ou supprimez-le');
});
