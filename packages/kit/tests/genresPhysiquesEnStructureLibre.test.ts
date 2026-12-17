/**
 * P46, lot 5.4 : les trois producteurs de C63 qui jugent un fait physique de la library (alias vers une variable absente, library
 * inactive ou cible inaccessible, valeur absente dans un mode) tournent seuls sur un catalogue en structure libre, sans rôle de
 * collection ni règle de couche. Noms et valeurs inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLeCatalogue, controlerLesGenresPhysiques, type CatalogueDeReference, type VariableDuCatalogue } from '../src/controles/index.js';

const modes = [{ id: 'bureau', nom: 'Bureau' }, { id: 'mobile', nom: 'Mobile' }];
const collection = (cle: string, etat: 'lue' | 'inaccessible' = 'lue') => ({ cle, nom: cle, role: null, modes, etat });
const variable = (cle: string, nom: string, collectionCle: string, valeurs?: VariableDuCatalogue['valeurs'], type: VariableDuCatalogue['type'] = 'COLOR'): VariableDuCatalogue =>
  ({ cle, nom, collection: collectionCle, type, etat: 'presente', ...(valeurs ? { valeurs } : {}) });
const libre = (collections: CatalogueDeReference['collections'], variables: VariableDuCatalogue[], library: CatalogueDeReference['library'] = null): CatalogueDeReference =>
  ({ version: 1, library, architecture: 'libre', collections, variables });
const genres = (catalogue: CatalogueDeReference) => controlerLesGenresPhysiques(catalogue).map(({ faits }) => faits.genre);

test('un alias vers une variable absente est un constat à vérifier, sans correction ni question, même quand une voisine de même dernier segment est valide', () => {
  const c = libre([collection('a'), collection('b')], [
    variable('lien', 'bleu-fond/accent', 'a', { bureau: { alias: 'disparue' }, mobile: { alias: 'ciel' } }),
    variable('ciel', 'bleu/ciel', 'b', { bureau: { valeur: '#112233' }, mobile: { valeur: '#112233' } }),
    variable('autre', 'rouge-fond/accent', 'a', { bureau: { alias: 'ciel' }, mobile: { alias: 'ciel' } }),
  ]);
  const constats = controlerLesGenresPhysiques(c);
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.deepEqual([constat.code, constat.type, constat.faits.genre, constat.faits.variable, constat.faits.mode], ['C63', 'verifier', 'alias-supprime', 'bleu-fond/accent', 'Bureau']);
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
  assert.equal('voisine' in constat.faits, false);
});

test('une library inactive est un constat sans correction avec le nom de la library ; sans library choisie, une information par collection', () => {
  const collections = [collection('a'), collection('lointaine', 'inaccessible')];
  const variables = [
    variable('lien', 'bleu-fond/accent', 'a', { bureau: { alias: 'cible' }, mobile: { alias: 'cible' } }),
    { ...variable('cible', 'bleu/ciel', 'lointaine'), etat: 'inaccessible' as const },
  ];
  const avecLibrary = controlerLesGenresPhysiques(libre(collections, variables, { cle: 'lib', nom: 'Ma library' }));
  assert.deepEqual(avecLibrary.map(({ faits }) => [faits.genre, faits.library]), [['library-inactive', 'Ma library'], ['library-inactive', 'Ma library']]);
  assert.equal(avecLibrary.every(({ correction }) => correction === undefined), true);
  const sansLibrary = controlerLesGenresPhysiques(libre(collections, variables));
  assert.equal(sansLibrary.length, 1);
  assert.deepEqual([sansLibrary[0].type, sansLibrary[0].faits.genre, sansLibrary[0].faits.collection, sansLibrary[0].faits.cibles, sansLibrary[0].faits.alias], ['info', 'cible-inaccessible', 'lointaine', 1, 2]);
  assert.equal(sansLibrary[0].correction, undefined);
  assert.equal(sansLibrary.some(({ faits }) => faits.genre === 'alias-supprime'), false);
});

test('une variable sans valeur pour un mode de sa collection est un constat sans correction, et une variable non lue n’en donne aucun', () => {
  const c = libre([collection('a')], [
    variable('x', 'espaces/large', 'a', { bureau: { valeur: 4 } }, 'FLOAT'),
    { ...variable('y', 'espaces/petit', 'a'), etat: 'non-chargee' as const },
    { ...variable('z', 'espaces/moyen', 'a'), etat: 'inaccessible' as const },
  ]);
  const constats = controlerLesGenresPhysiques(c);
  assert.deepEqual(constats.map(({ faits }) => [faits.genre, faits.variable, faits.mode]), [['sans-valeur-en-mode', 'espaces/large', 'Mobile']]);
  assert.equal(constats[0].correction, undefined);
  assert.equal(constats[0].question, undefined);
});

test('une couleur directe, des scopes larges, deux crans de même valeur et une taille qui change selon le mode ne donnent aucun constat', () => {
  const c = libre([collection('a')], [
    { ...variable('c', 'composant/couleur/fond', 'a', { bureau: { valeur: '#112233' }, mobile: { valeur: '#112233' } }), scopes: ['ALL_SCOPES'] },
    variable('t1', 'espaces/1', 'a', { bureau: { valeur: 8 }, mobile: { valeur: 8 } }, 'FLOAT'),
    variable('t2', 'espaces/2', 'a', { bureau: { valeur: 8 }, mobile: { valeur: 8 } }, 'FLOAT'),
    variable('t3', 'sizing/large', 'a', { bureau: { valeur: 40 }, mobile: { valeur: 24 } }, 'FLOAT'),
  ]);
  assert.deepEqual(genres(c), []);
});

test('controlerLeCatalogue garde les trois genres physiques en tête, dans le même ordre', () => {
  const c: CatalogueDeReference = {
    version: 1, library: null, collections: [{ ...collection('a'), role: 'theme' }],
    variables: [variable('lien', 'primary/solid/default', 'a', { bureau: { alias: 'disparue' } })],
  };
  const complet = controlerLeCatalogue(c);
  const physiques = controlerLesGenresPhysiques(c);
  assert.deepEqual(complet.slice(0, physiques.length), physiques);
});
