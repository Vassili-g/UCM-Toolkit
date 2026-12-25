/** `ucm check` refuse un contrat dont le texte répète une clé. */
import assert from "node:assert/strict";
import test from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { controlerRepository } from "../src/lecteurs/controle-repository.mjs";
import { champsInvalidesDuContrat, clesRepeteesDuTexte } from "../src/lecteurs/validation-contrat.mjs";
import { contratDeBase15 } from "./banc/contrats-15.mjs";

const CONFIGURATION = { components: "src", tokens: "src/tokens/tokens.json", implementation: "{dir}/{id}.tsx" };

function bilanDuTexte(texte) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-jugement-002-"));
  try {
    mkdirSync(join(racine, "src", "tokens"), { recursive: true });
    writeFileSync(join(racine, CONFIGURATION.tokens), "{}");
    const dossier = join(racine, "src", "components", "Aurore");
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, "Aurore.contract.json"), texte);
    return controlerRepository(racine, { configuration: CONFIGURATION }).bilans[0];
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("témoin : le contrat de base 15.0 passe la validation de forme de ucm check", () => {
  assert.deepEqual(champsInvalidesDuContrat(contratDeBase15()), []);
  assert.deepEqual(bilanDuTexte(JSON.stringify(contratDeBase15())).champsAbsents, []);
});

test("une clé JSON répétée (point 13) est refusée par ucm check", () => {
  const avant = JSON.stringify(contratDeBase15());
  // Le premier membre est écrasé par le second, identique à la base : l'objet décodé
  // est exactement le contrat conforme, seul le texte porte le doublon.
  const texte = avant.replace('"name":".Volet"', '"name":".Ecrase","name":".Volet"');
  assert.notEqual(texte, avant);
  assert.deepEqual(JSON.parse(texte), JSON.parse(avant));
  const repetees = clesRepeteesDuTexte(texte);
  assert.ok(repetees.length > 0, "le lecteur du texte voit bien le doublon");
  const bilan = bilanDuTexte(texte);
  assert.ok(
    bilan.champsAbsents.length > 0,
    `champsAbsents rendus : ${JSON.stringify(bilan.champsAbsents)} ; clés répétées : ${JSON.stringify(repetees)}`,
  );
});
