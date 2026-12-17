// Fige l'écran de la structure libre de la galerie sombre d'Architect, et les cartes réelles des constats de la vague V1 que rend
// CONSTATS-UCM.html, et la Configuration en structure libre. Les maquettes 4.5 et 5.7 modifient ces écrans au lieu de les redessiner.
// Préalable : `npm run galerie:plugin -- architect` et `npm run vues`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Architect en structure libre/Maquettes/extraire-galerie.mjs"`.
import { chromium } from 'playwright';
import { readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '../../../../..');
const etroite = path.join(racine, 'packages/plugin-architect/dist/galerie-etroite/sombre');
const large = path.join(racine, 'packages/plugin-architect/dist/galerie/sombre');
/** Les états figés et leur galerie : l'étroite pour le mode Composant et la Configuration, la large pour le mode Tokens. */
const ETATS = { 't-libre': etroite, 't-libre-sans-token': etroite, 'configuration-collections-des-tokens': etroite, 't-genres-physiques-hors-ucm': large };
/** Les cartes à reprendre, par leur légende dans CONSTATS-UCM.html. */
const CARTES = ['C86 · ', 'C93 · ', 'C89 · ', 'C21 · ', 'C18 · ', 'C22 · ', 'C19 · ', 'C80 · '];

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 500, height: 760 } });
const etats = {};
let feuille = '';
for (const [etat, dossier] of Object.entries(ETATS)) {
  await page.setViewportSize({ width: dossier === large ? 1100 : 500, height: 760 });
  await page.goto(pathToFileURL(path.join(dossier, `${etat}.html`)).href);
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  const lu = await page.evaluate(() => {
    document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
    return { corps: document.body.innerHTML, feuille: [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n'), classe: document.documentElement.className };
  });
  etats[etat] = { corps: lu.corps, classe: lu.classe };
  feuille ||= lu.feuille;
}
await page.setViewportSize({ width: 500, height: 760 });
// Les bandes et les puces des éléments que t-libre ne montre pas : le premier état de la galerie étroite qui les rend.
const bandes = {};
const VOULUS = ['couleurs', 'tailles', 'libraries', 'variants'];
for (const fichier of readdirSync(etroite).filter((nom) => nom.endsWith('.html'))) {
  if (VOULUS.every((id) => bandes[id])) break;
  await page.goto(pathToFileURL(path.join(etroite, fichier)).href);
  try { await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 8000 }); } catch { continue; }
  const lues = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.section-element')].map((section) => [section.dataset.element, {
    bande: section.querySelector('.bande-element')?.outerHTML ?? '',
    puce: document.querySelector(`.puce-element[data-element="${section.dataset.element}"]`)?.outerHTML ?? '',
  }])));
  for (const [id, lue] of Object.entries(lues)) if (VOULUS.includes(id) && !bandes[id] && lue.bande && lue.puce) bandes[id] = lue;
}
await page.goto(pathToFileURL(path.join(racine, 'CONSTATS-UCM.html')).href);
await page.waitForTimeout(1500);
const cartes = await page.evaluate((legendes) => {
  const rendues = {};
  for (const figure of document.querySelectorAll('figure.carte-page')) {
    const legende = figure.querySelector('figcaption b')?.textContent ?? '';
    const code = legendes.find((debut) => legende.startsWith(debut));
    if (!code) continue;
    const hote = figure.querySelector('.carte-hote');
    const ombre = hote.shadowRoot;
    const html = ombre ? [...ombre.children].filter((e) => e.tagName !== 'STYLE' && e.tagName !== 'LINK').map((e) => e.outerHTML).join('') : hote.innerHTML;
    (rendues[code.trim().replace(' ·', '')] ??= []).push({ legende, html });
  }
  return rendues;
}, CARTES);
await navigateur.close();
writeFileSync(path.join(ici, 'galerie/p46-architect.js'), `// Généré par extraire-galerie.mjs ; ne pas modifier à la main.\nwindow.GALERIE = ${JSON.stringify({ etats, cartes, bandes, feuille })};\n`);
console.log(`bandes : ${Object.keys(bandes).join(', ')} ; ${Object.keys(etats).length} états, cartes : ${Object.entries(cartes).map(([c, l]) => `${c} ${l.length}`).join(', ')}`);
