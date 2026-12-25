/** Un texte sans style à deux tailles liste chaque taille sans token. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLeComposant } from '../src/lectureDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const sansAnnulation = { annulee: () => false };

function variablesSimples() {
  return portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['taille'])],
    [variableFigma('taille', 'c', 'texte/taille', 'FLOAT', { 'c:Valeur': 14 })],
  );
}

test('un texte sans style à deux tailles en dur liste chaque taille sans token', async () => {
  const a = atelierDeCalques();
  const segments = [
    { start: 0, end: 3, fontSize: 14, boundVariables: {}, fills: [], textStyleId: '' },
    { start: 3, end: 6, fontSize: 18, boundVariables: {}, fills: [], textStyleId: '' },
  ];
  const deuxTailles = a.calque('deux-tailles', 'TEXT', { textStyleId: '', fontSize: Symbol('mixed'), fills: [], getStyledTextSegments: () => segments });
  const uneTaille = a.calque('une-taille', 'TEXT', { textStyleId: '', fontSize: 13, fills: [], getStyledTextSegments: () => [] });
  const racine = a.calque('racine', 'COMPONENT', {}, [deuxTailles, uneTaille]);
  const issue = await lireLeComposant(a.port(variablesSimples().port), racine, sansAnnulation);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const directes = issue.lecture.directes.map((directe) => `${directe.calque} ${directe.propriete} ${directe.valeur}`);
  assert.ok(directes.includes('une-taille fontSize 13'), 'témoin : la taille unique est listée');
  const tailles = issue.lecture.directes.filter((directe) => directe.calque === 'deux-tailles' && /fontSize/.test(directe.propriete)).map((directe) => directe.valeur).sort();
  assert.deepEqual(tailles, ['14', '18']);
});
