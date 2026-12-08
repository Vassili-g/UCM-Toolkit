/**
 * Compile le code du sandbox en `dist/code.js`. Le logo de la marque du sceau (P34) n'est pas copié dans `src/` : le build lit
 * `docs/marque/logos/ucm-token-explorer.svg` et l'embarque comme la constante `__SVG_DU_LOGO_DE_LA_MARQUE__`, que
 * `src/ecriture/marque-du-sceau.ts` lit et que `figma.createNodeFromSvg` dessine. Un test compile `code.ts` avec ces mêmes options.
 */
const fs = require('fs');
const path = require('path');

const racine = path.resolve(__dirname, '..');
const LOGO = path.resolve(racine, '..', '..', 'docs', 'marque', 'logos', 'ucm-token-explorer.svg');

/** Les options d'esbuild du sandbox : le build et le test de fidélité les partagent. */
function optionsDuCode() {
  return {
    entryPoints: [path.join(racine, 'src', 'code.ts')],
    bundle: true,
    platform: 'browser',
    target: 'chrome80',
    define: { __SVG_DU_LOGO_DE_LA_MARQUE__: JSON.stringify(fs.readFileSync(LOGO, 'utf8')) },
  };
}

module.exports = { optionsDuCode, LOGO };

if (require.main === module) {
  require('esbuild').buildSync({ ...optionsDuCode(), outfile: path.join(racine, 'dist', 'code.js'), sourcemap: true });
  console.log('Created dist/code.js');
}
