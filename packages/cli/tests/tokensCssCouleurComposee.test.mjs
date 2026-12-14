/** Feuille des tokens : une couleur composée (alias et opacité) garde sa référence et suit le mode de sa cible. */
import assert from "node:assert/strict";
import test from "node:test";

import { axesDeTokens, contextesDesAxes } from "@ucm-kit/core/lecteurs";

import { attributsDesAxes, feuilleDesTokens } from "../src/tokens-css.mjs";

const rouge = (alpha = 1) => ({ colorSpace: "srgb", components: [1, 0, 0], alpha });
const MODES_MARQUE = { a: rouge(), b: { colorSpace: "srgb", components: [0, 0, 1], alpha: 1 } };

/** Un document où `teinte` (axe theme) est une couleur composée vers `primaire` (axe marque). */
function document({ version = 4, entree = { reference: "{marque.primaire}", opacity: 0.1 }, mode = "light", extra = {} } = {}) {
  return {
    $extensions: {
      ...(version === null ? {} : { "com.ucm.formatVersion": version }),
      "com.ucm.axes": {
        marque: { modes: ["a", "b"], default: "a" },
        theme: { modes: ["light", "dark"], default: "light" },
      },
    },
    marque: {
      primaire: { $type: "color", $value: rouge(), $extensions: { "com.ucm.axis": "marque", "com.ucm.modes": MODES_MARQUE } },
    },
    opacites: {
      voile: { $type: "number", $value: 50, $extensions: { "com.ucm.axis": "theme", "com.ucm.modes": { light: 50, dark: 80 } } },
    },
    theme: {
      teinte: {
        $type: "color",
        $value: rouge(0.1),
        $extensions: {
          "com.ucm.axis": "theme",
          "com.ucm.modes": { light: rouge(0.1), dark: rouge(0.1) },
          "com.ucm.aliasOpacity": { [mode]: entree },
          ...extra,
        },
      },
    },
  };
}

function feuille(doc, { sansModes = false } = {}) {
  const { axes } = sansModes ? { axes: [] } : axesDeTokens(doc);
  const { attributs } = attributsDesAxes(contextesDesAxes(doc, axes));
  return feuilleDesTokens(doc, { axes, attributs });
}

const MIX = "color-mix(in srgb, var(--marque-primaire) 10%, transparent)";
const lignes = (css, nom) => css.split("\n").filter((ligne) => ligne.includes(`${nom}:`)).map((ligne) => ligne.trim());

test("une couleur composée garde sa référence : color-mix du mode de la cible, dans chaque mode du thème", () => {
  const doc = document();
  doc.theme.teinte.$extensions["com.ucm.aliasOpacity"].dark = { reference: "{marque.primaire}", opacity: 0.1 };
  const { css, refus } = feuille(doc);
  assert.deepEqual(refus, []);
  assert.deepEqual([...new Set(lignes(css, "--theme-teinte"))], [`--theme-teinte: ${MIX};`]);
  assert.ok(!css.includes("--theme-teinte: color(srgb"));
});

