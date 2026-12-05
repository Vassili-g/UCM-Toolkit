/** Assemble l'interface d'UCM Palettes en un HTML autonome, par le build du socle. */
const path = require('path');

/** Le langage visuel commun (mentions, signes, rôles), rangé à côté de `socle.css` : il suit le socle et précède la feuille du plugin. */
const LANGAGE_DU_SOCLE = path.join(path.dirname(require.resolve('ucm-plugin-socle/socle.css')), 'langage.css');
const { construireUi } = require('ucm-plugin-socle/build/inline-ui.cjs');

construireUi({
  srcDir: path.resolve(__dirname, '../src/ui'),
  distDir: path.resolve(__dirname, '../dist'),
  feuilles: [require.resolve('ucm-plugin-socle/socle.css'), LANGAGE_DU_SOCLE, 'styles.css'],
});
