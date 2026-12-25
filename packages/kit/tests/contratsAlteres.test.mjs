/**
 * Un contrat altéré au hasard : la validation rend un verdict sans exception, et un contrat qu'elle accepte se lit
 * jusqu'au bout. La forme canonique rétablit un champ absent, et ne remplace jamais une valeur mal formée.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { caracteristiquesDuContrat } from "../src/lecteurs/caracteristiques.mjs";
import { champsInvalidesDuContrat, refusDesPieces } from "../src/lecteurs/validation-contrat.mjs";
import { refusDuGrapheDesContrats, validerGrapheDesContrats } from "../src/lecteurs/validation-graphe-contrats.mjs";
import { resoudreVueDuVariant } from "../src/lecteurs/variant-views.mjs";
import { BASES_15 } from "./banc/contrats-15.mjs";

const VALEURS = [null, 0, -1, "", "x", true, [], {}, [null], ["x"], [{}], { x: null }, "{x.y}", "__proto__"];

function cheminsDe(objet, prefixe = [], tous = []) {
  if (objet === null || typeof objet !== "object") return tous;
  for (const cle of Object.keys(objet)) {
    tous.push([...prefixe, cle]);
    cheminsDe(objet[cle], [...prefixe, cle], tous);
  }
  return tous;
}

function poser(contrat, chemin, valeur) {
  let porteur = contrat;
  for (const cle of chemin.slice(0, -1)) porteur = porteur[cle];
  if (valeur === undefined) delete porteur[chemin.at(-1)];
  else porteur[chemin.at(-1)] = structuredClone(valeur);
  return contrat;
}

test("un contrat altéré au hasard ne fait planter ni la validation ni les lecteurs", () => {
  let graine = 20261225;
  const tirer = (nombre) => {
    graine = (graine * 48271) % 2147483647;
    return Math.floor((graine / 2147483647) * nombre);
  };
  const bases = Object.entries(BASES_15).map(([nom, base]) => ({ nom, base, chemins: cheminsDe(base()) }));
  let acceptes = 0;
  for (let tour = 0; tour < 3000; tour += 1) {
    const { nom, base, chemins } = bases[tour % bases.length];
    const chemin = chemins[tirer(chemins.length)];
    const valeur = VALEURS[tirer(VALEURS.length + 1)];
    const contrat = poser(base(), chemin, valeur);
    assert.doesNotThrow(() => {
      const invalides = champsInvalidesDuContrat(contrat);
      refusDesPieces(contrat);
      validerGrapheDesContrats([{ chemin: "a.json", contrat }]);
      refusDuGrapheDesContrats([{ chemin: "a.json", contrat }]);
      if (invalides.length > 0) return;
      acceptes += 1;
      caracteristiquesDuContrat(contrat);
      for (const variant of contrat.variants) resoudreVueDuVariant(contrat, variant);
    }, `${nom}, ${chemin.join(".")} = ${JSON.stringify(valeur)}`);
  }
  assert.ok(acceptes > 50, `${acceptes} contrats altérés restent acceptés`);
});

test("une valeur mal formée n'est pas lue comme un champ absent", () => {
  const refuse = (chemin, valeur) => champsInvalidesDuContrat(poser(BASES_15.base(), chemin, valeur));
  for (const valeur of [{}, "x", null, 0]) {
    assert.notDeepEqual(refuse(["viewStructures", "p", "children"], valeur), []);
    assert.notDeepEqual(refuse(["structure", "variantAxes"], valeur), []);
    assert.notDeepEqual(refuse(["figmaVariantLabels"], { axes: valeur, values: valeur === null ? null : "x" }), []);
    const contrat = BASES_15.riche();
    const vue = Object.keys(contrat.viewPaintPlacements)[0];
    assert.notDeepEqual(champsInvalidesDuContrat(poser(contrat, ["viewPaintPlacements", vue], valeur)), []);
  }
});
