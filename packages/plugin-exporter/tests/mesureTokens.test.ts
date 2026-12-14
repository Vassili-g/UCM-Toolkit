/** Les déclencheurs du mode Tokens rendent des chiffres sans donnée du document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ouvrirMesureTokens, type Declencheur } from '../src/tokens/mesure';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { collection, variable } from './fichierDeVariables';

test('chaque déclencheur produit une ligne JSON avec six étapes et les comptes', async () => {
  const c = collection('SECRET-C', 'SECRET-C', ['SECRET-M']);
  const lecture = lectureDuFichier({ collections: [c], variables: [variable(c, 'SECRET-V', 'SECRET-N', 'STRING', ['SECRET-VALEUR'])], textStyles: [] });
  const lignes: unknown[][] = [];
  const log = console.log;
  console.log = (...ligne) => { lignes.push(ligne); };
  try {
    for (const declencheur of ['ouverture', 'case', 'actualiser', 'publier', 'telecharger'] as Declencheur[]) {
      const mesure = ouvrirMesureTokens(declencheur);
      assert.equal(await mesure.attendre('lireLesVariables', async () => 7), 7);
      assert.equal(await mesure.attendre('lireLesStyles', async () => 10), 10);
      assert.equal(mesure.mesurer('vueDuChoix', () => 8), 8);
      assert.equal(mesure.mesurer('instantane', () => 9), 9);
      assert.throws(() => mesure.mesurer('construireLeContenu', () => { throw new Error('SECRET'); }));
      mesure.mesurer('verifierLExport', () => 0);
      mesure.fermer(lecture);
    }
  } finally { console.log = log; }
  assert.equal(lignes.length, 5);
  for (const [prefixe, texte] of lignes) {
    assert.equal(prefixe, '[ucm:mesure-tokens]');
    assert.ok(!String(texte).includes('SECRET'));
    const trace = JSON.parse(String(texte));
    assert.equal(trace.variables, 1);
    assert.equal(trace.collections, 1);
    assert.equal(trace.modes, 1);
    assert.deepEqual(Object.keys(trace.etapes), ['lireLesVariables', 'lireLesStyles', 'instantane', 'vueDuChoix', 'construireLeContenu', 'verifierLExport']);
    assert.ok(Object.values(trace.etapes).every((n) => typeof n === 'number' && n >= 0));
  }
});
