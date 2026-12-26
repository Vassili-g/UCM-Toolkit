import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { champsInvalidesDuContrat } from '../src/lecteurs/validation-contrat.mjs';

function bouton() {
  const contrat = JSON.parse(readFileSync(new URL('../fixtures/contrats/14.0/Button.contract.json', import.meta.url), 'utf8'));
  for (const cle of ['st4', 'st1']) {
    label(contrat.viewStructures[cle]).visibilityProp = 'label';
    label(contrat.viewStructures[cle]).optional = true;
  }
  return contrat;
}

function label(structure) {
  const slot = structure.children.find((enfant) => enfant.slot === 'label');
  assert.ok(slot, 'La structure témoin contient le slot label.');
  return slot;
}

test('le témoin lie son slot à une prop booléenne publiée', () => {
  const contrat = bouton();
  assert.equal(contrat.props.label.type, 'boolean');
  assert.equal(label(contrat.viewStructures.st4).visibilityProp, 'label');
  assert.equal(label(contrat.viewStructures.st1).visibilityProp, 'label');
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
});

test('le contrôle voisin refuse une visibilité sans nom de prop', () => {
  const contrat = bouton();
  contrat.viewStructures.st4.children[0].visibilityTargets = [{ visibilityProp: '', figmaPath: ['Cible'] }];
  assert.notDeepEqual(champsInvalidesDuContrat(contrat), []);
});

test('une prop écartée du contrat reste citée : la perte est déclarée, le contrat reste lisible', () => {
  const contrat = bouton();
  for (const cle of ['st4', 'st1']) label(contrat.viewStructures[cle]).visibilityProp = 'absente';
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
});

for (const valeur of ['', '  ', 0, true, {}, ['label']]) {
  test(`le slot refuse visibilityProp=${JSON.stringify(valeur)}`, () => {
    const contrat = bouton();
    label(contrat.viewStructures.st4).visibilityProp = valeur;
    label(contrat.viewStructures.st1).visibilityProp = valeur;
    assert.notDeepEqual(champsInvalidesDuContrat(contrat), [], 'Une visibilité mal formée doit être refusée.');
  });
}
