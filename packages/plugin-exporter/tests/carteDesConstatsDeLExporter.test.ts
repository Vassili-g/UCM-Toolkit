/**
 * P43, lot 6.1 : les points que l'Exporter garde et les constats du relevé des collections passent par la carte commune. Chaque carte est
 * valide, ne cite aucun objet deux fois, et se dessine par `creerCarteDeConstat`. Les huit constats de la décision 3 de P33 : seuls deux
 * arrivent en `diagnostic` (deux variables pour un même token, donnée perdue dans `tokens.json`) ; les six refus et la consigne du dépôt
 * restent des notes d'état (`verdict`), hors de la carte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat } from '@ucm-kit/core/referentiel';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import type { ConstatDeCollection } from '../src/tokens/collections';
import { carteDeConstatDeCollection, carteDePoint, ID_SELECTIONNER } from '../src/ui/constats';
import { TEXTES } from '../src/ui/textes';

const POINT = {
  famille: 'fichier' as const,
  titre: 'Deux variables donnent le même token **color.fond**.',
  elements: ['Primitives/fond', 'Theme/fond'],
  impact: 'Le fichier garde la première.',
  action: 'Renommez l’une des deux dans Figma.',
};
const FICHIER = { sorte: 'fichier' } as const;

function verifier(carte: CarteDeConstat): void {
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(objetsRepetes(carte), []);
  const dom = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.ok(dom.classList.contains('carte-constat'));
}

test('un point à vérifier : tête à vérifier, ligne Où du fichier, encart liste des éléments, conséquence et geste', () => {
  const carte = carteDePoint(POINT, 'p1', 'tokens.json');
  verifier(carte);
  assert.deepEqual(carte.tete, { gravite: 'verifier' });
  assert.equal(carte.ou.length, 1);
  assert.equal(carte.ou[0].sorte, FICHIER.sorte);
  assert.equal(carte.ou[0].segments[0].texte, 'tokens.json');
  assert.equal(carte.encart?.forme, 'liste');
  assert.deepEqual(carte.encart?.forme === 'liste' ? carte.encart.lignes.map(aplatirLesMorceaux) : [], POINT.elements);
  assert.equal(aplatirLesMorceaux(carte.consequence ?? []), POINT.impact);
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), POINT.action);
});

test('un point danger : tête bloquante ; les marques ** du moteur deviennent une emphase', () => {
  const carte = carteDePoint({ ...POINT, severite: 'danger' }, 'p2', 'tokens.json');
  assert.deepEqual(carte.tete, { gravite: 'bloquant' });
  assert.ok(carte.quoi?.some((morceau) => 'emphase' in morceau && morceau.emphase === 'color.fond'));
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []).includes('**'), false);
});

test('un point sans fichier, sans élément et sans calque n’a ni ligne Où, ni encart, ni action', () => {
  const carte = carteDePoint({ famille: 'fichier', titre: 'Un titre.', impact: '', action: '' }, 'p3');
  assert.deepEqual(carte.ou, []);
  assert.equal(carte.encart, undefined);
  assert.equal(carte.consequence, undefined);
  assert.equal(carte.geste, undefined);
  assert.equal(carte.actions, undefined);
});

test('les calques du point deviennent l’action Sélectionner, au singulier ou avec le nombre', () => {
  const un = carteDePoint({ ...POINT, nodeIds: ['1:2'] }, 'p4');
  assert.deepEqual(un.actions, [{ id: ID_SELECTIONNER, principale: true, libelle: TEXTES.constats.selectionnerLeLayer }]);
  const deux = carteDePoint({ ...POINT, nodeIds: ['1:2', '1:3'] }, 'p5');
  assert.equal(deux.actions?.[0].libelle, TEXTES.constats.selectionnerLesLayers(2));
  verifier(deux);
});

const origine = (id: string, nom: string, collectionNom = 'Theme') => ({ id, nom, collectionId: `c-${collectionNom}`, collectionNom });

const GENRES: readonly [ConstatDeCollection['genre'], boolean][] = [
  ['alias-sans-cible', false],
  ['variable-de-library-illisible', true],
  ['collection-de-library-illisible', true],
];

for (const [genre, bloquant] of GENRES) {
  test(`un constat de collection « ${genre} » : tête ${bloquant ? 'bloquante' : 'à vérifier'}, collection en Où, variables en encart`, () => {
    const constat: ConstatDeCollection = {
      genre, cibleId: 'VariableID:9/9:9', bloquant,
      variables: [origine('1', 'color/fond'), origine('2', 'color/texte')],
    };
    const carte = carteDeConstatDeCollection(constat, 'k1');
    verifier(carte);
    assert.deepEqual(carte.tete, { gravite: bloquant ? 'bloquant' : 'verifier' });
    assert.deepEqual(carte.ou.map((mention) => [mention.sorte, mention.segments[0].texte]), [['collection', 'Theme']]);
    assert.equal(carte.encart?.forme, 'liste');
    assert.equal(carte.encart?.forme === 'liste' ? carte.encart.lignes.length : 0, 2);
    assert.equal(aplatirLesMorceaux(carte.quoi ?? []), TEXTES.constats.collection[genre].quoi);
    assert.equal(aplatirLesMorceaux(carte.geste ?? []), TEXTES.constats.collection[genre].geste);
  });
}

test('des variables de deux collections : aucune ligne Où, chaque variable porte sa collection', () => {
  const carte = carteDeConstatDeCollection({
    genre: 'alias-sans-cible', cibleId: 'x', bloquant: false,
    variables: [origine('1', 'a', 'Theme'), origine('2', 'a', 'Primitives')],
  }, 'k2');
  verifier(carte);
  assert.deepEqual(carte.ou, []);
  const lignes = carte.encart?.forme === 'liste' ? carte.encart.lignes : [];
  assert.deepEqual(lignes.map(aplatirLesMorceaux), ['Theme a', 'Primitives a']);
});
