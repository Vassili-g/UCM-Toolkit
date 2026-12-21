/** `variableDuCatalogue` s'appuie sur un index par catalogue : même réponse que la recherche linéaire, en une lecture du catalogue. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { variableDuCatalogue, type CatalogueDeReference, type VariableDuCatalogue } from '../src/controles/index.js';
import { variableParCle } from '../src/controles/catalogue.js';

function variable(cle: string, nom: string, collection: string): VariableDuCatalogue {
  return { cle, nom, collection, type: 'FLOAT', etat: 'presente' };
}

function catalogue(variables: VariableDuCatalogue[]): CatalogueDeReference {
  return { version: 1, library: null, collections: [], variables };
}

/** La recherche d'avant l'index : l'oracle. Une clé désigne sa variable ; un nom que plusieurs clés portent ne désigne rien (P31, 3.32). */
function reference(c: CatalogueDeReference, cleOuNom: string, collection?: string): VariableDuCatalogue | 'absente' {
  const parCle = c.variables.find((v) => v.cle === cleOuNom);
  if (parCle) return parCle;
  const memes = c.variables.filter((v) => v.nom === cleOuNom && (collection === undefined || v.collection === collection));
  return memes.length === 1 ? memes[0] : 'absente';
}

test('collisions de clés et de noms : la clé désigne sa variable, un nom porté par plusieurs clés ne désigne rien', () => {
  const c = catalogue([
    variable('a', 'b', 'c1'),
    variable('b', 'x', 'c1'),
    variable('b', 'x2', 'c2'),
    variable('k1', 'dup', 'c1'),
    variable('k2', 'dup', 'c2'),
    variable('k3', 'dup', 'c2'),
    variable('k1', 'autre', 'c2'),
  ]);
  const requetes: [string, string?][] = [
    ['a'], ['b'], ['b', 'c2'], ['dup'], ['dup', 'c2'], ['dup', 'c1'], ['dup', 'c3'], ['k1'], ['x'], ['x2', 'c1'], ['x2', 'c2'], ['absent'], ['', 'c1'],
  ];
  for (const [cleOuNom, collection] of requetes) {
    assert.equal(variableDuCatalogue(c, cleOuNom, collection), reference(c, cleOuNom, collection), `${cleOuNom} ${collection}`);
  }
  assert.equal(variableDuCatalogue(c, 'b'), c.variables[1], 'la clé l\'emporte sur le nom');
  assert.equal(variableDuCatalogue(c, 'dup'), 'absente', 'trois clés portent ce nom : aucune n’est choisie par son rang');
  assert.equal(variableDuCatalogue(c, 'dup', 'c1'), c.variables[3], 'une seule clé dans cette collection');
  assert.equal(variableDuCatalogue(c, 'dup', 'c2'), 'absente', 'deux clés dans cette collection');
  assert.equal(variableDuCatalogue(c, 'x'), c.variables[1]);
  assert.equal(variableParCle(c, 'k1'), c.variables[3]);
  assert.equal(variableParCle(c, 'dup'), undefined, 'aucun repli sur le nom');
});

test('une variable ajoutée ou un tableau remplacé écarte l\'index', () => {
  const c = catalogue([variable('a', 'n', 'c')]);
  assert.equal(variableDuCatalogue(c, 'z'), 'absente');
  c.variables.push(variable('z', 'm', 'c'));
  assert.equal(variableDuCatalogue(c, 'z'), c.variables[1]);
  c.variables = [variable('y', 'z', 'c')];
  assert.equal(variableDuCatalogue(c, 'z'), c.variables[0]);
  assert.equal(variableParCle(c, 'a'), undefined);
});

test('1 000 recherches lisent chaque variable une fois, pas 1 000 fois', () => {
  const lectures = { cle: 0, nom: 0 };
  const variables = Array.from({ length: 1000 }, (_, i) => {
    const v = variable(`k${i}`, `n${i}`, 'c');
    Object.defineProperty(v, 'cle', { get: () => { lectures.cle++; return `k${i}`; }, enumerable: true });
    Object.defineProperty(v, 'nom', { get: () => { lectures.nom++; return `n${i}`; }, enumerable: true });
    return v;
  });
  const c = catalogue(variables);
  for (let i = 0; i < 1000; i++) variableDuCatalogue(c, `k${i}`);
  for (let i = 0; i < 1000; i++) variableDuCatalogue(c, `n${i}`, 'c');
  assert.equal(lectures.cle, 1000);
  assert.equal(lectures.nom, 1000);
});

