/**
 * La valeur écrite dans un fichier de sortie (P52, lot 3.2) : couleur en
 * hexadécimal minuscule, autres types recopiés, refus d'une couleur que
 * l'hexadécimal n'écrit pas sans perte.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { hexaDeFigma } from "@ucm-kit/core/emplois";
import { valeurDuToken } from "@ucm-kit/core/format";
import { valeurDeSortie } from "../src/lecteurs/valeurs-de-sortie.mjs";

const srgb = (components, alpha = 1) => ({ colorSpace: "srgb", components, alpha });
const chemin = "color.fond.page";

test("une couleur opaque sort en six chiffres minuscules", () => {
  assert.deepEqual(valeurDeSortie("color", srgb([0.9333, 0.949, 0.9647]), chemin), { valeur: "#eef2f6" });
});

test("une couleur à alpha 0,2 sort en huit chiffres", () => {
  assert.deepEqual(valeurDeSortie("color", srgb([0, 0, 0], 0.2), chemin), { valeur: "#00000033" });
});

test("l'alpha s'arrondit à l'octet", () => {
  assert.deepEqual(valeurDeSortie("color", srgb([1, 1, 1], 0.7), chemin), { valeur: "#ffffffb3" });
  assert.deepEqual(valeurDeSortie("color", srgb([1, 1, 1], 0.9999), chemin), { valeur: "#ffffff" });
});

test("la couleur égale hexaDeFigma en minuscules", () => {
  const [r, g, b] = [0.12, 0.5, 0.83];
  assert.equal(valeurDeSortie("color", srgb([r, g, b], 0.4), chemin).valeur, hexaDeFigma({ r, g, b, a: 0.4 }, { alpha: true }).toLowerCase());
});

test("une couleur display-p3 est refusée avec son chemin", () => {
  const sortie = valeurDeSortie("color", { colorSpace: "display-p3", components: [1, 0, 0], alpha: 1 }, chemin);
  assert.equal(sortie.refus.raison, "espace-de-couleur");
  assert.equal(sortie.refus.chemin, chemin);
  assert.ok(sortie.refus.detail.includes("display-p3"));
});

test("une composante absente ou hors de 0 à 1 est refusée en nommant le défaut", () => {
  for (const valeur of [srgb([0, 0]), srgb([0, 0, 1.2]), srgb([0, -0.1, 0]), srgb([0, 0, 0], 2), { colorSpace: "srgb", alpha: 1 }, "rouge", null]) {
    const sortie = valeurDeSortie("color", valeur, chemin);
    assert.equal(sortie.refus?.raison, "espace-de-couleur", JSON.stringify(valeur));
    assert.ok(sortie.refus.detail.length > 0);
  }
});

test("une couleur sans alpha ou à quatre composantes est refusée, comme `valeurDuToken` la refuse", () => {
  for (const valeur of [{ colorSpace: "srgb", components: [1, 0, 0] }, { colorSpace: "srgb", components: [1, 0, 0, 1], alpha: 1 }]) {
    assert.ok("refus" in valeurDuToken("color", valeur));
    assert.equal(valeurDeSortie("color", valeur, chemin).refus?.raison, "espace-de-couleur");
  }
});

test("dimension, durée, courbe et valeurs simples sortent telles quelles", () => {
  assert.deepEqual(valeurDeSortie("dimension", { value: 8, unit: "px" }, chemin), { valeur: { value: 8, unit: "px" } });
  assert.deepEqual(valeurDeSortie("duration", { value: 0.2, unit: "s" }, chemin), { valeur: { value: 0.2, unit: "s" } });
  assert.deepEqual(valeurDeSortie("cubicBezier", [0, 0, 0.58, 1], chemin), { valeur: [0, 0, 0.58, 1] });
  assert.deepEqual(valeurDeSortie("number", 600, chemin), { valeur: 600 });
  assert.deepEqual(valeurDeSortie("fontFamily", "Famille", chemin), { valeur: "Famille" });
  assert.deepEqual(valeurDeSortie("string", "x", chemin), { valeur: "x" });
  assert.deepEqual(valeurDeSortie("boolean", true, chemin), { valeur: true });
});

test("une typographie garde chaque champ", () => {
  const typo = { fontFamily: "Famille", fontSize: { value: 18, unit: "px" }, fontWeight: 600, lineHeight: 1.5, letterSpacing: { value: 0, unit: "px" } };
  assert.deepEqual(valeurDeSortie("typography", typo, chemin), { valeur: typo });
});

const px = (value) => ({ value, unit: "px" });
const couche = (color, inset = false) => ({ color, offsetX: px(0), offsetY: px(2), blur: px(4), spread: px(0), inset });

test("une ombre à deux couches écrit chaque couleur en hexadécimal", () => {
  const sortie = valeurDeSortie("shadow", [couche(srgb([0, 0, 0], 0.2)), couche(srgb([1, 0, 0]), true)], chemin);
  assert.deepEqual(sortie, { valeur: [couche("#00000033"), couche("#ff0000", true)] });
});

test("un objet d'ombre seul devient un tableau d'une couche", () => {
  assert.deepEqual(valeurDeSortie("shadow", couche(srgb([0, 0, 0], 0.2)), chemin), { valeur: [couche("#00000033")] });
});

test("une couche d'ombre display-p3 refuse la sortie", () => {
  const p3 = { colorSpace: "display-p3", components: [1, 0, 0], alpha: 1 };
  assert.equal(valeurDeSortie("shadow", [couche(p3)], chemin).refus.raison, "espace-de-couleur");
});

test("un dégradé à deux arrêts écrit chaque couleur en hexadécimal", () => {
  const sortie = valeurDeSortie("gradient", [{ color: srgb([0.6941, 0.3176, 0.3216]), position: 0 }, { color: srgb([0, 0, 0], 0.5), position: 1 }], chemin);
  assert.deepEqual(sortie, { valeur: [{ color: "#b15152", position: 0 }, { color: "#00000080", position: 1 }] });
});

test("un type inconnu garde sa valeur JSON", () => {
  assert.deepEqual(valeurDeSortie("inconnu", { a: [1, "b"] }, chemin), { valeur: { a: [1, "b"] } });
});

test("la sortie ne partage aucun objet avec l'entrée, qui reste intacte", () => {
  const dim = { value: 8, unit: "px" };
  const courbe = [0, 0, 1, 1];
  const ombre = [couche(srgb([0, 0, 0], 0.2))];
  const copieOmbre = structuredClone(ombre);
  const inconnu = { a: { b: 1 } };
  assert.notEqual(valeurDeSortie("dimension", dim, chemin).valeur, dim);
  assert.notEqual(valeurDeSortie("cubicBezier", courbe, chemin).valeur, courbe);
  const sortieOmbre = valeurDeSortie("shadow", ombre, chemin).valeur;
  assert.notEqual(sortieOmbre[0].offsetX, ombre[0].offsetX);
  assert.notEqual(valeurDeSortie("inconnu", inconnu, chemin).valeur.a, inconnu.a);
  assert.deepEqual(ombre, copieOmbre);
  assert.deepEqual(dim, { value: 8, unit: "px" });
});

test("chaque refus de couleur est une phrase entière qui nomme le token (lot 4.7)", () => {
  const phrase = (valeur) => valeurDeSortie("color", valeur, chemin).refus.detail;
  assert.equal(phrase("rouge"), `La couleur de « ${chemin} » est illisible.`);
  assert.equal(phrase({ colorSpace: "display-p3", components: [1, 0, 0], alpha: 1 }), `La couleur de « ${chemin} » utilise l'espace « display-p3 » au lieu de sRGB.`);
  assert.equal(phrase(srgb([0, 0])), `La couleur de « ${chemin} » est incomplète.`);
  assert.equal(phrase(srgb([0, 0, 1.2])), `La couleur de « ${chemin} » a une composante hors de 0 à 1.`);
  assert.equal(phrase(srgb([0, 0, 0], 2)), `L'opacité de la couleur de « ${chemin} » est hors de 0 à 100 %.`);
});

test("la sortie se calcule sans structuredClone, que le sandbox de Figma n'a pas", () => {
  const original = globalThis.structuredClone;
  // @ts-ignore le sandbox de Figma n'expose pas structuredClone.
  delete globalThis.structuredClone;
  try {
    const ombre = [{ color: srgb([0, 0, 0], 0.2), offsetX: { value: 0, unit: "px" }, inset: false }];
    assert.deepEqual(valeurDeSortie("shadow", ombre, "ombre.douce"), { valeur: [{ color: "#00000033", offsetX: { value: 0, unit: "px" }, inset: false }] });
    const texte = { fontFamily: "Famille", fontSize: { value: 18, unit: "px" } };
    const sortie = valeurDeSortie("typography", texte, "texte.titre");
    assert.deepEqual(sortie, { valeur: texte });
    assert.notEqual(/** @type {{ valeur: unknown }} */ (sortie).valeur, texte, "la valeur est une copie");
  } finally {
    globalThis.structuredClone = original;
  }
});
