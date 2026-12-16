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

for (const cas of ['alias', 'cycle', 'autre-mode'] as const) {
  test(`un mode forcé suit la chaîne d’alias entre collections, cas ${cas}`, async () => {
    const doc = dessinerLaboratoire('mode-efficace');
    const collection = doc.collections.find((c) => c.id === 'c')!;
    collection.modes.push({ modeId: 'c:Autre', name: 'Autre' });
    doc.variables.push({ id: 'relais', key: 'cle-relais', name: 'Relais/Couleur', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_SCOPES'], valuesByMode: {
      [collection.defaultModeId]: cas === 'autre-mode' ? { r: 0, g: 0, b: 0, a: 1 } : alias('theme-fond'),
      'c:Autre': alias('theme-fond'),
    } });
    if (cas === 'cycle') doc.variables.find((v) => v.id === 'theme-fond')!.valuesByMode['t:Dark'] = alias('relais');
    calqueDe(doc, 'pose-bis').props.fills = [{ type: 'SOLID', boundVariables: { color: alias('relais') } }];
    const { contrat } = await analyserLeDessin(doc);
    const pertes = contrat.meta.diagnostics.filter((d: { figma?: { property?: string } }) => d.figma?.property === 'explicitVariableModes');
    assert.equal(pertes.length, cas === 'autre-mode' ? 0 : 1);
    if (cas !== 'autre-mode') assert.equal(pertes[0].contractPath, 'variants[1].pieces[0]');
  });
}