import { collectionDuCatalogue, cheminDansLaCollection, type CollectionDuCatalogue } from '../src/controles/index.js';
import { collectionParCle } from '../src/controles/catalogue.js';

function collectionDe(cle: string, nom: string, role: CollectionDuCatalogue['role'] = null): CollectionDuCatalogue {
  return { cle, nom, role, modes: [], etat: 'lue' };
}

test('collections : première occurrence clé ou nom, parité avec la recherche linéaire', () => {
  const collections = [collectionDe('a', 'x'), collectionDe('x', 'b'), collectionDe('c', 'x'), collectionDe('a', 'b'), collectionDe('', '')];
  const c: CatalogueDeReference = { version: 1, library: null, collections, variables: [] };
  for (const requete of ['a', 'x', 'b', 'c', 'inconnue', '']) {
    const attendu = collections.find((e) => e.cle === requete || e.nom === requete) ?? 'absente';
    assert.equal(collectionDuCatalogue(c, requete), attendu, `cleOuNom ${requete}`);
    assert.equal(collectionParCle(c, requete), collections.find((e) => e.cle === requete), `cle ${requete}`);
  }
  assert.equal(collectionDuCatalogue(c, 'x'), collections[0], 'le nom d\'une collection précédente l\'emporte sur la clé d\'une suivante');
  collections.push(collectionDe('z', 'z'));
  assert.equal(collectionDuCatalogue(c, 'z'), collections[5]);
});

test('1 000 recherches de collection lisent chaque collection une fois', () => {
  let lectures = 0;
  const collections = Array.from({ length: 200 }, (_, i) => {
    const e = collectionDe(`k${i}`, `n${i}`);
    Object.defineProperty(e, 'cle', { get: () => { lectures++; return `k${i}`; }, enumerable: true });
    return e;
  });
  const c: CatalogueDeReference = { version: 1, library: null, collections, variables: [] };
  for (let i = 0; i < 1000; i++) {
    assert.equal(collectionParCle(c, `k${i % 200}`), collections[i % 200]);
    assert.equal(collectionDuCatalogue(c, `n${i % 200}`), collections[i % 200]);
  }
  assert.equal(lectures, 200);
});

test('cheminDansLaCollection garde sa sortie avec l\'index', () => {
  const c: CatalogueDeReference = { version: 1, library: null, collections: [collectionDe('l', 'layout', 'layout')], variables: [] };
  assert.deepEqual(cheminDansLaCollection(variable('1', 'layout/radius/md', 'l'), c), ['radius', 'md']);
  assert.deepEqual(cheminDansLaCollection(variable('2', 'radius/md', 'l'), c), ['radius', 'md']);
  assert.deepEqual(cheminDansLaCollection(variable('3', 'layout/radius/md', 'autre'), c), ['layout', 'radius', 'md']);
});

import { cheminComplet, cheminDeLaVariable, collectionsDeReference, nomDansFigma, variableParCheminComplet, variablesParCheminComplet } from '../src/controles/index.js';

test('le chemin complet met la collection en tête, quelle que soit l\'écriture du nom', () => {
  const theme = collectionDe('t', 'Theme', 'theme');
  assert.equal(cheminComplet('primary/solid', theme), 'theme/primary/solid');
  assert.equal(cheminComplet('theme/primary/solid', theme), 'theme/primary/solid');
  assert.equal(cheminComplet('Button/color/background', collectionDe('c', 'Components', 'components')), 'components/Button/color/background');
  assert.equal(cheminComplet('a/b', collectionDe('x', 'Divers')), 'Divers/a/b');
  assert.equal(nomDansFigma('components/Button/color/background'), 'Button/color/background');
});

test('une variable se retrouve par son chemin complet dans les deux écritures, dans sa collection', () => {
  const collections = [collectionDe('t', 'theme', 'theme'), collectionDe('u', 'theme-bis', 'theme')];
  const c: CatalogueDeReference = {
    version: 1, library: null, collections,
    variables: [variable('1', 'primary/solid', 't'), variable('2', 'theme/primary/solid', 'u'), variable('3', 'radius/md', 't')],
  };
  assert.deepEqual(variablesParCheminComplet(c, 'theme/primary/solid').map((v) => v.cle), ['1', '2'], 'les deux clés du chemin restent candidates');
  assert.equal(variableParCheminComplet(c, 'theme/primary/solid'), undefined, 'deux clés : aucune n’est choisie par son rang');
  assert.equal(variableParCheminComplet(c, 'theme/primary/solid', 'u')?.cle, '2');
  assert.equal(variableParCheminComplet(c, 'theme/radius/md', 't')?.cle, '3');
  assert.equal(variableParCheminComplet(c, 'primary/solid'), undefined);
});

