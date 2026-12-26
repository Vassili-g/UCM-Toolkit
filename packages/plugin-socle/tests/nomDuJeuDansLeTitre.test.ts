/** Les combinaisons manquantes restent à vérifier, quel que soit le nom du Component Set. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatDesCombinaisonsManquantes } from '../src/composant/contract/componentTree';
import { localisationsDe, partiesDe, pousserLocalise } from '../src/composant/contract/localisation';
import { constatsGardablesDuMoteur } from '../src/composant/contract/cleDUnConstatDuMoteur';

const classer = (nom: string) => {
  const warnings: string[] = [];
  const jeu: any = { id: '1:1', name: nom, type: 'COMPONENT_SET' };
  pousserLocalise(warnings, 'Component Set', jeu, constatDesCombinaisonsManquantes({ missing: 1, examples: ['Size=Large, Tone=Bold'] } as any));
  const { points } = constatsGardablesDuMoteur({ warnings, parties: partiesDe(warnings), localisations: localisationsDe(warnings) });
  assert.equal(points.length, 1);
  const [premier] = points;
  return { titre: premier.point?.titre, code: premier.code, type: premier.regle?.type };
};

test('témoin : le jeu Carte produit C34 à vérifier', () => {
  const r = classer('Carte');
  assert.deepEqual([r.code, r.type], ['C34', 'verifier'], r.titre);
});

test('le jeu « Carte » aucun variant » produit aussi C34 à vérifier', () => {
  const r = classer('Carte » aucun variant');
  assert.deepEqual([r.code, r.type], ['C34', 'verifier'], r.titre);
});
