/**
 * Ce qu'un repository dit de lui-même, et ce qu'on refuse de le laisser dire.
 *
 * Deux bornes structurent tout ce fichier, et elles tirent en sens inverse :
 * l'absence de configuration est le cas nominal (un repo neuf doit marcher
 * sans écrire une ligne), tandis qu'une configuration présente et mal formée
 * est un refus. Là, quelqu'un a voulu dire quelque chose ; retomber
 * silencieusement sur les défauts ferait chercher un contrat là où il n'est
 * pas, sans que rien ne le signale.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  CONFIGURATION_PAR_DEFAUT,
  NOM_CONFIGURATION,
  champsInvalidesDeLaConfiguration,
  configurationDepuisJson,
  estCheminDuRepository,
  jsonSansBom,
  sansBom,
} from "@ucm-kit/core/format";
import { lireConfiguration, lireJsonDuDepot } from "@ucm-kit/core/lecteurs";

/** Monte un repository jouet portant le contenu donné, ou aucun fichier. */
function repo(contenu) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-config-"));
  if (contenu !== undefined) {
    writeFileSync(
      join(racine, NOM_CONFIGURATION),
      typeof contenu === "string" ? contenu : JSON.stringify(contenu),
      "utf8",
    );
  }
  return racine;
}

test("un repository sans configuration reçoit les défauts, sans erreur", () => {
  const racine = repo();
  try {
    const { configuration, chemin, erreur } = lireConfiguration(racine);
    assert.deepEqual(configuration, { ...CONFIGURATION_PAR_DEFAUT });
    assert.equal(chemin, null);
    assert.equal(erreur, null, "l'absence de configuration est le cas nominal, pas un défaut");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("les défauts décrivent le repo du critère de réussite : un dossier components", () => {
  // `components` et non `src/components` : le critère décrit « un repo GitHub
  // neuf, un dossier `components/`, rien d'autre ». Un repo qui range autrement
  // le dit : c'est exactement à quoi ce fichier sert.
  assert.equal(CONFIGURATION_PAR_DEFAUT.components, "components");
  assert.equal(CONFIGURATION_PAR_DEFAUT.tokens, "tokens.json");
  assert.equal(CONFIGURATION_PAR_DEFAUT.implementation, "{dir}/{id}.tsx");
});

test("un champ écrit remplace son défaut, et les autres ne bougent pas", () => {
  const racine = repo({ components: "src/components" });
  try {
    const { configuration, erreur } = lireConfiguration(racine);
    assert.equal(erreur, null);
    assert.equal(configuration.components, "src/components");
    assert.equal(configuration.tokens, CONFIGURATION_PAR_DEFAUT.tokens);
    assert.equal(configuration.implementation, CONFIGURATION_PAR_DEFAUT.implementation);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("une cible non-React se décrit entièrement par ces trois chemins", () => {
  const racine = repo({
    components: "Contracts",
    tokens: "Design/tokens.json",
    implementation: "Sources/UI/{id}.swift",
  });
  try {
    const { configuration, erreur } = lireConfiguration(racine);
    assert.equal(erreur, null);
    assert.equal(configuration.implementation, "Sources/UI/{id}.swift");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un JSON cassé est refusé, pas retombé en silence sur les défauts", () => {
  const racine = repo("{ components: pas du json }");
  try {
    const { erreur, chemin } = lireConfiguration(racine);
    assert.ok(erreur, "un fichier présent et illisible doit se signaler");
    assert.match(erreur, /illisible/);
    assert.ok(chemin, "le chemin du fautif est nommé");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un chemin vide est un refus, parce qu'il ne désigne rien", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({ components: "" }), ["components"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ tokens: "   " }), ["tokens"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ implementation: 42 }), ["implementation"]);
});

test("K4 : un motif d'implémentation sans {id} est refusé, comme le refuse ucm init", () => {
  for (const motif of ["{dir}/index.tsx", "src/Button.tsx", "{dir}/{ID}.tsx"]) {
    assert.deepEqual(champsInvalidesDeLaConfiguration({ implementation: motif }), ["implementation"], motif);
    const { configuration, erreur } = configurationDepuisJson({ implementation: motif });
    assert.match(erreur, /implementation/);
    assert.equal(configuration.implementation, CONFIGURATION_PAR_DEFAUT.implementation);
  }
  assert.deepEqual(champsInvalidesDeLaConfiguration({ implementation: "{dir}/{id}/index.tsx" }), []);
});

/**
 * Le plugin écrit l'export à ces chemins sur la forge, et la CI les lit par
 * `resolve` : un chemin qui sort de la racine vise un autre fichier, ou un
 * autre endpoint de l'API avec le jeton du designer.
 */
test("un chemin qui sort du repository, ou qui s'écrit autrement qu'en segments /, est refusé", () => {
  const refuses = [
    "../x", "a/../../x", "..", "/abs", "\\abs", "C:/x", "C:\\x", "c:x",
    "a\\b", "./components", "components/", "a//b", " components",
  ];
  for (const cle of ["components", "tokens", "implementation"]) {
    for (const valeur of refuses) {
      assert.deepEqual(champsInvalidesDeLaConfiguration({ [cle]: valeur }), [cle], `${cle} : ${JSON.stringify(valeur)}`);
    }
  }
  assert.equal(estCheminDuRepository("src/components"), true);
  assert.equal(estCheminDuRepository("src/tokens/tokens.json"), true);
  assert.equal(estCheminDuRepository("{dir}/{id}.tsx"), true);
  assert.equal(estCheminDuRepository("design system/..contrats"), true);
});

test("un champ absent n'est pas un champ invalide", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({}), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ components: "c" }), []);
});

/**
 * La règle qui justifie ce fichier autant que ses trois champs.
 *
 * La fenêtre de versions lues appartient au paquet installé. La
 * republier dans le repo créerait une seconde autorité, qui dériverait au
 * premier `npm update`, et le désaccord serait muet, chacun des deux se
 * croyant le bon. On refuse donc, au lieu d'ignorer : ignorer laisserait croire
 * que le champ compte, quelqu'un le mettrait à jour en pensant déplacer la
 * fenêtre, et rien ne bougerait. Un geste sans effet est pire qu'un geste
 * refusé.
 */
test("un numéro de version écrit dans la configuration est refusé", () => {
  for (const cle of ["contractVersion", "version", "schemaVersion"]) {
    assert.deepEqual(
      champsInvalidesDeLaConfiguration({ [cle]: "12.0" }),
      [cle],
      `${cle} doit être refusé : la fenêtre de lecture n'appartient pas au repo`,
    );
  }
});

test("le refus d'un numéro de version dit pourquoi, pas seulement que", () => {
  const racine = repo({ contractVersion: "12.0" });
  try {
    const { erreur } = lireConfiguration(racine);
    assert.match(erreur, /aucun numéro de version/);
    assert.match(erreur, /appartient au paquet installé/);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("un attribut de mode commence par data- et ne porte que minuscules, chiffres et tirets", () => {
  // Une clé `__proto__` écrite dans le fichier est une donnée : JSON.parse en
  // fait une propriété propre, qu'un littéral d'objet ne produirait pas.
  assert.deepEqual(champsInvalidesDeLaConfiguration({
    modes: JSON.parse('{"marque": "data-brand", "theme": "data-thème-2", "__proto__": "data-x"}'),
  }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({
    modes: { a: "brand", b: "data-", c: "data-Brand", d: "data---", e: "data-a b", f: 3 },
  }), ["modes.a", "modes.b", "modes.c", "modes.d", "modes.e", "modes.f"]);
});

test("un repli de famille qui fermerait la déclaration CSS est refusé", () => {
  // Le repli est recopié tel quel après les familles : un `;` ou une accolade
  // y terminait la déclaration et cassait la suite de la feuille sans message.
  // Une chaîne laissée ouverte ou une barre inverse finale mange le `;` que la feuille ajoute.
  for (const repli of ["sans-serif; color: red", "sans-serif }", "{ sans-serif", "sans-serif\n",
    '"Helvetica Neue, sans-serif', "'Segoe UI, sans-serif", "sans-serif\\"]) {
    assert.deepEqual(
      champsInvalidesDeLaConfiguration({ css: { fontFamilyFallback: repli } }),
      ["css.fontFamilyFallback"],
      repli,
    );
  }
  assert.deepEqual(
    champsInvalidesDeLaConfiguration({ css: { fontFamilyFallback: '"Helvetica Neue", Arial, sans-serif' } }),
    [],
  );
});

test("des sections modes ou css qui ne sont pas des objets sont refusées en bloc", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({ modes: ["data-brand"] }), ["modes"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ css: "sans-serif" }), ["css"]);
});

test("un repli de famille vide est refusé, un repli écrit est rendu avec les attributs", () => {
  assert.deepEqual(
    champsInvalidesDeLaConfiguration({ css: { fontFamilyFallback: " " } }),
    ["css.fontFamilyFallback"],
  );
  const { configuration, erreur } = configurationDepuisJson({
    modes: { marque: "data-brand" },
    css: { fontFamilyFallback: "sans-serif" },
  });
  assert.equal(erreur, null);
  assert.deepEqual(configuration.modes, { marque: "data-brand" });
  assert.deepEqual(configuration.css, { fontFamilyFallback: "sans-serif" });
  assert.equal(configuration.components, CONFIGURATION_PAR_DEFAUT.components);
});

const SORTIE = { format: "typescript", decoupage: "type", resolution: "valeurs", dossier: "src/tokens" };

test("sorties : sans la clé rien ne change, une sortie valide est rendue copiée", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({}), []);
  assert.equal(configurationDepuisJson({}).configuration.sorties, undefined);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [] }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [SORTIE] }), []);
  const brut = { sorties: [SORTIE] };
  const { configuration, erreur } = configurationDepuisJson(brut);
  assert.equal(erreur, null);
  assert.deepEqual(configuration.sorties, [SORTIE]);
  assert.notEqual(configuration.sorties[0], SORTIE);
});

