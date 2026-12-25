/** Un point de piste dont le fichier manque fait échouer la page, quels que soient les accents et les signes de son chemin. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pistes, CHEMIN_DES_PISTES } from '../docs/inventaire/releves';

const bases: string[] = [];
after(() => {
  for (const base of bases) rmSync(base, { recursive: true, force: true });
});

const ecrite = (id: string, points: { chemin: string; action: string; quoi: string }[]): Record<string, unknown> => ({
  id, titre: `Titre ${id}`, titreCourt: `Court ${id}`, sujet: 'Documentation', resume: 'Résumé.', importance: 'moyenne', raisonImportance: 'Parce que.',
  prio: 2, dependances: [], complexite: 'm', coutHumain: 'Aucun.', points, criteresDeFin: [], risques: [],
});

function depot(chemin: string): string {
  const base = mkdtempSync(path.join(tmpdir(), 'ucm-pistes-'));
  bases.push(base);
  const fichier = path.join(base, CHEMIN_DES_PISTES);
  mkdirSync(path.dirname(fichier), { recursive: true });
  writeFileSync(fichier, JSON.stringify({ version: 1, pistes: [ecrite('P1', [{ chemin, action: 'modifier', quoi: 'x' }])] }));
  return base;
}

test('témoin : un chemin ASCII absent fait échouer pistes()', () => {
  assert.throws(() => pistes(depot('docs/notes/Recherches/Diff Semantique/PLAN-DIFF-SEMANTIQUE.md')), /points\[0\]\.chemin.*n'existe pas/);
});

for (const chemin of [
  'docs/notes/Recherches/Diff Sémantique/PLAN-DIFF-SEMANTIQUE.md',
  'docs/notes/Recherches/Fidélité de Figma au code/RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md',
  "docs/notes/Recherches/Refonte de l'Exporter/",
  'docs/notes/Recherches/Debug & Handoff Exporter/PLAN.md',
]) {
  test(`un chemin accentué ou avec ' ou & absent fait échouer pistes() : ${chemin}`, () => {
    assert.throws(() => pistes(depot(chemin)), /points\[0\]\.chemin.*n'existe pas/);
  });
}
