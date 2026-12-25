import assert from "node:assert/strict";
import test from "node:test";
import { catalogueDepuisTokens, constatExpliqueParLExport, controlerLIntegriteUcm, controlerLeCatalogue } from "@ucm-kit/core/controles";
import { constatsDeLArchitecture, sectionArchitecture } from "../src/lecteurs/diagnostic-architecture.mjs";

const couleur = (r) => ({ colorSpace: "srgb", components: [r, 0.2, 0.3], alpha: 1 });
const TOKENS = {
  $extensions: { "com.ucm.formatVersion": 2, "com.ucm.axes": { theme: { modes: ["light", "dark"], default: "light" } } },
  primitives: { colors: { ambre: { light: { 500: { $type: "color", $value: couleur(0.9) } } } } },
  theme: { page: { bg: { $type: "color", $value: "{primitives.colors.ambre.light.500}" } } },
};

test("chaque constat que les contrôles rendent, hors export filtré, est compté et écrit", () => {
  const { catalogue } = catalogueDepuisTokens(structuredClone(TOKENS), "ucm");
  const bruts = [...controlerLIntegriteUcm(catalogue), ...controlerLeCatalogue(catalogue)].filter((c) => !constatExpliqueParLExport(catalogue, c));
  assert.ok(bruts.some((c) => c.faits.genre === "vocabulaire-du-nom"), "le scénario doit produire un C94");

  const architecture = constatsDeLArchitecture(structuredClone(TOKENS));
  assert.equal(architecture.total, bruts.length, "le total doit compter le constat de vocabulaire");
  assert.match(sectionArchitecture(architecture).join("\n"), /colors/);
});
