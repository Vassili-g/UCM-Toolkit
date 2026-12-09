/**
 * Une clé `com.ucm.*` qu'un lecteur ne connaît pas est ignorée : chaque lecteur de `tokens.json` rend le même résultat sur un fichier
 * qui porte `com.ucm.selection`, `com.ucm.id` et une clé inconnue, à la racine et sur chaque feuille, que sur le fichier sans elles.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CONTRACT_VERSION,
  EXTENSION_AXES_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_ID_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS,
  EXTENSION_VERSION_TOKENS,
  TOKENS_FORMAT_VERSION,
} from "@ucm-kit/core/format";
import { catalogueDepuisTokens } from "@ucm-kit/core/controles";

import { controlerRepository } from "../src/lecteurs/controle-repository.mjs";
import { axesDeTokens, conesDesAxes, contextesDesAxes, cyclesActifs, valeurDansLeContexte } from "../src/lecteurs/modes-tokens.mjs";
import { indexerTokensDtcg, nomsCssDesTokens, referencesAbsentes } from "../src/lecteurs/tokens-dtcg.mjs";

/** Une clé de la même famille que les clés du format, qu'aucun lecteur ne déclare. */
const INCONNUE = EXTENSION_ID_TOKENS.replace(/id$/, "inconnue");

const couleur = (r) => ({ colorSpace: "srgb", components: [r, 0.2, 0.3], alpha: 1 });

