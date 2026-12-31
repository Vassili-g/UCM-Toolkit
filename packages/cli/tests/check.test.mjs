/**
 * `ucm check` : ce que la commande ajoute au contrôle, et rien de plus.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CONTRACT_VERSION } from "@ucm-kit/core/format";

import { check, lireArguments, releveDuDiff } from "../src/check.mjs";
import { mesurerLesRangs } from "../src/rangs.mjs";
import { executer } from "../src/ucm.mjs";
import { adaptateurTypeScript } from "../../adapter-typescript/src/index.mjs";
import { BASES_15 } from "../../kit/tests/banc/contrats-15.mjs";
import { stylesDeVersion4 } from "./styles-tokens.mjs";

test("P47 : check refuse une référence absente dans un composé comme dans une feuille simple", () => {
  const resultats = [];
  for (const compose of [false, true]) {
    const tokens = stylesDeVersion4();
    tokens.styles.typography.prose.$value = compose
      ? { ...tokens.styles.typography.prose.$value, fontSize: "{absent.taille}" }
      : "{absent.taille}";
    const racine = repoJouet({ composants: {}, tokens });
    try { resultats.push(lancer(racine)); }
    finally { rmSync(racine, { recursive: true, force: true }); }
  }
  for (const { code, tout } of resultats) {
    assert.equal(code, 1, tout);
    assert.match(tout, /absent\.taille/);
  }
  assert.equal(resultats[0].tout, resultats[1].tout);
});

test("P47 : check conserve le résultat de version 3 sans styles", () => {
  const resultats = [3, 4].map((version) => {
    const tokens = { ...TOKENS, $extensions: { "com.ucm.formatVersion": version } };
    const racine = repoJouet({ tokens });
    try { return lancer(racine); }
    finally { rmSync(racine, { recursive: true, force: true }); }
  });
  assert.equal(resultats[0].code, 0, resultats[0].tout);
  assert.deepEqual(resultats[0], resultats[1]);
});

for (const cas of ["fichier", "index", "sans-interface", "absente"]) {
  test(`check compare une pièce dans un repository temporaire, cas ${cas}`, () => {
    const document = BASES_15.base();
    const racine = repoJouet({ composants: { Hublot: document } });
    try {
      writeFileSync(join(racine, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, jsx: "react-jsx", module: "ESNext", moduleResolution: "bundler" } }));
      const dossier = join(racine, "components", "Hublot");
      const source = cas === "index" ? "./index" : "./Volet";
      writeFileSync(join(dossier, "Hublot.tsx"), `import { Volet } from '${source}';
export interface HublotProps { visible?: boolean }
export function Hublot({visible = false}: HublotProps) { return <Volet visible={visible} />; }`);
      if (cas !== "absente") writeFileSync(join(dossier, "Volet.tsx"), `${cas === "sans-interface" ? "" : "interface VoletProps { visible?: boolean }"}
export function Volet({visible = false}${cas === "sans-interface" ? "" : ": VoletProps"}) { return <span hidden={!visible} />; }`);
      if (cas === "index") writeFileSync(join(dossier, "index.ts"), "export { Volet } from './Volet';");
      const { code, tout } = lancer(racine, [], adaptateurTypeScript);
      assert.equal(code, 0, tout);
      assert.doesNotMatch(tout, /code en écart|contrat invalide/);
      if (cas === "absente") assert.match(tout, /Volet.*non comparée/);
      else assert.doesNotMatch(tout, /non comparée/);
    } finally { rmSync(racine, { recursive: true, force: true }); }
  });
}

/** Contrat 14.0 minimal et valide, citant une seule référence de token. */
function contrat(nom) {
  return {
    name: nom,
    meta: {
      contractVersion: CONTRACT_VERSION,
      exportedAt: "2026-01-01T00:00:00.000Z",
      figma: { fileName: "f", nodeId: "1:1" },
      coverage: { portable: "complete" },
    },
    viewStructures: {
      st1: {
        layout: "flex-row",
        sizing: { width: "fit-content", height: "fit-content" },
        children: [{ slot: "label", tokens: { color: "{couleurs.texte.principal}" } }],
      },
    },
    variantViews: { v1: { structure: "st1" } },
    variants: [{ nodeId: "1:2", figmaName: "Default", values: {}, tokens: {}, view: "v1" }],
    structure: { view: "st1" },
    rendering: { roles: {} },
  };
}

