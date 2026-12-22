/** Vérifie que chaque lecteur respecte la fenêtre de versions annoncée. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONTRACT_VERSION } from "@ucm-kit/core/format";
import { BASES_15 } from "./banc/contrats-15.mjs";
import { valideurDeSchema } from "../src/lecteurs/schema-contrat.mjs";
import {
  VERSION_CONTRAT_MAXIMALE,
  VERSION_CONTRAT_MINIMALE,
  champsInvalidesDuContrat,
  validerAdressesDEchantillons,
  validerGrapheDesContrats,
  verdictDeVersion,
  vueExacteDuVariant,
} from "../src/lecteurs/index.mjs";

const racine = dirname(fileURLToPath(import.meta.url));

test("le lecteur tolère les clés inconnues que le schéma fermé refuse", () => {
  const contrat = BASES_15.base();
  contrat.meta.champFutur = true;
  contrat.pieces.Volet.champFutur = { valeur: 1 };
  contrat.viewStructures.p.champFutur = [];
  assert.equal(valideurDeSchema()(contrat), false);
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
});

test("la sévérité d'un diagnostic 15.0 reste warning au schéma et au lecteur", () => {
  for (const severity of ["info", "error"]) {
    const contrat = BASES_15.riche();
    contrat.meta.diagnostics[0].severity = severity;
    assert.equal(valideurDeSchema()(contrat), false);
    assert.notDeepEqual(champsInvalidesDuContrat(contrat), [], severity);
  }
});

test("les diagnostics, états et échantillons 15.0 refusent les types étrangers au schéma", () => {
  const chemins = [
    ["meta", "diagnostics"],
    ["meta", "diagnostics", 0, "contractPath"],
    ["meta", "diagnostics", 0, "figma"],
    ["meta", "diagnostics", 0, "figma", "property"],
    ["viewStructures", "s", "children", 1, "figmaLayer"],
    ["samples", "g"],
    ["pieces", "Segment", "stateModel", "states", "hover"],
    ["pieces", "Segment", "stateModel", "states", "hover", "selector"],
  ];
  const schema = valideurDeSchema();
  for (const chemin of chemins) {
    const contrat = BASES_15.riche();
    let objet = contrat;
    for (const cle of chemin.slice(0, -1)) objet = objet[cle];
    objet[chemin.at(-1)] = 424242;
    assert.equal(schema(contrat), false, chemin.join("."));
    assert.notDeepEqual(champsInvalidesDuContrat(contrat), [], chemin.join("."));
  }
});

test("la fenêtre lit de 14.0 à 15.2 entre les refus ancien et recent", () => {
  assert.deepEqual(["13.0", "14.0", "15.0", "15.1", "15.2", "15.3", "16.0"].map((version) => verdictDeVersion(version)),
    ["ancien", "ok", "ok", "ok", "ok", "recent", "recent"]);
  assert.equal(VERSION_CONTRAT_MINIMALE, "14.0");
  assert.equal(VERSION_CONTRAT_MAXIMALE, "15.2");
  assert.equal(CONTRACT_VERSION, "15.2");
});

test("la traçabilité Figma obligatoire manque au schéma et au lecteur 15.0", () => {
  const schema = valideurDeSchema();
  for (const champ of ["fileName", "nodeId"]) {
    const contrat = BASES_15.base();
    delete contrat.meta.figma[champ];
    assert.equal(schema(contrat), false, champ);
    assert.ok(champsInvalidesDuContrat(contrat).includes(`meta.figma.${champ}`), champ);
  }
});

test("la couleur obligatoire d'un contour de renvoi manque au schéma et au lecteur", () => {
  const contrat = BASES_15.riche();
  delete contrat.variants[0].pieces[0].strokes.border.color;
  assert.equal(valideurDeSchema()(contrat), false);
  assert.ok(champsInvalidesDuContrat(contrat).includes("variants[0].pieces[0].strokes.border"));
});

test("les peintures d'un renvoi ont la même forme que celles d'une variante", () => {
  for (const [champ, cle, valeur] of [
    ["tokens", "background", "rouge"],
    ["strokes", "border", { color: "rouge" }],
    ["strokes", "border", { color: "{c.border}", width: "2px" }],
  ]) {
    const contrat = BASES_15.riche();
    contrat.variants[0].pieces[0][champ][cle] = valeur;
    assert.ok(champsInvalidesDuContrat(contrat).includes(`variants[0].pieces[0].${champ}.${cle}`));
  }
});

test("le défaut obligatoire d'un booléen manque au schéma et au lecteur 15.0", () => {
  const schema = valideurDeSchema();
  for (const dansPiece of [false, true]) {
    const contrat = BASES_15.base();
    const proprietaire = dansPiece ? contrat.pieces.Volet : contrat;
    delete proprietaire.props.visible.default;
    assert.equal(schema(contrat), false);
    const prefixe = dansPiece ? "pieces.Volet." : "";
    assert.ok(champsInvalidesDuContrat(contrat).includes(`${prefixe}props.visible.default`));
  }
});

test("les champs obligatoires du modèle d'états manquent au schéma et au lecteur", () => {
  const schema = valideurDeSchema();
  for (const dansPiece of [false, true]) {
    for (const champ of ["axis", "states", "precedence"]) {
      const contrat = BASES_15.riche();
      const proprietaire = dansPiece ? contrat.pieces.Segment : contrat;
      if (!dansPiece) proprietaire.stateModel = structuredClone(contrat.pieces.Segment.stateModel);
      delete proprietaire.stateModel[champ];
      assert.equal(schema(contrat), false, champ);
      const prefixe = dansPiece ? "pieces.Segment." : "";
      assert.ok(champsInvalidesDuContrat(contrat).includes(`${prefixe}stateModel.${champ}`), `${prefixe}${champ}`);
    }
  }
});

/** Les contrats figés de la version précédente, tels qu'ils ont été fusionnés. */
function contratsPrecedents() {
  const dossier = join(racine, "..", "fixtures", "contrats", VERSION_CONTRAT_MINIMALE);
  return readdirSync(dossier)
    .filter((nom) => nom.endsWith(".contract.json"))
    .map((nom) => ({
      chemin: join(dossier, nom),
      contrat: JSON.parse(readFileSync(join(dossier, nom), "utf8").replace(/^\uFEFF/, "")),
    }));
}

