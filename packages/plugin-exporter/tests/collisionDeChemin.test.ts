/**
 * Lot 1.18 de P23 : deux variables publiées au même chemin de token, ou une feuille qui sert de groupe à une autre, sont un
 * point bloquant de la famille `fichier`. Le calcul porte sur ce que le choix exporte (1.6) : une collision qu'une exclusion
 * lève ne rend rien. Le nom CSS commun de deux tokens distincts n'est pas une collision de chemin et reste hors de ce fichier.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLeContenu } from '../src/tokens/contenuConstruit';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { phraseDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { LectureDesVariables, TokensExport } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, rgba, variable, variableDistante } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { bloquantsDe as bloquants } from './aides/pointsBloquants';

function exporter(fichier: FichierDeVariables, exclure: (etat: EtatDuChoix) => EtatDuChoix = (etat) => etat): TokensExport {
  const lecture: LectureDesVariables = lectureDuFichier(avecDesCles(fichier));
  return construireLesTokens(lecture, exclure(rapprocherLeChoix(releverLesCollections(lecture), null)));
}

function deuxVariables(premier: string, second: string): FichierDeVariables {
  const proprietaire = collection('primitives', 'Primitives', ['Mode 1']);
  return {
    collections: [proprietaire],
    variables: [
      variable(proprietaire, 'v1', premier, 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(proprietaire, 'v2', second, 'COLOR', [rgba(0, 0, 1, 1)]),
    ],
    textStyles: [],
  };
}

test('illustration et Illustration d’une même collection : un point bloquant qui nomme les deux variables, la collection et le token', () => {
  const [point, ...reste] = bloquants(exporter(deuxVariables('illustration', 'Illustration')));
  assert.equal(reste.length, 0);
  assert.equal(point.famille, 'fichier');
  assert.match(point.titre, /« primitives\.illustration »/);
  assert.deepEqual(point.elements, ['« illustration » (collection « Primitives »)', '« Illustration » (collection « Primitives »)']);
});

test('Font Size et font-size : même point bloquant', () => {
  const [point, ...reste] = bloquants(exporter(deuxVariables('Font Size', 'font-size')));
  assert.equal(reste.length, 0);
  assert.match(point.titre, /« primitives\.font-size »/);
  assert.deepEqual(point.elements, ['« Font Size » (collection « Primitives »)', '« font-size » (collection « Primitives »)']);
});

test('une collision levée par l’exclusion d’une des deux collections ne rend aucun point', () => {
  const ancienne = collection('ancienne', 'Theme', ['Mode 1']);
  const recente = collection('recente', 'theme', ['Mode 1']);
  const fichier: FichierDeVariables = {
    collections: [ancienne, recente],
    variables: [
      variable(ancienne, 'a-fond', 'couleur/fond', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(recente, 'r-fond', 'couleur/fond', 'COLOR', [rgba(0, 0, 1, 1)]),
    ],
    textStyles: [],
  };
  assert.equal(bloquants(exporter(fichier)).length, 1, 'sans exclusion, la collision bloque');
  const sortie = exporter(fichier, (etat) => cocherUneCollection(etat, 'ancienne', false));
  assert.deepEqual(sortie.warnings, []);
});

test('la collision de la fixture de 1.2 est un point bloquant', () => {
  const { fichier } = fichierDeTaille({ parCollection: 60 });
  // La collision, puis les feuilles sans valeur de la fixture (alias vers la perdante, easings sans courbe : recette 8.4 de P23).
  const points = bloquants(exporter(fichier)).filter((point) => !point.titre.includes('pas de valeur dans un mode'));
  assert.equal(points.length, 1);
  assert.match(points[0].titre, /« primitives\.color\.collision »/);
  assert.equal(points[0].elements?.length, 2);
});

test('une feuille qui sert de groupe à une autre variable : point bloquant, levé par l’exclusion d’une des deux collections', () => {
  const premiere = collection('premiere', 'Theme', ['Mode 1']);
  const seconde = collection('seconde', 'theme', ['Mode 1']);
  const fichier: FichierDeVariables = {
    collections: [premiere, seconde],
    variables: [
      variable(premiere, 'p1', 'couleur/primaire', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(seconde, 'p2', 'couleur/primaire/survol', 'COLOR', [rgba(0, 0, 1, 1)]),
    ],
    textStyles: [],
  };
  const [point, ...reste] = bloquants(exporter(fichier));
  assert.equal(reste.length, 0);
  assert.equal(point.famille, 'fichier');
  assert.match(point.titre, /couleur\/primaire/);
  assert.deepEqual(exporter(fichier, (etat) => cocherUneCollection(etat, 'premiere', false)).warnings, []);
  // Dans une même collection, le même constat bloque.
  const seule = collection('seule', 'Theme', ['Mode 1']);
  assert.equal(bloquants(exporter({
    collections: [seule],
    variables: [
      variable(seule, 's1', 'couleur/primaire', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(seule, 's2', 'couleur/primaire/survol', 'COLOR', [rgba(0, 0, 1, 1)]),
    ],
    textStyles: [],
  })).length, 1);
});

test('`warnings` du contenu construit garde les avertissements non bloquants et aucune phrase d’un point danger (6.2)', () => {
  const lecture: LectureDesVariables = {
    ...lectureDuFichier(avecDesCles(deuxVariables('couleur/Fond', 'couleur/fond'))),
    document: { name: 'Fichier inventé', documentColorProfile: 'LEGACY' },
  };
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const sortie = construireLesTokens(lecture, choix);
  const phrasesDanger = bloquants(sortie).map((point) => phraseDe(point));
  assert.equal(phrasesDanger.length, 1, 'la collision de chemin est bien un point danger');
  assert.ok(sortie.warnings.includes(phrasesDanger[0]), 'le moteur la range avec ses avertissements');
  const construit = construireLeContenu(lecture, choix, { etat: 'local' });
  assert.equal(construit.erreur, null);
  assert.deepEqual(construit.warnings.filter((phrase) => phrasesDanger.includes(phrase)), []);
  assert.equal(construit.warnings.filter((phrase) => /profil de couleur/.test(phrase)).length, 1, 'l’avertissement non bloquant reste');
  assert.equal(construit.warnings.length, sortie.warnings.length - phrasesDanger.length);
});

test('exporter-tokens-calcul-033 : l’alias vers la perdante d’une collision dans une library cochée garde null et son constat', () => {
  const lib = collectionDistante('lib', 'Lib', ['Mode 1'], 'lib-key');
  const petite = variableDistante(lib, 'VariableID:lib/0', 'taille', 'FLOAT', [18], 'k-petite');
  const grande = variableDistante(lib, 'VariableID:lib/1', 'Taille', 'FLOAT', [24], 'k-grande');
  const theme = collection('theme', 'Theme', ['Mode 1']);
  const variables = [
    variable(theme, 'lien', 'lien', 'FLOAT', [alias(grande.id)]),
    variable(theme, 'lien2', 'lien2', 'FLOAT', [alias(petite.id)]),
  ];
  const lecture = lectureDuFichier(avecDesCles({ collections: [theme], variables, textStyles: [] }), { collectionsDistantes: [lib], variablesDistantes: [petite, grande] });
  const sortie = construireLesTokens(lecture, cocherUneLibrary(rapprocherLeChoix(releverLesCollections(lecture), null), 'lib-key', true));
  const arbre = JSON.parse(sortie.content);
  const valeurs = [arbre.theme.lien.$value, arbre.theme.lien2.$value];
  assert.equal(valeurs.filter((v) => v === null).length, 1, `un seul alias vise la perdante : ${JSON.stringify(valeurs)}`);
  assert.ok(sortie.warnings.some((w) => /introuvable/.test(w)), 'le constat d’alias manquant est attendu');
});
