/**
 * `repeat(3, 1fr)` écrit la grille
 * que le contrat publie (`columnSizes: ["1fr", "1fr", "1fr"]`, `columns: 3`).
 * Le nombre de répétitions n'est pas une valeur visuelle : il ne doit pas
 * donner `valeur-en-dur`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { etatDuFormatDeTokens } from "@ucm-kit/core/format";
import { releverUsages } from "../../adapter-typescript/src/usages.mjs";
import { preparerControleDepuis } from "../src/lecteurs/controle-du-code.mjs";
import { indexerTokensDtcg, nomsCssDesTokens } from "../src/lecteurs/tokens-dtcg.mjs";
import { contrat140 } from "./contrats-fabriques.mjs";

const RACINE = join(tmpdir(), "ucm-repeat");
const CONFIGURATION = { components: "src/components", tokens: "tokens.json", implementation: "{dir}/{id}.tsx" };
const ARBRE = { c: { $value: "#000000", $type: "color" } };
const index = indexerTokensDtcg(ARBRE);
const TOKENS = { etat: etatDuFormatDeTokens(ARBRE), index, noms: nomsCssDesTokens(index) };

function contrat() {
  const valeur = contrat140();
  const enfant = valeur.viewStructures.st1.children[0];
  enfant.columnSizes = ["1fr", "1fr", "1fr"];
  enfant.columns = 3;
  return valeur;
}

function juger(valeurCss) {
  const source = `import type { CSSProperties } from "react";\nconst grille: CSSProperties = { gridTemplateColumns: "${valeurCss}" };\nexport function Button() { return <div style={grille} />; }\n`;
  const fichier = "src/components/Button/Button.tsx";
  const releve = releverUsages(source, "Button.tsx");
  const lecteur = {
    extensions: [".ts", ".tsx"],
    releverUsages: () => releve,
    fichiersDuComposant: (implementation) => ({ fichiers: [implementation], lecture: { complete: true, erreurs: 0 } }),
  };
  const resultat = preparerControleDepuis(fichier, {
    racine: RACINE,
    configuration: CONFIGURATION,
    documents: [{ chemin: join(RACINE, "src", "components", "Button", "Button.contract.json"), contrat: contrat() }],
    tokens: TOKENS,
    derogations: { derogations: [], erreurs: [] },
    lecteur,
    texte: source,
    lire: () => "",
  });
  return { releve, constats: resultat.constats.map((c) => [c.code, c.faits?.parties]) };
}

test("témoin : la grille écrite piste par piste passe", () => {
  const { releve, constats } = juger("1fr 1fr 1fr");
  assert.ok(releve.declarations.some((d) => d.propriete === "grid-template-columns"), "la déclaration est relevée");
  assert.deepEqual(constats, []);
});

test("témoin : une piste que le contrat ne publie pas reste refusée dans repeat()", () => {
  assert.deepEqual(juger("repeat(3, 120px)").constats.flatMap(([, parties]) => parties ?? []).includes("120px"), true);
});

test("repeat(3, 1fr), la même grille, ne donne aucune valeur en dur", () => {
  assert.deepEqual(juger("repeat(3, 1fr)").constats, []);
});
