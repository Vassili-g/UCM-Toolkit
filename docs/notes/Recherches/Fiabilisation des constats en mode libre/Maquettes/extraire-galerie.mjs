// Fige les écrans réels de la galerie sombre d'Architect que la maquette 5.1 de P58 modifie : la section « Jeux de styles » de
// l'onglet Library, les constats des jeux et des styles en dur du mode Tokens, et les questions de structure.
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Fiabilisation des constats en mode libre/Maquettes/extraire-galerie.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '../../../../..');
const etroite = path.join(racine, 'packages/plugin-architect/dist/galerie-etroite/sombre');
const large = path.join(racine, 'packages/plugin-architect/dist/galerie/sombre');
/** Les états figés et leur galerie : l'étroite pour la Configuration, la large pour le mode Tokens. */
const ETATS = {
  'configuration-library-jeux': etroite,
  't-jeux-de-styles-hors-ucm': large,
  't-genres-physiques-hors-ucm': large,
  't-regle-d-alias-plusieurs-candidates': large,
  't-style-lie-perime': large,
};

const navigateur = await chromium.launch();
const page = await navigateur.newPage();
const etats = {};
let feuille = '';
for (const [etat, dossier] of Object.entries(ETATS)) {
  await page.setViewportSize({ width: dossier === large ? 1100 : 500, height: 760 });
  await page.goto(pathToFileURL(path.join(dossier, `${etat}.html`)).href);
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 20000 });
  await page.waitForTimeout(300);
  const lu = await page.evaluate(() => {
    document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
    return { corps: document.body.innerHTML, feuille: [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n'), classe: document.documentElement.className };
  });
  etats[etat] = { corps: lu.corps, classe: lu.classe };
  feuille ||= lu.feuille;
}
await navigateur.close();
writeFileSync(path.join(ici, 'galerie/p58-architect.js'), `// Généré par extraire-galerie.mjs ; ne pas modifier à la main.\nwindow.GALERIE = ${JSON.stringify({ etats, cartes: {}, bandes: {}, feuille })};\n`);
console.log(Object.keys(etats).join(', '));