/** Un fichier à un axe de deux modes et à un alias, sans aucune des trois clés. */
const SANS_LES_CLES = {
  $extensions: {
    [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION,
    [EXTENSION_AXES_TOKENS]: { theme: { modes: ["light", "dark"], default: "light" } },
  },
  primitives: { red: { 500: { $type: "color", $value: couleur(0.9) }, 600: { $type: "color", $value: couleur(0.8) } } },
  theme: {
    texte: {
      principal: {
        $type: "color",
        $value: "{primitives.red.500}",
        $extensions: {
          [EXTENSION_AXE_TOKENS]: "theme",
          [EXTENSION_MODES_TOKENS]: { light: "{primitives.red.500}", dark: "{primitives.red.600}" },
        },
      },
    },
  },
};

/** Le même fichier avec les trois clés : la sélection et l'identifiant décrivent le fichier, la clé inconnue n'a aucun sens. */
function avecLesCles(tokens) {
  const copie = structuredClone(tokens);
  copie.$extensions = {
    ...copie.$extensions,
    [EXTENSION_SELECTION_TOKENS]: {
      collections: [
        { prefixe: "primitives", ids: ["a"], exportee: true },
        { prefixe: "theme", ids: ["b"], exportee: true },
      ],
      libraries: [],
    },
    [INCONNUE]: { n: 1 },
  };
  const visiter = (noeud) => {
    for (const [cle, valeur] of Object.entries(noeud)) {
      if (cle.startsWith("$") || valeur === null || typeof valeur !== "object") continue;
      if ("$value" in valeur) {
        valeur.$extensions = { ...valeur.$extensions, [EXTENSION_ID_TOKENS]: `key-${cle}`, [INCONNUE]: ["x"] };
      } else visiter(valeur);
    }
  };
  visiter(copie);
  return copie;
}

const AVEC_LES_CLES = avecLesCles(SANS_LES_CLES);

/** Les feuilles sans leurs extensions : ce qu'un lecteur du chemin, du type et de la valeur en voit. */
const feuillesNues = (index) => [...index].map(([chemin, { $type, $value }]) => [chemin, $type, $value]);

test("le fichier de contrôle porte bien les trois clés, à la racine et sur chaque feuille", () => {
  assert.ok(INCONNUE.startsWith("com.ucm.") && INCONNUE !== EXTENSION_ID_TOKENS);
  assert.ok(AVEC_LES_CLES.$extensions[INCONNUE]);
  assert.ok(AVEC_LES_CLES.$extensions[EXTENSION_SELECTION_TOKENS]);
  for (const feuille of [...indexerTokensDtcg(AVEC_LES_CLES).values()]) {
    assert.ok(feuille.$extensions[EXTENSION_ID_TOKENS] && feuille.$extensions[INCONNUE]);
  }
});

test("tokens-dtcg : l'index, les noms CSS et les références absentes ne changent pas", () => {
  const sans = indexerTokensDtcg(SANS_LES_CLES);
  const avec = indexerTokensDtcg(AVEC_LES_CLES);
  assert.deepEqual(feuillesNues(avec), feuillesNues(sans));
  assert.deepEqual([...nomsCssDesTokens(avec)], [...nomsCssDesTokens(sans)]);
  const references = ["primitives.red.500", "primitives.absente"];
  assert.deepEqual(referencesAbsentes(references, avec), referencesAbsentes(references, sans));
});

test("modes-tokens : axes, valeurs par contexte, cônes et cycles ne changent pas", () => {
  const sans = axesDeTokens(SANS_LES_CLES);
  const avec = axesDeTokens(AVEC_LES_CLES);
  assert.deepEqual(avec, sans);
  assert.equal(avec.etat, "complet");
  assert.deepEqual(avec.constats, []);
  assert.deepEqual(contextesDesAxes(AVEC_LES_CLES, avec.axes), contextesDesAxes(SANS_LES_CLES, sans.axes));
  for (const contexte of [{}, { theme: "dark" }]) {
    assert.deepEqual(
      valeurDansLeContexte(AVEC_LES_CLES, "theme.texte.principal", contexte),
      valeurDansLeContexte(SANS_LES_CLES, "theme.texte.principal", contexte),
    );
  }
  assert.deepEqual(conesDesAxes(AVEC_LES_CLES, avec.axes), conesDesAxes(SANS_LES_CLES, sans.axes));
  assert.deepEqual(cyclesActifs(AVEC_LES_CLES, avec.axes), cyclesActifs(SANS_LES_CLES, sans.axes));
});

test("catalogueDepuisTokens : le catalogue et le bilan ne changent pas quand la sélection n'écarte rien", () => {
  const sans = catalogueDepuisTokens(SANS_LES_CLES);
  const avec = catalogueDepuisTokens(AVEC_LES_CLES);
  assert.deepEqual(avec, sans);
  assert.equal("exclusions" in avec.catalogue, false);
});

const CONFIGURATION = { components: "src", tokens: "src/tokens/tokens.json", implementation: "{dir}/{id}.tsx" };

const CONTRAT = {
  name: "Widget",
  meta: { contractVersion: CONTRACT_VERSION, exportedAt: "2026-01-01T00:00:00.000Z", figma: { fileName: "f", nodeId: "1:1" }, coverage: { portable: "complete" } },
  viewStructures: {
    st1: { layout: "flex-row", sizing: { width: "fit-content", height: "fit-content" }, children: [{ slot: "label", tokens: { color: "{theme.texte.principal}" } }] },
  },
  variantViews: { v1: { structure: "st1" } },
  variants: [{ nodeId: "1:2", figmaName: "Default", values: {}, tokens: {}, view: "v1" }],
  structure: { view: "st1" },
  rendering: { roles: {} },
};

const TSX = "export interface WidgetProps { children?: unknown }\nexport function Widget(_props: WidgetProps) { return null; }\n";

function verdictSur(tokens) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-extensions-inconnues-"));
  try {
    mkdirSync(join(racine, "src", "tokens"), { recursive: true });
    writeFileSync(join(racine, CONFIGURATION.tokens), JSON.stringify(tokens, null, 2));
    const dossier = join(racine, "src", "components", "Widget");
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, "Widget.contract.json"), JSON.stringify(CONTRAT, null, 2));
    writeFileSync(join(dossier, "Widget.tsx"), TSX);
    return controlerRepository(racine, { configuration: CONFIGURATION });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("controle-repository : le verdict et le rapport ne changent pas", () => {
  const sans = verdictSur(SANS_LES_CLES);
  const avec = verdictSur(AVEC_LES_CLES);
  assert.equal(sans.bloquant, false);
  assert.deepEqual(avec, sans);
});
