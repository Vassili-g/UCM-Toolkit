import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { champsInvalidesDuContrat } from '../src/lecteurs/validation-contrat.mjs';
import { contratRiche15 } from './banc/contrats-15.mjs';

const bouton = () => JSON.parse(readFileSync(new URL('../fixtures/contrats/14.0/Button.contract.json', import.meta.url), 'utf8'));

test('les deux contrats témoins sont conformes', () => {
  assert.deepEqual(champsInvalidesDuContrat(bouton()), []);
  assert.deepEqual(champsInvalidesDuContrat(contratRiche15()), []);
});

test('une valeur enum retirée est refusée', () => {
  const contrat = bouton();
  contrat.props.variant.values = contrat.props.variant.values.filter((valeur) => valeur !== 'text');
  assert.ok(champsInvalidesDuContrat(contrat).some((chemin) => /^variants\[\d+\]\.values\.variant$/.test(chemin)));
});

test('les variants pressed exigent un état pressed publié', () => {
  const contrat = bouton();
  assert.ok(contrat.variants.some((variant) => variant.values.state === 'pressed'));
  delete contrat.stateModel.states.pressed;
  contrat.stateModel.precedence = contrat.stateModel.precedence.filter((etat) => etat !== 'pressed');
  assert.notDeepEqual(champsInvalidesDuContrat(contrat), [], 'Le modèle d’états incomplet doit rendre le contrat invalide.');
});

for (const precedence of [['hover', 'inconnu'], []]) {
  test(`la priorité ${JSON.stringify(precedence)} doit couvrir les états de la pièce`, () => {
    const contrat = contratRiche15();
    contrat.pieces.Segment.stateModel.precedence = precedence;
    assert.notDeepEqual(champsInvalidesDuContrat(contrat), [], 'La priorité doit lister les états publiés.');
  });
}
