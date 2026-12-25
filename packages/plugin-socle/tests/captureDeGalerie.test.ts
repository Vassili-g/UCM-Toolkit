/** La capture d'une galerie, avec un Chrome simulé : l'adresse de la page et l'image d'une exécution précédente. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const requerir = createRequire(import.meta.url);
const { MARQUE_PRETE } = requerir('../galerie/banc.cjs') as { MARQUE_PRETE: string };
type Lancement = { status: number | null; stdout: string; stderr: string; error?: Error };

/** Capture l'état « accueil » d'une galerie posée dans `dossierDuClone`. `lancer` remplace Chrome et reçoit ses arguments. */
function capturer(t: { after(geste: () => void): void }, dossierDuClone: string, ancienneImage: boolean, lancer: (arguments_: string[]) => Lancement): { page: string; image: string } {
  const processus = requerir('node:child_process') as { spawnSync: unknown };
  const { spawnSync } = processus;
  const { log } = console;
  const { UCM_CHROME } = process.env;
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'ucm-capture-'));
  t.after(() => {
    processus.spawnSync = spawnSync;
    console.log = log;
    if (UCM_CHROME === undefined) delete process.env.UCM_CHROME; else process.env.UCM_CHROME = UCM_CHROME;
    fs.rmSync(parent, { recursive: true, force: true });
  });
  const racine = path.join(parent, dossierDuClone);
  const dossier = path.join(racine, 'dist/galerie/sombre');
  fs.mkdirSync(dossier, { recursive: true });
  const image = path.join(dossier, 'accueil.png');
  if (ancienneImage) fs.writeFileSync(image, 'ANCIEN PNG');
  fs.writeFileSync(path.join(dossier, 'accueil.html'), '<!doctype html>');
  process.env.UCM_CHROME = process.execPath;
  processus.spawnSync = (_chrome: string, arguments_: string[]) => lancer(arguments_);
  console.log = () => {};
  const chemin = requerir.resolve('../galerie/capturer.cjs');
  delete requerir.cache[chemin];
  requerir(chemin).capturerGalerie({ racine, largeur: 600, hauteur: 720, etats: [{ id: 'accueil', existe: true, atteinte: [] }] }, ['--etats']);
  return { page: path.join(dossier, 'accueil.html'), image };
}

test('l’adresse donnée à Chrome désigne la page, même sous un dossier dont le nom porte un #', (t) => {
  let adresse = '';
  const { page } = capturer(t, 'projet C#', false, (arguments_) => {
    adresse = arguments_.at(-1)!;
    fs.writeFileSync(arguments_.find((argument) => argument.startsWith('--screenshot='))!.slice('--screenshot='.length), 'PNG');
    return { status: 0, stdout: '', stderr: `INFO:CONSOLE "${MARQUE_PRETE}"` };
  });
  assert.equal(fileURLToPath(new URL(adresse)), page);
});

test('un Chrome arrêté sans rien écrire lève une erreur, même avec l’image d’une exécution précédente', (t) => {
  assert.throws(
    () => capturer(t, 'projet', true, () => ({ status: null, stdout: '', stderr: '', error: new Error('ETIMEDOUT') })),
    /Capture manquante/,
  );
});

test('un état dont le scénario s’arrête en route ne passe pas pour une capture réussie', (t) => {
  let ecrite = '';
  assert.throws(
    () => capturer(t, 'projet', false, (arguments_) => {
      ecrite = arguments_.find((argument) => argument.startsWith('--screenshot='))!.slice('--screenshot='.length);
      fs.writeFileSync(ecrite, 'PNG');
      return { status: 0, stdout: '', stderr: 'INFO:CONSOLE "Uncaught Error: Galerie : aucun élément pour #bouton-renomme"' };
    }),
    /à moitié joué[\s\S]*aucun élément pour #bouton-renomme/,
  );
  assert.equal(fs.existsSync(ecrite), false);
});