const TOKENS = { couleurs: { texte: { principal: { $type: "color", $value: "#111111" } } } };

/**
 * Un repository jouet aux emplacements par défaut : `components/` et
 * `tokens.json`, sans `ucm.config.json`. C'est le repo du critère de réussite
 * n° 1 (un dossier de contrats et rien d'autre), donc celui qu'il faut
 * éprouver en premier.
 */
function repoJouet({ composants = { Widget: contrat("Widget") }, tokens = TOKENS } = {}) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-check-"));
  writeFileSync(join(racine, "tokens.json"), JSON.stringify(tokens, null, 2), "utf8");
  for (const [nom, document] of Object.entries(composants)) {
    const dossier = join(racine, "components", nom);
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, `${nom}.contract.json`), JSON.stringify(document, null, 2), "utf8");
  }
  return racine;
}

/** Lance `check` en recueillant les trois flux séparément. */
function lancer(racine, arguments_ = [], adaptateur = undefined) {
  const sortie = { log: [], warn: [], error: [] };
  const code = check(arguments_, {
    racine,
    adaptateur,
    ecrire: (texte) => sortie.log.push(texte),
    avertir: (texte) => sortie.warn.push(texte),
    alerter: (texte) => sortie.error.push(texte),
  });
  return { code, sortie, tout: [...sortie.log, ...sortie.warn, ...sortie.error].join("\n") };
}

for (const chemin of ['tokens.json', 'ucm.config.json', '.ucm/derogations.json', 'components/Widget/Widget.contract.json']) {
  for (const lien of [false, true]) {
    test(`--report préserve son entrée ${chemin}${lien ? ' même sous un autre nom' : ''}`, () => {
      const racine = repoJouet();
      try {
        writeFileSync(join(racine, 'ucm.config.json'), '{}');
        mkdirSync(join(racine, '.ucm'), { recursive: true });
        writeFileSync(join(racine, '.ucm/derogations.json'), '{"derogations":[]}');
        const avant = readFileSync(join(racine, chemin), 'utf8');
        const destination = lien ? 'rapport.md' : chemin;
        if (lien) linkSync(join(racine, chemin), join(racine, destination));
        const { code, tout } = lancer(racine, ['--report', destination]);
        assert.equal(readFileSync(join(racine, chemin), 'utf8'), avant);
        assert.equal(code, 2);
        assert.match(tout, /--report/);
      } finally {
        rmSync(racine, { recursive: true, force: true });
      }
    });
  }
}

