// Fige les deux écrans du mode Tokens que la maquette G reprend : l'onglet Règles (`regles-noms`) et les renommages de Noms
// (`t-renommages`). Un fichier à part laisse intacts les écrans figés des maquettes A à F (`galerie/p46-architect.js`).
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Architect en structure libre/Maquettes/extraire-galerie-g.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const large = path.resolve(ici, '../../../../../packages/plugin-architect/dist/galerie/sombre');
const ETATS = ['regles-noms', 't-renommages'];

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 1100, height: 900 } });
const etats = {};
let feuille = '';
for (const etat of ETATS) {
  await page.goto(pathToFileURL(path.join(large, `${etat}.html`)).href);
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  const lu = await page.evaluate(() => {
    document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
    return { corps: document.body.innerHTML, feuille: [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n'), classe: document.documentElement.className };
  });
  etats[etat] = { corps: lu.corps, classe: lu.classe };
  feuille ||= lu.feuille;
}
await navigateur.close();
writeFileSync(path.join(ici, 'galerie/p46-architect-g.js'), `// Généré par extraire-galerie-g.mjs ; ne pas modifier à la main.\nwindow.GALERIE_G = ${JSON.stringify({ etats, feuille })};\n`);
console.log(`${Object.keys(etats).length} états`);
