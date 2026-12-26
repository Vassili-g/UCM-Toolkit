/**
 * Les fichiers d'une sortie TypeScript : un fichier par `$type`, l'arbre des
 * chemins de `tokens.json`, les modes par token. Chaque document est inventé.
 */
import assert from "node:assert/strict";
import test from "node:test";

import ts from "typescript";

import { fichiersDeSortie } from "../src/lecteurs/fichiers-de-sortie.mjs";

const THEME = { modes: ["clair", "sombre"], default: "clair" };
const REGLAGE = { format: "typescript", decoupage: "type", resolution: "valeurs", dossier: "src/tokens" };
const ENTETE = "// Fichier généré par UCM depuis tokens.json. Ne pas le modifier à la main.\n";

const couleur = (composantes, alpha = 1) => ({ colorSpace: "srgb", components: composantes, alpha });
const px = (value) => ({ value, unit: "px" });

function feuilleDAxe(axe, type, modes) {
  return {
    $type: type,
    $value: Object.values(modes)[0],
    $extensions: { "com.ucm.axis": axe, "com.ucm.modes": modes },
  };
}

function documentAvec(axes, groupes) {
  const racine = { "com.ucm.formatVersion": 3 };
  if (axes !== undefined) racine["com.ucm.axes"] = axes;
  return { $extensions: racine, ...groupes };
}

const fichiersDe = (resultat) => {
  assert.ok("fichiers" in resultat, `refus inattendus : ${JSON.stringify(resultat.refus)}`);
  return resultat.fichiers;
};
const refusDe = (resultat) => {
  assert.ok("refus" in resultat, "des refus étaient attendus");
  return resultat.refus;
};

const DOCUMENT = documentAvec({ theme: THEME }, {
  theme: {
    texte: feuilleDAxe("theme", "color", { clair: couleur([0.125, 0.16, 0.22]), sombre: couleur([0, 0, 0], 0.5) }),
  },
  espace: {
    "50": { $type: "dimension", $value: px(4) },
    s: { $type: "dimension", $value: px(8) },
    "xs-s": { $type: "dimension", $value: px(6) },
  },
  couleurs: { noir: { $type: "color", $value: couleur([0, 0, 0]) } },
});

test("un fichier par type, dans l'ordre de première apparition", () => {
  const fichiers = fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE));
  assert.deepEqual(fichiers.map((f) => f.chemin), ["src/tokens/color.ts", "src/tokens/dimension.ts"]);
});

test("le dossier avec une barre finale ne la double pas", () => {
  const fichiers = fichiersDe(fichiersDeSortie(DOCUMENT, { ...REGLAGE, dossier: "src/tokens/" }));
  assert.equal(fichiers[0].chemin, "src/tokens/color.ts");
});

test("modes dans un token, token sans axe, en-tête et fin de fichier", () => {
  const [couleurs] = fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE));
  assert.equal(couleurs.contenu, `${ENTETE}export const color = {
  theme: {
    texte: { clair: "#202938", sombre: "#00000080" },
  },
  couleurs: {
    noir: "#000000",
  },
} as const;
`);
  assert.ok(!couleurs.contenu.includes("\r"));
});

test("une clé qui n'est pas un identifiant s'écrit entre guillemets", () => {
  const [, dimensions] = fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE));
  assert.equal(dimensions.contenu, `${ENTETE}export const dimension = {
  espace: {
    "50": { value: 4, unit: "px" },
    s: { value: 8, unit: "px" },
    "xs-s": { value: 6, unit: "px" },
  },
} as const;
`);
});

test("typographie, ombre, dégradé et courbe s'écrivent sur une ligne", () => {
  const document = documentAvec(undefined, {
    styles: {
      typography: {
        titre: {
          h1: {
            $type: "typography",
            $value: { fontFamily: "Famille", fontSize: px(18), fontWeight: 600, lineHeight: 1.5 },
          },
        },
      },
    },
    ombre: {
      douce: { $type: "shadow", $value: [{ color: couleur([0, 0, 0], 0.2), offsetX: px(0), inset: false }] },
    },
    degrade: { a: { $type: "gradient", $value: [{ color: couleur([1, 0, 0]), position: 0 }] } },
    courbe: { e: { $type: "cubicBezier", $value: [0, 0, 0.58, 1] } },
  });
  const fichiers = fichiersDe(fichiersDeSortie(document, REGLAGE));
  assert.deepEqual(fichiers.map((f) => f.chemin), [
    "src/tokens/typography.ts", "src/tokens/shadow.ts", "src/tokens/gradient.ts", "src/tokens/cubicBezier.ts",
  ]);
  assert.ok(fichiers[0].contenu.includes(
    `  styles: {\n    typography: {\n      titre: {\n        h1: { fontFamily: "Famille", fontSize: { value: 18, unit: "px" }, fontWeight: 600, lineHeight: 1.5 },`,
  ));
  assert.ok(fichiers[1].contenu.includes(`douce: [{ color: "#00000033", offsetX: { value: 0, unit: "px" }, inset: false }],`));
  assert.ok(fichiers[2].contenu.includes(`a: [{ color: "#ff0000", position: 0 }],`));
  assert.ok(fichiers[3].contenu.includes(`e: [0, 0, 0.58, 1],`));
});

