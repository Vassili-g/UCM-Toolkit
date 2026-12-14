/** Un segment qui commence par un signe moins suivi d'un chiffre écrit un nombre négatif : le signe devient le mot `negative`, jamais un séparateur perdu. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOT_DU_NOMBRE_NEGATIF, assembler, decouperSegment, motsAvecCasse, nombreNegatif, normaliserLesNoms, segmentDeToken,
  type Convention, type NomANormaliser,
} from '../src/referentiel/index.js';

const tiret: Convention = { casse: 'minuscules', separateur: 'tiret' };
const pascal: Convention = { casse: 'PascalCase', separateur: 'soude' };
const inchange: Convention = { casse: 'inchangee', separateur: 'inchange' };
const variable = (nom: string, id = nom): NomANormaliser => ({ id, nom, portee: 'collection', categorie: 'variables' });
const conventions = (convention: Convention) => ({ variables: convention, groupes: convention });

test('nombreNegatif reconnaît le signe en tête de segment suivi d’un chiffre, et lui seul', () => {
  assert.equal(MOT_DU_NOMBRE_NEGATIF, 'negative');
  assert.equal(nombreNegatif('-4'), '4');
  assert.equal(nombreNegatif('-0.5'), '0.5');
  assert.equal(nombreNegatif('-4px'), '4px');
  for (const segment of ['4', 'a-4', 'space-4', '-', '--4', '-a', '- 4', '']) assert.equal(nombreNegatif(segment), undefined, segment);
});

test('decouperSegment écrit le signe moins en mot et laisse les autres tirets séparer', () => {
  assert.deepEqual(decouperSegment('-4'), ['negative', '4']);
  assert.deepEqual(decouperSegment('-0.5'), ['negative', '0.5']);
  assert.deepEqual(decouperSegment('-4-5'), ['negative', '4', '5']);
  assert.deepEqual(decouperSegment('space-4'), ['space', '4']);
  assert.deepEqual(decouperSegment('a-4'), ['a', '4']);
  assert.deepEqual(decouperSegment('4'), ['4']);
});

test('segmentDeToken écrit un nombre négatif avec le mot negative', () => {
  assert.equal(segmentDeToken('-4'), 'negative-4');
  assert.equal(segmentDeToken('-0.5'), 'negative-0-5');
  assert.equal(segmentDeToken('4'), '4');
  assert.equal(segmentDeToken('1.5'), '1-5');
  assert.equal(segmentDeToken('16/9'), '16-9');
});

test('assembler garde le mot negative devant le nombre, sous chaque convention et sans convention', () => {
  assert.equal(assembler('-4', motsAvecCasse(decouperSegment('-4'), 'inchangee'), 'inchange'), 'negative-4');
  assert.equal(assembler('-0.5', decouperSegment('-0.5'), 'inchange'), 'negative-0.5');
  assert.equal(assembler('-4-5', decouperSegment('-4-5'), 'inchange'), 'negative-4-5');
  assert.equal(assembler('-4', motsAvecCasse(decouperSegment('-4'), 'minuscules'), 'tiret'), 'negative-4');
  assert.equal(assembler('-4', motsAvecCasse(decouperSegment('-4'), 'PascalCase'), 'soude'), 'Negative4');
  assert.equal(assembler('-4', motsAvecCasse(decouperSegment('-4'), 'PascalCase'), 'inchange'), 'Negative-4');
});

test('une variable sizing/-4 seule reçoit sizing/negative-4, jamais sizing/4', () => {
  for (const convention of [tiret, inchange]) {
    const { propositions, collisions } = normaliserLesNoms([variable('sizing/-4')], conventions(convention));
    assert.deepEqual(propositions.map(({ ancienNom, nouveauNom, raisons }) => [ancienNom, nouveauNom, raisons]), [['sizing/-4', 'sizing/negative-4', ['signe-moins']]]);
    assert.deepEqual(collisions, []);
  }
  const pascalCase = normaliserLesNoms([variable('sizing/-4')], conventions(pascal)).propositions[0];
  assert.equal(pascalCase.nouveauNom, 'Sizing/Negative4');
  assert.deepEqual(pascalCase.raisons, ['casse', 'separateur', 'signe-moins']);
});

test('sizing/-4 à côté de sizing/4 se renomme en sizing/negative-4 sans collision', () => {
  const { propositions, collisions } = normaliserLesNoms([variable('sizing/-4'), variable('sizing/4'), variable('Sizing/4', 'autre')], conventions(tiret));
  assert.deepEqual(propositions.map(({ ancienNom, nouveauNom }) => [ancienNom, nouveauNom]), [['sizing/-4', 'sizing/negative-4']]);
  assert.deepEqual(collisions.map(({ nom, ids }) => [nom, ids]), [['sizing/4', ['sizing/4', 'autre']]]);
});

test('un nom negative-4 déjà pris bloque le renommage de sizing/-4 comme toute collision', () => {
  const { propositions, collisions } = normaliserLesNoms([variable('sizing/-4'), variable('sizing/negative-4')], conventions(tiret));
  assert.deepEqual(propositions, []);
  assert.deepEqual(collisions.map(({ nom, ids }) => [nom, ids]), [['sizing/negative-4', ['sizing/-4', 'sizing/negative-4']]]);
});

test('un tiret qui n’est pas en tête de segment reste un séparateur : space-4 et a-4 ne changent pas', () => {
  const { propositions } = normaliserLesNoms([variable('space-4'), variable('sizing/a-4')], conventions(tiret));
  assert.deepEqual(propositions, []);
});

test('le nom écrit se relit sans changer : sizing/negative-4 est stable', () => {
  assert.deepEqual(normaliserLesNoms([variable('sizing/negative-4')], conventions(tiret)).propositions, []);
});
