/** Les modes forcés produisent une perte chez le propriétaire qui les impose. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLesModesForces } from '../src/composant/contract/modesForces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, idDeCopie } from './generateur/capacites';
import { alias } from './generateur/modele';

for (const efficace of [false, true]) {
  test(`une occurrence ne perd un mode que pour une collection liée, efficace ${efficace}`, async () => {
    await analyserLeDessin(dessinerLaboratoire(efficace ? 'mode-efficace' : 'mode-inerte'), async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      for (const r of renvois) r.pertesDeValeur = [];
      await poserLesModesForces(interne, interne.pourLaPublication.pieces);
      assert.deepEqual(renvois.map((r) => r.pertesDeValeur.filter((p) => p.propriete === 'explicitVariableModes').length), [0, efficace ? 1 : 0]);
      assert.ok(![...interne.parties.values()].some((p) => p.propriete === 'explicitVariableModes'));
    });
  });
}

test('un mode de collection absente ne produit aucune perte', async () => {
  const doc = dessinerLaboratoire('mode-efficace');
  calqueDe(doc, 'pose-bis').props.explicitVariableModes = { absente: 'inconnu' };
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) r.pertesDeValeur = [];
    await poserLesModesForces(interne, interne.pourLaPublication.pieces);
    assert.ok(renvois.every((r) => r.pertesDeValeur.length === 0));
  });
});

for (const meme of [false, true]) {
  test(`le mode du maître reste chez la pièce, mode identique à l’occurrence ${meme}`, async () => {
    const doc = dessinerLaboratoire('deux-tailles');
    const peinture = [{ type: 'SOLID', boundVariables: { color: alias('theme-fond') } }];
    calqueDe(doc, 'motif-0').props.fills = peinture;
    calqueDe(doc, idDeCopie('pose', 'motif-0')).props.fills = peinture;
    forcerUnMode(doc, 'motif-0', 't', 't:Dark');
    forcerUnMode(doc, idDeCopie('pose', 'motif-0'), 't', meme ? 't:Dark' : 't:Light');
    await analyserLeDessin(doc, async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      for (const r of renvois) r.pertesDeValeur = [];
      const piece = [...interne.pourLaPublication.pieces.values()].find((p) => p.pourLaPublication.componentSet.name === '.Cellule')!;
      piece.warnings = [];
      (piece.projectionWarnings as Set<string>).clear();
      await poserLesModesForces(interne, interne.pourLaPublication.pieces);
      assert.equal(renvois[0].pertesDeValeur.filter((p) => p.propriete === 'explicitVariableModes').length, meme ? 0 : 1);
      assert.ok(piece.warnings.some((m) => piece.projectionWarnings.has(m)));
    });
  });
}

test('un mode du parent est relevé au parent et ne devient pas un mode explicite de l’enfant', async () => {
  const doc = dessinerLaboratoire('mode-efficace');
  calqueDe(doc, 'pose-bis').props.explicitVariableModes = {};
  forcerUnMode(doc, 'v-bis', 't', 't:Dark');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) r.pertesDeValeur = [];
    interne.warnings = [];
    (interne.projectionWarnings as Set<string>).clear();
    await poserLesModesForces(interne, interne.pourLaPublication.pieces);
    assert.ok(renvois.every((r) => r.pertesDeValeur.length === 0));
    assert.ok(interne.warnings.some((m) => interne.projectionWarnings.has(m)));
  });
});
