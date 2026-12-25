/** Les slots de toutes les vues se jugent comme ceux de la vue de référence. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat } from '../src/lecteurs/validation-contrat.mjs';
import { contratCourant } from './contrats-fabriques.mjs';

function deuxVues() {
  const contrat = contratCourant();
  contrat.props = { size: { type: 'enum', values: ['small', 'large'] } };
  contrat.structure.variantAxes = ['size'];
  contrat.viewStructures.st1.children = [{ slot: 'a' }];
  contrat.viewStructures.st2 = {
    ...structuredClone(contrat.viewStructures.st1),
    children: [{ slot: 'a' }, { slot: 'b' }],
  };
  contrat.variantViews.v2 = { structure: 'st2' };
  contrat.variants[0].values = { size: 'small' };
  contrat.variants.push({
    nodeId: '1:3', figmaName: 'Large', values: { size: 'large' },
    tokens: {}, view: 'v2',
  });
  return contrat;
}

test('le témoin 11.0 à deux vues est valide', () => {
  assert.deepEqual(champsInvalidesDuContrat(deuxVues()), []);
});

for (const [champ, valeur] of [
  ['visibilityTargets', [{ visibilityProp: '', figmaPath: [] }]],
  ['typography', { fontSize: '{x.y}' }],
]) {
  test(`la référence refuse ${champ} invalide`, () => {
    const contrat = deuxVues();
    contrat.viewStructures.st1.children[0][champ] = structuredClone(valeur);
    assert.deepEqual(champsInvalidesDuContrat(contrat), [`structure.children[0].${champ}`]);
  });

  test(`la seconde vue doit aussi refuser ${champ} invalide`, () => {
    const contrat = deuxVues();
    contrat.viewStructures.st2.children[0][champ] = structuredClone(valeur);
    const invalides = champsInvalidesDuContrat(contrat);
    assert.ok(invalides.some(chemin => chemin.endsWith(`.${champ}`)),
      `Le lecteur doit signaler ${champ} dans st2. Diagnostics reçus : ${JSON.stringify(invalides)}`);
  });
}

test('la seconde vue doit refuser les deux fautes du scénario', () => {
  const contrat = deuxVues();
  contrat.viewStructures.st2.children[0].visibilityTargets = [{ visibilityProp: '', figmaPath: [] }];
  contrat.viewStructures.st2.children[1].typography = { fontSize: '{x.y}' };
  const invalides = champsInvalidesDuContrat(contrat);
  for (const champ of ['visibilityTargets', 'typography']) {
    assert.ok(invalides.some(chemin => chemin.endsWith(`.${champ}`)),
      `Le lecteur doit signaler ${champ}. Diagnostics reçus : ${JSON.stringify(invalides)}`);
  }
});

test('le témoin reste valide en 14.0, dans la fenêtre de lecture actuelle', () => {
  const contrat = deuxVues();
  contrat.meta.contractVersion = '14.0';
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
});

for (const [champ, valeur] of [
  ['visibilityTargets', [{ visibilityProp: '', figmaPath: [] }]],
  ['typography', { fontSize: '{x.y}' }],
]) {
  test(`la 14.0 doit refuser ${champ} dans la seconde vue`, () => {
    const contrat = deuxVues();
    contrat.meta.contractVersion = '14.0';
    contrat.viewStructures.st1.children[0][champ] = structuredClone(valeur);
    assert.deepEqual(champsInvalidesDuContrat(contrat), [`structure.children[0].${champ}`]);
    delete contrat.viewStructures.st1.children[0][champ];
    contrat.viewStructures.st2.children[0][champ] = structuredClone(valeur);
    const invalides = champsInvalidesDuContrat(contrat);
    assert.ok(invalides.some(chemin => chemin.endsWith(`.${champ}`)),
      `Le lecteur doit signaler ${champ} dans st2 en 14.0. Diagnostics reçus : ${JSON.stringify(invalides)}`);
  });
}
