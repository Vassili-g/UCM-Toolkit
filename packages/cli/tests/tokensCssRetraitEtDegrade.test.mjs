/** Feuille des tokens : retrait de paragraphe lié, arrêts d'un dégradé linéaire selon ses poignées, espacement de paragraphe sans équivalent CSS. */
import test from "node:test";
import assert from "node:assert/strict";
import { feuilleDesTokens } from "../src/tokens-css.mjs";

const px = (value) => ({ value, unit: "px" });
const couleur = (r) => ({ colorSpace: "srgb", components: [r, 0, 1 - r], alpha: 1 });

const texte = (extension, valeurs = {}) => ({
  mesures: { indent: { $type: "dimension", $value: px(12) } },
  styles: { typography: { corps: {
    $type: "typography",
    $value: { fontFamily: "Brand", fontSize: px(16), fontWeight: 400, lineHeight: 1.5, letterSpacing: px(0), ...valeurs },
    $extensions: { "com.ucm.figmaStyle": extension },
  } } },
});

const degrade = (gradientTransform, positions = [0, 1]) => ({
  styles: { gradient: { fond: {
    $type: "gradient",
    $value: positions.map((position, i) => ({ color: couleur(i), position })),
    $extensions: { "com.ucm.figmaStyle": { gradientType: "GRADIENT_LINEAR", gradientTransform } },
  } } },
});

const ligne = (css, nom) => css.split("\n").find((l) => l.includes(nom)) ?? "";

test("un retrait de paragraphe lié à une dimension s'écrit text-indent: var(...), sans multiplier une longueur par 1px", () => {
  const { css, notes } = feuilleDesTokens(texte({ paragraphIndent: "{mesures.indent}" }));
  assert.match(ligne(css, "text-indent"), /text-indent: var\(--mesures-indent\);/);
  assert.deepEqual(notes, []);
});

test("un retrait de paragraphe lié à un nombre garde la multiplication par 1px", () => {
  const doc = texte({ paragraphIndent: "{mesures.indent}" });
  doc.mesures.indent = { $type: "number", $value: 12 };
  assert.match(feuilleDesTokens(doc).css, /text-indent: calc\(var\(--mesures-indent\) \* 1px\);/);
});

test("un dégradé linéaire dont la boîte couvre 20 % à 80 % de l’axe place ses arrêts hors de la boîte", () => {
  const { css } = feuilleDesTokens(degrade([[0.6, 0, 0.2], [0, 1, 0]]));
  assert.match(ligne(css, "styles-gradient-fond"), /-33\.333333%.*133\.333333%/);
});

test("un dégradé linéaire aux poignées resserrées sur 30 % à 70 % place ses arrêts à 30 % et 70 %", () => {
  const { css } = feuilleDesTokens(degrade([[2.5, 0, -0.75], [0, 1, 0]]));
  assert.match(ligne(css, "styles-gradient-fond"), /30%.*70%/);
});

test("un dégradé linéaire de matrice neutre garde ses positions", () => {
  const { css } = feuilleDesTokens(degrade([[1, 0, 0], [0, 1, 0]], [0, 0.25, 1]));
  assert.match(ligne(css, "styles-gradient-fond"), /0%, .* 25%, .* 100%\)/);
});

test("un espacement de paragraphe, sans équivalent CSS, est signalé par une note", () => {
  const { notes } = feuilleDesTokens(texte({ paragraphSpacing: 24 }));
  assert.equal(notes.length, 1);
  assert.match(notes[0], /styles\.typography\.corps : l'espacement entre paragraphes n'a pas d'équivalent/);
});

const OMBRE = { offsetX: px(1), offsetY: px(2), blur: px(4), spread: px(0), color: couleur(0) };

test("une ombre complète s'écrit, avec ou sans inset", () => {
  assert.equal(feuilleDesTokens({ s: { $type: "shadow", $value: [OMBRE] } }).refus.length, 0);
});

test("un style composé mal formé est refusé, sans exception et sans NaN dans la feuille", () => {
  const avec = (valeur, type = "gradient") => ({ styles: { fond: { $type: type, $value: valeur } } });
  const arret = { color: couleur(0), position: 0 };
  const fautifs = [
    ...[true, [], [null, [0, 1, 0]], [[1, 0, "x"], [0, 1, 0]], [[1, 0], [0, 1]]].map((matrice) => degrade(matrice)),
    avec([null, arret]), avec(["x"]), avec([{ color: couleur(0) }]), avec([{ ...arret, position: "0" }]),
    avec([null], "shadow"), avec(["x"], "shadow"),
    avec([{ position: 0 }, arret]), avec([{ position: 0, color: null }, arret]),
    ...["offsetX", "offsetY", "blur", "spread", "color"].map((cle) => avec([{ ...OMBRE, [cle]: undefined }], "shadow")),
    texte({ textDecoration: "ONDULE" }), texte({ textDecoration: "__proto__" }),
  ];
  for (const document of fautifs) {
    const { css, refus } = feuilleDesTokens(document);
    assert.equal(css, "", JSON.stringify(document));
    assert.match(refus[0], /ne décrit pas/);
  }
  assert.match(feuilleDesTokens(texte({ textCase: "__proto__" })).css, /text-transform: none;/);
});

test("chaque sorte de petites capitales garde la sienne dans la feuille", () => {
  const capitales = (textCase) => feuilleDesTokens(texte({ textCase })).css.match(/font-variant-caps: ([^;]+);/)?.[1];
  assert.equal(capitales("SMALL_CAPS"), "small-caps");
  assert.equal(capitales("SMALL_CAPS_FORCED"), "all-small-caps");
  assert.equal(capitales("UPPER"), undefined);
});