test('P31 3.32 : un chemin se retrouve quelle que soit la casse, et deux variables qui ne diffèrent que par elle restent deux candidates', () => {
  const theme = collectionDe('t', 'theme', 'theme');
  const c: CatalogueDeReference = {
    version: 1, library: null, collections: [theme],
    variables: [variable('1', 'Primary/Solid/default', 't'), variable('2', 'secondary/solid/default', 't'), variable('3', 'Secondary/Solid/Default', 't')],
  };
  assert.equal(variableParCheminComplet(c, 'theme/primary/solid/default')?.cle, '1', 'l’écriture en minuscules retrouve la variable écrite en capitales');
  assert.equal(variableParCheminComplet(c, 'theme/Primary/Solid/default')?.cle, '1');
  assert.deepEqual(variablesParCheminComplet(c, 'theme/secondary/solid/default').map((v) => v.cle), ['2', '3'], 'deux clés pour une forme : deux candidates');
  assert.equal(variableParCheminComplet(c, 'theme/secondary/solid/default'), undefined);
});

// P58, 3.8 : le rôle d'une collection vient de la structure du fichier, jamais du nom de la collection.
test('P58 3.8 : en structure libre, le chemin complet garde le nom de la collection, même quand le nom ressemble à une collection UCM', () => {
  for (const nom of ['Theme', 'Primitives', 'Layouts', 'color-brands']) {
    const [libre] = collectionsDeReference([{ cle: 'c', nom, modes: [], etat: 'lue' }], 'libre');
    assert.equal(libre.role, null);
    assert.equal(cheminComplet('bleu/500', libre), `${nom}/bleu/500`, `libre : « ${nom} » reste « ${nom} »`);
  }
  const [ucm] = collectionsDeReference([{ cle: 'c', nom: 'Layouts', modes: [], etat: 'lue' }], 'ucm');
  assert.equal(cheminComplet('radius/md', ucm), 'layout/radius/md', 'UCM : le rôle déduit du nom donne le chemin d\'avant');
  assert.equal(cheminComplet('radius/md', collectionsDeReference([{ cle: 'c', nom: 'Divers', modes: [], etat: 'lue' }], 'ucm')[0]), 'Divers/radius/md');
});

test('P58 3.8 : en structure libre, un premier segment qui redit le nom de la collection reste dans le chemin ; en UCM il se retire', () => {
  const [libre] = collectionsDeReference([{ cle: 'l', nom: 'Layout', modes: [], etat: 'lue' }], 'libre');
  const [ucm] = collectionsDeReference([{ cle: 'l', nom: 'Layout', modes: [], etat: 'lue' }], 'ucm');
  assert.deepEqual(cheminDeLaVariable('layout/radius/md', libre), ['layout', 'radius', 'md']);
  assert.equal(cheminComplet('layout/radius/md', libre), 'Layout/layout/radius/md');
  assert.deepEqual(cheminDeLaVariable('layout/radius/md', ucm), ['radius', 'md']);
  assert.equal(cheminComplet('layout/radius/md', ucm), 'layout/radius/md');
});

test('P58 3.8 : l\'index des chemins range et retrouve une variable libre par son chemin affiché', () => {
  const collections = collectionsDeReference([{ cle: 'l', nom: 'Layouts', modes: [], etat: 'lue' }, { cle: 'x', nom: 'Theme', modes: [], etat: 'lue' }], 'libre');
  const c: CatalogueDeReference = { version: 1, library: null, architecture: 'libre', collections, variables: [variable('1', 'radius/md', 'l'), variable('2', 'radius/md', 'x')] };
  assert.equal(variableParCheminComplet(c, 'Layouts/radius/md')?.cle, '1');
  assert.equal(variableParCheminComplet(c, 'Theme/radius/md')?.cle, '2');
  assert.equal(variableParCheminComplet(c, 'layout/radius/md'), undefined, 'le rôle UCM n\'est pas un chemin d\'un fichier libre');
  assert.equal(variableParCheminComplet(c, 'theme/radius/md')?.cle, '2', 'la casse ne distingue pas deux chemins (formeDuChemin)');
});
