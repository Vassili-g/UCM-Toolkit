/** P40 (garantie 8, vérification T1), lecteur d'ucm check : une paire de deux palettes garde le seuil WCAG, jaune sur jaune garde la garantie. */
import assert from "node:assert/strict";
import test from "node:test";
import { contraste } from "@ucm-kit/core/emplois";
import { constatsDesContrastes } from "../src/lecteurs/diagnostic-contrastes.mjs";

const srgb = (hexa) => ({ colorSpace: "srgb", components: [1, 3, 5].map((d) => Number.parseInt(hexa.slice(d, d + 2), 16) / 255), alpha: 1 });
const gris = (o) => ({ $type: "color", $value: srgb(`#${o.toString(16).padStart(2, "0").repeat(3)}`) });
const alias = (c) => ({ $type: "color", $value: `{${c}}` });
function octetAuRapport(fond, cible) { for (let o = fond; o >= 0; o--) if (contraste([o, o, o], [fond, fond, fond]) >= cible) return o; throw new Error("x"); }
const contrat = {
  meta: { contractVersion: "14.0" }, rendering: { roles: {}, keyRoles: {} }, stateModel: { axis: "state", states: {}, precedence: [] },
  variantViews: { vue: { structure: "arbre", paintPlacements: "peintures" } }, viewStructures: { arbre: { children: [] } },
  viewPaintPlacements: { peintures: { fills: { background: [[]], foreground: [["label"]] }, strokes: {} } },
  variants: [{ values: { state: "default" }, view: "vue", tokens: { background: "{composants.pastille.fond}", foreground: "{composants.pastille.texte}" } }],
};
function tokens(palDuTexte, palDuFond) {
  const o = octetAuRapport(230, 3.82);
  return {
    theme: {
      jaune: { surface: { foreground: gris(o), pressed: gris(230) } },
      rouge: { surface: { foreground: gris(o), pressed: gris(230) } },
    },
    composants: { pastille: { fond: alias(`theme.${palDuFond}.surface.pressed`), texte: alias(`theme.${palDuTexte}.surface.foreground`) } },
  };
}
test("témoin : jaune sur jaune à 3,82 ne donne aucun constat", () => {
  assert.deepEqual(constatsDesContrastes(contrat, tokens("jaune", "jaune")), []);
});
test("jaune/surface/foreground sur rouge/surface/pressed à 3,82 donne un constat à 4,5", () => {
  const c = constatsDesContrastes(contrat, tokens("jaune", "rouge"));
  assert.equal(c.length, 1, `constats : ${c.length}`);
  assert.equal(c[0].seuil, 4.5);
});
