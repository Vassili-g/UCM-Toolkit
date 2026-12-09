// Fige des états sombres des galeries d'UCM Exporter et d'UCM Architect : le DOM rendu, sans script, et la feuille de chaque plugin.
// Une maquette modifie ces écrans réels au lieu de les redessiner. Chaque jeu sert une maquette : `mode-tokens` (défaut) sert
// MAQUETTE-MODE-TOKENS.html, `ecran-composant` sert MAQUETTE-ECRAN-COMPOSANT.html et écrit ses fichiers avec le préfixe `composant-`.
// Préalable : `npm run galerie:plugin -- exporter`, et `npm run galerie:plugin -- architect` pour le jeu `mode-tokens`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Plugin Exporter/Maquettes/extraire-galerie.mjs" [jeu]`.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const paquets = path.resolve(ici, '../../../../../packages');
const JEUX = {
  'mode-tokens': { prefixe: '', sources: {
  exporter: {
    largeur: 380,
    etats: {
      'composant-pret': 'plugin-exporter/dist/galerie/sombre',
      'tokens-sans-profil': 'plugin-exporter/dist/galerie/sombre',
      'resultat-un-avertissement': 'plugin-exporter/dist/galerie/sombre',
      'export-tokens-reussi': 'plugin-exporter/dist/galerie/sombre',
      'selection-absente': 'plugin-exporter/dist/galerie/sombre',
    },
  },
  architect: {
    largeur: 500,
    etats: {
      'u1-sans-composant': 'plugin-architect/dist/galerie-etroite/sombre',
      't-cochage-commun': 'plugin-architect/dist/galerie-constats/sombre',
      'bascule-tokens': 'plugin-architect/dist/galerie/sombre',
    },
  },
  } },
  'ecran-composant': { prefixe: 'composant-', sources: {
    exporter: {
      largeur: 380,
      etats: Object.fromEntries([
        'pied-sceau-valide', 'analyse-par-phase', 'publication-en-cours', 'gitlab-merge-request-creee', 'echec-github-repli-local',
        'refus-du-depot', 'resultat-identique', 'export-impossible', 'consigne-des-tokens',
      ].map((etat) => [etat, 'plugin-exporter/dist/galerie/sombre'])),
    },
  } },
};
const jeu = process.argv[2] ?? 'mode-tokens';
if (!JEUX[jeu]) throw new Error(`Jeu inconnu : ${jeu}. Jeux admis : ${Object.keys(JEUX).join(', ')}.`);
const { prefixe, sources: SOURCES } = JEUX[jeu];

const navigateur = await chromium.launch();
const sortie = path.join(ici, 'galerie');
mkdirSync(sortie, { recursive: true });
for (const [plugin, { largeur, etats }] of Object.entries(SOURCES)) {
  const page = await navigateur.newPage({ viewport: { width: largeur, height: 760 } });
  // Hors de Figma, `parent` est la fenêtre elle-même : Architect reçoit ses propres demandes comme des réponses. On arrête ces échos.
  await page.addInitScript(() => {
    window.addEventListener('message', (evenement) => {
      const message = evenement.data?.pluginMessage;
      const echo = message && ((message.type === 'termes' && !('sections' in message))
        || (message.type === 'fiche' && !('fiche' in message))
        || (message.type === 'lignes' && !('lignes' in message)));
      if (echo) evenement.stopImmediatePropagation();
    }, true);
  });
  const lus = {};
  let base = null;
  for (const [etat, dossier] of Object.entries(etats)) {
    await page.goto(pathToFileURL(path.join(paquets, dossier, `${etat}.html`)).href);
    await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const lu = await page.evaluate(() => {
      document.querySelectorAll('input').forEach((e) => {
        e.setAttribute('value', e.value);
        if (e.checked) e.setAttribute('checked', '');
        if (e.indeterminate) e.setAttribute('data-indetermine', '');
      });
      document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
      return { corps: document.body.innerHTML, styles: [...document.querySelectorAll('style')].map((s) => s.textContent), classe: document.documentElement.className };
    });
    // La feuille commune vient du premier état. Une galerie qui recadre ses états, comme celle des constats d'Architect,
    // ajoute ses propres règles : elles restent sur l'état, dans `ajout`.
    if (base === null) base = lu.styles;
    const ajout = lu.styles.filter((texte) => !base.includes(texte)).join('\n');
    lus[etat] = { corps: lu.corps, classe: lu.classe, ...(ajout ? { ajout } : {}) };
    console.log(plugin, etat, `${Math.round(lu.corps.length / 1024)} Ko`);
  }
  await page.close();
  writeFileSync(path.join(sortie, `${prefixe}${plugin}.css`), base.join('\n'));
  writeFileSync(path.join(sortie, `${prefixe}${plugin}.js`), `// Généré par extraire-galerie.mjs depuis la galerie sombre ; ne pas modifier à la main.\nwindow.GALERIES = window.GALERIES || {};\nwindow.GALERIES.${plugin} = ${JSON.stringify(lus)};\n`);
}
await navigateur.close();
