import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { execFileSync } from "node:child_process";

import { init, lireArgumentsInit } from "../src/init.mjs";

const sansRemote = () => null;

/**
 * Lance init sur un repository git dont ucm.config.json existe déjà, sans .gitattributes,
 * et rend l'attribut eol que git applique au fichier de tokens que la configuration déclare.
 */
function eolDuVraiFichier(tokens: string, arguments_: string[]) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-j009-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: racine });
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ components: "components", tokens }));
    const { chemins } = lireArgumentsInit(arguments_);
    const resultat = init(racine, { sansAgents: true, git: sansRemote, chemins });
    assert.ok(resultat.conserves.includes("ucm.config.json"));
    assert.ok(resultat.ecrits.includes(".gitattributes"));
    const sortie = execFileSync("git", ["check-attr", "eol", "--", tokens], { cwd: racine, encoding: "utf8" }).trim();
    return { sortie, gitattributes: readFileSync(join(racine, ".gitattributes"), "utf8") };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("sans option, le .gitattributes écrit protège le fichier de tokens de la configuration conservée", () => {
  const { sortie, gitattributes } = eolDuVraiFichier("design/jetons.json", []);
  assert.equal(sortie, "design/jetons.json: eol: lf", gitattributes);
});

test("avec --tokens ignoré, le .gitattributes écrit protège quand même le fichier de la configuration conservée", () => {
  const { sortie, gitattributes } = eolDuVraiFichier("design/tokens.json", ["--tokens", "autre"]);
  assert.equal(sortie, "design/tokens.json: eol: lf", gitattributes);
});

test("témoin : sans option et un fichier nommé tokens.json, le motif par défaut sans barre le couvre déjà", () => {
  const { sortie } = eolDuVraiFichier("design/tokens.json", []);
  assert.equal(sortie, "design/tokens.json: eol: lf");
});
