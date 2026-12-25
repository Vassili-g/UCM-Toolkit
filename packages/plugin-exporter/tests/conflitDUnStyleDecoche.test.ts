import assert from 'node:assert/strict';
import test from 'node:test';
import { construireLesTokens, conflitsDePublication } from '../src/tokens/exportTokens';
import { cocherUnDossierDeStyles, cocherUneLibrary, rapprocherLeChoix, stylesChoisis } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { alias, collection, collectionDistante, stylesLocaux, variable, variableDistante } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';

function preparer() {
  const locale = collection('locale', 'Core', ['Unique']);
  const distante = collectionDistante('distante', 'Core', ['Unique'], 'core-library');
  const cible = variableDistante(distante, 'taille-distante', 'taille-distante', 'FLOAT', [18], 'cle-taille-distante');
  const style = {
    ...stylesLocaux().textStyles[0],
    name: 'Archives/Corps',
    boundVariables: { fontSize: alias(cible.id) },
  };
  const lecture = lectureDuFichier(avecDesCles({
    collections: [locale],
    variables: [variable(locale, 'taille-locale', 'taille-locale', 'FLOAT', [16])],
    textStyles: [style],
  }), { collectionsDistantes: [distante], variablesDistantes: [cible] });
  const choix = cocherUneLibrary(rapprocherLeChoix(releverLesCollections(lecture), null), distante.key, true);
  return { lecture, choix };
}

test('témoin, le style choisi atteint Core et provoque un conflit dans les cartes et dans l’export', () => {
  const { lecture, choix } = preparer();
  assert.equal(stylesChoisis(lecture, choix).stylesDeTexte.length, 1);
  assert.equal(conflitsDePublication(lecture, choix)[0]?.genre, 'prefixe-partage');
  assert.equal(vueDuChoix(lecture, choix).conflits[0]?.genre, 'prefixe-partage');
  const sortie = construireLesTokens(lecture, choix);
  assert.ok([...sortie.parties.values()].some(point => point.severite === 'danger'));
  assert.ok(JSON.parse(sortie.content).core['taille-distante']);
});

test('décocher le seul dossier de styles qui atteint la library retire le conflit des cartes comme de l’export', () => {
  const { lecture, choix: initial } = preparer();
  const choix = cocherUnDossierDeStyles(initial, 'typography', 'archives', false);
  assert.deepEqual(choix.styles?.find(s => s.sorte === 'typography')?.dossiers, ['archives']);
  assert.equal(stylesChoisis(lecture, choix).stylesDeTexte.length, 0);
  const sortie = construireLesTokens(lecture, choix);
  const arbre = JSON.parse(sortie.content);
  assert.ok(arbre.core['taille-locale']);
  assert.equal(arbre.core['taille-distante'], undefined);
  assert.equal(arbre.styles, undefined);
  assert.deepEqual([...sortie.parties.values()].filter(point => point.severite === 'danger'), []);
  assert.deepEqual(vueDuChoix(lecture, choix).conflits, [], 'Les cartes doivent rendre les mêmes conflits que l’export du choix.');
  assert.deepEqual(conflitsDePublication(lecture, choix), []);
});