test("modes-illisibles : un refus par constat", () => {
  const document = documentAvec({ theme: THEME }, {
    a: feuilleDAxe("inconnu", "color", { clair: couleur([0, 0, 0]), sombre: couleur([1, 1, 1]) }),
    b: { $type: "dimension", $value: px(1) },
  });
  const refus = refusDe(fichiersDeSortie(document, REGLAGE));
  assert.deepEqual(refus.map((r) => [r.chemin, r.raison]), [["a", "modes-illisibles"]]);
  assert.ok(refus[0].detail.includes("inconnu"));
});

test("type-absent : une feuille sans $type", () => {
  const document = documentAvec(undefined, { a: { b: { $value: px(1) } } });
  const refus = refusDe(fichiersDeSortie(document, REGLAGE));
  assert.deepEqual(refus.map((r) => [r.chemin, r.raison]), [["a.b", "type-absent"]]);
});

test("les refus de tokensFinaux remontent tels quels", () => {
  const document = documentAvec(undefined, { a: { $type: "dimension", $value: "{absent}" } });
  assert.deepEqual(refusDe(fichiersDeSortie(document, REGLAGE)).map((r) => [r.chemin, r.raison]), [["a", "reference-nulle"]]);
});

test("les refus de valeurDeSortie et type-absent se rendent ensemble", () => {
  const document = documentAvec(undefined, {
    p3: { $type: "color", $value: { colorSpace: "display-p3", components: [1, 0, 0], alpha: 1 } },
    sans: { $value: px(1) },
  });
  const refus = refusDe(fichiersDeSortie(document, REGLAGE));
  assert.deepEqual(refus.map((r) => [r.chemin, r.raison]), [["p3", "espace-de-couleur"], ["sans", "type-absent"]]);
});

test("un réglage hors du premier livrable lève une TypeError", () => {
  assert.throws(() => fichiersDeSortie(DOCUMENT, { ...REGLAGE, format: "css" }), TypeError);
  assert.throws(() => fichiersDeSortie(DOCUMENT, { ...REGLAGE, decoupage: "collection" }), TypeError);
  assert.throws(() => fichiersDeSortie(DOCUMENT, { ...REGLAGE, resolution: "references" }), TypeError);
  assert.throws(() => fichiersDeSortie(DOCUMENT, { ...REGLAGE, dossier: 3 }), TypeError);
});

test("deux appels rendent les mêmes octets et le document reste intact", () => {
  const avant = JSON.stringify(DOCUMENT);
  assert.deepEqual(fichiersDeSortie(DOCUMENT, REGLAGE), fichiersDeSortie(DOCUMENT, REGLAGE));
  assert.equal(JSON.stringify(DOCUMENT), avant);
});

test("la sortie compile en mode strict et se type en chaîne littérale", () => {
  const [couleurs] = fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE));
  const sources = new Map([
    ["/sortie/usage.ts", `${couleurs.contenu}const t: "#202938" = color.theme.texte.clair;\nexport { t };\n`],
    ["/sortie/faux.ts", `${couleurs.contenu}const t: "#000001" = color.theme.texte.clair;\nexport { t };\n`],
  ]);
  const options = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: [] };
  const hote = ts.createCompilerHost(options);
  const lireFichier = hote.readFile.bind(hote);
  const fichierExiste = hote.fileExists.bind(hote);
  const sourceDe = hote.getSourceFile.bind(hote);
  hote.fileExists = (nom) => sources.has(nom) || fichierExiste(nom);
  hote.readFile = (nom) => sources.get(nom) ?? lireFichier(nom);
  hote.getSourceFile = (nom, langue, ...reste) => (sources.has(nom)
    ? ts.createSourceFile(nom, sources.get(nom), langue, true)
    : sourceDe(nom, langue, ...reste));
  const diagnostics = (racines) => ts.getPreEmitDiagnostics(ts.createProgram(racines, options, hote))
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  assert.deepEqual(diagnostics(["/sortie/usage.ts"]), []);
  assert.ok(diagnostics(["/sortie/faux.ts"]).length > 0);
});

const COMBINAISONS = [
  ["typescript", "type", ["src/tokens/color.ts", "src/tokens/dimension.ts"]],
  ["typescript", "fichier-unique", ["src/tokens/tokens.ts"]],
  ["json", "type", ["src/tokens/color.json", "src/tokens/dimension.json"]],
  ["json", "fichier-unique", ["src/tokens/tokens.json"]],
];
const reglageDe = (format, decoupage) => ({ ...REGLAGE, format, decoupage });

