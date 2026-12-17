/**
 * La taille d'une occurrence de pièce suit la variante que les props résolvent (A22d, forme 15.0 §7). Figma garde dans les surcharges
 * de l'instance une hauteur égale à celle de sa variante, et la perd quand la variante change : le lecteur fait de même. Un axe de
 * `size` du slot, égal à l'axe `sizing` de la racine de la variante citée par le renvoi, prend l'axe de la racine de la variante
 * résolue. Un axe différent reste imposé par le slot, un axe absent reste `Hug`.
 *
 * Les contrats viennent des fabriques du banc ; le Button est inventé sur le modèle du Button réel, dont `props.size` est une prop
 * exposée de la pièce `SizeWrapperButton`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { resoudreVueDuVariant } from "../src/lecteurs/variant-views.mjs";
import { boite, contrat15, entree, renvoi, slotPiece, variante } from "./banc/contrats-15.mjs";

const TAILLES = ["medium", "large", "small"];

/** Racine de la vue d'une variante de la pièce : sa largeur et sa hauteur, en jetons ou en mots CSS. */
const racine = (taille, { width = "fit-content", height = `{b.${taille}.height}` } = {}) => boite(undefined, { sizing: { width, height } });

/**
 * Hôte `Button` : son slot `sizewrapperbutton` pose `size`, la pièce a trois variantes et le renvoi cite `medium`. `dimensions` donne le
 * `sizing` de la racine de chaque variante, `size` ce que le slot publie.
 */
function bouton(size, dimensions = {}) {
  const vues = Object.fromEntries(TAILLES.map((taille) => [taille, racine(taille, dimensions[taille])]));
  return contrat15({
    name: "Button",
    props: { size: { type: "enum", values: TAILLES, default: "medium", source: { slotPath: ["sizewrapperbutton"], prop: "size" } } },
    viewStructures: { h: boite([slotPiece("sizewrapperbutton", ".sizeWrapperButton", "SizeWrapperButton", size === undefined ? {} : { size })]), ...vues },
    variantViews: { h: { structure: "h" }, ...Object.fromEntries(TAILLES.map((taille) => [taille, { structure: taille }])) },
    variants: [variante("1:1", {}, "h", { pieces: [renvoi(["sizewrapperbutton"], "1:2", "2:1", "medium")] })],
    structure: { view: "h" },
    pieces: {
      SizeWrapperButton: entree(
        ".sizeWrapperButton",
        "2:0",
        { view: "medium", variantAxes: ["size"] },
        TAILLES.map((taille, rang) => variante(`2:${rang + 1}`, { size: taille }, taille)),
        { props: { size: { type: "enum", values: TAILLES, default: "medium" } } },
      ),
    },
  });
}

/** La racine de l'occurrence résolue du premier variant de l'hôte, pour une taille demandée par la prop `size` de l'hôte. */
function racineResolue(contrat, taille) {
  const resolution = resoudreVueDuVariant(contrat, contrat.variants[0], taille === undefined ? {} : { valeurs: { size: taille } }).pieces[0].resolution;
  assert.equal(resolution.nonResolu, undefined);
  return resolution.vue.structure;
}

test("la hauteur du slot égale à celle de la variante citée suit la variante que `size` résout", () => {
  const c = bouton({ height: "{b.medium.height}" });
  assert.equal(racineResolue(c, "large").size.height, "{b.large.height}");
  assert.equal(racineResolue(c, "small").size.height, "{b.small.height}");
  assert.equal(racineResolue(c, "medium").size.height, "{b.medium.height}");
  assert.equal(racineResolue(c).size.height, "{b.medium.height}", "sans réglage, la variante citée");
  assert.equal(racineResolue(c, "large").size.width, undefined, "une largeur absente du slot reste Hug");
});

test("une hauteur du slot différente de celle de la variante citée reste imposée pour toute taille", () => {
  const c = bouton({ height: "{b.imposee}" });
  for (const taille of TAILLES) assert.deepEqual(racineResolue(c, taille).size, { height: "{b.imposee}" }, taille);
});

test("un axe absent du slot reste Hug pour toute taille, sans reprendre la racine de la variante", () => {
  const c = bouton(undefined);
  for (const taille of TAILLES) {
    assert.equal(racineResolue(c, taille).size, undefined, taille);
    assert.equal(racineResolue(c, taille).sizing, undefined, taille);
  }
});

test("la forme courte du slot, un carré, suit la variante sur ses deux axes", () => {
  const carre = Object.fromEntries(TAILLES.map((taille) => [taille, { width: `{b.${taille}.cote}`, height: `{b.${taille}.cote}` }]));
  const c = bouton("{b.medium.cote}", carre);
  assert.equal(racineResolue(c, "large").size, "{b.large.cote}");
  assert.equal(racineResolue(c, "medium").size, "{b.medium.cote}");
});

test("la largeur suit la variante comme la hauteur, et chaque axe se juge seul", () => {
  const larges = Object.fromEntries(TAILLES.map((taille) => [taille, { width: `{b.${taille}.largeur}`, height: `{b.${taille}.height}` }]));
  const egale = bouton({ width: "{b.medium.largeur}" }, larges);
  assert.deepEqual(racineResolue(egale, "large").size, { width: "{b.large.largeur}" });
  const mixte = bouton({ width: "{b.medium.largeur}", height: "{b.imposee}" }, larges);
  assert.deepEqual(racineResolue(mixte, "large").size, { width: "{b.large.largeur}", height: "{b.imposee}" });
  assert.deepEqual(racineResolue(mixte, "medium").size, { width: "{b.medium.largeur}", height: "{b.imposee}" });
});

test("un axe égal à la variante citée, que la variante résolue ne fige pas en jeton, retombe sur Hug", () => {
  const c = bouton({ height: "{b.medium.height}" }, { small: { height: "fit-content" } });
  assert.equal(racineResolue(c, "small").size, undefined);
});

test("les autres champs de la boîte restent ceux du slot, absences comprises", () => {
  const c = bouton({ height: "{b.medium.height}" });
  c.viewStructures.h.children[0].opacity = "{b.opacite}";
  for (const taille of TAILLES) {
    const resolue = racineResolue(c, taille);
    assert.equal(resolue.opacity, "{b.opacite}", taille);
    assert.equal(resolue.rotation, undefined, taille);
    assert.equal(resolue.sizing, undefined, taille);
  }
});
