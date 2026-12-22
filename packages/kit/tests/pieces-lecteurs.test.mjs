/** Les lecteurs 15.0 sur les contrats inventés du banc. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { tableDesRolesDeRendu } from "@ucm-kit/core/format";
import { CHAMPS, SANS_AIDE, caracteristiquesDuContrat } from "../src/lecteurs/caracteristiques.mjs";
import { constatsDesContrastes, sectionContrastes } from "../src/lecteurs/diagnostic-contrastes.mjs";
import { lireLeSchema, valideurDeSchema, versionDuSchema } from "../src/lecteurs/schema-contrat.mjs";
import { boite, contratDeBase15, contratImbrique15, contratRiche15, variante } from "./banc/contrats-15.mjs";

const schema15 = JSON.parse(readFileSync(new URL("../schema/ucm-contract.schema.json", import.meta.url), "utf8"));

function peint(contrat, vue, cle, reference, role, cote = "fills", chemin = []) {
  const proprietaire = vue === "h" ? contrat : contrat.pieces[vue === "p" ? "Volet" : "Perle"];
  proprietaire.rendering = { ...proprietaire.rendering, keyRoles: { [cote]: { [cle]: role } } };
  contrat.viewPaintPlacements ??= {};
  contrat.viewPaintPlacements[vue] ??= {};
  contrat.viewPaintPlacements[vue][cote] ??= {};
  contrat.viewPaintPlacements[vue][cote][cle] = [chemin];
  contrat.variantViews[vue].paintPlacements = vue;
  const feuille = cote === "fills" ? "tokens" : "strokes";
  const valeur = cote === "fills" ? reference : { color: reference };
  for (const v of proprietaire.variants) v[feuille] = { [cle]: valeur };
  return { feuille, valeur };
}

const couleur = (v) => ({ $type: "color", $value: { colorSpace: "srgb", components: [v, v, v], alpha: 1 } });
const jetons = { blanc: couleur(1), noir: couleur(0), pale: couleur(0.8) };

test("une peinture à la racine de pièce trouve le plus long préfixe dans l'hôte", () => {
  const c = contratDeBase15();
  c.rendering.roles = tableDesRolesDeRendu();
  c.viewStructures.h = boite([{ slot: "cadre", children: c.viewStructures.h.children }]);
  c.variants[0].pieces[0].slotPath = ["cadre", "volet"];
  peint(c, "h", "fond", "{noir}", "background");
  c.variants[0].tokens.proche = "{blanc}";
  c.rendering.keyRoles.fills.proche = "background";
  c.viewPaintPlacements.h.fills.proche = [["cadre"]];
  const { valeur } = peint(c, "p", "encre", "{pale}", "foreground");
  c.variants[0].pieces[0].tokens = { encre: valeur };
  const constats = constatsDesContrastes(c, jetons);
  assert.equal(constats.length, 1);
  assert.equal(constats[0].reference, "{pale}");
  assert.equal(constats[0].role, "foreground");
  assert.equal(constats[0].mesures[0].valeur < 2, true);
});

test("deux entrées portant la même clé gardent leurs rôles respectifs", () => {
  const c = contratImbrique15();
  c.rendering.roles = tableDesRolesDeRendu();
  peint(c, "h", "fond", "{blanc}", "background");
  peint(c, "p", "encre", "{pale}", "foreground");
  peint(c, "q", "encre", "{pale}", "icon");
  const r = c.variants[0].pieces[0];
  r.tokens = { encre: "{pale}" };
  r.pieces[0].tokens = { encre: "{pale}" };
  assert.deepEqual(constatsDesContrastes(c, jetons).map(({ role }) => role).sort(), ["foreground", "icon"]);
  delete r.tokens;
  assert.deepEqual(constatsDesContrastes(c, jetons).map(({ role }) => role), ["icon"], "le renvoi ne reprend pas les tokens de sa variante");
});

test("le rapport d'une pièce cite sa clé publiée et son adresse, sans identité synthétique", () => {
  const c = contratDeBase15();
  c.rendering.roles = tableDesRolesDeRendu();
  peint(c, "h", "fond", "{blanc}", "background");
  peint(c, "p", "encre", "{pale}", "foreground");
  c.variants[0].pieces[0].tokens = { encre: "{pale}" };
  const contrastes = constatsDesContrastes(c, jetons);
  assert.equal(contrastes[0].cle, "encre");
  assert.deepEqual(contrastes[0].slotPath, ["volet"]);
  assert.equal(contrastes[0].fond, "fond");
  const texte = sectionContrastes([{ fichier: "Hublot.contract.json", contrastes }]).join("\n");
  assert.match(texte, /\["volet"\]/);
  assert.doesNotMatch(texte, /1:encre|0:fond/);
});

test("une pièce désactivée ne produit aucun contraste", () => {
  const c = contratDeBase15();
  c.rendering.roles = tableDesRolesDeRendu();
  peint(c, "h", "fond", "{blanc}", "background");
  peint(c, "p", "encre", "{pale}", "foreground");
  c.pieces.Volet.variants[0].values = { state: "disabled" };
  c.variants[0].pieces[0].tokens = { encre: "{pale}" };
  assert.deepEqual(constatsDesContrastes(c, jetons), []);
});

for (const [id, porter] of Object.entries({
  peinture: (c) => { c.pieces.Volet.variants[0].tokens = { encre: "{pale}" }; },
  "contour-border": (c) => {
    c.pieces.Volet.rendering = { keyRoles: { strokes: { ligne: "border" } } };
    c.pieces.Volet.variants[0].strokes = { ligne: { color: "{pale}" } };
  },
  "contour-ring": (c) => {
    c.pieces.Volet.rendering = { keyRoles: { strokes: { ligne: "ring" } } };
    c.variants[0].pieces[0].strokes = { ligne: { color: "{pale}" } };
  },
  icone: (c) => { c.pieces.Volet.icons = { signe: { figmaName: "Signe" } }; },
  etats: (c) => { c.pieces.Volet.stateModel = { states: { hover: { selector: ":hover" } } }; },
  focus: (c) => { c.pieces.Volet.stateModel = { states: { focus: { selector: ":focus-visible" } } }; },
  composition: (c) => { c.pieces.Volet.composes = [{ component: "Signe" }]; },
})) {
  test(`la caractéristique ${id} portée seulement par une pièce ou un renvoi est relevée`, () => {
    const c = contratDeBase15();
    if (id === "composition") {
      delete c.viewStructures.h.children;
      delete c.variants[0].pieces;
    }
    assert.equal(caracteristiquesDuContrat(c).includes(id), false);
    porter(c);
    assert.equal(caracteristiquesDuContrat(c).includes(id), true);
  });
}

test("un hôte qui pose seulement une pièce reçoit l'aide composition", () => {
  assert.ok(caracteristiquesDuContrat(contratDeBase15()).includes("composition"));
});

test("les renvois imbriqués relèvent aussi les peintures et les contours", () => {
  const c = contratImbrique15();
  c.variants[0].pieces[0].pieces[0].tokens = { encre: "{pale}" };
  c.variants[0].pieces[0].pieces[0].strokes = { ring: { color: "{pale}" } };
  const ids = caracteristiquesDuContrat(c);
  assert.ok(ids.includes("peinture"));
  assert.ok(ids.includes("contour-ring"));
});

test("deux tailles et leurs vues relèvent les dimensions par taille sans sizes", () => {
  const c = contratDeBase15();
  const p = c.pieces.Volet;
  p.props.size = { type: "enum", values: ["small", "large"] };
  p.structure.variantAxes = ["size"];
  p.variants[0].values = { size: "small" };
  c.viewStructures.large = boite(undefined, { gap: "{espace.large}" });
  c.variantViews.large = { structure: "large" };
  p.variants.push(variante("2:2", { size: "large" }, "large"));
  assert.ok(caracteristiquesDuContrat(c).includes("dimensions-par-taille"));
  p.variants.pop();
  assert.equal(caracteristiquesDuContrat(c).includes("dimensions-par-taille"), false);
});

test("la 14.0 garde dimensions-par-taille fondée sur sizes", () => {
  const c = contratDeBase15();
  delete c.pieces;
  delete c.variants[0].pieces;
  c.meta.contractVersion = "14.0";
  c.viewStructures.large = boite(undefined, { gap: "{espace.large}" });
  c.variantViews.large = { structure: "large" };
  c.variants.push(variante("1:3", { size: "large" }, "large"));
  assert.equal(caracteristiquesDuContrat(c).includes("dimensions-par-taille"), false);
});

test("un enfant sans dimension ajouté à une vue ne relève pas dimensions-par-taille", () => {
  const c = contratDeBase15();
  c.viewStructures.autre = structuredClone(c.viewStructures.p);
  c.viewStructures.autre.children.push({ slot: "icone" });
  c.variantViews.autre = { structure: "autre" };
  c.pieces.Volet.variants.push(variante("2:3", { state: "hover" }, "autre"));
  assert.equal(caracteristiquesDuContrat(c).includes("dimensions-par-taille"), false);
});

test("une entrée illisible ne décale pas le propriétaire des renvois suivants", () => {
  const c = contratDeBase15();
  c.pieces = { Illisible: null, ...c.pieces };
  c.variants[0].pieces[0].tokens = { encre: "{pale}" };
  assert.ok(caracteristiquesDuContrat(c).includes("peinture"));
});

test("chaque champ du schéma 15.0 relève d'une aide ou porte sa raison", () => {
  const couples = [];
  const relever = (n, d) => {
    if (!d || typeof d !== "object") return;
    for (const [k, v] of Object.entries(d.properties ?? {})) { couples.push(`${n}.${k}`); relever(n, v); }
    if (typeof d.additionalProperties === "object") { couples.push(`${n}.*`); relever(n, d.additionalProperties); }
    for (const branche of [d.items, ...(d.anyOf ?? []), ...(d.allOf ?? [])]) relever(n, branche);
  };
  for (const [n, d] of Object.entries(schema15.definitions)) relever(n, d);
  relever("Contract", schema15);
  assert.deepEqual(couples.filter((c) => !(c in CHAMPS) && !(c in SANS_AIDE)), []);
});

test("le lecteur de schéma sert la 15.2 par défaut et nomme sa version, et refuse une version inconnue", () => {
  assert.equal(versionDuSchema(), "15.2");
  assert.equal(versionDuSchema("15.2"), "15.2");
  assert.deepEqual(lireLeSchema("15.2"), schema15);
  assert.deepEqual(lireLeSchema(), schema15);
  const valider = valideurDeSchema();
  assert.equal(valider(contratRiche15()), true, JSON.stringify(valider.errors));
  for (const lire of [lireLeSchema, versionDuSchema, valideurDeSchema]) assert.throws(() => lire("99.0"));
});

test("une version de schéma absente rend une erreur sans chemin du disque", () => {
  for (const version of ["14.0", "15.0", "15.1", "99.0"]) {
    for (const lire of [lireLeSchema, versionDuSchema, valideurDeSchema]) {
      assert.throws(() => lire(version), {
        name: "Error",
        message: `Version de schéma inconnue : ${version}`,
      });
    }
  }
});
