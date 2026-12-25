import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { init, rendreInit } from "../src/init.mjs";
import { RAPPORT_CI } from "../src/fichiers-du-consommateur.mjs";

test("un rappel restant ne se lit pas sous « Rien à faire »", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-j005-"));
  try {
    const git = () => null;
    init(racine, { git });
    // Repository sans package.json : le .gitignore existe sans ci-report.md.
    writeFileSync(join(racine, ".gitignore"), "node_modules/\n", "utf8");
    const second = init(racine, { git });
    assert.deepEqual(second.ecrits, []);
    assert.equal(second.rappels.length, 1);
    assert.equal(second.rappels[0].chemin, ".gitignore");
    assert.deepEqual(second.lignes, []);
    const texte = rendreInit(second);
    assert.ok(texte.includes(RAPPORT_CI), texte);
    assert.doesNotMatch(texte, /Rien à faire/, texte);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
