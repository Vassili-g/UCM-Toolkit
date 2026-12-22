// Fige les écrans réels de la galerie sombre d'Architect que la maquette 2.1 de P60 modifie : le mode Tokens, son tableau ouvert sur le
// dossier que chaque vue montre, et les cartes de chaque famille.
// Préalable : `npm run galerie:plugin -- architect`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Constats reliés au tableau/Maquettes/extraire-galerie.mjs"`.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const galerie = path.resolve(ici, '../../../../..', 'packages/plugin-architect/dist/galerie/sombre');
/** La taille d'ouverture d'Architect (`TAILLE_PAR_DEFAUT` de `packages/plugin-architect/src/fenetre.ts`). */
const FENETRE = { width: 1360, height: 800 };

/** Un état de la galerie, le dossier à ouvrir dans l'arbre (la collection, puis ses segments) ou la recherche à taper. `sansPanneau` : seul le tableau sert. */
const ECRANS = {
  type: { etat: 't-integrite-a-faire', dossier: ['theme', 'primary'] },
  mode: { etat: 't-structure', dossier: ['theme', 'neutral', 'page'] },
  scopes: { etat: 't-structure', dossier: ['theme'] },
  marques: { etat: 't-structure', dossier: ['brands'], sansPanneau: true },
  absente: { etat: 't-integrite-a-faire', dossier: ['theme', 'tertiary'] },
  absentes: { etat: 't-variables-manquantes', dossier: ['theme', 'primary', 'surface'] },
  dossier: { etat: 't-sens-partage', dossier: ['theme', 'secondary'] },
  collection: { etat: 't-integrite-a-faire', dossier: ['theme'] },
  noms: { etat: 't-renommages', recherche: 'bg' },
  paire: { etat: 't-paires-de-groupes-hors-ucm' },
  ignoree: { etat: 't-role-ignore' },
  style: { etat: 't-style-lie-perime' },
};

const navigateur = await chromium.launch();
async function figer({ etat, dossier = [], recherche, sansPanneau = false }) {
  const page = await navigateur.newPage({ viewport: FENETRE });
  await page.goto(pathToFileURL(path.join(galerie, `${etat}.html`)).href);
  // Quelques états s'arrêtent sur un geste que l'écran ne porte plus ; leur écran est complet.
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 5000 }).catch(() => {});
  for (let rang = 1; rang <= dossier.length; rang += 1) {
    const titre = dossier.slice(0, rang).join(' / ');
    if (rang === dossier.length) await page.locator(`.arbre-choix[title="${titre}"]`).click({ timeout: 5000 });
    else {
      const chevron = page.locator(`.chevron[aria-label="Déplier ${titre}"]`);
      if (await chevron.count()) await chevron.click();
    }
    await page.waitForTimeout(80);
  }
  if (recherche) await page.fill('.recherche', recherche);
  await page.waitForTimeout(300);
  // La puce de filtre des constats vient du clic dans l'arbre ; la vue d'un constat ne la pose pas (R6).
  if (dossier.length) await page.evaluate(() => document.querySelector('.panneau-lateral .puce-x')?.click());
  // Un panneau très haut monte toutes les cartes de la liste virtuelle ; le tableau garde la hauteur réelle dans la maquette.
  await page.setViewportSize({ width: FENETRE.width, height: 6000 });
  await page.waitForTimeout(300);
  const lu = await page.evaluate((sans) => {
    document.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach((e) => e.toggleAttribute('checked', e.checked));
    document.querySelectorAll('option').forEach((e) => e.toggleAttribute('selected', e.selected));
    if (sans) document.querySelector('.panneau-lateral')?.replaceChildren();
    const champ = document.querySelector('.recherche');
    champ?.setAttribute('value', champ.value);
    document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
    return { corps: document.body.innerHTML, classe: document.documentElement.className, feuille: [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n') };
  }, sansPanneau);
  await page.close();
  return lu;
}

const lus = await Promise.all(Object.entries(ECRANS).map(async ([nom, ecran]) => [nom, await figer(ecran)]));
await navigateur.close();
const etats = Object.fromEntries(lus.map(([nom, { corps, classe }]) => [nom, { corps, classe }]));
writeFileSync(path.join(ici, 'galerie/p60-architect.js'), `// Généré par extraire-galerie.mjs ; ne pas modifier à la main.\nwindow.GALERIE = ${JSON.stringify({ etats, cartes: {}, bandes: {}, feuille: lus[0][1].feuille })};\n`);
for (const [nom, { corps }] of lus) console.log(nom, `${Math.round(corps.length / 1024)} Ko`, (corps.match(/class="table-ligne/g) ?? []).length, 'lignes', (corps.match(/data-constat=/g) ?? []).length, 'cartes');
