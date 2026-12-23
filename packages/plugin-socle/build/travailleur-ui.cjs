/**
 * Compile le JavaScript de l'interface d'un plugin en `dist/ui.js`, après celui d'un Worker de calcul.
 *
 * L'interface est un seul fichier HTML : le Worker ne peut pas être un second fichier. Son bundle est donc construit d'abord, en mémoire,
 * puis embarqué dans celui de l'interface comme une chaîne, sous le nom d'une constante (`constante`) que le plugin lit pour lancer le
 * Worker depuis un `Blob` (`src/clientDeTravailleur.ts`). Les deux bundles partagent la cible et la minification.
 *
 * Le plugin passe le `buildSync` de son propre esbuild : le socle ne déclare pas de version d'esbuild.
 */
const OPTIONS_COMMUNES = { bundle: true, format: 'iife', platform: 'browser', target: 'chrome80', minify: true };

/** L'écran de chargement importe le logo de sa marque (`docs/marque/logos/`) comme une chaîne, sans recopier les tracés dans le code. */
const LOGOS_EN_TEXTE = { '.svg': 'text' };

/**
 * La ligne que `--banner:js=<code>` ajoute en tête du bundle de l'interface (le build de capture y pose ses drapeaux), lue dans
 * `argv` ; `undefined` sans cet argument.
 */
function lireLaBanniere(argv) {
  return argv.find((argument) => argument.startsWith('--banner:js='))?.slice('--banner:js='.length);
}

/**
 * Construit le Worker de `travailleur.entree`, puis l'interface de `entree` dans `sortie` avec la source du Worker en constante
 * `travailleur.constante`. Rend la taille de la source du Worker, en octets.
 *
 * @param {{ buildSync: Function, racine: string, entree: string, sortie: string, travailleur: { entree: string, constante: string }, banniere?: string }} options
 */
function construireUiAvecTravailleur({ buildSync, racine, entree, sortie, travailleur, banniere }) {
  const commun = { ...OPTIONS_COMMUNES, absWorkingDir: racine };
  const source = buildSync({ ...commun, entryPoints: [travailleur.entree], write: false }).outputFiles[0].text;
  buildSync({
    ...commun,
    entryPoints: [entree],
    outfile: sortie,
    loader: LOGOS_EN_TEXTE,
    define: { [travailleur.constante]: JSON.stringify(source) },
    ...(banniere ? { banner: { js: banniere } } : {}),
  });
  return source.length;
}

module.exports = { construireUiAvecTravailleur, lireLaBanniere, LOGOS_EN_TEXTE };
