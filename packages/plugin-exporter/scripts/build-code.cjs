/** Le Worker entre dans le script de l'écran du banc, qui entre dans code.js. Le socle construit le premier couple. */
const path = require('node:path');
const fs = require('node:fs');
const { buildSync } = require('esbuild');
const { construireUiAvecTravailleur } = require('ucm-plugin-socle/build/travailleur-ui.cjs');
const racine = path.resolve(__dirname, '..');
const taille = construireUiAvecTravailleur({ buildSync, racine, entree: 'src/banc/ecranClient.ts', sortie: 'dist/banc-ecran.js',
  travailleur: { entree: 'src/banc/entreeTravailleur.ts', constante: '__SOURCE_WORKER_BANC__' } });
buildSync({ absWorkingDir: racine, entryPoints: ['src/entree.ts'], bundle: true, outfile: 'dist/code.js',
  platform: 'browser', target: 'chrome80', sourcemap: true,
  define: { __SOURCE_ECRAN_BANC__: JSON.stringify(fs.readFileSync(path.join(racine, 'dist/banc-ecran.js'), 'utf8')) } });
console.log(`Created dist/code.js with a ${taille}-byte benchmark worker`);
