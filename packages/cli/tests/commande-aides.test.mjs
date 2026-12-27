/**
 * `ucm aides` sur des repositories temporaires : la liste et l'origine de chaque
 * écriture, une aide en entier, et la copie d'une écriture par défaut.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { aides, catalogueDesAides, lireAide } from "../src/aides.mjs";
import { lireConventions } from "../src/conventions.mjs";
import { CONVENTIONS } from "../src/fichiers-du-consommateur.mjs";
import { executer } from "../src/ucm.mjs";

function lancer(racine, arguments_) {
  const log = [];
  const erreurs = [];
  const code = aides(arguments_, { racine, ecrire: (texte) => log.push(texte), alerter: (texte) => erreurs.push(texte) });
  return { code, log: log.join("\n"), erreur: erreurs.join("\n") };
}

function lancerAvec(racine, arguments_, catalogue) {
  const log = [];
  const erreurs = [];
  const code = aides(arguments_, { racine, catalogue, ecrire: (texte) => log.push(texte), alerter: (texte) => erreurs.push(texte) });
  return { code, log: log.join("\n"), erreur: erreurs.join("\n") };
}

function repository(conventions) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-aides-"));
  writeFileSync(join(racine, "ucm.config.json"), "{}");
  if (conventions !== undefined) {
    mkdirSync(join(racine, ".ucm"), { recursive: true });
    writeFileSync(join(racine, ".ucm", "conventions.md"), conventions);
  }
  return racine;
}

test("la liste nomme chaque aide, sa caractéristique et l'origine de son écriture", () => {
  const racine = repository("Stack : CSS.\n\n## contour-ring\nClasse `ring`.\n\n## icone-composant\n`Icone`.\n");
  try {
    const { code, log } = lancer(racine, []);
    assert.equal(code, 0);
    assert.match(log, new RegExp(`^${catalogueDesAides().size} aides, écritures d'après \\.ucm/conventions\\.md :$`, "m"));
    assert.match(log, /^ {2}composant +toujours +conventions, texte de tête$/m);
    assert.match(log, /^ {2}contour-ring +contour-ring +conventions$/m);
    assert.match(log, /^ {2}contour-border +contour-border +UCM$/m);
    assert.match(log, /^ {2}icone-composant +icone +ancrage répondu$/m);
    assert.match(log, /^ {2}focus-clavier +focus +UCM$/m);
    assert.match(log, /^ {2}identifiants +toujours +ancrage sans réponse ; le texte de tête ne répond pas$/m);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("une anomalie des conventions s'imprime avant la liste", () => {
  const racine = repository("## inconnue\nx\n");
  try {
    const { log } = lancer(racine, []);
    assert.ok(log.startsWith("⚠ .ucm/conventions.md : La section « inconnue » ne nomme aucune aide."));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("une aide s'imprime avec son sens, son écriture par défaut et sa preuve ; un ancrage sans écriture", () => {
  const racine = repository();
  try {
    const ring = lancer(racine, ["contour-ring"]);
    assert.equal(ring.code, 0);
    assert.match(ring.log, /^# contour-ring\n\n## Sens\n/);
    assert.match(ring.log, /## Écriture par défaut\n\n`inLayout` concerne seulement le rôle `border`/);
    assert.match(ring.log, /`box-shadow: inset 0 0 0 <width> <color>`/);
    assert.match(ring.log, /## Preuve\n\nRelecture/);

    const ancrage = lancer(racine, ["identifiants"]);
    assert.doesNotMatch(ancrage.log, /Écriture par défaut/);

    assert.equal(lancer(racine, ["inconnue"]).code, 2);
    assert.equal(lancer(racine, ["contour-ring", "--autre"]).code, 2);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("--personnaliser ajoute la section marquée à la fin du fichier, puis refuse d'écrire une seconde fois", () => {
  const racine = repository("Stack : CSS.\n");
  const chemin = join(racine, ".ucm", "conventions.md");
  try {
    const premier = lancer(racine, ["contour-ring", "--personnaliser"]);
    assert.equal(premier.code, 0);
    const version = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
    const ecrit = readFileSync(chemin, "utf8");
    assert.match(ecrit, new RegExp(`^Stack : CSS\\.\\n\\n## contour-ring\\n<!-- ucm:copie contour-ring ${version.replaceAll(".", "\\.")} [0-9a-f]{8} -->\\n\\n\`inLayout\` concerne seulement le rôle \`border\``));

    const second = lancer(racine, ["contour-ring", "--personnaliser"]);
    assert.equal(second.code, 0);
    assert.match(second.log, /porte déjà une section « contour-ring » : rien n'est écrit/);
    assert.equal(readFileSync(chemin, "utf8"), ecrit);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("--personnaliser refuse l'aide composant, dont l'écriture est le texte de tête", () => {
  const racine = repository("Stack : CSS.\n");
  const chemin = join(racine, ".ucm", "conventions.md");
  try {
    const refuse = lancer(racine, ["composant", "--personnaliser"]);
    assert.equal(refuse.code, 2);
    assert.match(refuse.erreur, /le texte avant la première section de \.ucm\/conventions\.md est l'écriture de l'aide composant/);
    assert.equal(readFileSync(chemin, "utf8"), "Stack : CSS.\n");
    assert.doesNotMatch(lancer(racine, []).log, /⚠/);

    const dehors = lancer(racine, ["contour-ring", "--personnaliser", ".."]);
    assert.equal(dehors.code, 2);
    assert.match(dehors.erreur, /\.\. est hors du repository/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("--personnaliser vise le fichier le plus proche du chemin donné, et refuse sans fichier", () => {
  const racine = repository();
  try {
    assert.equal(lancer(racine, ["contour-ring", "--personnaliser"]).code, 2);

    mkdirSync(join(racine, "apps", "web", ".ucm"), { recursive: true });
    writeFileSync(join(racine, "apps", "web", ".ucm", "conventions.md"), "Web.\n");
    const { code, log } = lancer(racine, ["focus-clavier", "--personnaliser", "apps/web/src"]);
    assert.equal(code, 0);
    assert.match(log, /apps\/web\/\.ucm\/conventions\.md : section « focus-clavier » ajoutée/);
    assert.match(readFileSync(join(racine, "apps", "web", ".ucm", "conventions.md"), "utf8"), /## focus-clavier\n<!-- ucm:copie focus-clavier /);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("ucm aides passe par l'aiguillage, et l'aide de la CLI la nomme", () => {
  const lignes = [];
  assert.equal(executer(["aides", "rotation"], { racine: tmpdir(), ecrire: (texte) => lignes.push(texte) }), 0);
  assert.match(lignes.join("\n"), /^# rotation/);
  executer(["--help"], { ecrire: (texte) => lignes.push(texte) });
  assert.match(lignes.join("\n"), /ucm aides \[<aide> \[--personnaliser/);
});

test("l'archive de la CLI publie les aides et la procédure", () => {
  const dossier = join(dirname(fileURLToPath(import.meta.url)), "..");
  const sortie = execFileSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: dossier,
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: ["ignore", "pipe", "ignore"],
  });
  // npm 11 rend un tableau, npm 12 un objet indexé par nom de paquet.
  const rendu = JSON.parse(sortie);
  const archive = Array.isArray(rendu) ? rendu[0] : rendu["@ucm-kit/cli"];
  const fichiers = archive.files.map(({ path }) => path.split("\\").join("/"));
  assert.ok(fichiers.includes("procedure.md"), "procedure.md manque à l'archive");
  assert.ok(fichiers.includes("aides/contour-ring.md"), "aides/ manque à l'archive");
});

test("Q1 : lireAide rend la section Question, vide si elle manque", () => {
  const avec = lireAide("---\naide: a\nquand: toujours\n---\n\n## Question\n\nQuel outil ?\n\n## Sens\n\nS.\n");
  assert.equal(avec.question, "Quel outil ?");
  assert.equal(avec.sens, "S.");
  assert.equal(lireAide("---\naide: a\nquand: toujours\n---\n\n## Sens\n\nS.\n").question, "");
});

test("Q2 : sans écritures par défaut, un texte de tête avec « Contrôle : » sans section controles est une anomalie, sans changer le code", () => {
  const racine = repository("ecritures-par-defaut: non\nStack : TS.\nContrôle : `npx tsc --noEmit`\n");
  const parDefaut = repository("Stack : TS.\nContrôle : `npx tsc --noEmit`\n");
  try {
    assert.doesNotMatch(lancer(parDefaut, []).log, /^⚠/m, "l'écriture par défaut de controles répond à la question");
    const { code, log } = lancer(racine, []);
    assert.equal(code, 0);
    assert.match(log, /^⚠ \.ucm\/conventions\.md : Le texte de tête nomme `npx tsc --noEmit` par « Contrôle : » : la ligne s'applique à l'aide `composant` et ne répond pas à la question `controles`, qui attend une section `## controles`\.$/m);
  } finally {
    rmSync(racine, { recursive: true, force: true });
    rmSync(parDefaut, { recursive: true, force: true });
  }
});

test("Q2b : le commentaire d'ucm init dit la place de la ligne Contrôle, et sa lecture s'y accorde", () => {
  assert.match(CONVENTIONS, /Avant la première section, elle s'applique à\nl'aide `composant` et ne répond pas à la question `controles`/);
  const exemple = CONVENTIONS.replace(/^<!--[\s\S]*?Exemple :\n/, "").replace(/-->\s*$/, "");
  const racine = repository(exemple);
  try {
    assert.doesNotMatch(lancer(racine, []).log, /^⚠/m);
    const lues = lireConventions(exemple, catalogueDesAides());
    assert.deepEqual(lues.sections.get("contour-ring").controles, ["npm run lint:css"]);
    assert.deepEqual(lues.anomalies, []);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("Q3 : un ancrage sans section, sous un texte de tête non vide, dit que le texte de tête ne répond pas", () => {
  const racine = repository("Stack : TS.\n");
  const vide = repository("");
  try {
    assert.match(lancer(racine, []).log, /^ {2}identifiants +toujours +ancrage sans réponse ; le texte de tête ne répond pas$/m);
    assert.match(lancer(vide, []).log, /^ {2}identifiants +toujours +ancrage sans réponse$/m);
  } finally {
    rmSync(racine, { recursive: true, force: true });
    rmSync(vide, { recursive: true, force: true });
  }
});

test("Q4 : --personnaliser d'un ancrage écrit la question dans le commentaire du gabarit", () => {
  const racine = repository("Stack : TS.\n");
  const catalogue = new Map([
    ["demo", lireAide("---\naide: demo\nquand: toujours\n---\n\n## Question\n\nQuel outil ?\n\n## Sens\n\nS.\n\n## Preuve\n\nP.\n")],
  ]);
  try {
    assert.equal(lancerAvec(racine, ["demo", "--personnaliser"], catalogue).code, 0);
    assert.match(readFileSync(join(racine, ".ucm", "conventions.md"), "utf8"),
      /## demo\n<!-- ucm:copie demo [^\n]*-->\n\n<!-- Quel outil \? Écrire ici la réponse du repository\. -->\n$/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("ecritures-par-defaut: non : la liste n'attribue pas à UCM l'écriture de focus-clavier", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-aides-"));
  try {
    writeFileSync(join(racine, "ucm.config.json"), "{}");
    mkdirSync(join(racine, ".ucm"), { recursive: true });
    writeFileSync(join(racine, ".ucm", "conventions.md"), "ecritures-par-defaut: non\n\nStack : Swift.\n");
    const log = [];
    const code = aides([], { racine, ecrire: (t) => log.push(t), alerter: (t) => log.push(t) });
    const sortie = log.join("\n");
    assert.equal(code, 0);
    for (const nom of ["focus-clavier", "attributs-natifs", "chargement-feuilles", "controles", "portee-mode"]) {
      const ligne = sortie.split("\n").find((l) => l.trimStart().startsWith(`${nom} `)) ?? "";
      assert.doesNotMatch(ligne, /\sUCM$/, `ligne rendue : « ${ligne.trim()} »`);
    }
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
