import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore module JS du paquet
import { champsInvalidesDuContrat } from "../src/lecteurs/validation-contrat.mjs";
// @ts-ignore fabrique de test du paquet
import { contrat140 } from "./contrats-fabriques.mjs";

test("témoin : le contrat 14.0 de la fabrique est accepté", () => {
  assert.deepEqual(champsInvalidesDuContrat(contrat140()), []);
});

test("un flou littéral dans un effet est refusé (FORMAT.md §Effets : chaque champ est une référence de token)", () => {
  const casse = contrat140();
  casse.effectStyles["blur.backdrop"].effects[0].blur = "10px";
  assert.deepEqual(champsInvalidesDuContrat(casse), ["effectStyles.blur.backdrop.effects[0].blur"]);
});

test("un décalage d'ombre qui n'est pas une référence est refusé", () => {
  const casse = contrat140();
  casse.effectStyles["shadow.focus"].effects[0].offsetX = "foo";
  assert.deepEqual(champsInvalidesDuContrat(casse), ["effectStyles.shadow.focus.effects[0].offsetX"]);
});

test("une couleur d'ombre littérale est refusée", () => {
  const casse = contrat140();
  casse.effectStyles["shadow.focus"].effects[1].color = "red";
  assert.deepEqual(champsInvalidesDuContrat(casse), ["effectStyles.shadow.focus.effects[1].color"]);
});

test("une opacité de vue littérale est refusée (FORMAT.md §Opacité : opacity cite le token)", () => {
  const casse = contrat140();
  casse.viewStructures.st1.opacity = "50%";
  assert.deepEqual(champsInvalidesDuContrat(casse), ["viewStructures.st1.opacity"]);
});

test("une opacité de slot qui n'est pas une référence est refusée", () => {
  const casse = contrat140();
  casse.viewStructures.st1.children[1].opacity = "abc";
  assert.deepEqual(champsInvalidesDuContrat(casse), ["viewStructures.st1.children[1].opacity"]);
});