test("--report refuse l'implémentation d'un contrat, qui est une entrée du contrôle", () => {
  const racine = repoJouet();
  try {
    writeFileSync(join(racine, 'ucm.config.json'), JSON.stringify({ implementation: '{id}.tsx' }));
    writeFileSync(join(racine, 'Widget.tsx'), 'export const Widget = 1;\n');
    const { code, tout } = lancer(racine, ['--report', 'Widget.tsx']);
    assert.equal(readFileSync(join(racine, 'Widget.tsx'), 'utf8'), 'export const Widget = 1;\n');
    assert.equal(code, 2);
    assert.match(tout, /--report désigne une entrée du contrôle/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un repository aux emplacements par défaut est contrôlé sans configuration", () => {
  const racine = repoJouet();
  try {
    const { code, tout } = lancer(racine);

    assert.equal(code, 0);
    assert.match(tout, /Widget\.contract\.json/);
    assert.match(tout, /✓ Contrats valides\./);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("l'architecture de tokens.json se lit en information : le rapport la décrit et la commande sort en 0", () => {
  const px = (value) => ({ $type: "dimension", $value: { value, unit: "px" } });
  const racine = repoJouet({ tokens: { ...TOKENS, layouts: { sizing: { 1: px(4), 2: px(4) } } } });
  try {
    const { code, sortie } = lancer(racine, ["--report", "rapport.md"]);
    const rapport = readFileSync(join(racine, "rapport.md"), "utf8");

    assert.equal(code, 0);
    assert.match(rapport, /^## ✅ Aucun blocage détecté$/m);
    assert.match(rapport, /^### ℹ️ L'architecture de `tokens.json` s'écarte de celle d'UCM \(2 écarts\)$/m);
    assert.match(rapport, /^- Crans d'une échelle qui valent la même chose \(1\) : `sizing`, mode `base`, 2 crans à 4$/m);
    assert.match(sortie.log.join("\n"), /ℹ 2 écarts d'architecture dans tokens\.json/);
    assert.match(sortie.log.join("\n"), /✓ Contrats valides\./);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * Le 1 et le 2 ne se confondent jamais : un workflow qui les mélangerait ferait
 * lire « votre export est en défaut » à quelqu'un dont le seul tort est une
 * faute de frappe.
 */
test("un contrat cassé sort en 1, une invocation fautive en 2", () => {
  const casse = contrat("Widget");
  delete casse.rendering;
  const racine = repoJouet({ composants: { Widget: casse } });
  try {
    assert.equal(lancer(racine).code, 1, "des contrôles ont échoué");
    assert.equal(lancer(racine, ["--inconnu"]).code, 2, "je n'ai pas compris");
    assert.equal(lancer(racine, ["--report"]).code, 2, "un drapeau sans sa valeur");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un drapeau suivi d'un autre drapeau est une valeur oubliée, pas une valeur", () => {
  assert.match(lireArguments(["--base", "--report", "x"]).erreur, /--base attend une valeur/);
  assert.deepEqual(lireArguments(["--base", "abc123"]).options, { base: "abc123", report: null });
  assert.deepEqual(lireArguments([]).options, { base: null, report: null });
});

/**
 * Le terminal, toujours ; le fichier, seulement sur demande. Écrire toujours
 * laisserait un rapport non versionné dans la copie de travail après chaque
 * exécution, qui ferait croire à un rapport frais.
 */
test("le rapport ne s'écrit que sur --report, et le terminal parle quand même", () => {
  const racine = repoJouet();
  try {
    const sansFichier = lancer(racine);
    assert.equal(existsSync(join(racine, "ci-report.md")), false);
    assert.notEqual(sansFichier.tout, "");

    assert.equal(lancer(racine, ["--report", "ci-report.md"]).code, 0);
    const rapport = readFileSync(join(racine, "ci-report.md"), "utf8");
    assert.match(rapport, /^## ✅ Aucun blocage détecté$/m);
    assert.ok(rapport.endsWith("\n"), "un fichier markdown se termine par une ligne");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("--report crée le dossier du chemin demandé", () => {
  const racine = repoJouet();
  try {
    assert.equal(lancer(racine, ["--report", "rapports/ucm/dernier.md"]).code, 0);
    assert.ok(existsSync(join(racine, "rapports", "ucm", "dernier.md")));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * Une configuration présente et mal formée arrête la commande. Retomber sur les
 * défauts ferait chercher les contrats ailleurs et rendre un rapport vert sur
 * un repository qu'on n'a pas regardé.
 *
 * *Aucun rapport n'est écrit, et c'est voulu :* formuler ici un diagnostic de
 * designer remettrait du vocabulaire de rapport dans l'outil, ce que la scission vient
 * d'en sortir. Le filet du workflow couvre exactement ce cas : rapport absent,
 * message minimal publié.
 */
test("une configuration refusée sort en 2 sans écrire de rapport", () => {
  const racine = repoJouet();
  try {
    writeFileSync(join(racine, "ucm.config.json"), '{"components": 12}', "utf8");
    const { code, sortie } = lancer(racine, ["--report", "ci-report.md"]);

    assert.equal(code, 2);
    assert.match(sortie.error.join("\n"), /ucm\.config\.json : components/);
    assert.equal(existsSync(join(racine, "ci-report.md")), false);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("une configuration qui déplace les contrats est suivie", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-check-"));
  try {
    mkdirSync(join(racine, "src", "ui", "Widget"), { recursive: true });
    writeFileSync(
      join(racine, "src", "ui", "Widget", "Widget.contract.json"),
      JSON.stringify(contrat("Widget")),
      "utf8",
    );
    mkdirSync(join(racine, "design"), { recursive: true });
    writeFileSync(join(racine, "design", "tokens.json"), JSON.stringify(TOKENS), "utf8");
    writeFileSync(
      join(racine, "ucm.config.json"),
      JSON.stringify({ components: "src/ui", tokens: "design/tokens.json" }),
      "utf8",
    );

    const { code, tout } = lancer(racine);
    assert.equal(code, 0);
    assert.match(tout, /Widget\.contract\.json/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * **Aucun repli silencieux quand `git` échoue.** Sans relevé, le périmètre
 * s'ouvrirait à tous les contrats et le rapport parlerait de composants que la
 * pull request ne touche pas : le défaut même que le périmètre supprime.
 */
test("un diff impossible arrête la commande au lieu d'élargir le périmètre", () => {
  const racine = repoJouet();
  try {
    const { code, sortie } = lancer(racine, ["--base", "0000000000000000000000000000000000000000"]);

    assert.equal(code, 2);
    assert.match(sortie.error.join("\n"), /Le diff depuis « 0000000/);
    assert.match(sortie.error.join("\n"), /profondeur du checkout/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * Le relevé sur un vrai dépôt git, pas sur un simulacre : ce qui est en cause
 * est la syntaxe exacte que `git diff` accepte, et un faux `git` prouverait
 * qu'on sait écrire un faux `git`.
 */
/** Les commandes Git et le premier commit des deux repositories de périmètre. */
function commandesGit(racine) {
  return (...arguments_) => execFileSync("git", arguments_, { cwd: racine, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function commiterLaBase(git) {
  git("init", "-q");
  git("config", "user.email", "essai@example.invalid");
  git("config", "user.name", "Essai");
  git("add", "-A");
  git("commit", "-qm", "base");
  return git("rev-parse", "HEAD").trim();
}

test("le diff relève tout ce que la demande touche, et le sort du fichier de tokens", () => {
  const racine = repoJouet();
  const git = commandesGit(racine);
  try {
    const base = commiterLaBase(git);

    mkdirSync(join(racine, "components", "Autre"), { recursive: true });
    writeFileSync(
      join(racine, "components", "Autre", "Autre.contract.json"),
      JSON.stringify(contrat("Autre")),
      "utf8",
    );
    writeFileSync(
      join(racine, "components", "Widget", "Widget.tsx"),
      "export const Widget = null;\n",
      "utf8",
    );
    git("add", "-A");
    git("commit", "-qm", "un export");

    const releve = releveDuDiff(racine, base, "tokens.json");
    assert.match(releve.cheminsModifies, /components\/Autre\/Autre\.contract\.json/);
    // Le relevé ne filtre plus sur `*.contract.json` : sans le fichier
    // d'implémentation, le noyau ne verrait pas l'écart qu'une demande ouvre
    // dans le code seul, et la conformité repartirait au vert sans un mot.
    assert.match(releve.cheminsModifies, /components\/Widget\/Widget\.tsx/);
    assert.equal(releve.tokensModifies, false, "cette pull request ne touche pas les tokens");

    writeFileSync(join(racine, "tokens.json"), JSON.stringify({ ...TOKENS, autre: {} }), "utf8");
    git("add", "-A");
    git("commit", "-qm", "des tokens");
    assert.equal(releveDuDiff(racine, base, "tokens.json").tokensModifies, true);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * Un faux `git` qui répond au premier appel (`--name-only`) et au second
 * (`--quiet`) séparément : le statut de sortie de `--quiet` est ce qui est testé.
 */
function gitSimule({ liste, quiet }) {
  return (_commande, arguments_) => {
    const reponse = arguments_.includes("--quiet") ? quiet : liste;
    if (reponse instanceof Error) throw reponse;
    return reponse;
  };
}

function echecGit(statut, message = "git a échoué") {
  return Object.assign(new Error(message), statut === undefined ? { code: "ENOENT" } : { status: statut });
}

test("`git diff --quiet` : 0 veut dire aucun changement, 1 un changement", () => {
  const sans = releveDuDiff("r", "base", "tokens.json", gitSimule({ liste: "a\0", quiet: "" }));
  assert.equal(sans.tokensModifies, false);
  assert.equal(sans.erreur, undefined);
  const avec = releveDuDiff("r", "base", "tokens.json", gitSimule({ liste: "a\0", quiet: echecGit(1) }));
  assert.equal(avec.tokensModifies, true);
  assert.equal(avec.erreur, undefined);
});

test("`git diff --quiet` : un statut autre que 0 et 1, ou un échec de lancement, est un relevé raté", () => {
  for (const echec of [echecGit(128, "bad revision"), echecGit(undefined, "spawn git ENOENT")]) {
    const releve = releveDuDiff("r", "base", "tokens.json", gitSimule({ liste: "a\0", quiet: echec }));
    assert.match(releve.erreur, /relevé des tokens « tokens\.json » depuis « base » a échoué/);
    assert.match(releve.erreur, new RegExp(echec.message));
    assert.equal(releve.tokensModifies, undefined);
  }
});

test("`git diff --name-only` : tout échec, quel que soit le statut, est un relevé raté", () => {
  for (const statut of [0, 1, 128, undefined]) {
    const releve = releveDuDiff("r", "base", "tokens.json", gitSimule({ liste: echecGit(statut), quiet: "" }));
    assert.match(releve.erreur, /Le diff depuis « base » a échoué/);
    assert.equal(releve.cheminsModifies, undefined);
  }
});

/**
 * Le périmètre limite les états informatifs aux contrats de la pull request :
 * un export de Widget ne doit pas reparler d'un Autre déjà fusionné.
 */
test("le périmètre tait les états informatifs des contrats que la PR ne touche pas", () => {
  const racine = repoJouet({
    composants: { Widget: contrat("Widget"), Autre: contrat("Autre") },
  });
  const git = commandesGit(racine);
  try {
    const base = commiterLaBase(git);

    const reexporte = contrat("Widget");
    reexporte.meta.exportedAt = "2026-02-02T00:00:00.000Z";
    writeFileSync(
      join(racine, "components", "Widget", "Widget.contract.json"),
      JSON.stringify(reexporte, null, 2),
      "utf8",
    );
    git("add", "-A");
    git("commit", "-qm", "reexport de Widget");

    assert.equal(lancer(racine, ["--base", base, "--report", "ci-report.md"]).code, 0);
    const rapport = readFileSync(join(racine, "ci-report.md"), "utf8");

    // Les deux contrats sont contrôlés (la validation reste globale) mais
    // seul celui que la PR modifie a le droit de parler dans les états
    // informatifs. Ici : l'implémentation absente.
    assert.match(rapport, /2 contrats et 2 références de token contrôlés/);
    assert.match(rapport, /`Widget\.contract\.json`/);
    assert.doesNotMatch(rapport, /`Autre\.contract\.json`/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("`ucm check` est atteignable depuis l'aiguillage, avec son code de sortie", async () => {
  const racine = repoJouet();
  try {
    const muet = () => {};
    assert.equal(
      await executer(["check"], { racine, ecrire: muet, avertir: muet, alerter: muet }),
      0,
    );
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

for (const [nom, echoue] of [["absent", undefined], ["en chaîne", "true"], ["en nombre", 1]]) {
  test(`un verdict de tests transmis avec « echoue » ${nom} est refusé comme illisible`, async () => {
    const racine = repoJouet();
    try {
      const alertes = [];
      const muet = () => {};
      const code = await executer(["check"], {
        racine,
        env: { UCM_ECHECS_DE_TESTS: JSON.stringify({ echoue, echecs: [{ fichier: "a.test.mjs", composant: null, assertion: true, test: "t" }] }) },
        ecrire: muet,
        avertir: muet,
        alerter: (texte) => alertes.push(texte),
      });
      assert.equal(code, 2);
      assert.match(alertes.join("\n"), /UCM_ECHECS_DE_TESTS est illisible/);
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });
}

test("un verdict de tests transmis par la stack atteint le rapport", async () => {
  const racine = repoJouet();
  try {
    const sortie = [];
    const code = await executer(["check", "--report", "ci-report.md"], {
      racine,
      env: {
        UCM_ECHECS_DE_TESTS: JSON.stringify({
          echoue: true,
          echecs: [{ fichier: "scripts/parite.test.mjs", composant: null, assertion: true, test: "un garde-fou" }],
        }),
      },
      ecrire: (texte) => sortie.push(texte),
      avertir: (texte) => sortie.push(texte),
      alerter: (texte) => sortie.push(texte),
    });

    assert.equal(code, 1);
    assert.match(readFileSync(join(racine, "ci-report.md"), "utf8"), /Un garde-fou du repository est en échec/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

/**
 * P6, lot 2.1 : le terminal dit les constats du code. L'adaptateur est factice :
 * il suffit de prouver ce que `check` en tire, le relevé réel étant éprouvé par
 * la recette (`recette.test.mjs`).
 */
const adaptateurSansCode = {
  lireApiPublique: () => new Map(),
  nomInterfaceAttendue: () => "WidgetProps",
  ecartsDeParite: () => ({
    implementationAbsente: false,
    implementationNonLue: null,
    interfaceAbsente: null,
    fonctionAbsente: null,
    manquantes: [],
    typesIncorrects: [],
    valeursNonImplementees: [],
    booleensNonUtilises: [],
    enumsSansEffet: [],
    compositionsIncorrectes: [],
  }),
};

/** Un repository jouet dont `Widget.tsx` existe, avec l'implémentation `.tsx` déclarée. */
function repoAvecCode(source) {
  const racine = repoJouet();
  writeFileSync(join(racine, "ucm.config.json"), JSON.stringify({ implementation: "{dir}/{id}.tsx" }), "utf8");
  writeFileSync(join(racine, "components", "Widget", "Widget.tsx"), source, "utf8");
  return racine;
}

test("un adaptateur sans lecteur du code laisse le code non vérifié, et le terminal le dit", () => {
  const racine = repoAvecCode("export function Widget() { return null; }\n");
  try {
    const sortie = { log: [], warn: [], error: [] };
    const code = check([], {
      racine,
      adaptateur: adaptateurSansCode,
      ecrire: (texte) => sortie.log.push(texte),
      avertir: (texte) => sortie.warn.push(texte),
      alerter: (texte) => sortie.error.push(texte),
    });
    const tout = [...sortie.log, ...sortie.warn, ...sortie.error].join("\n");

    assert.equal(code, 1, tout);
    assert.match(tout, /Widget\.contract\.json : .*code non vérifié/);
    assert.match(tout, /l'adaptateur TypeScript installé ne sait pas lire le code des composants/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un constat du code sort en 1 et le terminal donne le fichier, la ligne et la commande", () => {
  const source = 'export function Widget() { return null; }\nexport const style = { color: "#ff0000" };\n';
  const racine = repoAvecCode(source);
  try {
    const debut = source.indexOf('"#ff0000"');
    const adaptateur = {
      ...adaptateurSansCode,
      lecteurDuCode: {
        extensions: [".tsx"],
        releverUsages: () => ({
          chaines: [],
          declarations: [{ propriete: "color", valeur: "#ff0000", debut, fin: debut + 9, contexte: "style" }],
          variables: [],
          directives: [],
          lecture: { complete: true, erreurs: 0 },
        }),
        fichiersDuComposant: (implementation) => ({ fichiers: [implementation], lecture: { complete: true, erreurs: 0 } }),
      },
    };
    const sortie = { log: [], warn: [], error: [] };
    const code = check([], {
      racine,
      adaptateur,
      ecrire: (texte) => sortie.log.push(texte),
      avertir: (texte) => sortie.warn.push(texte),
      alerter: (texte) => sortie.error.push(texte),
    });
    const erreurs = sortie.error.join("\n");

    assert.equal(code, 1, erreurs);
    assert.match(erreurs, /✗ Widget : `components\/Widget\/Widget\.tsx` ligne 2 : `color` reçoit `#ff0000`/);
    assert.match(erreurs, /npx @ucm-kit\/cli deroger Widget valeur-en-dur components\/Widget\/Widget\.tsx '#ff0000' --motif "…"/);
    assert.match(erreurs, /Un développeur doit mettre le code à jour, ou lancer la commande donnée sous l'écart\. La fusion reste bloquée\./);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("check imprime la source de dépendance non vérifiée d'un contrat 15.0, que la fenêtre de lecture accepte", async () => {
  const { CAS_CONFORMES } = await import("../../kit/tests/banc/cas-conformes.mjs");
  const document = CAS_CONFORMES.find((c) => c.id === "codex-Q-dependance-exposee").contrat();
  const racine = repoJouet({ composants: { Aurore: document } });
  try {
    const { code, tout } = lancer(racine, ["--report", "rapport.md"]);
    assert.equal(code, 1);
    assert.match(tout, /Source de dépendance non vérifiée/);
    assert.match(tout, /pieces\.Coque\.props\.motif\.source/);
    assert.doesNotMatch(tout, /plus récent que ce kit/, 'la 15.0 est dans la fenêtre de lecture');
    assert.match(readFileSync(join(racine, "rapport.md"), "utf8"), /Source de dépendance non vérifiée/);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});

test("check dit une pièce non comparée dans les limites de lecture, sans écart ni blocage, et une seule fois", () => {
  const racine = repoAvecCode("export function Widget() { return null; }\n");
  try {
    const adaptateur = {
      ...adaptateurSansCode,
      lecteurDuCode: {
        extensions: [".tsx"],
        releverUsages: () => ({ chaines: [], declarations: [], variables: [], directives: [], lecture: { complete: true, erreurs: 0 } }),
        fichiersDuComposant: (implementation) => ({ fichiers: [implementation], lecture: { complete: true, erreurs: 0 } }),
      },
      ecartsDeParite: () => ({ ...adaptateurSansCode.ecartsDeParite(), piecesNonComparees: ["Puce"] }),
    };
    const { code, tout } = lancer(racine, [], adaptateur);

    assert.equal(code, 0, tout);
    assert.match(tout, /Widget\.contract\.json : .*code conforme, sauf la pièce `Puce` : non comparée/);
    assert.doesNotMatch(tout, /code en écart/);
    assert.match(tout, /l'adaptateur ne retrouve pas sa déclaration dans le programme TypeScript/);
    assert.equal(tout.split("la pièce `Puce`").length - 1, 1);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

for (const cas of ["collection", "mixte", "exportee", "sans-selection", "dossier", "library", "prefixe-voisin"]) {
  test(`ucm check explique seulement la collection non exportée (${cas})`, () => {
    const document = contrat("Pastille");
    const reference = cas === "exportee" ? "theme.absent" : cas === "prefixe-voisin" ? "branding.primary.fond" : "brand.primary.fond";
    document.viewStructures.st1.children[0].tokens.color = `{${reference}}`;
    if (cas === "mixte") document.viewStructures.st1.children.push({ slot: "icone", tokens: { color: "{theme.absent}" } });
    const selection = {
      collections: [{ prefixe: "theme", ids: ["theme"], exportee: true }],
      libraries: [],
    };
    const collection = { prefixe: "brand", ids: ["brand"], exportee: cas === "dossier", ...(cas === "dossier" ? { dossiers: ["primary"] } : {}) };
    if (cas === "library") selection.libraries.push({ prefixe: "brand", key: "library-brand", exportee: false });
    else selection.collections.push(collection);
    const tokens = { ...TOKENS, ...(cas === "sans-selection" ? {} : { $extensions: { "com.ucm.selection": selection } }) };
    const racine = repoJouet({ composants: { Pastille: document }, tokens });
    try {
      const resultat = lancer(racine, ["--report", "rapport.md"]);
      assert.equal(resultat.code, 1);
      const rapport = readFileSync(join(racine, "rapport.md"), "utf8");
      for (const texte of [rapport, resultat.tout]) {
        if (["collection", "mixte", "library"].includes(cas)) {
          assert.match(texte, /collection non exportée « brand »/);
          assert.match(texte, /mode Tokens d'UCM Exporter, cochez la collection « brand », puis republiez les tokens/);
        } else assert.doesNotMatch(texte, /collection non exportée/);
        if (!["collection", "library"].includes(cas)) assert.match(texte, /remplace.*variables actuelles dans Figma/);
        if (cas === "mixte") assert.match(texte, /theme.absent/);
      }
    } finally { rmSync(racine, { recursive: true, force: true }); }
  });
}

test("un adaptateur qui lève sur le tsconfig.json absent : le terminal et le rapport reprennent sa phrase, sans demander de l'installer", () => {
  const racine = repoAvecCode("export function Widget() { return null; }\n");
  try {
    const phrase = "L'adaptateur TypeScript exige un tsconfig.json à la racine du repository : /depot/tsconfig.json";
    const adaptateur = { ...adaptateurSansCode, lireApiPublique: () => { throw new Error(phrase); } };
    const { code, tout } = lancer(racine, [], adaptateur);
    assert.equal(code, 1, tout);
    assert.match(tout, /exige un tsconfig\.json à la racine du repository/);
    assert.doesNotMatch(tout, /n'a pas pu se charger|doit installer/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

const TOKENS_SANS_CIBLE = { ...stylesDeVersion4(), ...TOKENS, alias: { encre: { $type: "color", $value: "{supprime.encre}" } } };

test("une demande qui ne touche qu'un contrat n'est pas refusée pour un tokens.json qu'elle ne modifie pas", () => {
  const racine = repoJouet({ tokens: TOKENS_SANS_CIBLE });
  const git = commandesGit(racine);
  const reexporter = (exportedAt) => {
    const document = contrat("Widget");
    writeFileSync(join(racine, "components", "Widget", "Widget.contract.json"), JSON.stringify({ ...document, meta: { ...document.meta, exportedAt } }));
  };
  try {
    const base = commiterLaBase(git);
    reexporter("2026-02-02T00:00:00.000Z");
    git("commit", "-qam", "contrat");
    const seul = lancer(racine, ["--base", base]);
    assert.equal(seul.code, 0, seul.tout);
    assert.match(seul.sortie.warn.join("\n"), /références invalides/);

    writeFileSync(join(racine, "tokens.json"), JSON.stringify({ ...TOKENS_SANS_CIBLE, autre: TOKENS.couleurs }));
    git("commit", "-qam", "tokens");
    assert.equal(lancer(racine, ["--base", base]).code, 1);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("le rapport des références invalides cite les noms de tokens en code", () => {
  const racine = repoJouet({ tokens: { ...TOKENS_SANS_CIBLE, "@icons": { encre: { $type: "color", $value: "{@supprime.encre}" } }, lot: { "#12": { $type: "color", $value: "{lot.#13}" } } } });
  try {
    assert.equal(lancer(racine, ["--report", "rapport.md"]).code, 1);
    const rapport = readFileSync(join(racine, "rapport.md"), "utf8");
    assert.match(rapport, /`@icons/);
    assert.doesNotMatch(rapport, /(^|[^\w`])(@icons|#1[23]\b)/m);
    assert.match(rapport, /Corrigez ces liens entre variables dans Figma/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("deux contrats de même nom de fichier gardent chacun leur mesure", () => {
  const racine = repoJouet({ composants: {} });
  const git = commandesGit(racine);
  const ecrire = (dossier, document) => {
    mkdirSync(join(racine, "components", dossier), { recursive: true });
    writeFileSync(join(racine, "components", dossier, "Button.contract.json"), JSON.stringify(document));
  };
  try {
    const casse = contrat("Button");
    ecrire("Atomes", JSON.parse(JSON.stringify(casse).replaceAll("{couleurs.texte.principal}", "{absent.encre}")));
    ecrire("Legacy", contrat("AncienBouton"));
    const base = commiterLaBase(git);
    ecrire("Legacy", { ...contrat("AncienBouton"), description: "réexport" });
    git("commit", "-qam", "contrat");
    const { code, tout } = lancer(racine, ["--base", base]);
    assert.equal(code, 0, tout);
    const { rangs } = mesurerLesRangs(racine, { implementation: "{dir}/{id}.tsx", tokens: "tokens.json" },
      ["Atomes", "Legacy"].map((dossier) => join(racine, "components", dossier, "Button.contract.json")), { base, modifies: ["components/Legacy/Button.contract.json"] });
    assert.deepEqual(Object.entries(rangs.composants).map(([cle, { contrat: rang }]) => [cle, rang]),
      [["components/Atomes/Button.contract.json", 1], ["components/Legacy/Button.contract.json", 0]]);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("la mesure des rangs fixe la langue de git, dont elle lit les messages", () => {
  const langues = [];
  mesurerLesRangs(".", { implementation: "{dir}/{id}.tsx", tokens: "tokens.json" }, [], {
    executer: (_commande, _arguments, { env }) => { langues.push(env.LC_ALL); throw Object.assign(new Error("git"), { stderr: "fatal: not a git repository" }); },
  });
  assert.deepEqual(langues, ["C"]);
});

test("la mesure des rangs parcourt l'historique une seule fois, quel que soit le nombre de composants", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-rangs-"));
  const git = (...arguments_) => execFileSync("git", arguments_, { cwd: racine, encoding: "utf8", stdio: "pipe" });
  try {
    git("init", "-q");
    git("config", "user.email", "test@exemple.fr");
    git("config", "user.name", "Test");
    const contrats = [];
    for (let rang = 0; rang < 12; rang += 1) {
      const dossier = join(racine, "components", `Élément ${rang} [x]`);
      mkdirSync(dossier, { recursive: true });
      contrats.push(join(dossier, `C${rang}.contract.json`));
      writeFileSync(contrats[rang], "{}");
      writeFileSync(join(dossier, `C${rang}.tsx`), "");
      if (rang % 4 === 3) { git("add", "."); git("commit", "-qm", `lot ${rang}`); }
    }
    let parcours = 0;
    const { rangs } = mesurerLesRangs(racine, { implementation: "{dir}/{id}.tsx", tokens: "tokens.json" }, contrats, {
      executer: (commande, arguments_, options) => { parcours += Number(arguments_[0] === "log"); return execFileSync(commande, arguments_, options); },
    });
    assert.equal(parcours, 1);
    assert.deepEqual(Object.values(rangs.composants).map(({ contrat, code }) => [contrat, code]),
      [3, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 1].map((rang) => [rang, rang]));
    assert.equal(rangs.tokens, null);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
