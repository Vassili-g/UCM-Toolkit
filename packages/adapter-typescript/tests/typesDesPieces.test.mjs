/** Lot 7.2 de P22 : types générés pour les pièces d'un contrat 15.0. */
import assert from "node:assert/strict";
import test from "node:test";

import { contratAxesDePieces15, contratRiche15 } from "../../kit/tests/banc/contrats-15.mjs";
import { typesDuContrat } from "../src/index.mjs";

test("l'interface générée exige le choix d'un axe sans défaut", () => {
  const contrat = contratAxesDePieces15();
  const axe = { type: "enum", values: ["small", "medium"] };
  contrat.props = {
    size: axe,
    ton: { ...axe, default: "medium" },
    visible: { type: "boolean" },
    unique: { type: "enum", values: ["seule"] },
  };
  const { contenu } = typesDuContrat(contrat);
  assert.match(contenu, /^  size: EtagereSize;$/m);
  assert.match(contenu, /^  ton\?: EtagereTon;$/m);
  assert.match(contenu, /^  visible\?: boolean;$/m);
  assert.match(contenu, /^  unique\?: EtagereUnique;$/m);
});

test("les unions homonymes et les clés avec espace ou accent gardent des types distincts", () => {
  const contrat = contratAxesDePieces15();
  contrat.props["état visuel"] = { type: "enum", values: ["clair"] };
  contrat.props["etat-visuel"] = { type: "enum", values: ["sombre"] };
  contrat.props.props = { type: "enum", values: ["compact"] };
  const { contenu } = typesDuContrat(contrat);
  const noms = [...contenu.matchAll(/export (?:type|interface) (\w+)/g)].map(([, nom]) => nom);
  assert.equal(new Set(noms).size, noms.length, contenu);
  assert.match(contenu, /export type EtagereEtatVisuel = "clair";/);
  assert.match(contenu, /export type EtagereEtatVisuel2 = "sombre";/);
  assert.match(contenu, /"état visuel"\?: EtagereEtatVisuel;/);
  assert.match(contenu, /"etat-visuel"\?: EtagereEtatVisuel2;/);
  assert.match(contenu, /props\?: EtagereProps2;/);
  assert.deepEqual(typesDuContrat(contrat), typesDuContrat(structuredClone(contrat)));
});

test("une pièce sans prop ne produit aucune union et ne change pas la sortie de l'hôte", () => {
  const contrat = contratRiche15();
  assert.equal(contrat.pieces.Pastille.props, undefined);
  const resultat = typesDuContrat(contrat);
  assert.doesNotMatch(resultat.contenu, /export type Pastille/);
  assert.deepEqual(typesDuContrat(contrat), resultat);
});

test("deux instances exposées d'un même set donnent deux membres de GroupeProps", () => {
  const { contenu } = typesDuContrat(contratRiche15());

  assert.match(contenu, /export interface GroupeProps \{/);
  assert.match(contenu, /^  selected\?: boolean;$/m);
  assert.match(contenu, /^  segment2Selected\?: boolean;$/m);
});

test("un axe de pièce donne une union nommée par l'identifiant de la pièce", () => {
  const { contenu } = typesDuContrat(contratAxesDePieces15());

  assert.match(contenu, /export type SegmentPosition = "Start" \| "Middle" \| "End";/);
});

test("deux pièces à axe Size donnent deux unions distinctes, sans collision avec l'hôte", () => {
  const { contenu, nombreUnions } = typesDuContrat(contratAxesDePieces15());

  assert.match(contenu, /export type EtagereSize = "petit" \| "grand";/);
  assert.match(contenu, /export type SegmentSize = "sm" \| "lg";/);
  assert.match(contenu, /export type BadgeSize = "s" \| "m";/);
  const noms = [...contenu.matchAll(/export type (\w+) =/g)].map(([, nom]) => nom);
  assert.equal(new Set(noms).size, noms.length);
  assert.equal(nombreUnions, 4);
});

test("l'union d'une pièce commente sa pièce, pas l'hôte", () => {
  const { contenu } = typesDuContrat(contratAxesDePieces15());

  assert.match(contenu, /« position » de la pièce Segment\. \*\/\nexport type SegmentPosition/);
});

test("un contrat 14.0 sans pièces garde exactement sa sortie d'avant le lot", () => {
  const resultat = typesDuContrat({
    name: "Button",
    props: {
      color: { type: "enum", values: ["secondary", "primary"] },
      disabled: { type: "boolean" },
    },
    structure: { variantAxes: ["color"] },
    variants: [{ values: { color: "secondary" } }, { values: { color: "primary" } }],
  });

  assert.equal(resultat.contenu, [
    "/**",
    " * Types dérivés de Button.contract.json — NE PAS ÉDITER À LA MAIN.",
    " * Régénéré par `ucm-typescript` : ces unions reflètent mécaniquement les",
    " * enums du contrat, comme une feuille de tokens reflète tokens.json.",
    " */",
    "",
    "/** Valeurs de la prop « color » du contrat. */",
    "export type ButtonColor = \"secondary\" | \"primary\";",
    "",
    "/** Combinaisons de props réellement présentes dans Figma. */",
    "export type ButtonVariantProps =",
    "  | { \"color\": \"secondary\" }",
    "  | { \"color\": \"primary\" };",
    "",
  ].join("\n"));
  assert.equal(resultat.nombreUnions, 1);
});

test("GroupeProps garde les props de contenu et d'échange que ucm check exige (chaîne de StressTest, 10.4h)", () => {
  const contrat = contratRiche15();
  contrat.props.contenu = { type: "slot", default: "" };
  contrat.props.choix = { type: "instance-swap", default: "Signe" };
  const { contenu } = typesDuContrat(contrat);

  assert.match(contenu, /^  contenu\?: unknown;$/m);
  assert.match(contenu, /^  choix\?: unknown;$/m);
});
