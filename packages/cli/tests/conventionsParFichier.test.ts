/** Les conventions d’un sous-dossier ne dispensent pas les autres fichiers du lot. */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
// @ts-ignore module JavaScript sans types
import { tokensReferences } from "../src/tokens-references.mjs";

function lancer(arguments_: string[]) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-conventions-"));
  try {
    const fichiers: Record<string, string> = {
      "ucm.config.json": "{}",
      "tokens.json": JSON.stringify({ $extensions: { "com.ucm.formatVersion": 2 }, a: { b: { $type: "number", $value: 1 } } }),
      "normal.ts": "const taille = \"{a.b}\";\n",
      "special/a.ts": "const taille = \"{a.b}\";\n",
      "special/.ucm/conventions.md": "## resolution-token\nFonction maison.\n",
    };
    for (const [chemin, contenu] of Object.entries(fichiers)) {
      mkdirSync(dirname(join(racine, chemin)), { recursive: true });
      writeFileSync(join(racine, chemin), contenu);
    }
    const messages: string[] = [];
    const code = tokensReferences(arguments_, { racine, ecrire: (m: string) => messages.push(m), alerter: (m: string) => messages.push(m) });
    return { code, messages: messages.join(" | ") };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("témoin : --verifier normal.ts seul sort en 1", () => {
  const { code, messages } = lancer(["--verifier", "normal.ts"]);
  assert.equal(code, 1, messages);
});

test("--verifier normal.ts special/a.ts signale encore normal.ts et sort en 1", () => {
  const { code, messages } = lancer(["--verifier", "normal.ts", "special/a.ts"]);
  assert.equal(code, 1, messages);
  assert.match(messages, /normal\.ts:1 : \{a\.b\} reste à remplacer/);
});