/** L'objet que donne chaque export d'un fichier TypeScript de sortie. */
function exportsDe(contenu) {
  const { outputText } = ts.transpileModule(contenu, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  new Function("exports", "module", outputText)(module.exports, module);
  return module.exports;
}

for (const [format, decoupage, chemins] of COMBINAISONS) {
  test(`${format} / ${decoupage} : chemins, octets stables, LF`, () => {
    const fichiers = fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe(format, decoupage)));
    assert.deepEqual(fichiers.map((f) => f.chemin), chemins);
    assert.deepEqual(fichiers, fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe(format, decoupage))));
    for (const f of fichiers) {
      assert.ok(f.contenu.endsWith("\n") && !f.contenu.endsWith("\n\n") && !f.contenu.includes("\r"));
    }
  });
}

test("typescript / fichier-unique : l'en-tête, puis un export par type séparés d'une ligne vide", () => {
  const [unique] = fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe("typescript", "fichier-unique")));
  const [couleurs, dimensions] = fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE));
  const corps = (contenu) => contenu.slice(ENTETE.length);
  assert.equal(unique.contenu, `${ENTETE}${corps(couleurs.contenu)}\n${corps(dimensions.contenu)}`);
});

test("json : chaque fichier relu égal à l'export TypeScript, sans en-tête", () => {
  const exportsTs = exportsDe(fichiersDe(fichiersDeSortie(DOCUMENT, REGLAGE)).map((f) => f.contenu).join("\n"));
  const parType = fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe("json", "type")));
  for (const f of parType) {
    assert.ok(f.contenu.startsWith("{\n"));
    const type = f.chemin.split("/").at(-1).replace(".json", "");
    assert.deepEqual(JSON.parse(f.contenu), exportsTs[type]);
  }
  const [unique] = fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe("json", "fichier-unique")));
  assert.deepEqual(JSON.parse(unique.contenu), { color: exportsTs.color, dimension: exportsTs.dimension });
  const unTs = exportsDe(fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe("typescript", "fichier-unique")))[0].contenu);
  assert.deepEqual(unTs, exportsTs);
});

test("typescript : un token nommé __proto__ reste une clé de l'objet exporté", () => {
  const document = JSON.parse('{"$extensions":{"com.ucm.formatVersion":3},"theme":{"__proto__":{"$type":"number","$value":7},"normal":{"$type":"number","$value":3}}}');
  const { number } = exportsDe(fichiersDe(fichiersDeSortie(document, REGLAGE))[0].contenu);
  assert.deepEqual(Object.keys(number.theme), ["__proto__", "normal"]);
  assert.equal(Object.getOwnPropertyDescriptor(number.theme, "__proto__").value, 7);
});

test("json : l'ordre des clés est celui de l'arbre, même pour des clés numériques", () => {
  const [, dimensions] = fichiersDe(fichiersDeSortie(DOCUMENT, reglageDe("json", "type")));
  assert.equal(dimensions.contenu, `{
  "espace": {
    "50": {
      "value": 4,
      "unit": "px"
    },
    "s": {
      "value": 8,
      "unit": "px"
    },
    "xs-s": {
      "value": 6,
      "unit": "px"
    }
  }
}
`);
});

test("json : les refus sont les mêmes que ceux du TypeScript", () => {
  const document = documentAvec(undefined, { a: { b: { $value: px(1) } } });
  for (const [format, decoupage] of COMBINAISONS.map(([f, d]) => [f, d])) {
    assert.deepEqual(refusDe(fichiersDeSortie(document, reglageDe(format, decoupage))).map((r) => r.raison), ["type-absent"]);
  }
});

const DOCUMENT_COMPTE = documentAvec(undefined, {
  rose: { $type: "color", $value: couleur([1, 0, 0.5]) },
  bleu: { $type: "color", $value: couleur([0, 0, 1]) },
  vert: { groupe: { $type: "color", $value: couleur([0, 1, 0]) } },
  petit: { $type: "dimension", $value: px(2) },
  grand: { $type: "dimension", $value: px(40) },
});

test("découpage par type : chaque fichier porte son type et son nombre de tokens", () => {
  const fichiers = fichiersDe(fichiersDeSortie(DOCUMENT_COMPTE, REGLAGE));
  assert.deepEqual(fichiers.map(({ chemin, type, nombre }) => [chemin, type, nombre]), [
    ["src/tokens/color.ts", "color", 3],
    ["src/tokens/dimension.ts", "dimension", 2],
  ]);
});

test("fichier unique : un fichier, tous les tokens, sans type", () => {
  const fichiers = fichiersDe(fichiersDeSortie(DOCUMENT_COMPTE, reglageDe("json", "fichier-unique")));
  assert.equal(fichiers.length, 1);
  assert.equal(fichiers[0].nombre, 5);
  assert.equal("type" in fichiers[0], false);
});

test("nombre et type ne changent ni le contenu ni l'ordre des fichiers", () => {
  const [couleurs] = fichiersDe(fichiersDeSortie(DOCUMENT_COMPTE, REGLAGE));
  assert.equal(couleurs.contenu, `${ENTETE}export const color = {
  rose: "#ff0080",
  bleu: "#0000ff",
  vert: {
    groupe: "#00ff00",
  },
} as const;
`);
});
