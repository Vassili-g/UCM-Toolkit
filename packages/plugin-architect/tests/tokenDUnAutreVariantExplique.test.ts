/**
 * Le layer de Success lié au token d'Info (C22) : la carte dit le variant que le layer doit suivre, et le token de Success qu'elle relie
 * ne reçoit pas en plus une carte de token inutilisé (C32). Retirer la correction rend cette carte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { cartesDeCorrections } from '../src/ui/corrections/modele';

const NOM_INFO = 'Boite/Info/Cadre/Size/height';
const NOM_SUCCESS = 'Boite/Success/Cadre/Size/height';

function c22(layer: string): Constat {
  return {
    id: `C22:v-success:${layer}:height`, code: 'C22', type: 'corriger', famille: 'liaisons', variants: ['v-success'], layers: [layer],
    faits: { champ: 'height', token: NOM_INFO, axe: 'Variant' },
    correction: {
      id: `corr:${layer}`, sorte: 'liaison', cible: { layer, champ: 'height' }, avant: NOM_INFO,
      apres: { cle: 'success', nom: NOM_SUCCESS }, aRelire: { regle: '', avant: NOM_INFO },
    },
  };
}

const inutilise: Constat = { id: 'C32:success', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token: NOM_SUCCESS, motif: 'inutilise' } };
const autreInutilise: Constat = { id: 'C32:tag', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token: 'Boite/Info/Tag/Color/text', motif: 'inutilise' } };

const IDENTITE = { sujet: 'Boite', generation: 1 };

/** Le panneau reçoit tous les constats et calcule lui-même les visibles, comme après le message `analyse` du sandbox. */
function visiblesDuPanneau(tous: Constat[], propositions: string[] = []): string[] {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: tous, lecture: null, variants: [], sansTokens: false } as never);
  if (propositions.length > 0) recevoirUneAnalyse(etat, { type: 'ignores', analyse: IDENTITE, constats: [], propositions } as never);
  return etat.analyse!.constats.map(({ id }) => id);
}

test('le token que la correction relie ne reçoit pas de carte de token inutilisé, les autres la gardent', () => {
  assert.deepEqual(visiblesDuPanneau([c22('cadre'), inutilise, autreInutilise]), ['C22:v-success:cadre:height', 'C32:tag']);
});

test('« Ne plus proposer » sur la correction rend la carte du token inutilisé', () => {
  assert.deepEqual(visiblesDuPanneau([c22('cadre'), inutilise], ['C22:v-success:cadre:height']), ['C22:v-success:cadre:height', 'C32:success']);
});

const texte = (morceaux: readonly unknown[]): string => morceaux.map((m) => (typeof m === 'string' ? m : (m as { chemin?: string }).chemin ?? '')).join('');

test('la carte dit le variant que les layers suivent, au lieu du renommage Info → Success', () => {
  const contexte = { composant: 'Boite', variants: [{ id: 'v-success', nom: 'Variant=Success' }], layers: new Map([['cadre', 'Cadre'], ['pas', 'Pas']]), constats: [] };
  const [carte] = cartesDeCorrections([c22('cadre'), c22('pas')], contexte);
  assert.equal(carte.jetons, null);
  assert.equal(texte(carte.phrase), 'Le variant Success utilise les tokens du variant Info');
  const etat = { ...c22('cadre'), code: 'C16' as const };
  const [deLEtat] = cartesDeCorrections([etat], contexte);
  assert.equal(texte(deLEtat.phrase), 'L’état Success utilise les tokens de l’état Info');
});
