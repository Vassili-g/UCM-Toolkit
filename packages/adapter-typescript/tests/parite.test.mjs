import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  adaptateurTypeScript,
  ecartsDeParite,
  lireApiPublique,
  nomInterfaceAttendue,
} from "../src/index.mjs";

const racinePaquet = join(dirname(fileURLToPath(import.meta.url)), "..");

for (const piece of [false, true]) {
  test(`un enum à une valeur peut être absent ou inutilisé dans ${piece ? "une pièce" : "l'hôte"}`, () => {
    const props = { forme: { type: "enum", values: ["unique"] } };
    const contrat = piece ? { props: {}, pieces: { Volet: { props } } } : { props };
    for (const declaree of [false, true]) {
      const code = declaree ? { forme: { type: "autre", typescript: '"unique"', familles: ["chaine"], valeurs: ["unique"], utilisee: false } } : {};
      const releve = { props: piece ? {} : code, interfaces: { VoletProps: { props: code } }, composants: new Map() };
      const ecarts = ecartsDeParite(contrat, releve, "PanneauProps");
      assert.deepEqual(ecarts.manquantes, []);
      assert.deepEqual(ecarts.enumsSansEffet, []);
      props.forme.values.push("autre");
      const avecChoix = ecartsDeParite(contrat, releve, "PanneauProps");
      assert.deepEqual(declaree ? avecChoix.enumsSansEffet.map(({ prop }) => prop) : avecChoix.manquantes, [piece ? "Volet.forme" : "forme"]);
      props.forme.values.pop();
    }
  });
}
const fixture = join(racinePaquet, "tests", "fixtures", "StressFixture.tsx");

test("la porte publique possède la forme attendue par le noyau", () => {
  assert.deepEqual(Object.keys(adaptateurTypeScript).sort(), [
    "ecartsDeParite",
    "lecteurDuCode",
    "lireApiPublique",
    "nomInterfaceAttendue",
  ]);
  assert.equal(nomInterfaceAttendue(fixture), "StressFixtureProps");
});

test("K8 : l'adaptateur ne publie aucun gabarit, et nomme l'interface d'après l'identifiant donné", () => {
  assert.equal("cheminGabarits" in adaptateurTypeScript, false);
  assert.equal(nomInterfaceAttendue("x/index.tsx", "Button"), "ButtonProps");
  assert.equal(nomInterfaceAttendue("x/Button.tsx"), "ButtonProps", "sans identifiant, le nom de base du fichier");
});

