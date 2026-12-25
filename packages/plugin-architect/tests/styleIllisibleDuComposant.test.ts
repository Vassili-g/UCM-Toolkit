/**
 * Un texte qui porte un style dont la lecture lève ne doit pas être donné pour une taille en dur,
 * et la lecture échouée doit se consigner.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { lireLeComposant, type PortDuComposant } from '../src/lectureDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

function variables() {
  return portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['taille'])],
    [variableFigma('taille', 'c', 'texte/taille', 'FLOAT', { 'c:Valeur': 14 })],
  ).port;
}

async function lire(styleLeve: boolean) {
  const a = atelierDeCalques();
  a.styleDeTexte('S:lib/1', 'Body/Medium', { fontSize: alias('taille') });
  const texte = a.calque('libelle', 'TEXT', { textStyleId: 'S:lib/1', fontSize: 14, getStyledTextSegments: () => [] });
  const racine = a.calque('racine', 'COMPONENT', { name: 'Badge' }, [texte]);
  const base = a.port(variables());
  const port: PortDuComposant = {
    selection: () => base.selection(),
    getNodeByIdAsync: (id) => base.getNodeByIdAsync(id),
    getStyleByIdAsync: styleLeve ? async () => { throw new Error('style de library inaccessible'); } : (id) => base.getStyleByIdAsync(id),
    variables: base.variables,
    pause: () => base.pause(),
  };
  const issue = await lireLeComposant(port, racine, { annulee: () => false });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('lecture non rendue');
  return issue.lecture;
}

test('témoin : un style lisible retire la taille du texte des valeurs sans token', async () => {
  const lecture = await lire(false);
  assert.deepEqual(lecture.directes, []);
});

test('un style dont la lecture lève : pas de fausse taille en dur, et la lecture échouée se consigne', async () => {
  const lecture = await lire(true);
  assert.deepEqual(lecture.directes.filter((directe) => directe.propriete === 'fontSize'), [], 'la taille 14 est donnée pour une valeur sans token');
  assert.ok(lecture.erreurs.some((erreur) => erreur.calque === 'libelle'), 'la lecture échouée du style ne laisse aucune trace');
});
