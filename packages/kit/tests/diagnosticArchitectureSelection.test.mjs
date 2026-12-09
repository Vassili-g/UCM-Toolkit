/**
 * Le diagnostic d'architecture et `com.ucm.selection` : une absence que l'export filtré explique (cible dans une collection, un
 * dossier ou un mode exclu) n'est pas signalée ; une absence hors de toute exclusion l'est, avec ou sans sélection.
 * Les fichiers sont écrits à la main, comme un export filtré les écrirait.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  EXTENSION_AXES_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS,
  EXTENSION_VERSION_TOKENS,
  TOKENS_FORMAT_VERSION,
} from "@ucm-kit/core/format";
import { catalogueDepuisTokens } from "@ucm-kit/core/controles";

import { constatsDeLArchitecture } from "../src/lecteurs/diagnostic-architecture.mjs";

const couleur = (r) => ({ colorSpace: "srgb", components: [r, 0.2, 0.3], alpha: 1 });
const feuille = (valeur, axe, modes) => ({
  $type: "color",
  $value: valeur,
  ...(axe ? { $extensions: { [EXTENSION_AXE_TOKENS]: axe, [EXTENSION_MODES_TOKENS]: modes } } : {}),
});

/** Un fichier complet : `brands.red.main` vise `primitives.red.500` en light et `primitives.blue.500` en dark. */
function fichier() {
  return {
    $extensions: {
      [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION,
      [EXTENSION_AXES_TOKENS]: {
        theme: { modes: ["light", "dark"], default: "light" },
        brands: { modes: ["light", "dark"], default: "light" },
      },
    },
    primitives: {
      red: { 500: feuille(couleur(0.9)) },
      blue: { 500: feuille(couleur(0.4)) },
    },
    brands: {
      red: {
        main: feuille("{primitives.red.500}", "brands", { light: "{primitives.red.500}", dark: "{primitives.blue.500}" }),
      },
    },
    theme: {
      page: { bg: feuille("{brands.red.main}", "theme", { light: "{brands.red.main}", dark: "{brands.red.main}" }) },
    },
  };
}

/** La sélection d'un export qui garde toutes les collections ; `modifier` écarte ce que le cas écarte. */
function selection(modifier = () => {}) {
  const collections = ["primitives", "brands", "theme"].map((prefixe) => ({ prefixe, ids: [prefixe], exportee: true }));
  modifier(collections);
  return { collections, libraries: [] };
}

const avec = (tokens, choix) => ({ ...tokens, $extensions: { ...tokens.$extensions, [EXTENSION_SELECTION_TOKENS]: choix } });
const nombre = (tokens, genre) => constatsDeLArchitecture(tokens).groupes.find((groupe) => groupe.genre === genre)?.nombre ?? 0;
const parPrefixe = (collections, prefixe) => collections.find((collection) => collection.prefixe === prefixe);

test("une collection exclue : l'alias qui la vise n'est pas un lien manquant", () => {
  const sans = fichier();
  delete sans.primitives;
  const choix = selection((collections) => { parPrefixe(collections, "primitives").exportee = false; });

  assert.equal(nombre(sans, "alias-supprime"), 2);
  assert.equal(nombre(avec(sans, choix), "alias-supprime"), 0);
});

test("une library exclue : l'alias qui la vise n'est pas un lien manquant", () => {
  const sans = fichier();
  delete sans.primitives;
  const choix = { ...selection((collections) => collections.splice(0, 1)), libraries: [{ prefixe: "primitives", key: "k", exportee: false }] };

  assert.equal(nombre(avec(sans, choix), "alias-supprime"), 0);
});

test("un dossier exclu : l'alias qui vise un token de ce dossier n'est pas un lien manquant", () => {
  const sans = fichier();
  delete sans.primitives.blue;
  const choix = selection((collections) => { parPrefixe(collections, "primitives").dossiers = ["blue"]; });

  assert.equal(nombre(sans, "alias-supprime"), 1);
  assert.equal(nombre(avec(sans, choix), "alias-supprime"), 0);
});

test("un mode exclu : le thème qui n'a plus ce mode ne le réclame pas", () => {
  const sans = fichier();
  sans.$extensions[EXTENSION_AXES_TOKENS].theme.modes = ["light"];
  delete sans.theme.page.bg.$extensions[EXTENSION_MODES_TOKENS].dark;
  const choix = selection((collections) => { parPrefixe(collections, "theme").modes = ["dark"]; });

  assert.equal(nombre(sans, "mode-du-theme"), 1);
  assert.equal(nombre(avec(sans, choix), "mode-du-theme"), 0);
});

test("un dossier du thème exclu : ses variables ne sont pas absentes, celles des autres dossiers le restent", () => {
  const sans = fichier();
  const choix = selection((collections) => { parPrefixe(collections, "theme").dossiers = ["disabled"]; });

  assert.equal(nombre(sans, "variable-absente"), 5);
  assert.equal(nombre(avec(sans, choix), "variable-absente"), 2);
});

test("un thème exclu : l'absence de thème n'est pas signalée", () => {
  const sans = fichier();
  delete sans.theme;
  const choix = selection((collections) => { parPrefixe(collections, "theme").exportee = false; });

  assert.equal(nombre(sans, "theme-non-reconnu"), 1);
  assert.equal(nombre(avec(sans, choix), "theme-non-reconnu"), 0);
});

test("un lien vraiment manquant, hors de toute exclusion, reste signalé", () => {
  const sans = fichier();
  delete sans.primitives.red;
  const choix = selection((collections) => {
    parPrefixe(collections, "primitives").dossiers = ["green"];
    parPrefixe(collections, "theme").modes = ["sepia"];
  });

  assert.equal(nombre(avec(sans, choix), "alias-supprime"), 1);
  assert.deepEqual(constatsDeLArchitecture(avec(sans, choix)).groupes, constatsDeLArchitecture(sans).groupes);
});

test("une exclusion ne tait que le genre d'absence qu'elle explique", () => {
  const sans = fichier();
  delete sans.primitives;
  sans.theme.page.bg.$value = couleur(0.1);
  delete sans.theme.page.bg.$extensions;
  const choix = selection((collections) => { parPrefixe(collections, "primitives").exportee = false; });
  const genres = (tokens) => constatsDeLArchitecture(tokens).groupes.map(({ genre }) => genre);

  assert.deepEqual(genres(avec(sans, choix)).filter((genre) => genre === "valeur-directe"), genres(sans).filter((genre) => genre === "valeur-directe"));
});

test("sans sélection, le catalogue n'a pas d'exclusions ; avec elle, il garde ce qu'elle écarte", () => {
  assert.equal("exclusions" in catalogueDepuisTokens(fichier()).catalogue, false);
  const choix = selection((collections) => {
    parPrefixe(collections, "primitives").exportee = false;
    parPrefixe(collections, "brands").dossiers = ["red/sub", "x"];
    parPrefixe(collections, "theme").modes = ["dark"];
  });
  assert.deepEqual(catalogueDepuisTokens(avec(fichier(), choix)).catalogue.exclusions, {
    collections: ["primitives"],
    dossiers: ["brands.red.sub", "brands.x"],
    modes: { theme: ["dark"] },
  });
});

test("une sélection illisible ne lève pas et n'écarte rien", () => {
  for (const illisible of [null, "x", 3, [], { collections: "x", libraries: [{ prefixe: 4 }, null] }]) {
    const { catalogue } = catalogueDepuisTokens(avec(fichier(), illisible));
    assert.equal("exclusions" in catalogue, false);
  }
});