test("la teinte reste dans le cône de la marque : un croisement la redéclare pour chaque thème", () => {
  const doc = document();
  doc.theme.teinte.$extensions["com.ucm.aliasOpacity"].dark = { reference: "{marque.primaire}", opacity: 0.1 };
  const { css } = feuille(doc);
  assert.match(css, /@scope \(\[data-theme="light"\]\) \{\s+:where\(:scope, :scope \*\):is\(\[data-marque="a"\], \[data-marque="b"\]\) \{\s+--theme-teinte: color-mix/);
});

test("une opacité liée s'écrit calc(var() * 100%) en version 3 et 4, calc(var() * 1%) en version 1, 2 et sans version", () => {
  const entree = { reference: "{marque.primaire}", opacity: 0.5, opacityReference: "{opacites.voile}" };
  for (const [version, echelle] of [[4, "100%"], [3, "100%"], [2, "1%"], [1, "1%"], [null, "1%"]]) {
    const { css, refus } = feuille(document({ version, entree }));
    assert.deepEqual(refus, [], `version ${version}`);
    assert.ok(
      lignes(css, "--theme-teinte").includes(`--theme-teinte: color-mix(in srgb, var(--marque-primaire) calc(var(--opacites-voile) * ${echelle}), transparent);`),
      `version ${version}`,
    );
  }
});

test("sans modes, $value lit l'entrée du mode par défaut de l'axe de la feuille", () => {
  const doc = document({ mode: "light" });
  const { css } = feuille(doc, { sansModes: true });
  assert.deepEqual(lignes(css, "--theme-teinte"), [`--theme-teinte: ${MIX};`]);
  const autre = document({ mode: "dark" });
  assert.match(feuille(autre, { sansModes: true }).css, /--theme-teinte: color\(srgb 1 0 0 \/ 0\.1\);/);
});

test("une feuille sans axe lit sa seule entrée", () => {
  const doc = document();
  delete doc.theme.teinte.$extensions["com.ucm.axis"];
  delete doc.theme.teinte.$extensions["com.ucm.modes"];
  doc.$extensions["com.ucm.axes"].theme = undefined;
  delete doc.$extensions["com.ucm.axes"].theme;
  delete doc.opacites.voile.$extensions["com.ucm.axis"];
  delete doc.opacites.voile.$extensions["com.ucm.modes"];
  assert.deepEqual([...new Set(lignes(feuille(doc).css, "--theme-teinte"))], [`--theme-teinte: ${MIX};`]);
});

test("le littéral reste quand la référence ne se déclare pas ou manque", () => {
  const litteral = /--theme-teinte: color\(srgb 1 0 0 \/ 0\.1\);/;
  const cas = {
    "couleur brute, sans reference": { opacity: 0.1, opacityReference: "{opacites.voile}" },
    "reference nulle": { reference: null, opacity: 0.1 },
    "cible absente du fichier": { reference: "{marque.absente}", opacity: 0.1 },
    "cible d'un autre type": { reference: "{opacites.voile}", opacity: 0.1 },
    "opacité liée à une feuille absente": { reference: "{marque.primaire}", opacity: 0.1, opacityReference: "{opacites.absente}" },
    "opacité liée nulle": { reference: "{marque.primaire}", opacity: null, opacityReference: null },
    "opacité nulle sans lien": { reference: "{marque.primaire}", opacity: null },
  };
  for (const [nom, entree] of Object.entries(cas)) {
    const { css, refus } = feuille(document({ entree }));
    assert.deepEqual(refus, [], nom);
    assert.match(css, litteral, nom);
    assert.ok(!css.includes("color-mix"), nom);
  }
});

test("sans extension, le littéral reste", () => {
  const doc = document();
  delete doc.theme.teinte.$extensions["com.ucm.aliasOpacity"];
  const { css } = feuille(doc);
  assert.match(css, /--theme-teinte: color\(srgb 1 0 0 \/ 0\.1\);/);
  assert.ok(!css.includes("color-mix"));
});

test("un mode sans entrée garde son littéral, un autre mode suit la cible", () => {
  const { css } = feuille(document({ mode: "light" }));
  assert.match(css, /\[data-theme="light"\] \{[^}]*--theme-teinte: color-mix\(in srgb, var\(--marque-primaire\) 10%, transparent\);/);
  assert.match(css, /\[data-theme="dark"\] \{[^}]*--theme-teinte: color\(srgb 1 0 0 \/ 0\.1\);/);
});

test("une surcharge d'extension qui est une couleur composée garde sa couleur finale", () => {
  const doc = document();
  doc.$extensions["com.ucm.axes"].theme.extensions = { sous: { parent: "base" } };
  doc.theme.teinte.$extensions["com.ucm.extensions"] = { sous: { light: rouge(0.3) } };
  const { css, refus } = feuille(doc);
  assert.deepEqual(refus, []);
  assert.ok(css.includes("--ucm-x-sous--theme-teinte: color(srgb 1 0 0 / 0.3);"));
  assert.ok(css.includes(`--ucm-x-base--theme-teinte: ${MIX};`));
});
