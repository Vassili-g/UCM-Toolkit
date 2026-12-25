/**
 * `ucm tokens sorties` sur des repositories temporaires sans `package.json` : les quatre combinaisons de format et
 * de découpage, les octets égaux à ceux de `fichiersDeSortie`, le refus qui laisse les fichiers précédents,
 * la configuration sans `sorties`. Les noms et les valeurs sont inventés.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { fichiersDeSortie } from "@ucm-kit/core/lecteurs";

import { tokensSorties } from "../src/tokens-sorties.mjs";
import { executer } from "../src/ucm.mjs";

const TOKENS = {
  $extensions: { "com.ucm.formatVersion": 3 },
  couleurs: { aube: { $type: "color", $value: { colorSpace: "srgb", components: [1, 0.5, 0], alpha: 1 } } },
  mesures: { pas: { $type: "dimension", $value: { value: 6, unit: "px" } } },
};
const TOKENS_REFUSES = {
  ...TOKENS,
  mesures: { pas: { $type: "dimension", $value: "{mesures.fantome}" } },
};
const COMBINAISONS = [
  { format: "typescript", decoupage: "type" },
  { format: "typescript", decoupage: "fichier-unique" },
  { format: "json", decoupage: "type" },
  { format: "json", decoupage: "fichier-unique" },
].map((c) => ({ ...c, resolution: "valeurs", dossier: "sortie/tokens" }));

function lancer({ tokens = TOKENS, configuration, avant = {}, arguments_ = [] }, verifier) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-tokens-sorties-"));
  try {
    if (configuration !== undefined) writeFileSync(join(racine, "ucm.config.json"), JSON.stringify(configuration));
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(tokens));
    for (const [chemin, contenu] of Object.entries(avant)) {
      mkdirSync(dirname(join(racine, chemin)), { recursive: true });
      writeFileSync(join(racine, chemin), contenu);
    }
    const log = [];
    const erreurs = [];
    const code = tokensSorties(arguments_, { racine, ecrire: (t) => log.push(t), alerter: (t) => erreurs.push(t) });
    const lire = (chemin) => (existsSync(join(racine, chemin)) ? readFileSync(join(racine, chemin), "utf8") : null);
    return verifier({ code, log: log.join("\n"), erreur: erreurs.join("\n"), lire, racine });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

for (const reglage of COMBINAISONS) {
  test(`${reglage.format} en ${reglage.decoupage} : les octets écrits sont ceux de fichiersDeSortie`, () => {
    const attendus = fichiersDeSortie(TOKENS, reglage).fichiers;
    assert.ok(attendus.length > 0);
    lancer({ configuration: { sorties: [reglage] } }, ({ code, erreur, lire }) => {
      assert.equal(code, 0, erreur);
      for (const { chemin, contenu } of attendus) assert.equal(lire(chemin), contenu, chemin);
    });
  });
}

test("plusieurs réglages écrivent tous leurs fichiers, et un second passage ne réécrit rien", () => {
  const reglages = [COMBINAISONS[0], { ...COMBINAISONS[3], dossier: "sortie/json" }];
  const racine = mkdtempSync(join(tmpdir(), "ucm-tokens-sorties-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ sorties: reglages }));
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(TOKENS));
    const options = { racine, ecrire: () => {}, alerter: () => {} };
    assert.equal(tokensSorties([], options), 0);
    const chemin = join(racine, "sortie/json/tokens.json");
    const avant = statSync(chemin, { bigint: true }).mtimeNs;
    const ecritures = [];
    assert.equal(tokensSorties([], { ...options, ecrireFichier: (...a) => ecritures.push(a) }), 0);
    assert.deepEqual(ecritures, []);
    assert.equal(statSync(chemin, { bigint: true }).mtimeNs, avant);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un fichier modifié à la main se réécrit, un fichier voisin d'un autre réglage reste", () => {
  lancer({
    configuration: { sorties: [COMBINAISONS[1]] },
    avant: { "sortie/tokens/tokens.ts": "// modifié\n", "sortie/ancien.ts": "// ancien\n" },
  }, ({ code, lire }) => {
    assert.equal(code, 0);
    assert.equal(lire("sortie/tokens/tokens.ts"), fichiersDeSortie(TOKENS, COMBINAISONS[1]).fichiers[0].contenu);
    assert.equal(lire("sortie/ancien.ts"), "// ancien\n");
  });
});

test("un refus nomme le token, sort en 1 et laisse les fichiers précédents", () => {
  const reglages = [COMBINAISONS[0], { ...COMBINAISONS[3], dossier: "sortie/json" }];
  lancer({
    tokens: TOKENS_REFUSES,
    configuration: { sorties: reglages },
    avant: { "sortie/tokens/dimension.ts": "// précédent\n" },
  }, ({ code, erreur, lire }) => {
    assert.equal(code, 1);
    assert.match(erreur, /mesures\.pas/);
    assert.equal(lire("sortie/tokens/dimension.ts"), "// précédent\n");
    assert.equal(lire("sortie/tokens/color.ts"), null);
    assert.equal(lire("sortie/json/tokens.json"), null);
  });
});

test("une configuration sans sorties sort en 2, sans fichier", () => {
  for (const configuration of [undefined, {}, { sorties: [] }]) {
    lancer({ configuration }, ({ code, erreur, lire }) => {
      assert.equal(code, 2);
      assert.match(erreur, /aucune sortie/);
      assert.equal(lire("sortie/tokens/color.ts"), null);
    });
  }
});

test("un réglage invalide ou une option inconnue sort en 2", () => {
  lancer({ configuration: { sorties: [{ ...COMBINAISONS[0], format: "yaml" }] } }, ({ code, erreur }) => {
    assert.equal(code, 2);
    assert.match(erreur, /sorties\[0\]\.format/);
  });
  lancer({ configuration: { sorties: [COMBINAISONS[0]] }, arguments_: ["--out", "x"] }, ({ code, erreur }) => {
    assert.equal(code, 2);
    assert.match(erreur, /--out/);
  });
});

test("un fichier de tokens absent ou illisible sort en 1", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-tokens-sorties-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ sorties: [COMBINAISONS[0]] }));
    const alertes = [];
    const options = { racine, ecrire: () => {}, alerter: (t) => alertes.push(t) };
    assert.equal(tokensSorties([], options), 1);
    writeFileSync(join(racine, "tokens.json"), "{ pas du json");
    assert.equal(tokensSorties([], options), 1);
    assert.match(alertes.join("\n"), /introuvable[\s\S]*illisible/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un tokens.json d'une version future ou sans objet est refusé, et rien n'est écrit", () => {
  const configuration = { sorties: [COMBINAISONS[3]] };
  for (const tokens of [{ ...TOKENS, $extensions: { "com.ucm.formatVersion": 99 } }, null, [], 42]) {
    lancer({ tokens, configuration }, ({ code, erreur, racine }) => {
      assert.equal(code, 1);
      assert.match(erreur, /version/);
      assert.equal(existsSync(join(racine, "sortie")), false);
    });
  }
});

test("ucm tokens sorties est branchée sur la commande ucm", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-tokens-sorties-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ sorties: [COMBINAISONS[0]] }));
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(TOKENS));
    assert.equal(executer(["tokens", "sorties"], { racine, ecrire: () => {}, alerter: () => {} }), 0);
    assert.ok(existsSync(join(racine, "sortie/tokens/color.ts")));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
