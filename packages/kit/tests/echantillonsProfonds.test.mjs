/** Un échantillon imbriqué 10 000 fois se valide sans épuiser la pile. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { champsInvalidesDuContrat } from '../src/lecteurs/validation-contrat.mjs';
import { BASES_15 } from './banc/contrats-15.mjs';

function contratAvecChaine(profondeur) {
  const contrat = BASES_15.base();
  contrat.viewStructures.h.children.push({ slot: "d", composes: "D0" });
  contrat.composes = [{ component: "D0", figmaLayer: "d" }];
  let instance = { component: `D${profondeur}`, figmaLayer: `D${profondeur}` };
  for (let rang = profondeur - 1; rang >= 1; rang -= 1) {
    instance = { component: `D${rang}`, figmaLayer: `D${rang}`, composes: [instance] };
  }
  const racine = { component: "D0", figmaLayer: "d" };
  if (profondeur > 0) racine.composes = [instance];
  contrat.samples = { s: { composes: [racine] } };
  contrat.variants[0].sample = "s";
  return contrat;
}

test("témoin : la même chaîne courte est un contrat valide", () => {
  assert.deepEqual(champsInvalidesDuContrat(contratAvecChaine(3)), []);
});

test("une chaîne de 10 000 descendants sous samples.s.composes[0] se valide sans épuiser la pile", () => {
  let resultat;
  assert.doesNotThrow(() => {
    resultat = champsInvalidesDuContrat(contratAvecChaine(10_000));
  });
  assert.deepEqual(resultat, []);
});
