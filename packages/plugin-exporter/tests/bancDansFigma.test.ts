/** Le menu du banc isole l'écran normal et son bilan exclut les données de l'hôte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { buildSync } from 'esbuild';
import { getQuickJS } from 'quickjs-emscripten';
import { collection, variable } from './fichierDeVariables';
import { lancerLeBanc } from '../src/banc/index';
import { PASSAGES_DANS_FIGMA } from '../src/banc/mesures';

test('le calcul Node et les données externes partagent le même contexte JavaScript', () => {
  const { chargerLeRuntime } = require('../scripts/banc-tokens.cjs');
  assert.equal(chargerLeRuntime('var banc = { Tableau: Array };').Tableau, Array);
});

test('la commande du banc ne charge pas code.ts et l’ouverture normale reste synchrone', () => {
  const source = ts.transpileModule(readFileSync(join(__dirname, '../src/entree.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const command of ['', 'ouvrir', 'banc-p48']) {
    const appels: string[] = [];
    runInNewContext(source, { figma: { command }, require: (nom: string) => {
      appels.push(nom);
      return { lancerLeBanc: async () => {} };
    } });
    assert.deepEqual(appels, [command === 'banc-p48' ? './banc/index' : './code']);
  }
});

test('QuickJS démarre le bundle distribué sur chacune des deux entrées du menu', async () => {
  const bundle = buildSync({ entryPoints: [join(__dirname, '../src/entree.ts')], bundle: true, write: false,
    platform: 'browser', target: 'chrome80', logLevel: 'silent' }).outputFiles[0].text;
  const qjs = await getQuickJS();
  for (const command of ['ouvrir', 'banc-p48']) {
    const vm = qjs.createVm();
    const run = (code: string) => {
      const retour = vm.evalCode(code);
      if (retour.error) { const erreur = vm.dump(retour.error); retour.error.dispose(); assert.fail(JSON.stringify(erreur)); }
      try { return vm.dump(retour.value); } finally { retour.value.dispose(); }
    };
    try {
      run(`var __html__ = 'normal'; var ecrans = [];
        var setTimeout = function (f) { f(); return 1; };
        var figma = { command: ${JSON.stringify(command)}, editorType: 'figma',
          showUI: function (html) { ecrans.push(html); }, on: function () {}, notify: function () {},
          currentPage: { selection: [] }, ui: { resize: function () {}, show: function () {}, postMessage: function () {} },
          clientStorage: { getAsync: async function () {}, setAsync: async function () {} },
          root: { name: 'inventé', getSharedPluginData: function () { return ''; } } };`);
      run(bundle);
      assert.equal(run('ecrans.length'), 1);
      assert.equal(run("ecrans[0].includes('banc-p48.json')"), command === 'banc-p48');
    } finally { vm.dispose(); }
  }
});

test('le manifeste généré garde l’ouverture normale en premier et ajoute le banc', () => {
  const original = JSON.parse(readFileSync(join(__dirname, '../manifest.json'), 'utf8'));
  let ecrit = { ...original, main: 'code.js', ui: 'ui.html' };
  runInNewContext(readFileSync(join(__dirname, '../scripts/build-manifest.cjs'), 'utf8'), {
    __dirname: join(__dirname, '../scripts'),
    require(nom: string) {
      if (nom === 'path') return require('node:path');
      if (nom === 'fs') return { readFileSync: () => JSON.stringify(ecrit), writeFileSync: (_chemin: string, texte: string) => { ecrit = JSON.parse(texte); } };
      if (nom === 'ucm-plugin-socle/build/manifest.cjs') return { construireManifest() {} };
      throw new Error(nom);
    },
  });
  assert.deepEqual(ecrit.menu, [{ name: original.name, command: 'ouvrir' }, { name: 'Banc de vitesse (P48)', command: 'banc-p48' }]);
  assert.equal(ecrit.main, 'code.js');
  assert.equal(ecrit.ui, 'ui.html');
});

test('le moteur local QuickJS peut relever la fixture inventée du banc', async () => {
  const bundle = buildSync({ stdin: { contents: `
    import { creerCalculsTokens } from './packages/plugin-exporter/src/banc/calculTokens';
    import { fichierDeTaille } from './packages/plugin-exporter/tests/aides/fichierDeTaille';
    import { avecDesCles, lectureDuFichier } from './packages/plugin-exporter/tests/aides/lectureDuFichier';
    import { preparerQuickjs } from './packages/plugin-exporter/src/banc/compatibiliteQuickjs';
    preparerQuickjs();
    const f = fichierDeTaille({ parCollection: 60 });
    export const plan = creerCalculsTokens(lectureDuFichier(avecDesCles(f.fichier), f));
    `, resolveDir: join(__dirname, '../../..'), loader: 'ts' }, bundle: true, write: false,
    platform: 'browser', target: 'chrome80', format: 'iife', globalName: 'banc', logLevel: 'silent' }).outputFiles[0].text;
  const vm = (await getQuickJS()).createVm();
  try {
    for (const code of [bundle, 'banc.plan.calculs.forEach(c => c.retenir(c.calculer()))']) {
      const retour = vm.evalCode(code);
      if (retour.error) { const erreur = vm.dump(retour.error); retour.error.dispose(); assert.fail(JSON.stringify(erreur)); }
      retour.value.dispose();
    }
  } finally { vm.dispose(); }
});

test('le faux Figma renvoie le transfert et le JSON ne contient aucun nom, identifiant ou valeur du fichier', async () => {
  const c = collection('SECRET-C', 'SECRET-C', ['SECRET-M']);
  const v = variable(c, 'SECRET-V', 'SECRET-N', 'STRING', ['SECRET-VALEUR']);
  Object.assign(c, { key: 'SECRET-KEY-C' });
  Object.assign(v, { key: 'SECRET-KEY-V' });
  const precedent = (globalThis as any).figma;
  const log = console.log;
  const traces: string[] = [];
  let ecran = '';
  let bilan: any;
  const ui: any = { postMessage(message: any) {
    if (message.type === 'transfert') setTimeout(() => ui.onmessage({ type: 'retour', numero: message.numero, texte: message.texte }), 0);
    if (message.type === 'bilan') bilan = JSON.parse(message.texte);
  } };
  (globalThis as any).figma = {
    editorType: 'figma', currentPage: { selection: [] }, ui,
    root: { name: 'SECRET-FICHIER', documentColorProfile: 'SRGB' },
    showUI(html: string) { ecran = html; setTimeout(() => ui.onmessage({ type: 'pret' }), 0); },
    variables: { getLocalVariableCollectionsAsync: async () => [c], getLocalVariablesAsync: async () => [v] },
    getLocalTextStylesAsync: async () => [],
  };
  console.log = (prefixe: string, texte: string) => { if (prefixe === '[ucm:banc-p48]') traces.push(texte); };
  try { await lancerLeBanc(); }
  finally { (globalThis as any).figma = precedent; console.log = log; }
  assert.ok(ecran.includes('banc-p48.json'));
  assert.equal(traces.length, 1);
  assert.deepEqual(JSON.parse(traces[0]), bilan);
  assert.ok(!JSON.stringify(bilan).includes('SECRET'));
  assert.equal(bilan.version, 1);
  assert.equal(bilan.transfert.erreurs, 0);
  assert.equal(bilan.transfert.passages, PASSAGES_DANS_FIGMA - 1);
  assert.ok(bilan.egalites.every((e: any) => e.egaux === true));
});

test('une lecture en échec ne fait pas planter le banc ni publier son message', async () => {
  const precedent = (globalThis as any).figma;
  const log = console.log;
  let bilan: any;
  (globalThis as any).figma = {
    editorType: 'figma', currentPage: { selection: [] },
    ui: { postMessage(message: any) { if (message.type === 'bilan') bilan = JSON.parse(message.texte); } },
    showUI() {}, variables: { getLocalVariableCollectionsAsync: async () => { throw new Error('SECRET'); }, getLocalVariablesAsync: async () => [] },
  };
  console.log = () => {};
  try { await lancerLeBanc(); }
  finally { (globalThis as any).figma = precedent; console.log = log; }
  assert.equal(bilan.lireLesVariables.erreurs, PASSAGES_DANS_FIGMA);
  assert.equal(bilan.getLocalVariablesAsync.passages, PASSAGES_DANS_FIGMA - 1);
  assert.ok(!JSON.stringify(bilan).includes('SECRET'));
});
