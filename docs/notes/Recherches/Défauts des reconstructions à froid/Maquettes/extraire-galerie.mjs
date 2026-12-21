// Fige les écrans réels de la galerie sombre d'Architect que la maquette 2.1 de P57 modifie : la carte C92 à garder, la carte C83 d'un axe non exposé et la carte de question du mode Tokens.
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Défauts des reconstructions à froid/Maquettes/extraire-galerie.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '../../../../..');
const etroite = path.join(racine, 'packages/plugin-architect/dist/galerie-etroite/sombre');
const large = path.join(racine, 'packages/plugin-architect/dist/galerie/sombre');
/** Les états figés et leur galerie : la galerie étroite pour le panneau Composant, la large pour la carte de question du mode Tokens. */
const ETATS = {
  'i-garder': etroite,
  'c-afaire-axe-non-expose': etroite,
  't-regle-d-alias-plusieurs-candidates': large,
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
writeFileSync(path.join(ici, 'galerie/p57-architect.js'), `// Généré par extraire-galerie.mjs ; ne pas modifier à la main.\nwindow.GALERIE = ${JSON.stringify({ etats, cartes: {}, bandes: {}, feuille })};\n`);
console.log(Object.keys(etats).join(', '));
