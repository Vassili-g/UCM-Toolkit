/**
 * Un C93 sans correction (« Ne plus proposer » sur la carte des liaisons sans effet) ou ignoré (liste des ignorés) passe par
 * `cartesDAFaire`. Le code n'y a ni phrase ni clé de groupe : une carte « Constat C93. » par liaison. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { cleDeLaProposition, separerLesIgnores } from '../src/ecriture/ignores';
import { cartesDAFaire, estAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';

const variants = [{ id: 'v1', nom: 'State=Focus' }, { id: 'v2', nom: 'State=Pressed' }];
function c93(variant: string, layer: string, champ: string): Constat {
  const id = `C93:Pastille:${variant}:${layer}:${champ}`;
  const rayon = champ.endsWith('Radius');
  return {
    id, code: 'C93', type: 'corriger', famille: 'liaisons', variants: [variant], layers: [layer],
    faits: { calque: variants.find((v) => v.id === variant)!.nom, champ, variable: rayon ? 'Radius/md' : 'Stroke/ring', nature: rayon ? 'rayon' : 'epaisseur' },
    correction: { id, sorte: 'delier', cible: { layer, champ, variable: 'k' }, avant: 'Radius/md', apres: { nom: '', ...(rayon ? { valeur: 0 } : {}) }, aRelire: { regle: 'r', avant: 'Radius/md' } },
  };
}
const constats = [c93('v1', '1:1', 'topLeftRadius'), c93('v1', '1:1', 'topRightRadius'), c93('v2', '2:1', 'topLeftRadius'), c93('v2', '2:1', 'strokeWeight')];
const contexte: ContexteDAFaire = { composant: 'Pastille', variants, layers: new Map([['1:1', 'State=Focus'], ['2:1', 'State=Pressed']]) };

test('Ne plus proposer sur la carte des liaisons sans effet laisse des C93 à faire, chacun avec une phrase', () => {
  const { visibles } = separerLesIgnores(constats, constats.map(({ id }) => cleDeLaProposition(id)));
  const aFaire = visibles.filter(estAFaire);
  assert.equal(aFaire.length, 4);
  const cartes = cartesDAFaire(aFaire, contexte);
  const phrases = cartes.map(({ phrase }) => phrase);
  assert.ok(phrases.every((phrase) => !/^Constat C93\.$/.test(phrase)), `phrases : ${JSON.stringify(phrases)}`);
  assert.equal(cartes.length, 1, 'une carte par composant');
  assert.match(phrases[0], /^4 liaisons de radius et de stroke weight n’ont aucun effet visible/);
  assert.equal(cartes[0].groupe.length, 4);
});

test('les C93 ignorés font une seule carte dans la liste des ignorés, comme dans Corrections', () => {
  const cartes = cartesDAFaire(constats, contexte);
  assert.equal(cartes.length, 1, `${cartes.length} cartes : ${JSON.stringify(cartes.map(({ phrase }) => phrase))}`);
});

test('une seule liaison sans effet nomme son layer et sa variable', () => {
  const [seul] = constats;
  const [carte] = cartesDAFaire([{ ...seul, faits: { ...seul.faits, calque: 'Frame' } }], contexte);
  assert.match(carte.phrase, /^Le radius du layer Frame est lié à `Radius\/md`/);
});