test("sorties : une clé qui n'est pas une liste, un élément qui n'est pas un objet", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: SORTIE }), ["sorties"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: "x" }), ["sorties"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [SORTIE, "x", null, []] }), ["sorties[1]", "sorties[2]", "sorties[3]"]);
});

test("sorties : format, decoupage et resolution hors des valeurs admises sont nommés", () => {
  for (const [champ, valeur] of [
    ["format", "css"], ["format", 3], ["decoupage", "collection"],
    ["resolution", "references"], ["resolution", undefined],
  ]) {
    const sortie = { ...SORTIE, [champ]: valeur };
    if (valeur === undefined) delete sortie[champ];
    assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [sortie] }), [`sorties[0].${champ}`], `${champ}=${valeur}`);
  }
});

test("sorties : un dossier absent, vide, absolu, avec .. ou \\, ou qui sort est refusé", () => {
  const sans = { ...SORTIE };
  delete sans.dossier;
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [sans] }), ["sorties[0].dossier"]);
  for (const dossier of ["", " ", "/src/tokens", "C:/src", "src\\tokens", "../hors", "a/../b", "a//b", ".", 4]) {
    assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [{ ...SORTIE, dossier }] }), ["sorties[0].dossier"], String(dossier));
  }
});

test("sorties : un champ inconnu est nommé, deux sorties au même dossier sont refusées", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [{ ...SORTIE, extra: 1 }] }), ["sorties[0].extra"]);
  assert.deepEqual(
    champsInvalidesDeLaConfiguration({ sorties: [SORTIE, { ...SORTIE, dossier: "autre" }, { ...SORTIE }] }),
    ["sorties[2].dossier"],
  );
  const { configuration, erreur } = configurationDepuisJson({ sorties: [{ ...SORTIE, format: "css" }] });
  assert.match(erreur, /sorties\[0\]\.format/);
  assert.equal(configuration.sorties, undefined);
});