test("les contrats de la version précédente existent, et la déclarent", () => {
  const documents = contratsPrecedents();
  // Un dossier vide passerait tous les tests suivants sans rien prouver : c'est
  // la faute que ce premier contrôle rend impossible.
  assert.ok(
    documents.length > 0,
    `Aucun contrat figé en ${VERSION_CONTRAT_MINIMALE} : la borne basse de la `
      + `fenêtre a monté sans que les fixtures suivent, et plus rien ne l'éprouve.`,
  );

  for (const { chemin, contrat } of documents) {
    assert.equal(contrat?.meta?.contractVersion, VERSION_CONTRAT_MINIMALE, chemin);
    assert.equal(verdictDeVersion(contrat.meta.contractVersion), "ok", chemin);
  }
});

test("aucun lecteur ne refuse ce que la fenêtre annonce accepter", () => {
  const documents = contratsPrecedents();

  const refus = [];
  for (const { chemin, contrat } of documents) {
    for (const champ of champsInvalidesDuContrat(contrat)) {
      refus.push(`${chemin} — champ invalide : ${JSON.stringify(champ)}`);
    }
    for (const variant of Array.isArray(contrat.variants) ? contrat.variants : []) {
      try {
        vueExacteDuVariant(contrat, variant);
      } catch (erreur) {
        refus.push(`${chemin} — vue irrésoluble : ${erreur.message}`);
      }
    }
  }

  const verdictDuGraphe = validerGrapheDesContrats(documents);
  for (const [cle, valeur] of Object.entries(verdictDuGraphe ?? {})) {
    if (Array.isArray(valeur) ? valeur.length > 0 : valeur) {
      refus.push(`graphe — ${cle} : ${JSON.stringify(valeur)}`);
    }
  }

  // `validerAdressesDEchantillons` reçoit l'index par nom que son appelant
  // construit : le lecteur ne le fabrique pas, il le reçoit.
  const parNom = new Map();
  for (const document of documents) {
    const nom = document.contrat?.name;
    parNom.set(nom, [...(parNom.get(nom) ?? []), document]);
  }
  validerAdressesDEchantillons(documents, parNom, (chemin, message) => {
    refus.push(`${chemin} — échantillon : ${message}`);
  });

  assert.deepEqual(
    refus,
    [],
    `La fenêtre déclare lire la ${VERSION_CONTRAT_MINIMALE}, et un lecteur la `
      + `refuse. Une fenêtre qui accueille pour renvoyer trois lignes plus bas est `
      + `pire qu'une fenêtre fermée : le message ne dit plus quel geste corrige.\n`
      + refus.join("\n"),
  );
});

test("la borne basse de la fenêtre est la dernière version de la majeure précédente dans CHANGELOG-FORMAT.md", () => {
  const ici = dirname(fileURLToPath(import.meta.url));
  const journal = readFileSync(join(ici, "..", "..", "..", "docs", "format", "CHANGELOG-FORMAT.md"), "utf8");
  const versions = [...journal.matchAll(/^## (\d+\.\d+)\s*$/gm)].map((m) => m[1]);
  assert.ok(versions.includes(CONTRACT_VERSION), `CHANGELOG-FORMAT.md n'a pas de section « ## ${CONTRACT_VERSION} ».`);
  // Une mineure s'ajoute à la fenêtre sans la refermer : la borne basse monte à la majeure suivante (COMPATIBILITE.md).
  const majeure = (version) => Number(version.split(".")[0]);
  const precedentes = versions.filter((version) => majeure(version) < majeure(CONTRACT_VERSION));
  assert.ok(precedentes.length > 0, `CHANGELOG-FORMAT.md n'a pas de section d'une majeure antérieure à la ${CONTRACT_VERSION}.`);
  assert.equal(VERSION_CONTRAT_MAXIMALE, CONTRACT_VERSION);
  assert.equal(VERSION_CONTRAT_MINIMALE, precedentes.at(-1),
    `VERSION_CONTRAT_MINIMALE doit valoir ${precedentes.at(-1)}, la dernière version de la majeure qui précède ${CONTRACT_VERSION} dans CHANGELOG-FORMAT.md.`);
});
