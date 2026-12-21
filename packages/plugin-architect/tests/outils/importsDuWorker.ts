/** Ce qu'un module de contrôles et le Worker de l'écran tirent dans leur paquet : ni `figma`, ni le socle d'interface, ni le journal du mode Tokens. */
import assert from 'node:assert/strict';
import { join, sep } from 'node:path';
import { buildSync } from 'esbuild';

/** Empaquette `entree` (chemin depuis la racine d'Architect) et vérifie qu'il tire `attendu` sans aucun module interdit au Worker. */
export function verifierLesImportsDuWorker(entree: string, attendu: string): void {
  const { metafile, outputFiles } = buildSync({
    entryPoints: [join(__dirname, '..', '..', entree)],
    bundle: true, write: false, metafile: true, platform: 'browser', target: 'chrome80', logLevel: 'silent',
  });
  const sources = Object.keys(metafile.inputs).map((chemin) => chemin.split(sep).join('/'));
  assert.ok(sources.some((chemin) => chemin.endsWith(attendu)), `${entree} tire ${attendu}`);
  const interdits = sources.filter((chemin) => /(^|\/)src\/(code\.ts$|lecture\.ts$|sandbox\/(?!acquisition\.ts)|ui\/(?!nomenclature\/calculDesNomsWorker\.ts))|plugin-socle\/src\/ui\//.test(chemin));
  assert.deepEqual(interdits, [], `${entree} : ni interface, ni journal, ni sandbox`);
  const code = outputFiles[0].text.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/\bfigma\./.test(code), false, `${entree} : aucun appel à l'objet figma`);
}
