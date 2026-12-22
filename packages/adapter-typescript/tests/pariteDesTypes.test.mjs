/**
 * P59, F2, F3 et F12 : la parité lit chaque branche d'une union, juge le type d'un texte et accepte les écritures correctes
 * de React. Chaque cas passe par un vrai fichier TypeScript, donc par le vérificateur de types.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";

import { ecartsDeParite, lireApiPublique } from "../src/index.mjs";

const racine = mkdtempSync(join(tmpdir(), "ucm-types-"));
after(() => rmSync(racine, { recursive: true, force: true }));
writeFileSync(join(racine, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, jsx: "preserve", lib: ["es2015"], types: [] } }));

const REACT = `declare class Component<P> { props: P; constructor(props: P); }
type ReactNode = string | number | boolean | null | undefined | { type: unknown };
type ReactElement = { type: unknown };
`;

let rang = 0;
/** Les écarts d'un contrat contre `code`, qui déclare `BoutonProps` et `Bouton`. */
function ecarts(props, code, reste = {}) {
  const fichier = join(racine, `Cas${rang += 1}.tsx`);
  writeFileSync(fichier, REACT + code);
  return ecartsDeParite({ name: "Bouton", props, ...reste }, lireApiPublique([fichier], racine, new Map([[fichier, "Bouton"]])).get(fichier), "BoutonProps");
}
/** Les types jugés seuls, un fichier chacun, lus dans un seul programme : un programme par cas coûterait 30 secondes. */
const TYPES = [
  "number", "boolean", "number | boolean", "number | null", "1 | 2", "string", "ReactNode", "string | number", '"Oui" | "Non"', "string | null",
  "ReactElement", "Introuvable", 'boolean | "indeterminate"', "boolean | string", "boolean | number", "boolean | null", '"indeterminate"',
  'true | "indeterminate"', "1 | 2 | 3", '1 | 2 | "3"', '"true" | "false"', "true", 'boolean | "mixed"',
];
const fichiersDesTypes = new Map(TYPES.map((type, place) => {
  const fichier = join(racine, `Type${place}.tsx`);
  writeFileSync(fichier, `${REACT}export interface BoutonProps { valeur: ${type} }
export function Bouton({ valeur }: BoutonProps) { return <b>{String(valeur)}</b>; }`);
  return [type, fichier];
}));
const releves = lireApiPublique([...fichiersDesTypes.values()], racine, new Map([...fichiersDesTypes.values()].map((fichier) => [fichier, "Bouton"])));
/** Les écarts d'une seule prop du contrat contre un type de `TYPES`. */
const pourLeType = (prop, type) => ecartsDeParite({ name: "Bouton", props: { valeur: prop } }, releves.get(fichiersDesTypes.get(type)), "BoutonProps");

const TEXTE = { type: "string", default: "Label" };
const BOOLEEN = { type: "boolean", default: false };
const axe = (...values) => ({ type: "enum", values, default: values[0] });

// ---------- F2 : les branches d'une union ----------

const LIEN_OU_BOUTON = `interface Base { label: string }
export type BoutonProps = Base & ({ href: string; taille: "s" } | { onClick: () => void; loading?: boolean; taille: "m" });
export function Bouton(props: BoutonProps) {
  const { label, taille } = props;
  return "href" in props ? <a href={props.href} data-t={taille}>{label}</a> : <button disabled={props.loading}>{label}</button>;
}`;

test("F2 : une prop d'une seule branche existe, avec son type et son usage", () => {
  const rendu = ecarts({ label: TEXTE, loading: BOOLEEN, href: TEXTE, taille: axe("s", "m") }, LIEN_OU_BOUTON);
  assert.deepEqual(rendu.manquantes, []);
  assert.deepEqual(rendu.typesIncorrects, []);
  assert.deepEqual(rendu.booleensNonUtilises, []);
  assert.deepEqual(rendu.valeursNonImplementees, []);
});

test("F2 : une prop absente de chaque branche reste manquante", () => {
  assert.deepEqual(ecarts({ icone: BOOLEEN }, LIEN_OU_BOUTON).manquantes, ["icone"]);
});

