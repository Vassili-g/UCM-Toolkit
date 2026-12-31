/**
 * Défauts de l'audit continu sur `parite.mjs` : adaptateur-typescript-024 (pièces homonymes de deux modules),
 * 026 (fonction désignée par un identifiant), 027 (balise d'une fonction locale), 028 (reste d'une décomposition)
 * et 029 (export par défaut nommé).
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";

import { ecartsDeParite, lireApiPublique } from "../src/parite.mjs";

const racine = mkdtempSync(join(tmpdir(), "ucm-audit-parite-"));
after(() => rmSync(racine, { recursive: true, force: true }));
writeFileSync(join(racine, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, jsx: "preserve", lib: ["es2015"], types: [] } }));

/** Écrit les fichiers donnés et les relève ; `identifiants` nomme le composant de chaque fichier. */
function relever(fichiers, identifiants, pieces = new Map()) {
  const chemins = {};
  for (const [nom, contenu] of Object.entries(fichiers)) {
    chemins[nom] = join(racine, nom);
    writeFileSync(chemins[nom], contenu);
  }
  const ids = new Map(Object.entries(identifiants).map(([nom, id]) => [chemins[nom], id]));
  const api = lireApiPublique(Object.values(chemins), racine, ids, pieces);
  return { api, chemins };
}

const BOUTON = `export interface ButtonProps { color: string }
export function Button(props: ButtonProps) { return <b data-c={props.color} />; }
`;
const ALERTE = (importation, corps = "") => `${importation}
export interface AlertProps { action?: boolean }
export function Alert(props: AlertProps) {
  ${corps}
  return <section>{props.action && <Actions />}</section>;
}
`;
const CONTRAT_ALERTE = { name: "Alert", composes: [{ component: "Button", visibilityProp: "action" }], props: { action: { type: "boolean" } } };

for (const [nom, source] of Object.entries({
  forwardRef: `declare function forwardRef<T>(f: T): T;
export interface ButtonProps { disabled?: boolean }
function ButtonImpl(props: ButtonProps) { return <b data-d={props.disabled} />; }
export const Button = forwardRef(ButtonImpl);
`,
  memo: `declare function memo<T>(f: T): T;
export interface ButtonProps { disabled?: boolean }
function ButtonImpl(props: ButtonProps) { return <b data-d={props.disabled} />; }
export const Button = memo(ButtonImpl);
`,
  exportParDefaut: `export interface ButtonProps { disabled?: boolean }
function ButtonImpl(props: ButtonProps) { return <b data-d={props.disabled} />; }
export default ButtonImpl;
`,
})) {
  test(`adaptateur-typescript-026 : ${nom} d'un identifiant retrouve la fonction du composant`, () => {
    const fichier = `Button026${nom}.tsx`;
    const { api, chemins } = relever({ [fichier]: source }, { [fichier]: "Button" });
    const releve = api.get(chemins[fichier]);
    assert.equal(releve.fonctionTrouvee, true);
    assert.equal(ecartsDeParite({ name: "Button", props: { disabled: { type: "boolean" } } }, releve, "ButtonProps").fonctionAbsente, null);
  });
}

for (const [nom, corps] of Object.entries({
  flecheLocale: "const Actions = () => <Button color=\"primary\" />;",
  declarationLocale: "function Actions() { return <Button color=\"primary\" />; }",
})) {
  test(`adaptateur-typescript-027 : une balise écrite dans une fonction locale (${nom}) compte une fois`, () => {
    const { api, chemins } = relever({
      [`Button27${nom}.tsx`]: BOUTON,
      [`Alert27${nom}.tsx`]: ALERTE(`import { Button } from "./Button27${nom}";`, corps),
    }, { [`Alert27${nom}.tsx`]: "Alert" });
    const alerte = api.get(chemins[`Alert27${nom}.tsx`]);
    assert.equal(alerte.composants.get("Button"), 1);
    assert.deepEqual(ecartsDeParite(CONTRAT_ALERTE, alerte, "AlertProps").compositionsIncorrectes, []);
  });
}

test("adaptateur-typescript-028 : les lectures du reste d'une décomposition comptent, un reste relayé seul reste signalé", () => {
  const fichier = (corps) => `export interface W028aProps { disabled?: boolean; label?: boolean; icon?: boolean; relayee?: boolean }
export function W028a({ icon, ...rest }: W028aProps) { ${corps} }
`;
  const lecture = relever({ "W028a.tsx": fichier("const { disabled } = rest; return <b data-i={icon} data-l={rest.label} data-d={disabled} />;") }, { "W028a.tsx": "W028a" });
  const releve = lecture.api.get(lecture.chemins["W028a.tsx"]);
  assert.equal(releve.props.disabled.utilisee, true, "const { disabled } = rest");
  assert.equal(releve.props.label.utilisee, true, "rest.label");
  assert.equal(releve.props.icon.utilisee, true);
  assert.equal(releve.props.relayee.utilisee, false, "une prop que seul {...rest} relaie reste non lue");
});

test("adaptateur-typescript-029 : un export par défaut nommé Button se compte sous son nom, même importé sous un autre", () => {
  const { api, chemins } = relever({
    "Alert029.tsx": `import Bouton from "./Button029";
export interface Alert029Props { action?: boolean }
export function Alert029(props: Alert029Props) { return <section>{props.action && <Bouton color="primary" />}</section>; }
`,
    "Button029.tsx": `export interface ButtonProps { color: string }
export default function Button(props: ButtonProps) { return <b data-c={props.color} />; }
`,
  }, { "Alert029.tsx": "Alert029" });
  const releve = api.get(chemins["Alert029.tsx"]);
  assert.equal(releve.composants.get("Button"), 1);
  assert.deepEqual(ecartsDeParite(CONTRAT_ALERTE, releve, "Alert029Props").compositionsIncorrectes, []);
});

test("adaptateur-typescript-024 : une pièce se compare à l'interface du module que son hôte importe", () => {
  const partie = (props, lecture) => `export interface SegmentProps { ${props} }
export function Segment(props: SegmentProps) { return <i data-x={${lecture}} />; }
`;
  const hote = (nom) => `import { Segment } from "./Part${nom}";
export interface ${nom}Props { }
export function ${nom}(props: ${nom}Props) { return <div><Segment /></div>; }
`;
  const A = join(racine, "A024.tsx");
  const B = join(racine, "B024.tsx");
  for (const [nom, contenu] of Object.entries({
    "A024.tsx": hote("A024").replace("./PartA024", "./PartA"),
    "PartA.tsx": partie("label: string", "props.label"),
    "B024.tsx": hote("B024").replace("./PartB024", "./PartB"),
    "PartB.tsx": partie("selected: boolean", "props.selected"),
  })) writeFileSync(join(racine, nom), contenu);
  const api = lireApiPublique([A, B], racine, new Map([[A, "A024"], [B, "B024"]]), new Map([[A, ["Segment"]], [B, ["Segment"]]]));
  const contrat = { name: "B024", props: {}, pieces: { Segment: { props: { selected: { type: "boolean" } } } } };
  const ecarts = ecartsDeParite(contrat, api.get(B), "B024Props");
  assert.deepEqual(ecarts.manquantes, []);
  assert.deepEqual(ecarts.booleensNonUtilises, []);
});
