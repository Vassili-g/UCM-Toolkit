import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore module JS du paquet
import { champsInvalidesDuContrat } from "../src/lecteurs/validation-contrat.mjs";
// @ts-ignore fabrique de test du paquet
import { contrat140 } from "./contrats-fabriques.mjs";

/** Le diagnostic peut se rapporter sous `structure` ou `variantViews` : on exige seulement qu'il nomme le champ du slot. */
function refuse(contrat: unknown, champ: string) {
  const invalides: string[] = champsInvalidesDuContrat(contrat);
  assert.ok(invalides.some((c) => c.endsWith(`children[1].${champ}`)), `attendu un refus de ${champ}, obtenu ${JSON.stringify(invalides)}`);
}

test("témoin : un gap de conteneur en référence est accepté", () => {
  const contrat = contrat140();
  contrat.viewStructures.st1.children[1].gap = "{layout.gap}";
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
});

test("un gap de conteneur qui n'est pas une référence est refusé (FORMAT.md, règle commune)", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].gap = "x";
  refuse(casse, "gap");
});

test("un gap littéral en pixels est refusé, comme un padding littéral", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].gap = "8px";
  refuse(casse, "gap");
});

test("témoin : un padding littéral au même endroit est refusé", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].padding = { x: "8px" };
  refuse(casse, "padding");
});

test("un rowGap littéral sous wrap est refusé", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].wrap = true;
  casse.viewStructures.st1.children[1].rowGap = "8px";
  refuse(casse, "rowGap");
});

test("un columnGap littéral de grille est refusé", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].layout = "grid";
  casse.viewStructures.st1.children[1].columnGap = "8px";
  refuse(casse, "columnGap");
});
