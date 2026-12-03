/** Les dictionnaires d'une pièce gardent les mêmes entrées porteuses de sens que ceux de l'hôte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { elideContractParEtapes } from '../src/composant/contract/elideNeutrals';
import { analyserLeDessin } from './generateur/analyse';
import { construireStressTest } from './generateur/casStressTest';
import { calqueDe } from './generateur/capacites';

test('un état sans sélecteur reste dans le modèle de la pièce à chaque élision', () => {
  const contrat = { pieces: { Perle: { stateModel: { axis: 'state', states: { default: {}, hover: { selector: ':hover' } }, precedence: ['hover', 'default'] } } } };
  const avant = structuredClone(contrat);
  const calcul = elideContractParEtapes(contrat, []);
  let etape = calcul.next();
  while (!etape.done) {
    assert.deepEqual(contrat, avant);
    etape = calcul.next();
  }
  assert.deepEqual(etape.value, avant);
});

test('les bornes nulles déclarées d’un SLOT restent distinctes de réglages absents', () => {
  const props = { contenu: { type: 'slot', settings: { minChildren: null, maxChildren: null } } };
  const contrat = { props, pieces: { Perle: { props } } };
  const calcul = elideContractParEtapes(contrat, []);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  assert.deepEqual(etape.value, contrat);
});

test('l’export garde les deux bornes déclarées sans limite du SLOT d’une pièce', async () => {
  const doc = construireStressTest(17).document;
  calqueDe(doc, 'cellule').props.componentPropertyDefinitions['Contenu#4:0'].slotSettings = { minChildren: null, maxChildren: null };
  const { contrat } = await analyserLeDessin(doc);
  assert.deepEqual(contrat.pieces.Cellule.props.contenu.settings, { minChildren: null, maxChildren: null });
});
