// Fige les écrans réels de la galerie sombre d'Architect que les maquettes 5.1 et 8.9 de P58 modifient : la section « Jeux de styles » de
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
  'configuration-collections-des-tokens': etroite,
  't-jeux-de-styles-hors-ucm': large,
  't-genres-physiques-hors-ucm': large,
  't-regle-d-alias-plusieurs-candidates': large,
  't-style-lie-perime': large,
};

/**
 * La library inventée de la maquette 8.9, envoyée au plugin réel : la page d'aujourd'hui se dessine avec les données de la page proposée.
 * Deux palettes suivent les modes de Mode, trois dossiers de styles suivent ceux de Mise en page, à la casse près.
 */
const JEUX = ['Titre/Grand', 'Titre/Moyen', 'Titre/Petit', 'Corps/Grand', 'Corps/Normal', 'Corps/Petit', 'Corps/Fort', 'Libellé/Grand', 'Libellé/Normal', 'Libellé/Petit', 'Lien/Normal', 'Lien/Petit'];
const LIBRARY = {
  type: 'regles-d-alias', espaces: 4,
  rangees: [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' }, { source: 'Mode', cible: 'Mode', type: 'COLOR' }, { source: 'Mise en page', cible: 'Tailles', type: 'FLOAT' }],
  proposees: [
    { source: 'Mode', cible: 'Couleurs', type: 'COLOR', alias: 412, sur: 499 }, { source: 'Mode', cible: 'Mode', type: 'COLOR', alias: 64, sur: 499 },
    { source: 'Mode', cible: 'Marques', type: 'COLOR', alias: 3, sur: 499 }, { source: 'Btn', cible: 'Mode', type: 'COLOR', alias: 36, sur: 40 },
    { source: 'Mise en page', cible: 'Tailles', type: 'FLOAT', alias: 150, sur: 186 },
  ],
  comptes: [{ source: 'Mode', type: 'COLOR', alias: 476, sur: 499 }],
  dossiersDesAlias: [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR', dossiers: ['atelier', 'boreal'] }],
  collectionsDesModes: [
    { cle: 'mode', nom: 'Mode', modes: [{ id: 'm1', nom: 'Atelier' }, { id: 'm2', nom: 'Boreal' }] },
    { cle: 'mise-en-page', nom: 'Mise en page', modes: [{ id: 'l1', nom: 'petit' }, { id: 'l2', nom: 'moyen' }, { id: 'l3', nom: 'grand' }] },
  ],
  paires: [{ collection: 'Mode', a: 'clair', b: 'sombre', communs: 118, union: 121 }],
  choixDePaires: [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: ['nom:sombre/puce/inactive'] }],
  jeux: JEUX.map((nom) => ({ nom, dossiers: ['PETIT', 'MOYEN', 'GRAND'], nombre: 3, gardees: 0 })),
  champsDesJeux: [['famille', 12], ['graisse', 11], ['taille', 0], ['interligne', 1], ['espacement', 12], ['espacement-des-paragraphes', 12], ['retrait-des-paragraphes', 12]].map(([cle, identiques]) => ({ cle, identiques, sur: 12 })),
  choixDesJeux: { champs: ['famille', 'graisse'], espaces: false, exceptions: [] },
};

const navigateur = await chromium.launch();
const page = await navigateur.newPage();
const etats = {};
let feuille = '';
for (const [etat, dossier, message] of [...Object.entries(ETATS), ['library-aujourd-hui', etroite, LIBRARY]]) {
  await page.setViewportSize({ width: dossier === large ? 1100 : 500, height: 760 });
  await page.goto(pathToFileURL(path.join(dossier, `${message ? 'configuration-library' : etat}.html`)).href);
  await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 20000 });
  await page.waitForTimeout(300);
  if (message) {
    await page.evaluate((m) => window.postMessage({ pluginMessage: m }, '*'), message);
    await page.waitForFunction(() => document.querySelectorAll('.config-jeu').length === 12, null, { timeout: 5000 });
    await page.evaluate(() => {
      // Une case cochée et un choix de liste sont des propriétés : seul l'attribut reste dans le HTML figé.
      document.querySelectorAll('input[type="checkbox"]').forEach((e) => e.toggleAttribute('checked', e.checked));
      document.querySelectorAll('option').forEach((e) => e.toggleAttribute('selected', e.selected));
    });
  }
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
