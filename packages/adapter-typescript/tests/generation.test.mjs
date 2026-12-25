import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { genererTypes, rendreGeneration, typesDuContrat } from "../src/index.mjs";

function contrat() {
  return {
    name: "Button",
    props: {
      color: { type: "enum", values: ["secondary", "primary"] },
      size: { type: "enum", values: ["sm", "lg"] },
      disabled: { type: "boolean" },
    },
    structure: { variantAxes: ["color", "size"] },
    variants: [
      { values: { color: "secondary", size: "sm" } },
      { values: { color: "primary", size: "lg" } },
    ],
  };
}

test("les types gardent les unions et la matrice clairsemée exacte", () => {
  const resultat = typesDuContrat(contrat());

  assert.equal(resultat.nombreUnions, 2);
  assert.match(resultat.contenu, /export type ButtonColor = "secondary" \| "primary"/);
  assert.match(resultat.contenu, /\{ "color": "secondary"; "size": "sm" \}/);
  assert.doesNotMatch(resultat.contenu, /"secondary"; "size": "lg"/);
});

test("un repository neuf, sans dossier de contrats, ne génère aucun type et ne lève pas", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-adapter-typescript-"));
  try {
    const resultat = genererTypes(racine);
    assert.deepEqual(resultat.generes, []);
    assert.deepEqual(resultat.omis, []);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("la génération suit les chemins du repository et accepte une sortie configurable", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-adapter-typescript-"));
  try {
    mkdirSync(join(racine, "design", "Button"), { recursive: true });
    writeFileSync(
      join(racine, "ucm.config.json"),
      JSON.stringify({ components: "design" }),
      "utf8",
    );
    writeFileSync(
      join(racine, "design", "Button", "Button.contract.json"),
      JSON.stringify(contrat()),
      "utf8",
    );

    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    const genere = readFileSync(join(racine, "generated", "Button.ts"), "utf8");

    assert.equal(resultat.generes.length, 1);
    assert.match(genere, /NE PAS ÉDITER À LA MAIN/);
    assert.match(rendreGeneration(resultat), /2 unions générées/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/** Génère les types de ces contrats, un par dossier, et rend le compte rendu avec le premier fichier écrit. */
function genererDepuis(contrats) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-adapter-typescript-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ components: "design" }), "utf8");
    contrats.forEach((contenu, rang) => {
      const dossier = join(racine, "design", String(rang));
      mkdirSync(dossier, { recursive: true });
      writeFileSync(join(dossier, "Piece.contract.json"), JSON.stringify(contenu), "utf8");
    });
    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    return { resultat, premier: readFileSync(resultat.generes[0].chemin, "utf8") };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("un contrat null n'interrompt pas la génération des autres contrats", () => {
  assert.equal(typesDuContrat(null), null);
  const { resultat } = genererDepuis([null, contrat()]);
  assert.deepEqual(resultat.generes.map(({ composant }) => composant), ["Button"]);
});

test("deux contrats au même identifiant de code : le premier fichier reste et le second se signale", () => {
  const taille = (...values) => ({ taille: { type: "enum", values } });
  const { resultat, premier } = genererDepuis([{ name: "Icon Button", props: taille("s", "m") }, { name: "IconButton", props: taille("x", "y") }]);
  assert.equal(resultat.generes.length, 1);
  assert.match(premier, /"s" \| "m"/);
  assert.deepEqual(resultat.omis.map(({ raison }) => raison), ["collision"]);
  assert.match(rendreGeneration(resultat), /même identifiant de code/);
});

test("le nom d'un type de prop suit codeIdentifier : accents retirés, bosses de casse coupées", () => {
  const resultat = typesDuContrat({
    name: "Button",
    props: {
      libellé: { type: "enum", values: ["court", "long"] },
      iconLeft: { type: "enum", values: ["none", "icon"] },
      "tone-fort": { type: "enum", values: ["a", "b"] },
    },
  });

  assert.match(resultat.contenu, /export type ButtonLibelle = "court" \| "long"/);
  assert.match(resultat.contenu, /export type ButtonIconLeft = /);
  assert.match(resultat.contenu, /export type ButtonToneFort = /);
});

test("une prop dont le nom commence par un chiffre reçoit le préfixe de codeIdentifier", () => {
  const resultat = typesDuContrat({ name: "Button", props: { "2xl": { type: "enum", values: ["a", "b"] } } });

  assert.match(resultat.contenu, /export type Button2xl = "a" \| "b"/);
});

test("un nom de prop qui ferme le commentaire n'écrit aucun code dans le fichier généré", () => {
  const nom = "a */ export const intrus = 1; /* b";
  const { contenu } = typesDuContrat({ name: "Button", props: { [nom]: { type: "enum", values: ["x", "y"] } } });
  const sansCommentaires = contenu.replace(/\/\*[\s\S]*?\*\//g, "");

  assert.doesNotMatch(sansCommentaires.replace(/"(?:[^"\\]|\\.)*"/g, ""), /intrus/);
});

test("un fichier du développeur au nom d'un composant n'est jamais écrasé", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-types-existant-"));
  try {
    mkdirSync(join(racine, "components"));
    mkdirSync(join(racine, "src"));
    writeFileSync(join(racine, "components", "Button.contract.json"), JSON.stringify(contrat()));
    writeFileSync(join(racine, "src", "Button.ts"), "export const ecritALaMain = 1;\n");
    const resultat = genererTypes(racine, { dossierSortie: "src" });
    assert.equal(readFileSync(join(racine, "src", "Button.ts"), "utf8"), "export const ecritALaMain = 1;\n");
    assert.deepEqual(resultat.generes, []);
    assert.deepEqual(resultat.omis.map(({ raison }) => raison), ["fichier-existant"]);
    assert.match(rendreGeneration(resultat), /Button\.ts n'a pas été écrit par ucm-typescript/);

    rmSync(join(racine, "src", "Button.ts"));
    assert.equal(genererTypes(racine, { dossierSortie: "src" }).generes.length, 1);
    assert.equal(genererTypes(racine, { dossierSortie: "src" }).generes.length, 1, "un fichier déjà généré se régénère");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un contrat illisible garde les fichiers générés, et un fichier écrit à la main reste", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-types-gardes-"));
  try {
    mkdirSync(join(racine, "components"));
    writeFileSync(join(racine, "components", "Button.contract.json"), JSON.stringify(contrat()));
    genererTypes(racine, { dossierSortie: "generated" });
    writeFileSync(join(racine, "generated", "main.ts"), "export type Main = 1;\n");
    writeFileSync(join(racine, "components", "Button.contract.json"), "{");
    assert.deepEqual(genererTypes(racine, { dossierSortie: "generated" }).supprimes, []);

    rmSync(join(racine, "components", "Button.contract.json"));
    const resultat = genererTypes(racine, { dossierSortie: "generated" });
    assert.deepEqual(resultat.supprimes, [join(racine, "generated", "Button.ts")]);
    assert.match(rendreGeneration(resultat), /Button\.ts supprimé/);
    assert.match(readFileSync(join(racine, "generated", "main.ts"), "utf8"), /Main/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
