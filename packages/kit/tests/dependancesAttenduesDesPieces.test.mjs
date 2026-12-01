/**
 * Lot 7.1 : les dépendances qu'un contrat attend du code se comptent par
 * occurrence dans la vue effective de chaque variant de l'hôte, pièces
 * dépliées, au maximum entre variants (FORME-CONTRAT-15, §2.8 et F27).
 * Les contrats viennent des fabriques du banc ; les noms sont inventés.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { dependancesAttendues } from "../src/lecteurs/diagnostic-parite.mjs";
import { boite, contrat15, entree, renvoi, slotPiece, variante } from "./banc/contrats-15.mjs";

const ICONE = [{ component: "Icon", figmaLayer: "Icone" }];

/** Vues de pièce : `avec` pose une `Icon`, `sans` n'en pose aucune. */
const vuesDePiece = {
  viewStructures: { avec: boite([{ slot: "icone", figmaLayer: "Icone", composes: "Icon" }]), sans: boite() },
  viewComposes: { avec: ICONE },
  variantViews: { avec: { structure: "avec", composes: "avec" }, sans: { structure: "sans" } },
};

function hoteDeDeuxPuces() {
  return contrat15({
    name: "Barre",
    viewStructures: { ...vuesDePiece.viewStructures, h: boite([slotPiece("puce", ".Puce", "Puce"), slotPiece("puce-2", ".Puce", "Puce")]) },
    viewComposes: vuesDePiece.viewComposes,
    variantViews: { ...vuesDePiece.variantViews, h: { structure: "h" } },
    variants: [variante("1:1", undefined, "h", {
      pieces: [renvoi(["puce"], "1:2", "2:1", "avec"), renvoi(["puce-2"], "1:3", "2:1", "avec")],
    })],
    pieces: { Puce: entree(".Puce", "2:0", { view: "avec", variantAxes: ["avec"] }, [variante("2:1", { avec: "oui" }, "avec")]) },
  });
}

test("une pièce posée deux fois qui contient une dépendance compte deux occurrences", () => {
  assert.equal(dependancesAttendues(hoteDeDeuxPuces()).get("Icon"), 2);
});

test("la dépendance d'une seule variante de la pièce compte le maximum entre variants de l'hôte, pas la somme", () => {
  const contrat = contrat15({
    name: "Barre",
    viewStructures: {
      ...vuesDePiece.viewStructures,
      un: boite([slotPiece("puce", ".Puce", "Puce")]),
      deux: boite([slotPiece("puce", ".Puce", "Puce"), slotPiece("puce-2", ".Puce", "Puce")]),
    },
    viewComposes: vuesDePiece.viewComposes,
    variantViews: { ...vuesDePiece.variantViews, un: { structure: "un" }, deux: { structure: "deux" } },
    variants: [
      variante("1:1", { n: "un" }, "un", { pieces: [renvoi(["puce"], "1:2", "2:1", "avec")] }),
      variante("1:4", { n: "deux" }, "deux", {
        pieces: [renvoi(["puce"], "1:5", "2:1", "avec"), renvoi(["puce-2"], "1:6", "2:1", "avec")],
      }),
    ],
    pieces: { Puce: entree(".Puce", "2:0", { view: "avec", variantAxes: ["avec"] }, [variante("2:1", { avec: "oui" }, "avec"), variante("2:2", { avec: "non" }, "sans")]) },
  });

  assert.equal(dependancesAttendues(contrat).get("Icon"), 2);
});

test("une variante de pièce que l'hôte ne pose pas ne compte pas", () => {
  const contrat = contrat15({
    name: "Barre",
    viewStructures: { ...vuesDePiece.viewStructures, h: boite([slotPiece("puce", ".Puce", "Puce")]) },
    viewComposes: vuesDePiece.viewComposes,
    variantViews: { ...vuesDePiece.variantViews, h: { structure: "h" } },
    variants: [variante("1:1", undefined, "h", { pieces: [renvoi(["puce"], "1:2", "2:2", "sans")] })],
    pieces: { Puce: entree(".Puce", "2:0", { view: "avec", variantAxes: ["avec"] }, [variante("2:1", { avec: "oui" }, "avec"), variante("2:2", { avec: "non" }, "sans")]) },
  });

  assert.equal(dependancesAttendues(contrat).get("Icon") ?? 0, 0);
});

test("les dépendances de l'hôte et celles de ses pièces s'additionnent dans un même variant", () => {
  const contrat = hoteDeDeuxPuces();
  contrat.viewStructures.h.children.push({ slot: "icone-hote", figmaLayer: "Icone hôte", composes: "Icon" });
  contrat.viewComposes.h = [{ component: "Icon", figmaLayer: "Icone hôte" }];
  contrat.variantViews.h.composes = "h";

  assert.equal(dependancesAttendues(contrat).get("Icon"), 3);
});

test("un contrat sans pièces garde le comptage des entrées de `composes`", () => {
  const contrat = {
    composes: [
      { component: "Icon", figmaLayer: "Gauche" },
      { component: "Icon", figmaLayer: "Droite" },
      { component: "Signe", figmaLayer: "Signe" },
      { figmaLayer: "Sans nom" },
    ],
  };

  assert.deepEqual([...dependancesAttendues(contrat)], [["Icon", 2], ["Signe", 1]]);
  assert.deepEqual([...dependancesAttendues({})], []);
});
