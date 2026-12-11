/** Le menu du banc isole l'écran normal et son bilan exclut les données de l'hôte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { buildSync } from 'esbuild';
import { getQuickJS } from 'quickjs-emscripten';
import { execFileSync } from 'node:child_process';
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

test('QuickJS démarre le bundle distribué sur les deux entrées du menu', async () => {
  execFileSync(process.execPath, [join(__dirname, '../scripts/build-code.cjs')]);
  const bundle = readFileSync(join(__dirname, '../dist/code.js'), 'utf8');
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

test('le manifeste de développement garde l’ouverture normale en premier et ajoute le banc', () => {
  const manifeste = JSON.parse(readFileSync(join(__dirname, '../manifest.json'), 'utf8'));
  assert.deepEqual(manifeste.menu, [{ name: manifeste.name, command: 'ouvrir' }, { name: 'Banc de vitesse (P48)', command: 'banc-p48' }]);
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

for (const mode of ['normal', 'muet']) test(`le faux Figma et le Worker ${mode} rendent un bilan complet sans donnée du fichier`, async () => {
  const { creerCalculateurDuBanc } = await import('../src/banc/clientTravailleur');
  const { mesurerDansLeTravailleur } = await import('../src/banc/travailleur');
  const c = collection('SECRET-C', 'SECRET-C', ['SECRET-M']);
  const v = variable(c, 'SECRET-V', 'SECRET-N', 'STRING', ['SECRET-VALEUR']);
  Object.assign(c, { key: 'SECRET-KEY-C' });
  Object.assign(v, { key: 'SECRET-KEY-V' });
  const precedent = (globalThis as any).figma;
  const log = console.log;
  const traces: string[] = [];
  let ecran = '';
  let bilan: any;
  const etapes: { etape: string; texte: string }[] = [];
  const ui: any = { postMessage(message: any) {
    if (message.type === 'transfert') setTimeout(() => ui.onmessage({ type: 'retour', numero: message.numero, longueur: message.texte.length }), 0);
    if (message.type === 'etape') etapes.push({ etape: message.etape, texte: message.texte });
    if (message.type === 'bilan') bilan = JSON.parse(message.texte);
    if (message.type === 'worker') client.recevoir(message);
    if (message.type === 'taches-ecran') setTimeout(() => ui.onmessage({ type: 'taches-ecran-resultat', bilan: { methode: 'longtask', plusLongueMs: 0, plusDe50Ms: 0 } }), 0);
  } };
  const client = creerCalculateurDuBanc({ envoyer: resultat => ui.onmessage({ type: 'worker-resultat', bilan: resultat }), fabriquer: () => {
    const faux: any = { terminate() {}, postMessage(requete: any) { if (mode === 'normal') setTimeout(() => faux.onmessage({ data: mesurerDansLeTravailleur(requete) }), 0); } };
    if (mode === 'normal') setTimeout(() => faux.onmessage({ data: { type: 'demarre' } }), 0);
    return faux;
  }, planifier: (rappel, ms) => { const timer = setTimeout(rappel, mode === 'muet' ? 0 : ms); return () => clearTimeout(timer); } });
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
  assert.equal(bilan.version, 2);
  // Chaque étape annonce son nom avec le bilan partiel, sans donnée du fichier.
  assert.ok(etapes.some((e) => e.etape === 'lecture · construireLeContenu.0'));
  assert.ok(etapes.some((e) => e.etape === 'instantane · verifierLExport.0'));
  assert.ok(etapes.every((e) => !e.texte.includes('SECRET') && !e.etape.includes('SECRET')));
  assert.ok(JSON.parse(etapes[etapes.length - 1].texte).lecture.releverLesCollections);
  assert.equal(bilan.transfert.erreurs, 0);
  assert.equal(bilan.transfert.passages, PASSAGES_DANS_FIGMA - 1);
  assert.ok(bilan.egalites.every((e: any) => e.egaux === true));
  if (mode === 'normal') {
    assert.ok(bilan.egalitesWorker.every((e: any) => e.egaux === true));
    assert.equal(bilan.worker.type, 'resultat');
  } else assert.equal(bilan.worker.cause, 'demarrage');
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

test("l'écran du banc garde le script du Worker à l'octet, `$&` et `` $` `` compris", async () => {
  const { ecranAvecLeScript } = await import('../src/banc/ecran');
  const source = "var a=x.replace(/y/g,'$&'),b=`$`+'$1$$';if(a)'</script>'";
  const html = ecranAvecLeScript(source);
  assert.ok(html.includes("var a=x.replace(/y/g,'$&'),b=`$`+'$1$$';if(a)'<\\/script>'"));
  assert.equal(html.split('<script>').length, 3);
  // Le script de l'écran suit, intact.
  assert.ok(html.includes("parent.postMessage({ pluginMessage: { type: 'pret' } }, '*');"));
});
