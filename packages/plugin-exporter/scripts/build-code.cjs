/** Construit le code du sandbox depuis son entrée produit. */
const path = require('node:path');
const { buildSync } = require('esbuild');
const racine = path.resolve(__dirname, '..');
buildSync({ absWorkingDir: racine, entryPoints: ['src/code.ts'], bundle: true, outfile: 'dist/code.js',
  platform: 'browser', target: 'chrome80', sourcemap: true });
console.log('Created dist/code.js');
