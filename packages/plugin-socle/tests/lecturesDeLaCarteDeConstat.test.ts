/**
 * Les classes `carte-constat-reponse` et `carte-constat-actions` appartiennent à `packages/plugin-socle/src/ui/`. Un plugin lit les
 * réponses et les actions d'une carte par `figerLesReponses`, `boutonsDAction` et `poserAvantLesActions` ; un changement de balisage
 * de `CarteDeConstat.ts` ne casse alors aucune lecture hors du socle.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import test from 'node:test';

const RACINE = join(__dirname, '..', '..', '..');
const PAQUETS = join(RACINE, 'packages');
const PROPRIETAIRE = ['plugin-socle', 'src', 'ui'].join('/');
const CLASSES_PRIVEES = /carte-constat-(reponse|actions)/;
const EXTENSIONS = /\.(ts|tsx|js|mjs|cjs|css|html)$/;

function fichiersDe(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiersDe(chemin) : EXTENSIONS.test(nom) ? [chemin] : [];
  });
}

test('aucune source hors du socle ne lit les classes des réponses et des actions d’une carte de constat', () => {
  const lectures: string[] = [];
  for (const paquet of readdirSync(PAQUETS)) {
    const sources = join(PAQUETS, paquet, 'src');
    if (!exists(sources)) continue;
    for (const fichier of fichiersDe(sources)) {
      const chemin = relative(PAQUETS, fichier).split(sep).join('/');
      if (chemin.startsWith(`${PROPRIETAIRE}/`)) continue;
      readFileSync(fichier, 'utf8').split(/\r?\n/).forEach((ligne, rang) => {
        if (CLASSES_PRIVEES.test(ligne)) lectures.push(`packages/${chemin}:${rang + 1}`);
      });
    }
  }
  assert.deepEqual(lectures, [], 'Ces lectures passent par `figerLesReponses`, `boutonsDAction` ou `poserAvantLesActions` du socle.');
});

function exists(chemin: string): boolean {
  try {
    return statSync(chemin).isDirectory();
  } catch {
    return false;
  }
}
