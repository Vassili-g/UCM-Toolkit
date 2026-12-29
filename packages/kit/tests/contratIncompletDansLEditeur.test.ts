/** Régression de l'audit ucm-check-et-controle-du-code-012. */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

// @ts-ignore
import { preparerControle } from "../src/lecteurs/controle-du-code.mjs";
// @ts-ignore
import { champsInvalidesDuContrat } from "../src/lecteurs/validation-contrat.mjs";
// @ts-ignore
import { contrat140 } from "./contrats-fabriques.mjs";

const COMPLETE = { complete: true, erreurs: 0 };

function depot(contrat: unknown) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-012-"));
  mkdirSync(join(racine, "src"), { recursive: true });
  writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ components: "src", tokens: "tokens.json", implementation: "{dir}/{id}.tsx" }));
  writeFileSync(join(racine, "tokens.json"), JSON.stringify({ w: { $value: "1px", $type: "dimension" } }));
  writeFileSync(join(racine, "src", "StressTest.contract.json"), JSON.stringify(contrat));
  writeFileSync(join(racine, "src", "StressTest.tsx"), "x");
  return racine;
}

const lecteur = {
  extensions: [".ts", ".tsx"],
  releverUsages: () => ({
    chaines: [],
    declarations: [{ propriete: "height", valeur: "15px", debut: 20, fin: 40, contexte: "style" }],
    variables: [], directives: [], lecture: COMPLETE,
  }),
  fichiersDuComposant: (impl: string) => ({ fichiers: [impl], lecture: COMPLETE }),
};

test("témoin : le contrat complet publie 15px, donc aucun écart", () => {
  const complet = contrat140();
  complet.viewStructures.st1.children[0].structuralSize = { height: "15px" };
  complet.name = "StressTest";
  const racine = depot(complet);
  try {
    const r = preparerControle(join(racine, "src", "StressTest.tsx"), { racine, texte: "", lecteur });
    assert.deepEqual(r.constats.map((c: any) => c.code), []);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});

test("contrat réduit à meta, JSON valide mais refusé par le validateur : aucune valeur jugée, une limite", () => {
  const reduit = { meta: { contractVersion: "14.0", exportedAt: "2026-01-01T00:00:00.000Z", figma: { fileName: "f", nodeId: "1:1" }, coverage: { portable: "complete" } } };
  assert.notDeepEqual(champsInvalidesDuContrat(reduit), []);
  const racine = depot(reduit);
  try {
    const r = preparerControle(join(racine, "src", "StressTest.tsx"), { racine, texte: "", lecteur });
    assert.deepEqual(r.constats.map((c: any) => c.code), [], "aucune valeur ne se juge contre un contrat que le validateur refuse");
    assert.ok(r.limites.length > 0, "une limite doit dire que le contrat est inexploitable");
  } finally { rmSync(racine, { recursive: true, force: true }); }
});
