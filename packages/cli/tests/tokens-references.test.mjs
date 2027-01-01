/**
 * `ucm tokens references` sur des repositories temporaires : G4 et G6 à G12 du
 * plan P6 (lot 1.3). Les cas d'aides G1 à G3 sont dans `guide.test.mjs`.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { executer } from "../src/ucm.mjs";
import { stylesDeVersion4 } from "./styles-tokens.mjs";
import { tokensReferences } from "../src/tokens-references.mjs";

test("P47 : une référence imbriquée dans un composé devient var(--nom)", () => {
  const tokens = stylesDeVersion4();
  const source = `const prose = ${JSON.stringify(tokens.styles.typography.prose.$value)};`;
  const { code, relus, erreur } = lancer({ "prose.ts": source }, ["prose.ts"], { tokens });
  assert.equal(code, 0, erreur);
  assert.ok(relus["prose.ts"].includes('"fontSize":"var(--mesures-corps)"'));
  assert.ok(relus["prose.ts"].includes('"fontFamily":"var(--polices-famille)"'));
});

const TOKENS = {
  $extensions: { "com.ucm.formatVersion": 2 },
  café: { fond: { $type: "color", $value: "#ffffff" } },
  a: { b: { $type: "number", $value: 1 }, c: { $type: "number", $value: 2 } },
};

/** Monte un repository, lance `ucm tokens references` et rend sa sortie et les fichiers relus. */
function lancer(fichiers, arguments_, { tokens = TOKENS } = {}) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-references-"));
  try {
    const contenus = { "ucm.config.json": "{}", "tokens.json": JSON.stringify(tokens), ...fichiers };
    for (const [chemin, contenu] of Object.entries(contenus)) {
      mkdirSync(dirname(join(racine, chemin)), { recursive: true });
      writeFileSync(join(racine, chemin), contenu);
    }
    const log = [];
    const erreurs = [];
    const code = executer(["tokens", "references", ...arguments_], { racine, ecrire: (t) => log.push(t), alerter: (t) => erreurs.push(t) });
    const relus = Object.fromEntries(Object.keys(fichiers).map((chemin) => [chemin, readFileSync(join(racine, chemin), "utf8")]));
    return { code, log: log.join("\n"), erreur: erreurs.join("\n"), relus };
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test("G4 : une chaîne qui est une référence devient var(--nom), guillemets gardés", () => {
  const { code, relus } = lancer({ "a.ts": "const s = { c: \"{café.fond}\", d: '{a.b}' };\n" }, ["a.ts"]);
  assert.equal(code, 0);
  assert.equal(relus["a.ts"], "const s = { c: \"var(--cafe-fond)\", d: 'var(--a-b)' };\n");
});

test("T1 : une chaîne reçoit la même réponse que l'index du kit, la projection et la référence complète", () => {
  const tokens = { $extensions: { "com.ucm.formatVersion": 2 }, a: { b: { $type: "number", $value: 1 } }, marque: { $type: "number", $value: 2 } };
  const source = [
    "\"{a b.c}\"", "\"{a.b }\"", "\"{$a.b}\"", "\"{a.`b}\"", "\"{a.b$}\"", "\"{marque}\"", "\"{a.b}\"",
  ].map((chaine, rang) => `const v${rang} = ${chaine};\n`).join("");
  const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"], { tokens });
  assert.equal(code, 1);
  // Seule la dernière désigne un token du fichier ; les trois qui ont la forme d'une référence sans en désigner une restent nommées.
  assert.match(erreur, /a\.ts:3 : \{\$a\.b\} reste en place, absente de tokens\.json/);
  assert.match(erreur, /a\.ts:4 : \{a\.`b\} reste en place, absente de tokens\.json/);
  assert.match(erreur, /a\.ts:5 : \{a\.b\$\} reste en place, absente de tokens\.json/);
  assert.equal(erreur.split("\n").length, 3);
  const lignes = relus["a.ts"].split("\n");
  assert.deepEqual([lignes[0], lignes[1], lignes[5], lignes[6]], [
    "const v0 = \"{a b.c}\";", "const v1 = \"{a.b }\";", "const v5 = \"{marque}\";", "const v6 = \"var(--a-b)\";",
  ]);
});

test("T4 : un fichier de tokens précédé d'un BOM se lit", () => {
  const { code, relus } = lancer({ "a.ts": "const s = \"{a.b}\";\n", "tokens.json": `\uFEFF${JSON.stringify(TOKENS)}` }, ["a.ts"]);
  assert.equal(code, 0);
  assert.equal(relus["a.ts"], "const s = \"var(--a-b)\";\n");
});

test("G6 : une référence absente et une référence dans un gabarit restent, nommées avec fichier et ligne", () => {
  const source = "const x = \"{inconnu.token}\";\nconst y = `calc({a.b} * 2)`;\nconst z = \"marge {a.b} ici\";\n";
  const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"]);
  assert.equal(code, 1);
  assert.equal(relus["a.ts"], source);
  assert.match(erreur, /a\.ts:1 : \{inconnu\.token\} reste en place, absente de tokens\.json/);
  assert.match(erreur, /a\.ts:2 : \{a\.b\} reste en place, dans un gabarit/);
  assert.match(erreur, /a\.ts:3 : \{a\.b\} reste en place, dans une chaîne plus longue/);
});

test("P57 5.2 : la référence en repli d'une variable de rôle devient var(--nom)", () => {
  const { code, erreur, relus } = lancer({ "a.ts": "const s = \"var(--ucm-icon-color, {café.fond})\";\n" }, ["a.ts"]);
  assert.equal(code, 0, erreur);
  assert.equal(relus["a.ts"], "const s = \"var(--ucm-icon-color, var(--cafe-fond))\";\n");
  const absente = lancer({ "a.ts": "const s = \"var(--ucm-icon-color, {x.absent})\";\n" }, ["a.ts"]);
  assert.equal(absente.code, 1);
  assert.match(absente.erreur, /a\.ts:1 : \{x\.absent\} reste en place, absente de tokens\.json/);
});

test("G7 : deux chemins au même nom CSS arrêtent la commande avant toute écriture", () => {
  const tokens = { $extensions: { "com.ucm.formatVersion": 2 }, a: { b: { $type: "number", $value: 1 }, B: { $type: "number", $value: 2 } } };
  const source = "const x = \"{a.b}\";\n";
  const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"], { tokens });
  assert.equal(code, 2);
  assert.match(erreur, /--a-b/);
  assert.equal(relus["a.ts"], source);
});

test("un préfixe réservé ou un chemin sans nom CSS arrête la commande avant toute écriture, comme ucm tokens css", () => {
  for (const [tokens, reference, message] of [
    [{ ucm: { x: { fond: { $type: "number", $value: 1 } } } }, "{ucm.x.fond}", /préfixe --ucm-x- est réservé/],
    [{ "✦": { "🙂": { $type: "number", $value: 1 } } }, "{✦.🙂}", /ne donne aucun nom CSS/],
  ]) {
    const source = `const x = "${reference}";\n`;
    const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"], { tokens: { $extensions: { "com.ucm.formatVersion": 2 }, ...tokens } });
    assert.equal(code, 2);
    assert.match(erreur, message);
    assert.equal(relus["a.ts"], source);
  }
});

test("un disque qui échoue pendant l'écriture laisse le fichier complet", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-references-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), "{}");
    writeFileSync(join(racine, "tokens.json"), JSON.stringify(TOKENS));
    const original = "const x = \"{a.b}\";\n";
    writeFileSync(join(racine, "a.ts"), original);
    const erreurs = [];
    const code = tokensReferences(["a.ts"], {
      racine,
      ecrire: () => {},
      alerter: (t) => erreurs.push(t),
      ecrireFichier: (chemin, contenu, codage) => {
        writeFileSync(chemin, contenu.slice(0, 5), codage);
        throw Object.assign(new Error("disque plein"), { code: "ENOSPC" });
      },
    });
    assert.equal(code, 2);
    assert.equal(readFileSync(join(racine, "a.ts"), "utf8"), original);
    assert.match(erreurs.join("\n"), /ENOSPC/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("G8 : un second passage ne change rien, et --verifier sort en 0 puis en 1 sur un reste", () => {
  const premier = lancer({ "a.ts": "const x = \"{a.b}\";\n" }, ["a.ts"]);
  const apres = premier.relus["a.ts"];
  const second = lancer({ "a.ts": apres }, ["a.ts"]);
  assert.equal(second.relus["a.ts"], apres);
  assert.match(premier.log, /^a\.ts : 1 référence remplacée\.$/m, "une référence s'écrit au singulier");
  assert.match(second.log, /Aucune référence à remplacer/);
  assert.equal(lancer({ "a.ts": apres }, ["--verifier", "a.ts"]).code, 0);

  const reste = lancer({ "a.ts": "const x = \"{a.b}\";\n" }, ["--verifier", "a.ts"]);
  assert.equal(reste.code, 1);
  assert.equal(reste.relus["a.ts"], "const x = \"{a.b}\";\n");
  assert.match(reste.erreur, /a\.ts:1 : \{a\.b\} reste à remplacer/);
});

test("G9 : une section resolution-token des conventions refuse l'écriture, et --verifier sort en 0", () => {
  const fichiers = { "a.ts": "const x = \"{a.b}\";\n", ".ucm/conventions.md": "## resolution-token\nFonction maison.\n" };
  const ecriture = lancer(fichiers, ["a.ts"]);
  assert.equal(ecriture.code, 2);
  assert.match(ecriture.erreur, /## resolution-token/);
  assert.equal(ecriture.relus["a.ts"], fichiers["a.ts"]);
  const verifier = lancer(fichiers, ["--verifier", "a.ts"]);
  assert.equal(verifier.code, 0);
  assert.match(verifier.log, /garde sa propre écriture/);
});

test("cli-init-et-sorties-033 : une section resolution-token précédée d'un BOM refuse l'écriture comme sans BOM", () => {
  const fichiers = { "a.ts": "export const fond = \"{a.b}\";\n", ".ucm/conventions.md": "﻿## resolution-token\n\nUne référence se lit par `theme.get(chemin)`.\n" };
  const { code, erreur, relus } = lancer(fichiers, ["a.ts"]);
  assert.equal(code, 2);
  assert.match(erreur, /## resolution-token/);
  assert.equal(relus["a.ts"], fichiers["a.ts"]);
});

test("cli-init-et-sorties-028 : le fichier de tokens passé comme cible est refusé avant toute écriture", () => {
  const tokens = { $extensions: { "com.ucm.formatVersion": 3 }, a: { b: { $type: "number", $value: 4 }, alias: { $type: "number", $value: "{a.b}" } } };
  const texte = JSON.stringify(tokens);
  for (const arguments_ of [["tokens.json"], ["a.ts", "TOKENS.JSON"]]) {
    const { code, erreur, relus } = lancer({ "tokens.json": texte, "a.ts": "const x = \"{a.b}\";\n" }, arguments_.map((nom) => (nom === "TOKENS.JSON" && process.platform === "linux" ? "tokens.json" : nom)), { tokens });
    assert.equal(code, 2, erreur);
    assert.match(erreur, /que la commande lit/);
    assert.equal(relus["tokens.json"], texte);
    assert.equal(relus["a.ts"], "const x = \"{a.b}\";\n", "aucun fichier du lot n'est réécrit");
  }
});

test("G10: un fichier CRLF avec BOM garde ses fins de ligne et son BOM", () => {
  const { code, relus } = lancer({ "a.ts": "﻿const x = \"{a.b}\";\r\nconst y = 1;\r\n" }, ["a.ts"]);
  assert.equal(code, 0);
  assert.equal(relus["a.ts"], "﻿const x = \"var(--a-b)\";\r\nconst y = 1;\r\n");
});

test("G11 : une référence passée en argument d'un appel reste, nommée avec fichier et ligne", () => {
  const source = "\nconst x = token(\"{a.b}\");\n";
  const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"]);
  assert.equal(code, 1);
  assert.equal(relus["a.ts"], source);
  assert.match(erreur, /a\.ts:2 : \{a\.b\} reste en place, passée en argument d'un appel/);
});

test("une référence en argument d'un appel reste quel que soit son rang, et une parenthèse sans appel se réécrit", () => {
  for (const source of ['token("color", "{a.b}");', 'lire(ok ? "{a.b}" : "0");', 'cree<string>(1, "{a.b}");', 'o.if("{a.b}");']) {
    const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"]);
    assert.equal(code, 1, source);
    assert.equal(relus["a.ts"], source);
    assert.match(erreur, /passée en argument d'un appel/);
  }
  for (const [avant, apres] of [
    ['const y = ("{a.b}");', 'const y = ("var(--a-b)");'],
    ['const f = () => ("{a.b}");', 'const f = () => ("var(--a-b)");'],
    ['css({ gap: "{a.b}" });', 'css({ gap: "var(--a-b)" });'],
    ['token(1);\nconst z = "{a.b}";', 'token(1);\nconst z = "var(--a-b)";'],
  ]) {
    const { code, relus } = lancer({ "a.ts": avant }, ["a.ts"]);
    assert.equal(relus["a.ts"], apres);
    assert.equal(code, 0);
  }
});

test("une référence à un style de texte entier reste en place : la feuille ne déclare que ses champs", () => {
  const source = 'const t = "{styles.typography.prose}";\n';
  const { code, erreur, relus } = lancer({ "a.ts": source }, ["a.ts"], { tokens: stylesDeVersion4() });
  assert.equal(code, 1);
  assert.equal(relus["a.ts"], source);
  assert.match(erreur, /\{styles\.typography\.prose\} reste en place, sans propriété CSS à ce nom/);
});

test("un tokens.json d'une version future ou sans objet n'est pas lu", () => {
  for (const tokens of [{ ...TOKENS, $extensions: { "com.ucm.formatVersion": 99 } }, null, []]) {
    const { code, relus } = lancer({ "a.ts": 'const x = "{a.b}";' }, ["a.ts"], { tokens });
    assert.equal(code, 2);
    assert.equal(relus["a.ts"], 'const x = "{a.b}";');
  }
});

test("une apostrophe de texte ne masque pas les références qui suivent", () => {
  const { code, relus } = lancer({ "a.tsx": "<p>l'état</p>\nconst x = \"{a.b}\";\n" }, ["a.tsx"]);
  assert.equal(code, 0);
  assert.match(relus["a.tsx"], /"var\(--a-b\)"/);
});

test("G12 : ucm --help liste la commande, et ucm tokens sans sous-commande nomme css, references et sorties", () => {
  const lignes = [];
  executer(["--help"], { ecrire: (t) => lignes.push(t) });
  assert.match(lignes.join("\n"), /ucm tokens references\s+remplace/);
  assert.match(lignes.join("\n"), /ucm tokens references \[--verifier\] <fichiers…>/);
  const alertes = [];
  assert.equal(executer(["tokens"], { racine: tmpdir(), ecrire: () => {}, alerter: (t) => alertes.push(t) }), 2);
  assert.match(alertes.join("\n"), /css, references ou sorties/);
});

for (const extension of ["css", "scss", "less"]) {
  test(`P22 CSS : les valeurs simples et composées d'une feuille ${extension} deviennent var(--nom)`, () => {
    const fichier = `a.${extension}`;
    const source = ".x { color: {a.b}; border: 1px solid {a.c}; box-shadow: 0 0 0 2px {a.b}, inset 0 0 0 1px {a.c}; width: calc({a.b} * 2); }\n";
    const { code, erreur, relus } = lancer({ [fichier]: source }, [fichier]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[fichier], ".x { color: var(--a-b); border: 1px solid var(--a-c); box-shadow: 0 0 0 2px var(--a-b), inset 0 0 0 1px var(--a-c); width: calc(var(--a-b) * 2); }\n");
  });

  test(`P22 CSS : une référence entière perd ses guillemets dans une feuille ${extension}`, () => {
    const fichier = `a.${extension}`;
    const { code, erreur, relus } = lancer({ [fichier]: `.x { background: "{a.b}"; color: '{a.c}'; }` }, [fichier]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[fichier], ".x { background: var(--a-b); color: var(--a-c); }");
  });

  test(`P22 CSS : les blocs et commentaires d'une feuille ${extension} restent en place`, () => {
    const fichier = `a.${extension}`;
    const source = '.x { color: red; } /* {a.b} "{a.c}" */\n';
    const { code, relus } = lancer({ [fichier]: source }, ["--verifier", fichier]);
    assert.equal(code, 0);
    assert.equal(relus[fichier], source);
  });
}

for (const extension of ["scss", "less"]) {
  test(`P22 CSS : un commentaire de ligne ${extension} masque ses références dans calc`, () => {
    const fichier = `a.${extension}`;
    const source = '.x { width: calc( // {a.b}\n {a.c} * 2); }';
    const { code, erreur, relus } = lancer({ [fichier]: source }, [fichier]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[fichier], '.x { width: calc( // {a.b}\n var(--a-c) * 2); }');
  });

  test(`P22 CSS : un commentaire de ligne ${extension} masque ses références`, () => {
    const fichier = `a.${extension}`;
    const source = '.x { // {a.b} "{a.c}"\n color: {a.b}; }';
    const { code, erreur, relus } = lancer({ [fichier]: source }, [fichier]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[fichier], '.x { // {a.b} "{a.c}"\n color: var(--a-b); }');
  });
}

test("P22 CSS : une référence absente reste nommée avec sa ligne", () => {
  const source = ".x {\n color: {absent.token};\n}";
  const { code, erreur, relus } = lancer({ "a.css": source }, ["a.css"]);
  assert.equal(code, 1);
  assert.equal(relus["a.css"], source);
  assert.match(erreur, /a\.css:2 : \{absent\.token\} reste en place, absente de tokens\.json/);
});

test("P22 CSS : --verifier nomme chaque référence restante sans écrire", () => {
  const source = '.x {\n color: {a.b};\n background: "{a.c}";\n}';
  const { code, erreur, relus } = lancer({ "a.css": source }, ["--verifier", "a.css"]);
  assert.equal(code, 1);
  assert.equal(relus["a.css"], source);
  assert.match(erreur, /a\.css:2 : \{a\.b\} reste à remplacer/);
  assert.match(erreur, /a\.css:3 : \{a\.c\} reste à remplacer/);
});

test("P22 CSS : un fichier TSX garde les guillemets de sa référence", () => {
  const { code, relus } = lancer({ "a.tsx": 'const x = "{a.b}";' }, ["a.tsx"]);
  assert.equal(code, 0);
  assert.equal(relus["a.tsx"], 'const x = "var(--a-b)";');
});

test("sans fichier, ou avec un fichier introuvable, la commande sort en 2", () => {
  assert.equal(lancer({}, []).code, 2);
  assert.equal(lancer({}, ["absent.ts"]).code, 2);
});

test("ucm tokens references garde l'expression régulière /\"{a.b}\"/", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-references-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), "{}");
    writeFileSync(join(racine, "tokens.json"), JSON.stringify({
      $extensions: { "com.ucm.formatVersion": 2 },
      a: { b: { $type: "number", $value: 1 } },
    }));
    // Une division ne cache pas la chaîne qui la suit ; une expression régulière garde la sienne.
    const original = "const motif = /\"{a.b}\"/;\nconst moitie = (largeur / 2) / rapport;\n";
    writeFileSync(join(racine, "regex.ts"), original);
    const messages = [];
    const code = tokensReferences(["regex.ts"], {
      racine,
      ecrire: (m) => messages.push(m),
      alerter: (m) => messages.push(m),
    });
    const apres = readFileSync(join(racine, "regex.ts"), "utf8");
    assert.equal(apres, original, `code ${code}, ${messages.join(" | ")}`);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

for (const [extension, signe] of [["scss", "$"], ["less", "@"]]) {
  test(`${extension} : la valeur d'une variable se remplace à la racine, dans un bloc et en argument nommé`, () => {
    const source = `// ${signe}note: {a.b};\n${signe}gap: {a.b};\n.x { ${signe}local: "{a.c}"; margin: {a.b}; }\n@include boite(${signe}marge: {a.b}, ${signe}bord: {a.c});\na:hover { top: 0 }\n`;
    const verifie = lancer({ [`a.${extension}`]: source }, ["--verifier", `a.${extension}`]);
    assert.equal(verifie.code, 1);
    for (const ligne of [2, 3, 4]) assert.match(verifie.erreur, new RegExp(`a\\.${extension}:${ligne}`));
    const { code, relus, erreur } = lancer({ [`a.${extension}`]: source }, [`a.${extension}`]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[`a.${extension}`], source.replace(`${signe}gap: {a.b}`, `${signe}gap: var(--a-b)`).replace('"{a.c}"', "var(--a-c)").replace("margin: {a.b}", "margin: var(--a-b)")
      .replace(`${signe}marge: {a.b}`, `${signe}marge: var(--a-b)`).replace(`${signe}bord: {a.c}`, `${signe}bord: var(--a-c)`));
  });
}

test("une référence hors de la valeur d'une déclaration reste en place et se nomme", () => {
  const source = '.x { @include boite({a.b}); }\n@include texte("{a.c}");\n';
  const { code, relus, erreur } = lancer({ "a.scss": source }, ["a.scss"]);
  assert.equal(code, 1);
  assert.equal(relus["a.scss"], source);
  assert.match(erreur, /a\.scss:1.*\{a\.b\} reste en place, hors de la valeur d'une déclaration/);
  assert.match(erreur, /a\.scss:2.*\{a\.c\} reste en place/);
});

test("une accolade qui ouvre un bloc ou une interpolation n'est pas une référence", () => {
  const source = '.#{a.b} { top: 0 }\n.x{b.absente}\n';
  const { code, relus, erreur } = lancer({ "a.scss": source }, ["a.scss"]);
  assert.equal(code, 0, erreur);
  assert.equal(relus["a.scss"], source);
});

test("un dégradé en losange ne conseille pas de citer un champ", () => {
  const tokens = stylesDeVersion4();
  tokens.styles.gradient = { losange: { $type: "gradient", $value: [{ color: "#ffffff", position: 0 }, { color: "#000000", position: 1 }], $extensions: { "com.ucm.figmaStyle": { gradientType: "GRADIENT_DIAMOND" } } } };
  const { code, erreur } = lancer({ "a.ts": 'const g = "{styles.gradient.losange}";' }, ["a.ts"], { tokens });
  assert.equal(code, 1);
  assert.match(erreur, /\{styles\.gradient\.losange\} reste en place, la feuille de tokens n'écrit aucune propriété pour ce style/);
  assert.doesNotMatch(erreur, /citez/);
});

test("un attribut JSX et le corps d'une flèche ne sont pas des arguments, même dans un appel", () => {
  const sources = {
    "Liste.tsx": 'export const Liste = ({ items }) => <ul>{items.map((item) => <Icon key={item} size="{a.b}" />)}</ul>;',
    "Memo.tsx": 'export const Memo = memo(() => <Icon size="{a.b}" />);',
    "Forward.tsx": 'export const Bouton = forwardRef<HTMLButtonElement, Props>((props, ref) => <button data-gap="{a.b}">Oui, <Icon size="{a.c}" /></button>);',
    "Condition.tsx": 'const taille = useMemo(() => actif ? "{a.b}" : "{a.c}", [actif]);',
    "Rendu.tsx": 'render(<Icon size="{a.b}" />, racine);',
  };
  for (const [fichier, source] of Object.entries(sources)) {
    const { code, relus, erreur } = lancer({ [fichier]: source }, [fichier]);
    assert.equal(code, 0, `${fichier} : ${erreur}`);
    assert.equal(relus[fichier], source.replaceAll("{a.b}", "var(--a-b)").replaceAll("{a.c}", "var(--a-c)"));
  }
});

test("après une flèche, l'argument suivant de l'appel reste en place", () => {
  const source = 'lire(() => 1, "{a.b}");';
  const { code, relus, erreur } = lancer({ "a.ts": source }, ["a.ts"]);
  assert.equal(code, 1);
  assert.match(erreur, /argument d'un appel/);
  assert.equal(relus["a.ts"], source);
});

test("le // d'une url() sans guillemets n'ouvre pas de commentaire en .scss et .less", () => {
  for (const fichier of ["a.scss", "a.less"]) {
    const source = ".h { background: url(https://exemple.fr/i.png) no-repeat; color: {a.b}; } // {a.c}\n.i { background: url(//exemple.fr/*.png); color: {a.c}; }\n";
    const { code, relus, erreur } = lancer({ [fichier]: source }, [fichier]);
    assert.equal(code, 0, erreur);
    assert.equal(relus[fichier], source.replaceAll("color: {a.b}", "color: var(--a-b)").replaceAll("color: {a.c}", "color: var(--a-c)"));
    assert.equal(lancer({ [fichier]: source }, ["--verifier", fichier]).code, 1);
  }
});
