import { catalogueDepuisTokens } from "@ucm-kit/core/controles";
import assert from "node:assert/strict";
import test from "node:test";
import * as navigateur from "@ucm-kit/core/lecteurs/navigateur";
import {
  resumeTerminalTokensManquants,
  sectionTokensManquants,
} from "../src/lecteurs/diagnostic-tokens.mjs";

const sourceTokens = "src/tokens/tokens.json";

test("la porte navigateur rattache une référence à sa seule collection non exportée", () => {
  const entrees = [{ manquants: ["brand.primary.fond", "brandx.fond"] }];
  const selection = (collections) => catalogueDepuisTokens({
    $extensions: { "com.ucm.selection": { collections, libraries: [] } },
  }, "libre").catalogue.exclusions?.collections ?? [];
  const exclues = navigateur.referencesNonExportees(entrees, selection([
    { prefixe: "brand", ids: ["collection-brand"], exportee: false },
  ]));
  assert.deepEqual([...exclues], [["brand.primary.fond", "brand"]]);
  assert.equal(navigateur.causeDeLaCollection(exclues.get("brand.primary.fond")), "collection non exportée « brand »");
  assert.equal(navigateur.gestesDesCollections(exclues), "Dans le mode Tokens d'UCM Exporter, cochez la collection « brand », puis republiez les tokens.");
  const dossiers = selection([
    { prefixe: "brand", ids: ["collection-brand"], exportee: true, dossiers: ["primary"] },
  ]);
  assert.deepEqual([...navigateur.referencesNonExportees(entrees, dossiers)], []);
});

const CONTRAT_AVEC_REFERENCE_ABSENTE = [{
  id: "StressTest",
  manquants: ["{components.stresstest.info.scalewrap.colors.scale-1}"],
}];

test("des tokens retirés laissent le contrat en retard : la section le dit et ne bloque pas", () => {
  const markdown = sectionTokensManquants(CONTRAT_AVEC_REFERENCE_ABSENTE, {
    tokensModifies: true,
    sourceTokens,
  }).join("\n");
  const terminal = resumeTerminalTokensManquants(CONTRAT_AVEC_REFERENCE_ABSENTE, sourceTokens);

  assert.match(markdown, /### ⚠️ Des contrats citent des tokens retirés \(1 contrat\)/);
  assert.match(markdown, /Cette demande retire des tokens que ces contrats citent encore\./);
  assert.match(markdown, /- StressTest : `components\.stresstest\.info\.scalewrap\.colors\.scale-1`/);
  assert.match(markdown, /Le designer doit réexporter ces composants depuis Figma\./);
  assert.match(markdown, /Ce retard ne bloque pas la fusion\./);
  assert.match(terminal, /Ce retard ne bloque pas la fusion\./);
});

test("hors demande de tokens, la section ne prétend pas que la demande retire les tokens", () => {
  const markdown = sectionTokensManquants(CONTRAT_AVEC_REFERENCE_ABSENTE, {
    tokensModifies: false,
    sourceTokens,
  }).join("\n");

  assert.match(markdown, /Ces contrats citent encore des tokens que `src\/tokens\/tokens\.json` ne contient plus\./);
  assert.doesNotMatch(markdown, /Cette demande retire/);
});

test("V-07 : un token absent qui bloque donne le geste du designer et ne dit pas qu'il ne bloque pas", () => {
  const markdown = sectionTokensManquants(CONTRAT_AVEC_REFERENCE_ABSENTE, {
    bloquant: true,
    sourceTokens,
  }).join("\n");
  const terminal = resumeTerminalTokensManquants(CONTRAT_AVEC_REFERENCE_ABSENTE, sourceTokens, { bloquant: true });

  assert.match(markdown, /### ❌ Des contrats citent des tokens absents \(1 contrat\)/);
  assert.match(markdown, /`src\/tokens\/tokens\.json` est la source de vérité/);
  assert.match(markdown, /- StressTest : `components\.stresstest\.info\.scalewrap\.colors\.scale-1`/);
  assert.match(markdown, /Si une demande de tokens est encore ouverte, le designer la fusionne d'abord, puis relance ce contrôle\. Sinon, le designer remplace ces variables par les variables actuelles dans Figma, puis réexporte le composant\./);
  assert.match(markdown, /La fusion reste bloquée\./);
  assert.match(terminal, /Si une demande de tokens est ouverte, fusionnez-la d'abord, puis relancez ce contrôle\. Sinon, remplacez ces variables par les variables actuelles dans Figma, puis réexportez le composant\./);
  assert.doesNotMatch(`${markdown}\n${terminal}`, /ne bloque pas|n'empêche pas/);
});

test("une entrée sans identifiant se nomme par son fichier", () => {
  const markdown = sectionTokensManquants([{ fichier: "Alert.contract.json", manquants: ["{a.b}"] }], { sourceTokens }).join("\n");

  assert.match(markdown, /- Alert\.contract\.json : `a\.b`/);
});

test("aucune référence absente ne produit de section", () => {
  assert.deepEqual(sectionTokensManquants([], { tokensModifies: true, sourceTokens }), []);
  assert.deepEqual(sectionTokensManquants([], { bloquant: true, sourceTokens }), []);
  assert.equal(resumeTerminalTokensManquants([], sourceTokens), null);
});

for (const bloquant of [true, false]) {
  test(`une collection non exportée donne sa cause et son geste, bloquant=${bloquant}`, () => {
    const tokensDtcg = { $extensions: { "com.ucm.selection": {
      collections: [{ prefixe: "brand", ids: ["collection-brand"], exportee: false }], libraries: [],
    } } };
    const entrees = [{ id: "Pastille", manquants: ["{brand.primary.fond}"] }];
    const collectionsNonExportees = catalogueDepuisTokens(tokensDtcg, "libre").catalogue.exclusions.collections;
    const options = { bloquant, sourceTokens, collectionsNonExportees };
    for (const texte of [sectionTokensManquants(entrees, options).join("\n"), resumeTerminalTokensManquants(entrees, sourceTokens, options)]) {
      assert.match(texte, /brand.primary.fond/);
      assert.match(texte, /collection non exportée « brand »/);
      assert.match(texte, /mode Tokens d'UCM Exporter, cochez la collection « brand », puis republiez les tokens/);
      assert.doesNotMatch(texte, /remplace|Réexportez les composants/);
    }
  });
}
