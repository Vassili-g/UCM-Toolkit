/** Banc local P48, hors npm test. Le module externe éventuel et ses données restent en mémoire. */
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { performance } = require('node:perf_hooks');
const { buildSync } = require('esbuild');
const { getQuickJS } = require('quickjs-emscripten');

const racine = path.resolve(__dirname, '../../..');
const destination = path.join(racine, '_local/p48/banc-local.json');
const resultat = { version: 1, compatibiliteQuickJS: ['Array.prototype.at'], sources: [], erreurs: [] };
function sauver() {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, JSON.stringify(resultat, null, 2) + '\n');
}
function chargerLeRuntime(bundle) {
  return new Function('performance', `${bundle}\nreturn banc;`)(performance);
}
const contenu = `
export { instantaneDeLaLecture, serialiserLInstantane, rehydraterLInstantane } from './packages/plugin-exporter/src/tokens/instantane';
export { creerCalculsTokens, compterLeFichier } from './packages/plugin-exporter/src/banc/calculTokens';
export { mesurerSynchrone } from './packages/plugin-exporter/src/banc/mesures';
export { preparerQuickjs } from './packages/plugin-exporter/src/banc/compatibiliteQuickjs';
import { fichierDeTaille } from './packages/plugin-exporter/tests/aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './packages/plugin-exporter/tests/aides/lectureDuFichier';
export function sourceSynth(taille) { const f = fichierDeTaille({ parCollection: taille }); return lectureDuFichier(avecDesCles(f.fichier), f); }
`;

async function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--lecture-externe')) throw new Error();
  const bundle = buildSync({ stdin: { contents: contenu, resolveDir: racine, loader: 'ts' },
    bundle: true, write: false, platform: 'browser', target: 'chrome80', format: 'iife', globalName: 'banc', logLevel: 'silent',
  }).outputFiles[0].text;
  const api = chargerLeRuntime(bundle);
  const sources = [60, 300].map((taille) => ({ lecture: api.sourceSynth(taille), choixSupplementaires: [] }));
  if (args.length) {
    try {
      const fichier = path.resolve(args[1]);
      const code = buildSync({ entryPoints: [fichier], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent' }).outputFiles[0].text;
      const externe = new Module(fichier, module);
      externe.filename = fichier;
      externe.paths = Module._nodeModulePaths(path.dirname(fichier));
      externe._compile(code, fichier);
      sources.push(await externe.exports.chargerSource());
    } catch { resultat.erreurs.push(1); }
  }
  const plansNode = [];
  for (let source = 0; source < sources.length; source++) {
    const { lecture, choixSupplementaires = [] } = sources[source];
    const ligne = { source, comptes: api.compterLeFichier(lecture) };
    resultat.sources.push(ligne);
    try {
      console.log(`Node, source ${source}, début`);
      const plans = [lecture, api.instantaneDeLaLecture(lecture)].map((l) => api.creerCalculsTokens(l, choixSupplementaires));
      plansNode.push(plans);
      ligne.Node = [];
      for (const plan of plans) {
        const mesures = {};
        for (const calcul of plan.calculs) mesures[calcul.etape] = api.mesurerSynchrone(calcul.calculer, calcul.retenir);
        ligne.Node.push(mesures);
      }
      ligne.egalitesNode = plans[0].comparer(plans[1]);
      ligne.longueursContenu = plans.map((p) => p.longueurs());
    } catch { ligne.erreurNode = true; plansNode[source] = null; }
    sauver();
  }
  const qjs = await getQuickJS();
  for (let source = 0; source < sources.length; source++) {
    const vm = qjs.createVm();
    const ligne = resultat.sources[source];
    function executer(code) {
      const retour = vm.evalCode(code);
      if (retour.error) { retour.error.dispose(); throw new Error(); }
      try { return vm.dump(retour.value); } finally { retour.value.dispose(); }
    }
    try {
      console.log(`QuickJS, source ${source}, début`);
      executer(bundle);
      executer('banc.preparerQuickjs()');
      const entree = vm.newString(JSON.stringify({ lecture: api.serialiserLInstantane(api.instantaneDeLaLecture(sources[source].lecture)),
        choix: sources[source].choixSupplementaires ?? [] }));
      vm.setProp(vm.global, 'entree', entree);
      entree.dispose();
      executer(`var donnees = JSON.parse(entree); var lecture = banc.rehydraterLInstantane(donnees.lecture);
        var plans = [lecture, banc.instantaneDeLaLecture(lecture)].map(l => banc.creerCalculsTokens(l, donnees.choix));`);
      ligne.QuickJS = [];
      for (let copie = 0; copie < 2; copie++) {
        const mesures = {};
        const etapes = executer(`plans[${copie}].calculs.map(c => c.etape)`);
        for (let rang = 0; rang < etapes.length; rang++) {
          mesures[etapes[rang]] = executer(`banc.mesurerSynchrone(plans[${copie}].calculs[${rang}].calculer, plans[${copie}].calculs[${rang}].retenir)`);
        }
        ligne.QuickJS.push(mesures);
      }
      ligne.egalitesQuickJS = executer('plans[0].comparer(plans[1])');
      // Ces chaînes privées traversent seulement la mémoire de QuickJS et de Node, jamais le fichier de résultats.
      const sorties = executer('plans.map(p => p.sorties())');
      ligne.egalitesMoteurs = sorties.map((s, copie) => s.map((v, rang) => v === plansNode[source]?.[copie].sorties()[rang]));
    } catch { ligne.erreurQuickJS = true; }
    finally { vm.dispose(); sauver(); }
  }
  console.log('source moteur support relevé vue contenu0 contenu1 contenu2 contenu3 vérification0 vérification3 (médianes ms)');
  for (const ligne of resultat.sources) for (const moteur of ['Node', 'QuickJS']) {
    for (let copie = 0; copie < 2; copie++) {
      const mesures = ligne[moteur]?.[copie] ?? {};
      const nombres = ['releverLesCollections', 'vueDuChoix.0', 'construireLeContenu.0', 'construireLeContenu.1', 'construireLeContenu.2', 'construireLeContenu.3', 'verifierLExport.0', 'verifierLExport.3']
        .map((cle) => mesures[cle]?.mediane == null ? '-' : Math.round(mesures[cle].mediane));
      console.log(ligne.source, moteur, copie === 0 ? 'lecture' : 'instantané', ...nombres);
    }
  }
  if (resultat.erreurs.length || resultat.sources.some((s) => s.erreurNode || s.erreurQuickJS || ['Node', 'QuickJS'].some((m) => s[m]?.some((mesures) => Object.values(mesures).some((mesure) => mesure.erreurs))))) process.exitCode = 1;
}
module.exports = { chargerLeRuntime };
if (require.main === module) main().catch(() => { resultat.erreurs.push(2); sauver(); console.error('Le banc local a échoué. Consultez les codes numériques du JSON.'); process.exitCode = 1; });
