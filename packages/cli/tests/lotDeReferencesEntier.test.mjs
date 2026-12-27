/**
 * `ucm tokens references a.ts composants z.ts` où `composants`
 * est un dossier ne doit pas laisser le lot à moitié réécrit.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { executer } from "../src/ucm.mjs";

const TOKENS = {
  $extensions: { "com.ucm.formatVersion": 2 },
  a: { b: { $type: "number", $value: 1 } },
};

test("un dossier dans le lot ne laisse pas les fichiers à moitié réécrits", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-017-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), "{}");
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(TOKENS));
    writeFileSync(join(racine, "a.ts"), "const s = \"{a.b}\";\n");
    writeFileSync(join(racine, "z.ts"), "const s = \"{a.b}\";\n");
    mkdirSync(join(racine, "composants"));
    const log = [];
    const erreurs = [];
    let code;
    let exception;
    try {
      code = executer(["tokens", "references", "a.ts", "composants", "z.ts"], {
        racine,
        ecrire: (t) => log.push(t),
        alerter: (t) => erreurs.push(t),
      });
    } catch (e) {
      exception = e;
    }
    const a = readFileSync(join(racine, "a.ts"), "utf8");
    const z = readFileSync(join(racine, "z.ts"), "utf8");
    const aReecrit = a.includes("var(--a-b)");
    const zReecrit = z.includes("var(--a-b)");
    assert.equal(
      aReecrit,
      zReecrit,
      `lot à moitié réécrit : a.ts=${JSON.stringify(a)} z.ts=${JSON.stringify(z)} code=${code} exception=${String(exception)} log=${JSON.stringify(log)} erreurs=${JSON.stringify(erreurs)}`,
    );
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
