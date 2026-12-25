import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { init } from "../src/init.mjs";

const sansRemote = () => null;

function rappelDeStage(ci: string): boolean {
  const racine = mkdtempSync(join(tmpdir(), "ucm-j008-"));
  try {
    writeFileSync(join(racine, ".gitlab-ci.yml"), ci);
    const resultat = init(racine, { sansAgents: true, git: sansRemote });
    return resultat.lignes.some((l: { ligne: string }) => l.ligne.startsWith("ajoutez `test` à `stages:`"));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("un stage test entre guillemets doubles, en liste, est reconnu", () => {
  assert.equal(rappelDeStage("stages:\n  - build\n  - \"test\"\n"), false);
});

test("un stage test entre guillemets, en flux, est reconnu", () => {
  assert.equal(rappelDeStage("stages: [build, \"test\"]\n"), false);
});

test("le mot test dans un commentaire ne déclare pas le stage", () => {
  assert.equal(rappelDeStage("stages:\n  - build\n  - deploy # lancer test plus tard\n"), true);
});

test("témoin : un stages sans test reçoit le rappel, un stages avec test non", () => {
  assert.equal(rappelDeStage("stages:\n  - build\n  - deploy\n"), true);
  assert.equal(rappelDeStage("stages:\n  - build\n  - test\n"), false);
});
