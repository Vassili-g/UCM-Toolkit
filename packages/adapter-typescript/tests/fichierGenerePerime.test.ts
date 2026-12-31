import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { genererTypes, rendreGeneration } from "../src/generation.mjs";

test("un contrat qui perd tous ses enums ne laisse pas un fichier dérivé périmé sans le signaler", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-perime-"));
  try {
    mkdirSync(join(racine, "design", "Button"), { recursive: true });
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ components: "design" }), "utf8");
    const cheminContrat = join(racine, "design", "Button", "Button.contract.json");
    writeFileSync(cheminContrat, JSON.stringify({
      name: "Button",
      props: { size: { type: "enum", values: ["sm", "lg"] } },
    }), "utf8");

    genererTypes(racine, { dossierSortie: "generated" });
    const fichier = join(racine, "generated", "Button.ts");
    assert.match(readFileSync(fichier, "utf8"), /ButtonSize = "sm" \| "lg"/, "première génération");

    writeFileSync(cheminContrat, JSON.stringify({ name: "Button", props: { disabled: { type: "boolean" } } }), "utf8");
    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    const texte = rendreGeneration(resultat);

    const supprime = !existsSync(fichier);
    const signale = texte.includes("Button.ts") || resultat.omis.length > 0;
    assert.ok(supprime || signale, `Button.ts reste en place, compte rendu vide : ${JSON.stringify(texte)}`);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un fichier généré précédé d'un BOM reste reconnu comme généré et se réécrit", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-bom-"));
  try {
    mkdirSync(join(racine, "design", "Button"), { recursive: true });
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ components: "design" }), "utf8");
    writeFileSync(join(racine, "design", "Button", "Button.contract.json"), JSON.stringify({
      name: "Button",
      props: { size: { type: "enum", values: ["sm", "lg"] } },
    }), "utf8");
    genererTypes(racine, { dossierSortie: "generated" });
    const fichier = join(racine, "generated", "Button.ts");
    writeFileSync(fichier, `﻿${readFileSync(fichier, "utf8")}`, "utf8");

    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    assert.deepEqual(resultat.omis, [], "un fichier généré avec BOM n'est pas un fichier du développeur");
    assert.ok(!readFileSync(fichier, "utf8").startsWith("\uFEFF"));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