test("F2 : une prop absente d'une branche compte comme facultative, une prop de toutes les branches garde son obligation", () => {
  const code = `export type BoutonProps = { ton: "a" | "b"; taille: "s" } | { ton: "a" | "b"; forme: "x" | "y" };
export function Bouton(props: BoutonProps) { return <b {...props} />; }`;
  const sansDefaut = (...values) => ({ type: "enum", values });
  assert.deepEqual(ecarts({ ton: sansDefaut("a", "b"), forme: sansDefaut("x", "y") }, code).facultativesSansDefaut, ["forme"]);
});

test("F2 : une prop de types différents selon la branche réunit ses valeurs", () => {
  const code = `export type BoutonProps = { a: 1; taille: "s" } | { a: 2; taille: "m" } | { a: 3 };
export function Bouton(props: BoutonProps) { return <b {...props} />; }`;
  assert.deepEqual(ecarts({ taille: axe("s", "m", "l") }, code).valeursNonImplementees, [{ prop: "taille", valeurs: ["l"] }]);
});

// ---------- F3 : le type d'un texte ----------

for (const type of ["number", "boolean", "number | boolean", "number | null", "1 | 2"]) {
  test(`F3 : une prop de texte déclarée ${type} est un type incorrect`, () => {
    assert.deepEqual(pourLeType(TEXTE, type).typesIncorrects, [{ prop: "valeur", attendu: "string", recu: type }]);
  });
}
for (const type of ["string", "ReactNode", "string | number", '"Oui" | "Non"', "string | null", "ReactElement"]) {
  test(`F3 : une prop de texte déclarée ${type} passe`, () => {
    const rendu = pourLeType(TEXTE, type);
    assert.deepEqual([rendu.typesIncorrects, rendu.typesNonAnalyses], [[], []]);
  });
}
test("F3 : un type que le vérificateur ne résout pas est une limite, pas un écart", () => {
  const rendu = pourLeType(TEXTE, "Introuvable");
  assert.deepEqual(rendu.typesIncorrects, []);
  assert.deepEqual(rendu.typesNonAnalyses.map(({ prop }) => prop), ["valeur"]);
});

// ---------- F12 : les écritures correctes de React ----------

for (const type of ["boolean", 'boolean | "indeterminate"']) {
  test(`F12 : un booléen du contrat accepte ${type}`, () => {
    assert.deepEqual(pourLeType(BOOLEEN, type).typesIncorrects, []);
  });
}
for (const type of ["string", "boolean | string", "boolean | number", "boolean | null", "ReactNode", '"indeterminate"', 'true | "indeterminate"']) {
  test(`F12 : un booléen du contrat refuse ${type}`, () => {
    assert.deepEqual(pourLeType(BOOLEEN, type).typesIncorrects.map(({ prop }) => prop), ["valeur"]);
  });
}
test("F12 : un booléen élargi que le composant ne lit pas reste un booléen sans effet", () => {
  const rendu = ecarts({ valeur: BOOLEEN }, `export interface BoutonProps { valeur?: boolean | "indeterminate" }
export function Bouton(props: BoutonProps) { return <b />; }`);
  assert.deepEqual(rendu.booleensNonUtilises, ["valeur"]);
});

test("F12 : un enum de nombres accepte les mêmes nombres, et nomme celui qui manque", () => {
  for (const type of ["1 | 2 | 3", "number", '1 | 2 | "3"']) {
    const rendu = pourLeType(axe("1", "2", "3"), type);
    assert.deepEqual([rendu.typesIncorrects, rendu.valeursNonImplementees], [[], []], type);
  }
  const partiel = pourLeType(axe("1", "2", "3"), "1 | 2");
  assert.deepEqual([partiel.typesIncorrects, partiel.valeursNonImplementees], [[], [{ prop: "valeur", valeurs: ["3"] }]]);
});

test("F12 : des nombres ne couvrent pas un enum de mots", () => {
  for (const type of ["number", "1 | 2"]) {
    const rendu = pourLeType(axe("small", "medium"), type);
    assert.deepEqual(rendu.typesIncorrects.map(({ prop }) => prop), ["valeur"], type);
    assert.deepEqual(rendu.valeursNonImplementees, [], "un type incorrect ne se redit pas valeur par valeur");
  }
});

