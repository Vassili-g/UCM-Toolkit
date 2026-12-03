/** Les valeurs et les liaisons des pièces se joignent à leur variante exacte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLesProprietesDesPieces } from '../src/composant/contract/proprietesDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

for (const inverse of [false, true]) {
  test(`deux occurrences exposées gardent leurs valeurs homonymes, ordre inversé ${inverse}`, async () => {
    const { interne } = await analyserLeDessin(dessinerLaboratoire('deux-expositions'));
    const hote = interne.pourLaPublication;
    const analyses = [hote, ...[...hote.pieces.values()].map((p) => p.pourLaPublication)];
    const renvois = [...hote.renvoisDesPieces.values()].flat();
    const attendus = renvois.map((r) => structuredClone(r.values));
    for (const r of renvois) delete r.values;
    if (inverse) analyses.reverse();
    poserLesProprietesDesPieces(analyses);
    assert.deepEqual(renvois.map((r) => r.values), attendus);
    assert.deepEqual(renvois.slice(0, 2).map((r) => r.values), [{ voir: true }, { voir: false }]);
    assert.equal(hote.liaisonsDesPieces.passees.length, 3);
    assert.deepEqual(hote.liaisonsDesPieces.restantes, []);
  });
}

test('une variante sans analyse ne reçoit aucune valeur', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('valeurs'));
  const hote = interne.pourLaPublication;
  const renvois = [...hote.renvoisDesPieces.values()].flat();
  for (const r of renvois) delete r.values;
  poserLesProprietesDesPieces([hote]);
  assert.ok(renvois.every((r) => r.values === undefined));
});

test('une liaison dont la jointure ne correspond plus reste au propriétaire', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('deux-expositions'));
  const hote = interne.pourLaPublication;
  const liaison = hote.propertyBindings[0];
  liaison.nodeId += ';inconnu';
  poserLesProprietesDesPieces([hote, ...[...hote.pieces.values()].map((p) => p.pourLaPublication)]);
  assert.ok(hote.liaisonsDesPieces.restantes.includes(liaison));
  assert.equal(hote.liaisonsDesPieces.passees.length, 2);
});

test('une propriété exposée absente de la variante citée ne prête aucune valeur', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('trois-niveaux'));
  const hote = interne.pourLaPublication;
  const analyses = [hote, ...[...hote.pieces.values()].map((p) => p.pourLaPublication)];
  const renvoi = [...hote.renvoisDesPieces.values()].flat()[0];
  const piece = analyses.find((p) => p.matrix.variants.some((v) => v.component.id === renvoi.variant))!;
  piece.proprietesExposees = piece.proprietesExposees.map((p) => ({ ...p, variantId: 'absente' }));
  delete renvoi.values;
  poserLesProprietesDesPieces(analyses);
  assert.equal(renvoi.values, undefined);
});
