import assert from "node:assert/strict";
import test from "node:test";
import { constatsDeLArchitecture, sectionArchitecture } from "../src/lecteurs/diagnostic-architecture.mjs";

const couleur = (r) => ({ colorSpace: "srgb", components: [r, 0.2, 0.3], alpha: 1 });
const BASE = {
  $extensions: { "com.ucm.formatVersion": 2, "com.ucm.axes": { theme: { modes: ["light", "dark"], default: "light" } } },
  primitives: { red: { 500: { $type: "color", $value: couleur(0.9) } } },
};

const accents = (texte) => (texte.match(/`/g) ?? []).length;

test("un exemple coupé reste un segment de code fermé, et la ligne du genre aussi", () => {
  const theme = { page: {} };
  for (let i = 0; i < 5; i += 1) theme.page[`${i}-${"n".repeat(300)}`] = { $type: "color", $value: "{primitives.absente.500}" };
  const architecture = constatsDeLArchitecture({ ...structuredClone(BASE), theme });
  const alias = architecture.groupes.find(({ genre }) => genre === "alias-supprime");
  const ligne = sectionArchitecture(architecture).find((l) => l.startsWith("- Alias vers une variable absente"));
  for (const exemple of alias.exemples) assert.equal(accents(exemple) % 2, 0, `exemple non fermé : ${exemple.slice(-10)}`);
  assert.equal(accents(ligne) % 2, 0, "accents graves mal appariés dans la ligne du rapport");
});

test("la coupe ne laisse pas une moitié de paire de substitution", () => {
  // L'exemple écrit « `page/ » puis le nom : la coupe à 119 unités tombe entre les deux moitiés de l'emoji placé au rang 112.
  const nom = `${"a".repeat(112)}😀${"b".repeat(50)}`;
  const architecture = constatsDeLArchitecture({ ...structuredClone(BASE), theme: { page: { [nom]: { $type: "color", $value: "{primitives.absente.500}" } } } });
  const alias = architecture.groupes.find(({ genre }) => genre === "alias-supprime");
  for (const exemple of alias.exemples) assert.ok(exemple.isWellFormed(), "exemple coupé au milieu d'un emoji");
});
