import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { champsInvalidesDuContrat } from "../src/lecteurs/validation-contrat.mjs";
import { validerGrapheDesContrats } from "../src/lecteurs/validation-graphe-contrats.mjs";

const lire = (v, n) => JSON.parse(readFileSync(new URL(`../fixtures/contrats/${v}/${n}.contract.json`, import.meta.url), "utf8"));
const alert = lire("14.0", "Alert");
const button = lire("14.0", "Button");

function bandeau(type, calque) {
  return {
    name: "Bandeau",
    meta: { contractVersion: "14.0", exportedAt: "2026-12-01T00:00:00.000Z", figma: { fileName: "F", nodeId: "9:0" }, coverage: { portable: "complete" } },
    viewStructures: { st1: { layout: "flex-row", sizing: { width: "stretch", height: "fit-content" }, justifyContent: "flex-start", alignItems: "center", children: [{ slot: "alert", figmaLayer: "Alert", composes: "Alert" }] } },
    viewComposes: { cp1: [{ component: "Alert", figmaLayer: "Alert" }] },
    variantViews: { v1: { structure: "st1", composes: "cp1" } },
    variants: [{ nodeId: "9:1", figmaName: "Bandeau", view: "v1", sample: "s1" }],
    structure: { view: "st1" },
    rendering: { roles: {} },
    composes: [{ component: "Alert", figmaLayer: "Alert" }],
    samples: { s1: { composes: [{ component: "Alert", figmaLayer: "Alert", slotPath: ["alert"], args: { type, variant: "filled", icon: true, title: true, action: true }, swaps: [{ masterPath: [calque], component: "heart" }] }] } },
  };
}

// Le calque du maître au slot « icon » change selon le variant d'Alert (liaisons b1, b4, b5 ; vues st1, st2, st3).
// FORMAT.md : le nom du maître est le figmaLayer du slot de icons.* ; le moteur écrit masterPath depuis le maître du variant posé.
for (const [type, calque] of [["info", "circle-info"], ["success", "circle-check"], ["warning", "triangle-exclamation"], ["error", "triangle-exclamation"]]) {
  test(`une Alert ${type} dont l'icône « ${calque} » est remplacée passe le contrôle du graphe`, () => {
    const hote = bandeau(type, calque);
    assert.deepEqual(champsInvalidesDuContrat(hote), []);
    const graphe = validerGrapheDesContrats([{ chemin: "Bandeau", contrat: hote }, { chemin: "Alert", contrat: alert }, { chemin: "Button", contrat: button }]);
    assert.deepEqual(graphe.get("Bandeau") ?? [], []);
  });
}

test("le calque d'un autre variant ne joint pas l'icône du variant posé", () => {
  const graphe = validerGrapheDesContrats([{ chemin: "Bandeau", contrat: bandeau("success", "circle-info") }, { chemin: "Alert", contrat: alert }, { chemin: "Button", contrat: button }]);
  assert.match((graphe.get("Bandeau") ?? []).join("\n"), /« circle-info » de la dépendance « Alert » ne joint aucune icône/);
});
