/** Vérifie le choix obligatoire d'un axe sans défaut, sur l'hôte et ses pièces. */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ecartsDeParite, lireApiPublique } from "../src/index.mjs";

test("un axe sans défaut exige une prop obligatoire sur l'hôte et la pièce", () => {
  const racine = mkdtempSync(join(tmpdir(), "ucm-axe-"));
  try {
    writeFileSync(join(racine, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, jsx: "preserve" } }));
    const fichier = join(racine, "Lucarne.tsx");
    writeFileSync(fichier, `interface Base { size?: "small" | "medium" }
interface LucarneProps extends Base { required: "small" | "medium"; visible?: boolean; unique?: "seule" }
interface CelluleProps { size?: "small" | "medium" }
function Cellule({size}: CelluleProps) { return <span data-size={size} /> }
export function Lucarne({size, required, visible, unique}: LucarneProps) {
  return <div data-size={size} data-required={required} hidden={visible} data-unique={unique}><Cellule /></div>
}`);
    const releve = lireApiPublique([fichier], racine).get(fichier);
    const axe = { type: "enum", values: ["small", "medium"] };
    const contrat = { props: { size: axe }, pieces: { Cellule: { props: { size: axe } } } };
    const comparer = (props) => ecartsDeParite({ props }, releve, "LucarneProps");
    assert.deepEqual(comparer({ size: axe }).facultativesSansDefaut, ["size"]);
    assert.deepEqual(comparer({ required: axe }).facultativesSansDefaut, []);
    assert.deepEqual(comparer({ size: { ...axe, default: "medium" } }).facultativesSansDefaut, []);
    assert.deepEqual(comparer({ visible: { type: "boolean" }, unique: { type: "enum", values: ["seule"] } }).facultativesSansDefaut, []);
    const absente = comparer({ absente: axe });
    assert.deepEqual(absente.manquantes, ["absente"]);
    assert.deepEqual(absente.facultativesSansDefaut, []);
    assert.deepEqual(ecartsDeParite(contrat, releve, "LucarneProps").facultativesSansDefaut, ["size", "Cellule.size"]);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});

test("une pièce sans interface se juge par sa prop exposée sur l'hôte", () => {
  const axe = { type: "enum", values: ["small", "medium"] };
  const contrat = {
    props: { taille: { ...axe, source: { slotPath: ["anneau"], prop: "size" } } },
    pieces: { Ring: { props: { size: axe, interne: axe } } },
  };
  const releve = { props: {}, interfaces: {}, composants: new Map() };
  const ecarts = ecartsDeParite(contrat, releve, "LucarneProps");
  assert.deepEqual(ecarts.piecesNonComparees, []);
  assert.deepEqual(ecarts.manquantes, ["taille"]);
});
