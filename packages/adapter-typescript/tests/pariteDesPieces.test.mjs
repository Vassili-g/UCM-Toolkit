/**
 * Lot 7.1 : la parité des pièces. `<Pièce>Props` se compare quand elle existe,
 * exportée ou non, sinon la pièce n'est pas comparée ; tout se lit en un seul
 * programme TypeScript. Les contrats sont fabriqués ici, avec des noms inventés.
 */
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ecartsDeParite, lireApiPublique } from "../src/index.mjs";
import { mesuresDeLecture } from "../src/parite.mjs";

const racinePaquet = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = join(racinePaquet, "tests", "fixtures", "PiecesFixture.tsx");

/** Hôte `PiecesFixture` : deux `Segment` (une `Icon` chacun), une `Puce`. */
function contratDePieces(propsDeSegment, nom = "PiecesFixture") {
  const boite = (children) => ({ layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" }, ...(children ? { children } : {}) });
  const piece = (nom, nodeId, vue, props, composes) => ({
    name: nom, nodeId, ...(props ? { props } : {}), ...(composes ? { composes } : {}), structure: { view: vue },
    variants: [{ nodeId: `${nodeId}1`, figmaName: nom, view: vue }],
  });
  return {
    name: nom,
    meta: { contractVersion: "15.0" },
    props: { dense: { type: "boolean" } },
    viewStructures: {
      h: boite([
        { slot: "puce", piece: "Puce" },
        { slot: "segment", piece: "Segment" },
        { slot: "segment-2", piece: "Segment" },
      ]),
      s: boite([{ slot: "icone", figmaLayer: "Icone", composes: "Icon" }]),
      p: boite(),
    },
    viewComposes: { s: [{ component: "Icon", figmaLayer: "Icone" }] },
    variantViews: { h: { structure: "h" }, s: { structure: "s", composes: "s" }, p: { structure: "p" } },
    structure: { view: "h" },
    variants: [{
      nodeId: "1:1",
      figmaName: nom,
      view: "h",
      pieces: [
        { slotPath: ["puce"], nodeId: "1:2", variant: "3:1", view: "p" },
        { slotPath: ["segment"], nodeId: "1:3", variant: "2:1", view: "s" },
        { slotPath: ["segment-2"], nodeId: "1:4", variant: "2:1", view: "s" },
      ],
    }],
    pieces: {
      Segment: piece(".Segment", "2:", "s", propsDeSegment, [{ component: "Icon", figmaLayer: "Icone" }]),
      Puce: piece(".Puce", "3:", "p", { dense: { type: "boolean" } }),
    },
  };
}

const propsDeSegment = { selected: { type: "boolean" }, label: { type: "string" } };

test("une pièce sans interface `<Pièce>Props` rend « pièce non comparée », sans erreur ni écart", () => {
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);
  const ecarts = ecartsDeParite(contratDePieces(propsDeSegment), releve, "PiecesFixtureProps");

  assert.deepEqual(ecarts.piecesNonComparees, ["Puce"]);
  assert.deepEqual(ecarts.manquantes, []);
  assert.equal(ecarts.interfaceAbsente, null);
});

test("une interface `SegmentProps` non exportée se compare, et une prop manquante fait l'écart", () => {
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);
  const conforme = ecartsDeParite(contratDePieces(propsDeSegment), releve, "PiecesFixtureProps");
  const enRetard = ecartsDeParite(
    contratDePieces({ ...propsDeSegment, taille: { type: "enum", values: ["s", "m"] } }),
    releve,
    "PiecesFixtureProps",
  );

  assert.deepEqual(conforme.manquantes, []);
  assert.deepEqual(enRetard.manquantes, ["Segment.taille"]);
  assert.deepEqual(enRetard.piecesNonComparees, ["Puce"]);
});

