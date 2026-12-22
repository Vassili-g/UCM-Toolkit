/**
 * Le texte d'une prop `string` est un texte d'illustration : l'application donne le vrai. `presenceDuTexte` dit si une prop
 * de l'hôte peut le masquer, donc si le code peut se passer de cette prop (P59, F14).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { presenceDuTexte } from "../src/lecteurs/variant-views.mjs";

const definition = (prop, target, figmaPath) => ({ prop, target, figmaPropName: `${prop}#1:1`, figmaPath });
const DEFINITIONS = {
  texte: definition("label", "characters", ["Corps", "Label"]),
  calque: definition("avecLabel", "visible", ["Corps", "Label"]),
  cadre: definition("avecCorps", "visible", ["Corps"]),
  voisin: definition("avecIcone", "visible", ["Icone"]),
};
const LABEL = { type: "string", default: "Label" };
const BOOLEEN = { type: "boolean", default: true };

/** Un propriétaire dont chaque variante pose les liaisons citées : `[definition, nodeId]`. */
function proprietaire(variantes, props = {}, reste = {}) {
  return {
    name: "Bouton",
    meta: { contractVersion: "15.2" },
    props: { label: LABEL, avecLabel: BOOLEEN, avecCorps: BOOLEEN, avecIcone: BOOLEEN, ...props },
    propertyBindingDefinitions: DEFINITIONS,
    viewStructures: { h: { layout: "flex-row", children: [] } },
    variantViews: { h: { structure: "h" } },
    structure: { view: "h" },
    variants: variantes.map(({ values, bindings }, rang) => ({
      nodeId: `1:${rang}`, view: "h", values, bindings: bindings.map(([cle, nodeId]) => ({ definition: cle, nodeId })),
    })),
    ...reste,
  };
}

test("un texte lié dans chaque variante, sans booléen sur lui ni sur ses cadres, est toujours présent", () => {
  assert.equal(presenceDuTexte(proprietaire([{ bindings: [["texte", "2:1"], ["voisin", "2:2"]] }]), "label"), "toujours");
});

test("un booléen sur le calque, ou sur un cadre qui le porte, le masque", () => {
  assert.equal(presenceDuTexte(proprietaire([{ bindings: [["texte", "2:1"], ["calque", "2:1"]] }]), "label"), "masquable");
  assert.equal(presenceDuTexte(proprietaire([{ bindings: [["texte", "2:1"], ["cadre", "2:3"]] }]), "label"), "masquable");
});

test("un booléen sur un calque homonyme ne masque pas le texte", () => {
  assert.equal(presenceDuTexte(proprietaire([{ bindings: [["texte", "2:1"], ["calque", "2:9"]] }]), "label"), "toujours");
});

test("un texte écrit sur deux calques reste présent tant que l'un des deux l'est", () => {
  assert.equal(presenceDuTexte(proprietaire([{ bindings: [["texte", "2:1"], ["calque", "2:1"], ["texte", "2:4"]] }]), "label"), "toujours");
});

test("un axe dont une valeur n'a pas le texte le masque ; un état, non", () => {
  const variantes = [{ values: { type: "plein" }, bindings: [["texte", "2:1"]] }, { values: { type: "icone" }, bindings: [] }];
  assert.equal(presenceDuTexte(proprietaire(variantes), "label"), "masquable");
  const etats = [{ values: { state: "default" }, bindings: [["texte", "2:1"]] }, { values: { state: "loading" }, bindings: [] }];
  assert.equal(presenceDuTexte(proprietaire(etats, {}, { stateModel: { axis: "state", states: {}, precedence: [] } }), "label"), "toujours");
});

/** Un hôte qui expose le `label` d'une pièce, avec d'autres props au besoin. */
function hoteDUnePiece(props = {}, slot = {}) {
  const piece = proprietaire([{ bindings: [["texte", "2:1"], ["calque", "2:1"]] }]);
  return {
    name: "Hote",
    meta: { contractVersion: "15.2" },
    props: { label: { ...LABEL, source: { slotPath: ["zone", "gabarit"], prop: "label" } }, ...props },
    propertyBindingDefinitions: DEFINITIONS,
    viewStructures: {
      h: { layout: "flex-row", children: [] },
      hote: { layout: "flex-row", children: [{ slot: "zone", children: [{ slot: "gabarit", piece: "Gabarit" }], ...slot }] },
    },
    variantViews: { h: { structure: "h" }, hote: { structure: "hote" } },
    structure: { view: "hote" },
    variants: [{ nodeId: "9:1", view: "hote" }],
    pieces: { Gabarit: { name: ".Gabarit", props: piece.props, variants: piece.variants, structure: piece.structure } },
  };
}

test("le booléen d'une pièce compte seulement si l'hôte l'expose sur la même pose", () => {
  assert.equal(presenceDuTexte(hoteDUnePiece(), "label"), "toujours");
  const exposition = (slotPath) => ({ voir: { ...BOOLEEN, source: { slotPath, prop: "avecLabel" } } });
  assert.equal(presenceDuTexte(hoteDUnePiece(exposition(["zone", "gabarit"])), "label"), "masquable");
  assert.equal(presenceDuTexte(hoteDUnePiece(exposition(["zone", "autre"])), "label"), "toujours");
});

test("un booléen de l'hôte sur le slot qui porte la pièce masque le texte exposé", () => {
  assert.equal(presenceDuTexte(hoteDUnePiece({ avecZone: BOOLEEN }, { visibilityProp: "avecZone" }), "label"), "masquable");
});

test("une dépendance dont le contrat manque, ou une prop inconnue, ne donne aucune réponse", () => {
  const hote = hoteDUnePiece();
  hote.viewStructures.hote.children[0].children = [{ slot: "gabarit", composes: "Bouton" }];
  hote.props.label.source.component = "Bouton";
  assert.equal(presenceDuTexte(hote, "label"), "inconnue");
  assert.equal(presenceDuTexte(hote, "label", { Bouton: proprietaire([{ bindings: [["texte", "2:1"]] }]) }), "toujours");
  assert.equal(presenceDuTexte(hote, "absente"), "inconnue");
});
