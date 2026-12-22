/**
 * D24 (P57 1.4) : le défaut d'un échange publie le réglage de son instance, `defaultArgs`, aux clés du contrat de la dépendance.
 * Le contrat seul juge la forme ; le graphe, qui voit la dépendance, juge les clés.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { valideurDeSchema } from "../src/lecteurs/schema-contrat.mjs";
import { champsInvalidesDuContrat } from "../src/lecteurs/validation-contrat.mjs";
import { validerGrapheDesContrats } from "../src/lecteurs/validation-graphe-contrats.mjs";
import { BASES_15, contrat15 } from "./banc/contrats-15.mjs";

const REGLAGE = { glyph: "square-dashed", size: "extra-large" };

const icone = () => contrat15({
  name: "Icon",
  props: {
    glyph: { type: "enum", values: ["star", "square-dashed"] },
    size: { type: "enum", values: ["medium", "extra-large"] },
    decoratif: { type: "boolean", default: false },
  },
});

const hote = (defaultArgs) => {
  const contrat = BASES_15.base();
  contrat.props.badge = { type: "instance-swap", default: "Icon", ...(defaultArgs === undefined ? {} : { defaultArgs }) };
  return contrat;
};

const documents = (...contrats) => contrats.map((contrat) => ({ chemin: `${contrat.name}.json`, contrat }));

test("le schéma admet le réglage d'un défaut d'échange et refuse une valeur qui n'est ni un texte ni un booléen", () => {
  const valider = valideurDeSchema();
  assert.equal(valider(hote(REGLAGE)), true, JSON.stringify(valider.errors));
  assert.equal(valider(hote({ ...REGLAGE, decoratif: true })), true, JSON.stringify(valider.errors));
  for (const invalide of [{ size: 2 }, { size: null }, { size: ["a"] }, "extra-large", []]) {
    assert.equal(valider(hote(invalide)), false, JSON.stringify(invalide));
  }
  const surUnBooleen = BASES_15.base();
  surUnBooleen.props.actif = { type: "boolean", default: true, defaultArgs: REGLAGE };
  assert.equal(valider(surUnBooleen), false);
});

test("la validation refuse un réglage qui n'est pas un objet de textes et de booléens, et le laisse absent", () => {
  assert.deepEqual(champsInvalidesDuContrat(hote(REGLAGE)), []);
  assert.deepEqual(champsInvalidesDuContrat(hote(undefined)), []);
  for (const invalide of [{ size: 2 }, { size: null }, { size: {} }, "extra-large", [], null, 3]) {
    assert.deepEqual(champsInvalidesDuContrat(hote(invalide)), ["props.badge.defaultArgs"], JSON.stringify(invalide));
  }
});

test("une prop d'échange d'une pièce se juge comme celle de l'hôte", () => {
  const contrat = BASES_15.base();
  contrat.pieces.Volet.props.badge = { type: "instance-swap", default: "Icon", defaultArgs: { size: 2 } };
  assert.ok(champsInvalidesDuContrat(contrat).some((champ) => champ.endsWith("props.badge.defaultArgs")), JSON.stringify(champsInvalidesDuContrat(contrat)));
});

test("le graphe refuse une clé que la dépendance ne publie pas, et une valeur qu'elle n'admet pas", () => {
  assert.deepEqual(validerGrapheDesContrats(documents(hote(REGLAGE), icone())).get("Hublot.json"), []);
  assert.deepEqual(validerGrapheDesContrats(documents(hote({ ...REGLAGE, decoratif: true }), icone())).get("Hublot.json"), []);

  const cleInconnue = validerGrapheDesContrats(documents(hote({ ...REGLAGE, couleur: "rouge" }), icone())).get("Hublot.json");
  assert.equal(cleInconnue.length, 1);
  assert.match(cleInconnue[0], /« couleur »/);
  assert.match(cleInconnue[0], /« props\.badge »/);

  const valeurInconnue = validerGrapheDesContrats(documents(hote({ size: "minuscule" }), icone())).get("Hublot.json");
  assert.equal(valeurInconnue.length, 1);
  assert.match(valeurInconnue[0], /minuscule/);
});

test("sans le contrat de la dépendance, le graphe ne juge pas les clés du réglage", () => {
  assert.deepEqual(validerGrapheDesContrats(documents(hote({ couleur: "rouge" }))).get("Hublot.json"), []);
  const deuxIcones = [{ chemin: "a.json", contrat: icone() }, { chemin: "b.json", contrat: icone() }];
  assert.deepEqual(validerGrapheDesContrats([...documents(hote({ couleur: "rouge" })), ...deuxIcones]).get("Hublot.json"), []);
});

test("le graphe juge aussi l'échange d'une pièce", () => {
  const contrat = BASES_15.base();
  contrat.pieces.Volet.props.badge = { type: "instance-swap", default: "Icon", defaultArgs: { couleur: "rouge" } };
  const erreurs = validerGrapheDesContrats(documents(contrat, icone())).get("Hublot.json");
  assert.ok(erreurs.some((message) => message.includes("« couleur »") && message.includes("Volet")), JSON.stringify(erreurs));
});
