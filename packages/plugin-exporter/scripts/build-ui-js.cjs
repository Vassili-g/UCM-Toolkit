/**
 * Compile le JavaScript de l'interface en `dist/ui.js`, après celui de son Worker de calcul des tokens.
 *
 * Le build du socle (`ucm-plugin-socle/build/travailleur-ui.cjs`) construit le Worker en mémoire et l'embarque dans le bundle de
 * l'interface comme une chaîne (`__SOURCE_DU_WORKER_DE_TOKENS__`), que `src/ui/calculDesTokens.ts` lance depuis un `Blob`. Tant que
 * l'interface n'importe pas ce client, la constante n'apparaît nulle part et le bundle de l'interface ne porte pas le Worker.
 *
 * L'écran de chargement importe le logo de la marque (`docs/marque/logos/ucm-exporter.svg`) comme une chaîne : le `buildSync` passé
 * au socle ajoute le chargeur `text` pour `.svg`, sans recopier les tracés dans le code du plugin.
 */
const path = require('path');
const { buildSync } = require('esbuild');
const { construireUiAvecTravailleur } = require('ucm-plugin-socle/build/travailleur-ui.cjs');

const taille = construireUiAvecTravailleur({
  buildSync: (options) => buildSync({ ...options, loader: { '.svg': 'text' } }),
  racine: path.resolve(__dirname, '..'),
  entree: 'src/ui/index.ts',
  sortie: 'dist/ui.js',
  travailleur: { entree: 'src/ui/calculDesTokensWorker.ts', constante: '__SOURCE_DU_WORKER_DE_TOKENS__' },
});
console.log(`Created dist/ui.js with a ${taille}-byte tokens worker`);