test("sorties : lireConfiguration rend les sorties du fichier", () => {
  const racine = repo({ sorties: [SORTIE] });
  try {
    assert.deepEqual(lireConfiguration(racine).configuration.sorties, [SORTIE]);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("une configuration qui n'est pas un objet est refusée en bloc", () => {
  assert.deepEqual(champsInvalidesDeLaConfiguration([]), ["ucm.config.json"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration(null), ["ucm.config.json"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration("components"), ["ucm.config.json"]);
});

// J1 à J5 : la lecture d'un JSON du repository retire un BOM de tête.
function jsonDuDepot(contenu) {
  const racine = mkdtempSync(join(tmpdir(), "ucm-json-"));
  const chemin = join(racine, "x.json");
  if (contenu !== undefined) writeFileSync(chemin, contenu, "utf8");
  return { racine, chemin };
}

test("J1 : lireJsonDuDepot lit un JSON précédé d'un BOM", () => {
  const { racine, chemin } = jsonDuDepot("\uFEFF{\"a\":1}");
  try {
    assert.deepEqual(lireJsonDuDepot(chemin), { a: 1 });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("J2 : le même JSON sans BOM rend le même objet", () => {
  const { racine, chemin } = jsonDuDepot("{\"a\":1}");
  try {
    assert.deepEqual(lireJsonDuDepot(chemin), { a: 1 });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("J3 : un fichier absent lève ENOENT, comme readFileSync", () => {
  const { racine, chemin } = jsonDuDepot();
  try {
    assert.throws(() => lireJsonDuDepot(chemin), { code: "ENOENT" });
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("J4 : un JSON invalide lève SyntaxError", () => {
  const { racine, chemin } = jsonDuDepot("{pas du json");
  try {
    assert.throws(() => lireJsonDuDepot(chemin), SyntaxError);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("J5 : jsonSansBom lit un texte avec BOM, et sansBom ne retire que le premier", () => {
  assert.deepEqual(jsonSansBom("\uFEFF{\"a\":1}"), { a: 1 });
  assert.equal(sansBom("\uFEFFx"), "x");
  assert.equal(sansBom("x\uFEFF"), "x\uFEFF");
});

test("sorties : json et fichier-unique sont admis", () => {
  for (const format of ["typescript", "json"]) {
    for (const decoupage of ["type", "fichier-unique"]) {
      assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [{ ...SORTIE, format, decoupage }] }), []);
    }
  }
});

test("sorties : un fichier au chemin de la clé tokens est refusé, défaut compris", () => {
  const json = { ...SORTIE, format: "json", decoupage: "fichier-unique" };
  assert.deepEqual(champsInvalidesDeLaConfiguration({ tokens: "src/tokens/tokens.json", sorties: [json] }), ["sorties[0].dossier"]);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ tokens: "autre/tokens.json", sorties: [json] }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [json] }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ sorties: [{ ...json, dossier: "tokens.json" }] }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ tokens: "src/tokens/tokens.json", sorties: [{ ...json, decoupage: "type" }] }), []);
  assert.deepEqual(champsInvalidesDeLaConfiguration({ tokens: "src/tokens/tokens.json", sorties: [{ ...json, format: "typescript" }] }), []);
});
