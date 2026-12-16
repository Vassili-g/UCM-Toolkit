// Fige des états sombres des galeries d'UCM Exporter et d'UCM Architect : le DOM rendu, sans script, et la feuille de chaque plugin.
// Une maquette modifie ces écrans réels au lieu de les redessiner. Chaque jeu sert une maquette : `mode-tokens` (défaut) sert
// MAQUETTE-MODE-TOKENS.html, `ecran-composant` sert MAQUETTE-ECRAN-COMPOSANT.html et écrit ses fichiers avec le préfixe `composant-`.
// `architect-styles` sert MAQUETTE-ARCHITECT-STYLES.html dans Styles en tokens/Maquettes, avec le préfixe `architect-styles-`.
// `constats-precis` sert la maquette de P45 dans Constats plus précis/Maquettes, avec le préfixe `p45-`.
// `styles-en-tokens` sert MAQUETTE-STYLES-EN-TOKENS.html avec le préfixe `exporter-styles-`.
// `refonte` sert MAQUETTE-PISTES.html avec le préfixe `refonte-`.
// `sorties` sert MAQUETTE-SORTIES.html dans Sorties de l'Exporter/Maquettes, avec le préfixe `sorties-`.
// Préalable : `npm run galerie:plugin -- exporter`, et `npm run galerie:plugin -- architect` pour le jeu `mode-tokens`.
// Lancer depuis la racine du dépôt : `node "docs/notes/Recherches/Plugin Exporter/Maquettes/extraire-galerie.mjs" [jeu]`.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const paquets = path.resolve(ici, '../../../../../packages');
const JEUX = {
  sorties: {
    sortie: "../../Sorties de l'Exporter/Maquettes/galerie",
    prefixe: 'sorties-',
    sources: {
      exporter: {
        largeur: 380,
        etats: Object.fromEntries([
          'tokens-collections', 'tokens-changements-depliee', 'tokens-points-bloquants',
          'depots-actif-deplie', 'export-tokens-reussi', 'export-local-termine',
          'configuration-onglet-general', 'general-format-tokens', 'depots-trois-deux-forges',
          'tokens-constat-collection', 'tokens-collection-depliee',
        ].map((etat) => [etat, 'plugin-exporter/dist/galerie/sombre'])),
      },
    },
  },
  refonte: {
    sortie: "../../Refonte de l'Exporter/Maquettes/galerie",
    prefixe: 'refonte-',
    sources: {
      exporter: {
        largeur: 380,
        etats: Object.fromEntries([
          'tokens-collections', 'tokens-collection-depliee', 'tokens-changements-replie',
          'tokens-changements-depliee', 'tokens-constat-collection', 'tokens-points-bloquants',
          'tokens-library-decochee', 'export-sans-depot', 'composant-b-pret', 'composant-c-refus',
          'composant-s1', 'depots-aucun', 'depots-nouveau-erreurs', 'depots-trois-deux-forges',
          'configuration-onglet-general', 'pied-en-cours', 'composant-c-consigne',
          'regle-usage-absente', 'tokens-points-a-corriger',
        ].map((etat) => [etat, 'plugin-exporter/dist/galerie/sombre'])),
      },
      architect: {
        largeur: 1360,
        etats: { 'a-appliquer-depliee': 'plugin-architect/dist/galerie/sombre' },
        fragments: { 'a-appliquer-depliee': '.carte:has(.colonnes-tete)' },
      },
    },
  },
  'mode-tokens': { sortie: 'galerie', prefixe: '', sources: {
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
  'ecran-composant': { sortie: 'galerie', prefixe: 'composant-', sources: {
    exporter: {
      largeur: 380,
      etats: Object.fromEntries([
        'pied-sceau-valide', 'analyse-par-phase', 'publication-en-cours', 'gitlab-merge-request-creee', 'echec-github-repli-local',
        'refus-du-depot', 'resultat-identique', 'export-impossible', 'consigne-des-tokens',
      ].map((etat) => [etat, 'plugin-exporter/dist/galerie/sombre'])),
    },
  } },
  'styles-en-tokens': {
    sortie: '../../Styles en tokens/Maquettes/galerie',
    prefixe: 'exporter-styles-',
    sources: {
      exporter: {
        largeur: 380,
        etats: Object.fromEntries([
          'tokens-collections', 'tokens-collection-depliee', 'tokens-constat-collection',
          'tokens-changements-depliee', 'tokens-lecture-worker', 'pied-en-cours',
          'tokens-changements-nouvelles', 'tokens-points-bloquants',
          'tokens-avertissements', 'tokens-library-decochee',
        ].map((etat) => [etat, 'plugin-exporter/dist/galerie/sombre'])),
      },
    },
  },
  'constats-precis': {
    sortie: '../../Constats plus précis/Maquettes/galerie',
    prefixe: 'p45-',
    sources: {
      architect: {
        largeur: 1040,
        etats: Object.fromEntries(['t-couches-groupees', 't-sens-partage']
          .map((etat) => [etat, 'plugin-architect/dist/galerie/sombre'])),
        // Ces états finissent par un clic sur `.puce-x`, que l'écran ne pose plus (défaut relevé le 13 décembre) : la galerie ne
        // signale jamais « prêt ». Leurs cartes sont rendues avant ce geste ; on attend donc les cartes.
        attendre: '#panneau-a-appliquer .carte-constat',
      },
      palettes: {
        largeur: 480,
        etats: { 'copie-sans-couleur': 'plugin-palettes/dist/galerie/sombre', 'couche-interdite': 'plugin-palettes/dist/galerie/sombre' },
      },
    },
  },
  'architect-styles': {
    sortie: '../../Styles en tokens/Maquettes/galerie',
    prefixe: 'architect-styles-',
    sources: {
      architect: {
        largeur: 1040,
        // La maquette ne reprend que le panneau des constats de structure. L'arbre et les autres cartes portent des noms de libraries.
        fragments: { 't-structure': '.barre, .onglets, .bande-element, [data-constat="afaire:alias"]' },
        etats: {
          't-structure': 'plugin-architect/dist/galerie/sombre',
          'c-carte-modele': 'plugin-architect/dist/galerie-etroite/sombre',
          'c-questions': 'plugin-architect/dist/galerie-etroite/sombre',
        },
      },
    },
  },
};
const jeu = process.argv[2] ?? 'mode-tokens';
if (!JEUX[jeu]) throw new Error(`Jeu inconnu : ${jeu}. Jeux admis : ${Object.keys(JEUX).join(', ')}.`);
const { prefixe, sortie: dossierDeSortie, sources: SOURCES } = JEUX[jeu];

const navigateur = await chromium.launch();
const sortie = path.resolve(ici, dossierDeSortie);
mkdirSync(sortie, { recursive: true });
for (const [plugin, { largeur, etats, fragments = {}, attendre }] of Object.entries(SOURCES)) {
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
    if (attendre) await page.waitForSelector(attendre, { timeout: 15000 });
    else await page.waitForFunction(() => document.documentElement.dataset.galerie === 'pret', null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const lu = await page.evaluate((selecteur) => {
      document.querySelectorAll('input').forEach((e) => {
        e.setAttribute('value', e.value);
        if (e.checked) e.setAttribute('checked', '');
        if (e.indeterminate) e.setAttribute('data-indetermine', '');
      });
      document.querySelectorAll('script, .largeur-fenetre, .resize-grip, [hidden]').forEach((e) => e.remove());
      const corps = selecteur ? [...document.querySelectorAll(selecteur)].map((e) => e.outerHTML).join('\n') : document.body.innerHTML;
      return { corps, styles: [...document.querySelectorAll('style')].map((s) => s.textContent), classe: document.documentElement.className };
    }, fragments[etat]);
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
