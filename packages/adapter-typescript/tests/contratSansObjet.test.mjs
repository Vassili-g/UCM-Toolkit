/** Un contrat dont le JSON n'est pas un objet garde son fichier généré et se signale. */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { genererTypes, rendreGeneration } from '../src/generation.mjs';

test("un contrat devenu le littéral JSON null est signalé et garde le fichier généré précédent", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-juge-018-"));
  try {
    mkdirSync(join(racine, "components"));
    const cheminContrat = join(racine, "components", "Button.contract.json");
    writeFileSync(cheminContrat, JSON.stringify({
      name: "Button",
      props: { size: { type: "enum", values: ["old"] } },
    }), "utf8");
    genererTypes(racine, { dossierSortie: "generated" });
    const fichier = join(racine, "generated", "Button.ts");
    assert.match(readFileSync(fichier, "utf8"), /ButtonSize = "old"/, "première génération");

    writeFileSync(cheminContrat, "null", "utf8");
    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    const texte = rendreGeneration(resultat);

    assert.ok(existsSync(fichier), `Button.ts a été supprimé : ${JSON.stringify(texte)}`);
    assert.deepEqual(resultat.supprimes, []);
    assert.equal(resultat.omis.length, 1, "le contrat null est signalé comme omis");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
