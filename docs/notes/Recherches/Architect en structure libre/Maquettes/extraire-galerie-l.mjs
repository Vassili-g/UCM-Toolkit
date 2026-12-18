// Fige les écrans que la maquette L7, L8, L9 reprend : l'onglet Library de la Configuration (`configuration-library`, galerie
// étroite), les cartes d'une règle d'alias avec et sans correction et celles d'une paire de groupes du mode
// Tokens (galerie large). Un fichier à part laisse intacts les écrans figés des maquettes A à G.
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Architect en structure libre/Maquettes/extraire-galerie-l.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(ici, '../../../../../packages/plugin-architect/dist');
const ETATS = {
  'configuration-library': ['galerie-etroite', 500],
  't-regle-d-alias-hors-ucm': ['galerie', 1100],
  't-regle-d-alias-sans-correction': ['galerie', 1100],
  't-paires-de-groupes-hors-ucm': ['galerie', 1100],
};

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 1100, height: 900 } });
const etats = {};
let feuille = '';
for (const [etat, [galerie, largeur]] of Object.entries(ETATS)) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await page.goto(pathToFileURL(path.join(dist, galerie, 'sombre', `${etat}.html`)).href);
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 40000 });
  await page.waitForTimeout(300);
  const lu = await page.evaluate(() => {
    document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
    return { corps: document.body.innerHTML, feuille: [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n'), classe: document.documentElement.className };
  });
  etats[etat] = { corps: lu.corps, classe: lu.classe };
  feuille ||= lu.feuille;
}
await navigateur.close();
writeFileSync(path.join(ici, 'galerie/p46-architect-l.js'), `// Généré par extraire-galerie-l.mjs ; ne pas modifier à la main.\nwindow.GALERIE_L = ${JSON.stringify({ etats, feuille })};\n`);
console.log(`${Object.keys(etats).length} états`);
