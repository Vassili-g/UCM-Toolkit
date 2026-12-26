/** Le rapport qui porte les références invalides garde le marqueur et la borne d’un commentaire. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-ignore module JavaScript sans types
import { check } from "../src/check.mjs";
import { stylesDeVersion4 } from "./styles-tokens.mjs";
import { MARQUEUR_RAPPORT } from "@ucm-kit/core/lecteurs";

const LIMITE_COMMENTAIRE_GITHUB = 65_536;

function rapportPour(nombreDAlias: number) {
  const alias: Record<string, unknown> = {};
  for (let i = 0; i < nombreDAlias; i += 1) alias[`jeton-numero-${i}`] = { $type: "color", $value: `{supprime.encre-${i}}` };
  const tokens = { ...stylesDeVersion4(), couleurs: { texte: { principal: { $type: "color", $value: "#111111" } } }, alias };
  const racine = mkdtempSync(join(tmpdir(), "ucm-rapport-"));
  try {
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(tokens));
    mkdirSync(join(racine, "components"), { recursive: true });
    const code = check(["--report", "rapport.md"], { racine, ecrire: () => {}, avertir: () => {}, alerter: () => {} });
    return { code, rapport: readFileSync(join(racine, "rapport.md"), "utf8") };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("une seule référence invalide : le rapport commence par le marqueur", () => {
  const { code, rapport } = rapportPour(1);
  assert.equal(code, 1);
  assert.ok(rapport.startsWith(MARQUEUR_RAPPORT), `début du rapport : ${JSON.stringify(rapport.slice(0, 60))}`);
});

test("1500 références invalides : le fichier publié tient dans un commentaire GitHub", () => {
  const { code, rapport } = rapportPour(1500);
  assert.equal(code, 1);
  assert.ok(rapport.length <= LIMITE_COMMENTAIRE_GITHUB, `longueur du rapport : ${rapport.length}`);
  assert.ok(rapport.startsWith(MARQUEUR_RAPPORT), `début du rapport : ${JSON.stringify(rapport.slice(0, 60))}`);
});