test("une dépendance posée dans une pièce se compte par occurrence, dans le code comme dans le contrat", () => {
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);
  const ecarts = ecartsDeParite(contratDePieces(propsDeSegment), releve, "PiecesFixtureProps");

  assert.equal(releve.composants.get("Icon"), 2);
  assert.deepEqual(ecarts.compositionsIncorrectes, []);
  const enSurplus = { ...releve, composants: new Map([["Icon", 3]]) };
  assert.deepEqual(
    ecartsDeParite(contratDePieces(propsDeSegment), enSurplus, "PiecesFixtureProps").compositionsIncorrectes,
    [{ component: "Icon", attendu: 2, rendu: 3 }],
  );
});

test("deux pièces se comparent avec un seul programme TypeScript", () => {
  const avant = mesuresDeLecture.programmes;
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);
  const ecarts = ecartsDeParite(
    contratDePieces({ ...propsDeSegment, taille: { type: "enum", values: ["s"] } }),
    releve,
    "PiecesFixtureProps",
  );

  assert.deepEqual(ecarts.manquantes, ["Segment.taille"]);
  assert.deepEqual(ecarts.piecesNonComparees, ["Puce"]);
  assert.equal(mesuresDeLecture.programmes - avant, 1);
});

/** Relève et compare un hôte dont les pièces `Segment` et `Puce` sont déclarées au contrat. */
function parite(nom) {
  const fichier = join(racinePaquet, "tests", "fixtures", `${nom}.tsx`);
  const pieces = new Map([[fichier, ["Segment", "Puce"]]]);
  const releve = lireApiPublique([fichier], racinePaquet, new Map(), pieces).get(fichier);
  return { releve, ecarts: ecartsDeParite(contratDePieces(propsDeSegment, nom), releve, `${nom}Props`) };
}

test("une pièce définie dans son fichier se déplie : deux poses, deux `Icon`, aucune `Segment` en dépendance", () => {
  const { releve, ecarts } = parite("PiecesImporteesFixture");

  assert.equal(releve.composants.get("Icon"), 2);
  assert.equal(releve.composants.has("Segment"), false);
  assert.deepEqual(ecarts.compositionsIncorrectes, []);
  assert.deepEqual(ecarts.piecesNonComparees, ["Puce"]);
});

test("une pièce ré-exportée par un fichier index se déplie de la même façon", () => {
  const { releve, ecarts } = parite("PiecesReexporteesFixture");

  assert.equal(releve.composants.get("Icon"), 2);
  assert.equal(releve.composants.has("Segment"), false);
  assert.deepEqual(ecarts.compositionsIncorrectes, []);
});

test("une pièce importée d'un module absent n'est pas comparée, et ses dépendances non plus", () => {
  const { releve, ecarts } = parite("PiecesAbsentesFixture");

  assert.equal(releve.composants.has("Segment"), false);
  assert.deepEqual(ecarts.compositionsIncorrectes, []);
  assert.deepEqual([...ecarts.piecesNonComparees].sort(), ["Puce", "Segment"]);
  assert.deepEqual(ecarts.manquantes, []);
});

test("un contrat 14.0 sans `pieces` rend la même parité qu'avant le lot", () => {
  const contrat = {
    name: "Carte",
    props: { dense: { type: "boolean" } },
    composes: [{ component: "Alert", figmaLayer: "A" }, { component: "Alert", figmaLayer: "B" }],
  };
  const releve = {
    props: { dense: { type: "boolean", typescript: "boolean", utilisee: true, familles: ["booleen"] } },
    composants: new Map([["Alert", 1]]),
  };

  const ecarts = ecartsDeParite(contrat, releve, "CarteProps");

  assert.equal("piecesNonComparees" in ecarts, false);
  assert.deepEqual(ecarts.compositionsIncorrectes, [{ component: "Alert", attendu: 2, rendu: 1 }]);
  for (const [genre, valeur] of Object.entries(ecarts)) {
    if (genre === "compositionsIncorrectes") continue;
    assert.ok(valeur === false || valeur === null || (Array.isArray(valeur) && valeur.length === 0), genre);
  }
});