test("K5 : un motif `{dir}/{id}/index.tsx` cherche la fonction et l'interface sous l'identifiant du contrat", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-index-"));
  try {
    mkdirSync(join(racine, "Button"));
    const fichier = join(racine, "Button", "index.tsx");
    writeFileSync(fichier, [
      "export interface ButtonProps { label: string }",
      "export function Button(props: ButtonProps) { return props.label; }",
      "",
    ].join("\n"));

    const releve = lireApiPublique([fichier], racinePaquet, new Map([[fichier, "Button"]])).get(fichier);
    assert.deepEqual(Object.keys(releve.props), ["label"]);
    assert.equal(releve.props.label.utilisee, true, "la fonction Button est celle que le relevé lit");

    const sansIdentifiant = lireApiPublique([fichier], racinePaquet).get(fichier);
    assert.equal(sansIdentifiant.props, null, "sans identifiant, `indexProps` n'existe pas");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

test("K6 : un motif `{dir}/{id}.component.tsx` attend `<identifiant>Props`", () => {
  assert.equal(nomInterfaceAttendue("src/Button/Button.component.tsx", "Button"), "ButtonProps");
});

test("le relevé résout les props héritées et les BOOLEAN réellement lues", () => {
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);

  assert.equal(releve.props.label.type, "autre");
  assert.equal(releve.props.label.utilisee, true);
  assert.equal(releve.props.disabled.type, "boolean");
  assert.equal(releve.props.disabled.utilisee, true);
  assert.equal(releve.props.ignored.type, "boolean");
  assert.equal(releve.props.ignored.utilisee, false);
});

test("les vues locales s'additionnent dans une vue et gardent le maximum entre vues", () => {
  const { composants } = lireApiPublique([fixture], racinePaquet).get(fixture);

  assert.deepEqual(Object.fromEntries(composants), { Alert: 1, Button: 3, TileLink: 3 });
  assert.equal(composants.has("VueSimple"), false);
  assert.equal(composants.has("VueDetaillee"), false);
});

/**
 * Le dépliage ne s'arrête pas au premier cran, et une vue partagée compte
 * autant de fois qu'elle est rendue.
 *
 * Un composant réel délègue en cascade : une vue appelle une grille, la grille
 * appelle les dépendances. Un relevé qui ne descendrait que d'un cran
 * annoncerait zéro dépendance là où le contrat en publie sept, et le rapport
 * resterait vert.
 */
test("le dépliage traverse deux crans de vues locales, et additionne la vue partagée", () => {
  const imbrique = join(racinePaquet, "tests", "fixtures", "VuesImbriqueesFixture.tsx");
  const { composants } = lireApiPublique([imbrique], racinePaquet).get(imbrique);

  // La brève : Alert + une grille de 3. La longue : Button + deux grilles, donc 6.
  assert.deepEqual(Object.fromEntries(composants), { Alert: 1, Button: 1, TileLink: 6 });
  assert.equal(composants.has("Grille"), false, "une vue locale n'est pas une dépendance");
});

/**
 * Une vue locale qui se rend elle-même (un arbre, une liste imbriquée) est
 * une écriture ordinaire. Le relevé doit en sortir avec une cardinalité finie ;
 * sans borne, `ucm check` meurt sur un débordement de pile et le designer ne
 * reçoit aucun rapport, ce qui est pire qu'un chiffre faux.
 */
test("une vue locale qui se rend elle-même rend une cardinalité finie", () => {
  const recursive = join(racinePaquet, "tests", "fixtures", "VueRecursiveFixture.tsx");
  const { composants } = lireApiPublique([recursive], racinePaquet).get(recursive);

  assert.deepEqual(Object.fromEntries(composants), { TileLink: 1 });
});

test("la comparaison relève props, types, utilisation et cardinalité", () => {
  const releve = lireApiPublique([fixture], racinePaquet).get(fixture);
  const ecarts = ecartsDeParite({
    name: "StressFixture",
    props: {
      disabled: { type: "boolean" },
      ignored: { type: "boolean" },
      mode: { type: "enum", values: ["simple", "detail"] },
      missing: { type: "text" },
    },
    composes: [
      { component: "Alert" },
      { component: "Button" },
      { component: "Button" },
      { component: "Button" },
      { component: "Tile Link" },
      { component: "Tile Link" },
      { component: "Tile Link" },
    ],
  }, releve, "StressFixtureProps");

  assert.deepEqual(ecarts.manquantes, ["missing"]);
  assert.deepEqual(ecarts.booleensNonUtilises, ["ignored"]);
  assert.deepEqual(ecarts.typesIncorrects, []);
  assert.deepEqual(ecarts.compositionsIncorrectes, []);
});

test("un tsconfig racine manque comme précondition explicite", () => {
  assert.throws(
    () => lireApiPublique([fixture], join(racinePaquet, "tests")),
    /exige un tsconfig\.json à la racine/,
  );
});

const enums = join(racinePaquet, "tests", "fixtures", "EnumsFixture.tsx");

const contratDesEnums = {
  name: "EnumsFixture",
  props: {
    ton: { type: "enum", values: ["info", "success", "warning"] },
    muet: { type: "enum", values: ["info", "success", "warning"] },
    large: { type: "enum", values: ["info", "success", "warning"] },
    surensemble: { type: "enum", values: ["info", "success", "warning"] },
  },
};

test("le relevé rend l'union résolue d'un enum, et rien sur un type élargi", () => {
  const releve = lireApiPublique([enums], racinePaquet).get(enums);

  assert.deepEqual(releve.props.ton.valeurs, ["info", "success"]);
  assert.deepEqual(releve.props.muet.valeurs, ["info", "success", "warning"]);
  assert.equal(releve.props.large.valeurs, null);
  assert.deepEqual(releve.props.surensemble.valeurs, [
    "info",
    "success",
    "warning",
    "danger",
  ]);
});

test("une union amputée est le seul écart de valeurs rapporté", () => {
  const releve = lireApiPublique([enums], racinePaquet).get(enums);
  const ecarts = ecartsDeParite(contratDesEnums, releve, "EnumsFixtureProps");

  assert.deepEqual(ecarts.valeursNonImplementees, [
    { prop: "ton", valeurs: ["warning"] },
  ]);
});

test("un enum déclaré jamais lu parle comme son jumeau booléen", () => {
  const releve = lireApiPublique([enums], racinePaquet).get(enums);
  const ecarts = ecartsDeParite(contratDesEnums, releve, "EnumsFixtureProps");

  assert.deepEqual(ecarts.enumsSansEffet, [
    { prop: "muet", valeurs: ["info", "success", "warning"] },
  ]);
});

const types = join(racinePaquet, "tests", "fixtures", "TypesFixture.tsx");

const contratDesTypes = {
  name: "TypesFixture",
  props: {
    nombre: { type: "enum", values: ["primary", "danger"] },
    booleen: { type: "enum", values: ["primary", "danger"] },
    chaine: { type: "enum", values: ["primary", "danger"] },
    large: { type: "enum", values: ["primary", "danger"] },
    mixte: { type: "enum", values: ["primary", "danger"] },
    inconnu: { type: "enum", values: ["primary", "danger"] },
    actifTexte: { type: "boolean" },
    actifInconnu: { type: "boolean" },
  },
};

test("un enum contre un nombre ou un booléen est un type incorrect", () => {
  const releve = lireApiPublique([types], racinePaquet).get(types);
  const ecarts = ecartsDeParite(contratDesTypes, releve, "TypesFixtureProps");

  assert.deepEqual(ecarts.typesIncorrects, [
    { prop: "actifTexte", attendu: "boolean", recu: "string | undefined" },
    { prop: "booleen", attendu: "enum", recu: "boolean | undefined" },
    { prop: "nombre", attendu: "enum", recu: "number | undefined" },
  ]);
});

test("un type plus large mais compatible n'est ni un écart ni une limite", () => {
  const releve = lireApiPublique([types], racinePaquet).get(types);
  const ecarts = ecartsDeParite(contratDesTypes, releve, "TypesFixtureProps");
  const signales = [...ecarts.typesIncorrects, ...ecarts.typesNonAnalyses].map(({ prop }) => prop);

  for (const prop of ["chaine", "large", "mixte"]) {
    assert.equal(signales.includes(prop), false, prop);
  }
  assert.deepEqual(ecarts.valeursNonImplementees, []);
});

test("un alias non résolu est une limite, distincte d'un écart", () => {
  const releve = lireApiPublique([types], racinePaquet).get(types);
  const ecarts = ecartsDeParite(contratDesTypes, releve, "TypesFixtureProps");

  assert.deepEqual(ecarts.typesNonAnalyses.map(({ prop, attendu }) => ({ prop, attendu })), [
    { prop: "actifInconnu", attendu: "boolean" },
    { prop: "inconnu", attendu: "enum" },
  ]);
  assert.equal(ecarts.typesIncorrects.some(({ prop }) => /inconnu/i.test(prop)), false);
});

/** Écrit un fichier `<nom>.tsx` éphémère dans le paquet, dont les types se résolvent, et rend son relevé. */
function releveDuCode(nom, lignes) {
  const dossier = mkdtempSync(join(racinePaquet, "tests", "tmp-parite-"));
  try {
    const fichier = join(dossier, `${nom}.tsx`);
    writeFileSync(join(dossier, "Button.tsx"), "export function Button() { return <button />; }");
    writeFileSync(fichier, lignes.join("\n"));
    return lireApiPublique([fichier], racinePaquet, new Map([[fichier, nom]])).get(fichier);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

test("des props passées entières à un hook ne sont pas déclarées sans effet", () => {
  const releve = releveDuCode("Alert", [
    'function useAlertStyles(p: AlertProps): string { return p.type + " " + p.variant; }',
    'export interface AlertProps { type: "info" | "error"; variant: "filled" | "outlined"; title?: string }',
    "export function Alert(props: AlertProps) {",
    "  const cls = useAlertStyles(props);",
    "  return <div className={cls}>{props.title && <b />}</div>;",
    "}",
  ]);
  const props = { type: { type: "enum", values: ["info", "error"] }, variant: { type: "enum", values: ["filled", "outlined"] } };
  assert.deepEqual(ecartsDeParite({ name: "Alert", props }, releve, "AlertProps").enumsSansEffet, []);
});

test("une prop nommée comme un membre d'Object.prototype manque si l'interface ne la déclare pas", () => {
  const releve = releveDuCode("Prototype", ["export interface PrototypeProps {}", "export function Prototype(_props: PrototypeProps) { return <div />; }"]);
  const props = { toString: { type: "string" }, constructor: { type: "boolean" }, libelle: { type: "string" } };
  assert.deepEqual(ecartsDeParite({ name: "Prototype", props }, releve, "PrototypeProps").manquantes, ["constructor", "libelle", "toString"]);
});

for (const alias of ["Étiquette", "_Button"]) {
  test(`un import de Button renommé ${alias} compte comme une occurrence de Button`, () => {
    const releve = releveDuCode("Hote", [
      `import { Button as ${alias} } from "./Button";`,
      "export interface HoteProps {}",
      `export function Hote(_props: HoteProps) { return <${alias} />; }`,
    ]);
    assert.equal(releve.composants.get("Button"), 1);
    const contratHote = { name: "Hote", props: {}, composes: [{ component: "Button" }] };
    assert.deepEqual(ecartsDeParite(contratHote, releve, "HoteProps").compositionsIncorrectes, []);
  });
}

for (const [forme, corps, attendu] of [
  ["un if et la suite", 'if (props.a) { return <p><Button /></p>; } return <Button />;', 1],
  ["un if et son else", "let x; if (props.a) { x = <Button />; } else { x = <Button />; } return x;", 1],
  ["un switch", 'switch (props.a) { case "x": return <Button />; default: return <p><Button /></p>; }', 1],
  ["un switch à break", 'let x; switch (props.a) { case "x": x = <Button />; break; default: x = <Button />; } return <p>{x}<Button /></p>;', 2],
  ["un if sans sortie, puis la suite", "let x; if (props.a) { x = <Button />; } return <p>{x}<Button /></p>;", 2],
  ["une vue locale déclarée après la sortie", "return <p><Button /></p>; function Vue() { return <Button />; }", 2],
]) {
  test(`${forme} : les branches qui s'excluent gardent leur maximum`, () => {
    const releve = releveDuCode("Hote", [
      'import { Button } from "./Button";', "export interface HoteProps { a?: string }", `export function Hote(props: HoteProps) { ${corps} }`,
    ]);
    assert.equal(releve.composants.get("Button"), attendu);
  });
}
