/**
 * Compile le JavaScript de l'interface en `dist/ui.js`, après celui de son Worker de calcul des noms.
 *
 * Le build du socle (`ucm-plugin-socle/build/travailleur-ui.cjs`) construit le Worker en mémoire et l'embarque dans le bundle de
 * l'interface comme une chaîne (`__SOURCE_DU_WORKER_DE_NOMS__`), que `src/ui/nomenclature/calculDesNoms.ts` lance depuis un `Blob`.
 * `--banner:js=<code>` ajoute une ligne en tête du bundle de l'interface (le build de capture y pose ses drapeaux, voir le README).
 */
const path = require('path');
const { buildSync } = require('esbuild');
const { construireUiAvecTravailleur, lireLaBanniere } = require('ucm-plugin-socle/build/travailleur-ui.cjs');

const taille = construireUiAvecTravailleur({
  buildSync,
  racine: path.resolve(__dirname, '..'),
  entree: 'src/ui/index.ts',
  sortie: 'dist/ui.js',
  travailleur: { entree: 'src/ui/nomenclature/calculDesNomsWorker.ts', constante: '__SOURCE_DU_WORKER_DE_NOMS__' },
  banniere: lireLaBanniere(process.argv.slice(2)),
});
console.log(`Created dist/ui.js with a ${taille}-byte calculation worker`);
