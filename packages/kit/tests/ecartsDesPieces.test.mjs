/** L'écart d'une pièce vise un slot qui compose sa dépendance, avec des remplacements bien formés. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { champsInvalidesDuContrat, refusDesPieces } from '../src/lecteurs/validation-contrat.mjs';
import { validerGrapheDesContrats } from '../src/lecteurs/validation-graphe-contrats.mjs';
import { BASES_15 } from './banc/contrats-15.mjs';
import { contratAvecEchantillon15 } from './banc/contrats-15.mjs';

function contratAvecEcart(slotPath) {
  const contrat = BASES_15.base();
  contrat.variants[0].sample = "s";
  contrat.samples = {
    s: { pieces: [{ slotPath: ["volet"], composes: [{ slotPath, component: "Absent", figmaLayer: "x" }] }] },
  };
  return contrat;
}

function jugements(contrat) {
  return {
    champs: champsInvalidesDuContrat(contrat),
    refus: refusDesPieces(contrat),
    graphe: validerGrapheDesContrats([{ chemin: "Hublot.json", contrat }]).get("Hublot.json") ?? [],
  };
}

test("témoin : une adresse de dépendance vers un slot inexistant de la vue du renvoi est refusée", () => {
  const { champs } = jugements(contratAvecEcart(["inexistant"]));
  assert.ok(champs.includes("samples.s.pieces[0].composes[0].slotPath"), JSON.stringify(champs));
});

test("une dépendance d'écart adressée à un slot qui ne compose pas « Absent » est refusée", () => {
  const resultat = jugements(contratAvecEcart(["texte"]));
  assert.ok(
    resultat.champs.length > 0 || resultat.refus.length > 0 || resultat.graphe.length > 0,
    "le slot texte de la vue p ne compose rien, et aucun contrôle ne le relève",
);
});

function banc() {
  const contrat = contratAvecEchantillon15();
  contrat.viewStructures.p.children.push({ slot: 'signe', composes: 'Signe' });
  contrat.pieces.Volet.composes = [{ component: 'Signe' }];
  contrat.samples.s.pieces[0].composes = [{ slotPath: ['signe'], figmaLayer: 'Signe', component: 'Signe', swaps: [{ masterPath: ['Glyph'], component: 'Star' }] }];
  return contrat;
}

test('le témoin bien formé est accepté', () => {
  assert.deepEqual(champsInvalidesDuContrat(banc()), []);
  assert.deepEqual(refusDesPieces(banc()), []);
});

test('le swap mal formé est refusé à la racine', () => {
  const contrat = banc();
  contrat.samples.s.composes = [{ component: 'Signe', figmaLayer: 'Signe', swaps: [{ masterPath: 'Glyph', component: 'Star' }] }];
  assert.ok(champsInvalidesDuContrat(contrat).includes('samples.s.composes[0].swaps'));
});

for (const swap of [{ masterPath: 'Glyph', component: 'Star' }, { masterPath: [], component: '' }]) {
  test(`le swap ${JSON.stringify(swap)} est refusé dans un écart de pièce`, () => {
    const contrat = banc();
    contrat.samples.s.pieces[0].composes[0].swaps = [swap];
    assert.ok(champsInvalidesDuContrat(contrat).includes('samples.s.pieces[0].composes[0].swaps'), 'Le lecteur doit signaler le champ swaps de l’écart de pièce.');
  });
}
