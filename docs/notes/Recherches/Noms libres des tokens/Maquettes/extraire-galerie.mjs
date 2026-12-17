// Fige les états de questions de la galerie sombre étroite d'Architect. La maquette 2.1 de P55 modifie ces écrans au lieu de les redessiner.
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Noms libres des tokens/Maquettes/extraire-galerie.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '../../../../..');
const etroite = path.join(racine, 'packages/plugin-architect/dist/galerie-etroite/sombre');
const ETATS = ['c-questions', 'c-tranchee'];

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 500, height: 900 } });
const etats = {};
let feuille = '';
for (const etat of ETATS) {
  await page.goto(pathToFileURL(path.join(etroite, `${etat}.html`)).href);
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
writeFileSync(path.join(ici, 'galerie/p55-architect.js'), `// Généré par extraire-galerie.mjs ; ne pas modifier à la main.\nwindow.GALERIE = ${JSON.stringify({ etats, feuille })};\n`);
console.log(`${Object.keys(etats).length} états`);
