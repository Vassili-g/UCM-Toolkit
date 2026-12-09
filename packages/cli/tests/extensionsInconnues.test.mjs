/**
 * `ucm tokens css` ignore une clé `com.ucm.*` qu'il ne connaît pas : un `tokens.json` qui porte `com.ucm.selection`, `com.ucm.id` sur
 * chaque feuille et une clé inconnue, à la racine et sur chaque feuille, donne la même feuille, le même compte rendu et les mêmes
 * refus que le fichier sans ces clés.
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { tokensCss } from "../src/tokens-css.mjs";

const SELECTION = {
  collections: [
    { prefixe: "primitives", ids: ["a"], exportee: true },
    { prefixe: "theme", ids: ["b"], exportee: true },
  ],
  libraries: [],
};

const nombre = (valeur) => ({ $type: "number", $value: valeur });

/** Un axe de deux modes, un alias résolu, et selon `casse` un alias vers une cible absente du fichier. */
function sansLesCles(casse) {
  return {
    $extensions: { "com.ucm.formatVersion": 2, "com.ucm.axes": { theme: { modes: ["light", "dark"], default: "light" } } },
    primitives: { espace: { petit: nombre(4), grand: nombre(8) } },
    theme: {
      densite: {
        $type: "number",
        $value: "{primitives.espace.petit}",
        $extensions: {
          "com.ucm.axis": "theme",
          "com.ucm.modes": { light: "{primitives.espace.petit}", dark: casse ? "{primitives.espace.absent}" : "{primitives.espace.grand}" },
        },
      },
    },
  };
}

function avecLesCles(tokens) {
  const copie = structuredClone(tokens);
  copie.$extensions["com.ucm.selection"] = SELECTION;
  copie.$extensions["com.ucm.inconnue"] = { n: 1 };
  const visiter = (noeud) => {
    for (const [cle, valeur] of Object.entries(noeud)) {
      if (cle.startsWith("$") || valeur === null || typeof valeur !== "object") continue;
      if ("$value" in valeur) valeur.$extensions = { ...valeur.$extensions, "com.ucm.id": `key-${cle}`, "com.ucm.inconnue": ["x"] };
      else visiter(valeur);
    }
  };
  visiter(copie);
  return copie;
}

function lancer(tokens) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-extensions-inconnues-"));
  try {
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(tokens));
    const log = [];
    const erreurs = [];
    const code = tokensCss(["css", "--out", "generated/tokens.css"], { racine, ecrire: (t) => log.push(t), alerter: (t) => erreurs.push(t) });
    const chemin = join(racine, "generated", "tokens.css");
    return { code, log: log.join("\n"), erreur: erreurs.join("\n"), css: existsSync(chemin) ? readFileSync(chemin, "utf8") : null };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("tokens css : la feuille et le compte rendu ne changent pas", () => {
  const sans = lancer(sansLesCles(false));
  const avec = lancer(avecLesCles(sansLesCles(false)));
  assert.equal(sans.code, 0);
  assert.ok(sans.css.includes("--theme-densite: var(--primitives-espace-grand);"));
  assert.deepEqual(avec, sans);
});

test("tokens css : le refus d'une cible absente ne change pas", () => {
  const sans = lancer(sansLesCles(true));
  const avec = lancer(avecLesCles(sansLesCles(true)));
  assert.notEqual(sans.code, 0);
  assert.match(sans.erreur, /absente du fichier de tokens/);
  assert.deepEqual(avec, sans);
});
