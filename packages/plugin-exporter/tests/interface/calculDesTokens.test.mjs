/**
 * Le Worker des tokens dans le vrai Worker, sous Chromium (P48, 2.2). Le test construit dans un dossier temporaire, sans toucher à `dist/` :
 * le bundle du Worker (mêmes options que `scripts/build-ui-js.cjs`), puis une page minimale qui embarque sa source et lance le client
 * (`creerCalculateurDeTokens`) comme le fera `ui.html`. Le test joue l'écran : il envoie la lecture, une vue, un contenu et un verdict, et lit
 * ce que le client rend. Le Worker naît de la source embarquée et répond `demarre` ; chaque réponse égale le calcul direct sous Node.
 * Le test se lance seul (`node --test tests/interface/calculDesTokens.test.mjs`) : `test:ui` ne lance que `interface.test.mjs`.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const commun = { bundle: true, format: 'iife', platform: 'browser', target: 'chrome80', minify: true, absWorkingDir: racine, write: false, logLevel: 'silent' };

/** Le Worker et la page, construits dans un dossier temporaire ; la page déclare `recevoir` et range chaque réponse dans `reponses`. */
function construire(dossier) {
  const travailleur = buildSync({ ...commun, entryPoints: ['src/ui/calculDesTokensWorker.ts'] }).outputFiles[0].text;
  const page = buildSync({
    ...commun,
    stdin: {
      contents: `import { creerCalculateurDeTokens } from './src/ui/calculDesTokens';
        window.reponses = [];
        const calcul = creerCalculateurDeTokens({ rendre: (reponse) => { window.reponses.push(reponse); } });
        window.recevoir = (message) => calcul.recevoir(message);`,
      resolveDir: racine, loader: 'ts',
    },
    define: { __SOURCE_DU_WORKER_DE_TOKENS__: JSON.stringify(travailleur) },
  }).outputFiles[0].text;
  writeFileSync(path.join(dossier, 'page.js'), page);
  writeFileSync(path.join(dossier, 'page.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body><script src="page.js"></script></body></html>');
  return pathToFileURL(path.join(dossier, 'page.html')).href;
}

/** Les fixtures et les calculs du sandbox, compilés pour Node : la même entrée sert le Worker et la référence. */
function outils() {
  const { outputFiles } = buildSync({
    stdin: {
      contents: `export { fichierDeTaille } from './tests/aides/fichierDeTaille';
        export { avecDesCles, lectureDuFichier } from './tests/aides/lectureDuFichier';
        export { rapprocherLeChoix, cocherUneCollection } from './src/tokens/choix';
        export { releverLesCollections } from './src/tokens/collections';
        export { construireLeContenu, verifierLExport } from './src/tokens/contenuConstruit';
        export { instantaneDeLaLecture, serialiserLInstantane } from './src/tokens/instantane';
        export { vueDuChoix } from './src/tokens/vueDuChoix';`,
      resolveDir: racine, loader: 'ts',
    },
    bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent',
  });
  const module_ = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(module_, module_.exports, createRequire(path.join(racine, 'package.json')));
  return module_.exports;
}
const { fichierDeTaille, avecDesCles, lectureDuFichier, rapprocherLeChoix, cocherUneCollection, releverLesCollections, construireLeContenu, verifierLExport, instantaneDeLaLecture, serialiserLInstantane, vueDuChoix } = outils();

const texte = (valeur) => JSON.stringify(valeur);

let dossier;
let navigateur;
let adresse;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'ucm-exporter-p48-'));
  adresse = construire(dossier);
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

async function ouvrir() {
  const page = await (await navigateur.newContext()).newPage();
  page.setDefaultTimeout(30000);
  const erreurs = [];
  page.on('pageerror', (erreur) => erreurs.push(erreur.message));
  await page.goto(adresse);
  page.erreurs = erreurs;
  return page;
}
const envoyer = (page, message) => page.evaluate((m) => window.recevoir(m), message);
const attendre = async (page, nombre) => {
  await page.waitForFunction((n) => window.reponses.length >= n, nombre);
  return page.evaluate(() => window.reponses);
};

test('le Worker démarre dans Chromium et rend la vue, le contenu et le verdict que le sandbox calcule', async () => {
  const f = fichierDeTaille({ parCollection: 60 });
  avecDesCles(f.fichier);
  const lecture = instantaneDeLaLecture(lectureDuFichier(f.fichier, f));
  const depart = rapprocherLeChoix(releverLesCollections(lecture), null);
  const choix = cocherUneCollection(depart, releverLesCollections(lecture).collections[0].id, false);
  const depot = { etat: 'local' };
  const page = await ouvrir();
  try {
    await envoyer(page, { type: 'lecture', demande: 1, generation: 1, instantane: serialiserLInstantane(lecture), depot, envoi: null });
    const [lue] = await attendre(page, 1);
    assert.equal(lue.type, 'lue', 'le Worker a démarré et répond');
    assert.equal(lue.mesure.demarrage, true, 'la première requête a payé le démarrage');
    const { recuA, travailleurRecuA, calculDebutA, calculFinA } = lue.mesure;
    assert.ok(travailleurRecuA >= recuA - 50 && travailleurRecuA <= calculDebutA && calculDebutA <= calculFinA, 'les heures se suivent');

    for (const [rang, c] of [depart, choix].entries()) {
      const base = 10 * (rang + 1);
      const construit = construireLeContenu(lecture, c, depot);
      await envoyer(page, { type: 'vue', demande: base, generation: 1, choix: c });
      await envoyer(page, { type: 'contenu', demande: base + 1, generation: 1, choix: c });
      await envoyer(page, { type: 'verifier', demande: base + 2, generation: 1, choix: c, empreinte: construit.empreinte });
      const rendues = await attendre(page, 1 + 3 * (rang + 1));
      const parDemande = new Map(rendues.map((r) => [r.demande, r]));
      assert.equal(texte(parDemande.get(base).vue), texte(vueDuChoix(lecture, c)), 'vue');
      assert.equal(texte(parDemande.get(base + 1).construit), texte(construit), 'contenu construit');
      assert.equal(parDemande.get(base + 1).mesure.demarrage, false, 'le Worker démarré sert la suite');
      assert.equal(texte(parDemande.get(base + 2).verdict), texte(verifierLExport(lecture, c, construit.empreinte)), 'verdict');
    }
    assert.equal((await page.evaluate(() => window.reponses)).filter((r) => r.type === 'non-calcule').length, 0);
  } finally {
    assert.deepEqual(page.erreurs, []);
    await page.context().close();
  }
});

test('une politique de contenu qui refuse les Workers rend « non-calcule », cause demarrage ou indisponible', async () => {
  const page = await (await navigateur.newContext()).newPage();
  page.setDefaultTimeout(30000);
  await page.route('**/*', (route) => route.continue());
  // La page de test ne peut pas refuser le Blob sans la politique : on neutralise le constructeur avant le bundle.
  await page.addInitScript(() => { window.Worker = function Worker() { throw new Error('Workers refusés'); }; });
  await page.goto(adresse);
  try {
    await envoyer(page, { type: 'contenu', demande: 1, generation: 1, choix: {} });
    const [reponse] = await attendre(page, 1);
    assert.deepEqual([reponse.type, reponse.demande, reponse.requete, reponse.cause], ['non-calcule', 1, 'contenu', 'indisponible']);
  } finally { await page.context().close(); }
});
