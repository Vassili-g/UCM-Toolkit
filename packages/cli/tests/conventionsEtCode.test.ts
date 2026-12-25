import assert from "node:assert/strict";
import test from "node:test";

import { lireConventions } from "../src/conventions.mjs";

const AIDES = new Map([
  ["composant", { ancrage: false, ecriture: "Un fichier par composant." }],
  ["contour-ring", { ancrage: false, ecriture: "`outline: <width> solid <color>`" }],
]);

test("un commentaire HTML dans un bloc de code reste dans le texte de la section", () => {
  const { sections } = lireConventions([
    "Stack.",
    "## contour-ring",
    "```html",
    "<!-- slot -->",
    "<div class=\"ring\"></div>",
    "```",
  ].join("\n"), AIDES);
  assert.match(sections.get("contour-ring").texte, /<!-- slot -->/);
});

test("un commentaire HTML dans un bloc de code de la tête reste", () => {
  const { tete } = lireConventions([
    "Gabarit :",
    "```html",
    "<!-- slot -->",
    "```",
  ].join("\n"), AIDES);
  assert.match(tete, /<!-- slot -->/);
});

test("un marqueur ucm:copie écrit dans un bloc de code n'est pas lu comme une copie", () => {
  const { sections } = lireConventions([
    "## contour-ring",
    "```md",
    "<!-- ucm:copie contour-ring 0.1.0 deadbeef -->",
    "```",
  ].join("\n"), AIDES);
  assert.equal(sections.get("contour-ring").copie, null);
});
