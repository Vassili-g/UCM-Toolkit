/**
 * adaptateur-typescript-022 : une balise `<Controls.Button />` issue de
 * `import * as Controls from "./Button"` doit compter comme une occurrence du
 * Button importé, comme `<Button />` issu de `import { Button }`.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test, { after } from "node:test";

import { ecartsDeParite, lireApiPublique } from "../src/parite.mjs";

const alerte = JSON.parse(readFileSync(resolve("../kit/fixtures/contrats/14.0/Alert.contract.json"), "utf8"));

const racine = mkdtempSync(join(tmpdir(), "ucm-juge-022-"));
after(() => rmSync(racine, { recursive: true, force: true }));
writeFileSync(join(racine, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, jsx: "preserve", lib: ["es2015"], types: [] } }));
writeFileSync(join(racine, "Button.tsx"), `export interface ButtonProps { color: string; variant: string; size: string }
export function Button(props: ButtonProps) { return <b data-c={props.color} data-v={props.variant} data-s={props.size} />; }
`);

const INTERFACE = `export interface AlertProps {
  type: "info" | "success" | "warning" | "error";
  variant: "filled" | "outlined";
  icon?: boolean;
  title?: boolean;
  action?: boolean;
}
`;

function compositions(dossier: string, importation: string, balise: string) {
  const sous = join(racine, dossier);
  const fichier = join(racine, `${dossier}-Alert.tsx`);
  writeFileSync(fichier, `${importation}
${INTERFACE}
export function Alert(props: AlertProps) {
  return <section data-type={props.type} data-variant={props.variant}>{props.icon && <i />}{props.title && <h2 />}{props.action && <${balise} color="primary" variant="contained" size="medium" />}</section>;
}
`);
  void sous;
  const releve = lireApiPublique([fichier], racine, new Map([[fichier, "Alert"]])).get(fichier);
  return ecartsDeParite(alerte, releve, "AlertProps").compositionsIncorrectes;
}

test("témoin : import nommé et <Button /> donnent une cardinalité juste", () => {
  assert.deepEqual(compositions("nomme", 'import { Button } from "./Button";', "Button"), []);
});

test("import d'espace de noms et <Controls.Button /> donnent la même cardinalité juste", () => {
  assert.deepEqual(compositions("espace", 'import * as Controls from "./Button";', "Controls.Button"), []);
});