test("F12, décision 1 : un axe true / false accepte boolean ; une troisième valeur le refuse", () => {
  for (const type of ["boolean", '"true" | "false"']) {
    const rendu = pourLeType(axe("false", "true"), type);
    assert.deepEqual([rendu.typesIncorrects, rendu.valeursNonImplementees], [[], []], type);
  }
  assert.deepEqual(pourLeType(axe("false", "true"), "true").valeursNonImplementees, [{ prop: "valeur", valeurs: ["false"] }]);
  const trois = pourLeType(axe("false", "true", "mixed"), "boolean");
  assert.deepEqual(trois.typesIncorrects.map(({ prop }) => prop), ["valeur"]);
  assert.deepEqual(trois.valeursNonImplementees, []);
  const elargi = pourLeType(axe("false", "true", "mixed"), 'boolean | "mixed"');
  assert.deepEqual([elargi.typesIncorrects, elargi.valeursNonImplementees], [[], []]);
});

const PROPS_DE_CLASSE = `declare function Icone(p: object): unknown;
export interface BoutonProps { label: string; actif?: boolean; muet?: boolean }
`;
const CONTRAT_DE_CLASSE = { label: TEXTE, actif: BOOLEEN, muet: BOOLEEN };
for (const [nom, classe] of Object.entries({
  "déclarée et nommée": `export class Bouton extends Component<BoutonProps> {
  render() { const { label } = this.props; return <b data-a={this.props.actif}>{label}</b>; } }`,
  "exportée par défaut": `export default class extends Component<BoutonProps> {
  render() { return <b data-a={this.props.actif}>{this.props.label}</b>; } }`,
  "affectée à une constante": `export const Bouton = class extends Component<BoutonProps> {
  constructor(props: BoutonProps) { super(props); String(props.actif); }
  render() { return <b>{this.props.label}</b>; } };`,
})) {
  test(`F12 : une classe ${nom} se lit par ses props`, () => {
    const rendu = ecarts(CONTRAT_DE_CLASSE, PROPS_DE_CLASSE + classe);
    assert.equal(rendu.fonctionAbsente, null);
    assert.deepEqual(rendu.manquantes, []);
    assert.deepEqual(rendu.booleensNonUtilises, ["muet"]);
  });
}

test("F12 : une classe compte ses dépendances, une vue locale en classe aussi, et {...this.props} lit tout", () => {
  writeFileSync(join(racine, "Icone.tsx"), "export function Icone(): unknown { return null; }");
  const code = `import { Icone } from "./Icone";
export interface BoutonProps { actif?: boolean }
class Vue extends Component<object> { render() { return <Icone />; } }
export class Bouton extends Component<BoutonProps> { render() { return <b {...this.props}><Icone /><Vue /></b>; } }`;
  const rendu = ecarts({ actif: BOOLEEN }, code, { composes: [{ component: "Icone", figmaLayer: "A" }, { component: "Icone", figmaLayer: "B" }] });
  assert.equal(rendu.fonctionAbsente, null);
  assert.deepEqual(rendu.compositionsIncorrectes, []);
  assert.deepEqual(rendu.booleensNonUtilises, []);
});

test("une constante qui reprend les props entières les lit, en fonction comme en classe", () => {
  const props = "export interface BoutonProps { actif?: boolean; muet?: boolean; label: string }\n";
  const contrat = { label: TEXTE, actif: BOOLEEN, muet: BOOLEEN };
  for (const code of [
    "export function Bouton(props: BoutonProps) { const p = props; const { label } = p; return <b data-a={p.actif}>{label}</b>; }",
    "export class Bouton extends Component<BoutonProps> { render() { const p = this.props; return <b data-a={p.actif}>{p.label}</b>; } }",
  ]) assert.deepEqual(ecarts(contrat, props + code).booleensNonUtilises, ["muet"]);
});

test("un paramètre de type se juge par sa contrainte", () => {
  const code = `export interface BoutonProps<T extends string, N extends number, V extends "s" | "m"> { label: T; titre: N; taille: V }
export function Bouton<T extends string, N extends number, V extends "s" | "m">(p: BoutonProps<T, N, V>) { return <b title={p.label}>{p.titre}{p.taille}</b>; }`;
  const rendu = ecarts({ label: TEXTE, titre: TEXTE, taille: axe("s", "m", "l") }, code);
  assert.deepEqual(rendu.typesNonAnalyses, []);
  assert.deepEqual(rendu.typesIncorrects.map(({ prop }) => prop), ["titre"]);
  assert.deepEqual(rendu.valeursNonImplementees, [{ prop: "taille", valeurs: ["l"] }]);
});
