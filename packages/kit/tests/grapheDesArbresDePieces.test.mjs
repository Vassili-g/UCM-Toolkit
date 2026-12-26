import assert from "node:assert/strict";
import test from "node:test";

import { champsInvalidesDuContrat, refusDesPieces } from "../src/lecteurs/validation-contrat.mjs";
import { validerGrapheDesContrats } from "../src/lecteurs/validation-graphe-contrats.mjs";
import { BASES_15 } from "./banc/contrats-15.mjs";

function contratAuSlotAbsent() {
  const contrat = BASES_15.base();
  contrat.viewStructures.p.children = [{ slot: "dependance", composes: "Absent" }];
  return contrat;
}

test("témoin : le contrat de base est accepté par le lecteur et par le graphe", () => {
  const contrat = BASES_15.base();
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  assert.deepEqual(validerGrapheDesContrats([{ chemin: "Hublot.json", contrat }]).get("Hublot.json"), []);
});

test("témoin : le même slot posé dans la vue de l'hôte est refusé par le graphe", () => {
  const contrat = BASES_15.base();
  contrat.viewStructures.h.children.push({ slot: "dependance", composes: "Absent" });
  const graphe = validerGrapheDesContrats([{ chemin: "Hublot.json", contrat }]).get("Hublot.json") ?? [];
  assert.ok(graphe.length > 0);
});

test("un slot de pièce qui compose « Absent » sans aucun composes ni contrat est refusé quelque part", () => {
  const contrat = contratAuSlotAbsent();
  const champs = champsInvalidesDuContrat(contrat);
  const refus = refusDesPieces(contrat);
  const graphe = validerGrapheDesContrats([{ chemin: "Hublot.json", contrat }]).get("Hublot.json");
  assert.ok(
    champs.length > 0 || refus.length > 0 || (graphe ?? []).length > 0,
    "ni le lecteur, ni les refus des pièces, ni le graphe ne signalent l'arbre de la pièce qui compose Absent",
  );
});
