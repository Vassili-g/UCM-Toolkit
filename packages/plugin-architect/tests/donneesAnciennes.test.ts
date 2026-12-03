/** Lecture des formes persistées avant P22, sans migration du document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLES_D_ARCHITECT } from '@ucm-kit/core/referentiel';
import { lireLesIgnores, separerLesIgnores } from '../src/ecriture/ignores';
import { lireLaLibraryRangee } from '../src/ecriture/configuration';
import { rangerLaCleDuFichier } from '../src/ecriture/cleDuFichier';
import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import { creerPreferences } from '../src/preferences';
import { lireLeNiveau } from '../src/sandbox/configuration';

function document(cles: Record<string, string>) {
  const ecritures: unknown[] = [];
  return { ecritures, root: {
    getSharedPluginData: (_espace: string, cle: string) => cles[cle] ?? '',
    setSharedPluginData: (...args: unknown[]) => { ecritures.push(args); },
  } };
}

// adb633a3 range des clés, jamais des constats ni leurs faits de 6.3.
for (const cles of [['C43:jeu'], ['C43:jeu', 'proposition:C45:jeu'], ['role-ucm:ring']]) {
  test(`les anciens ignorés se relisent sans faits seulementInternes (${cles.join(', ')})`, () => {
    const api = document({ [CLES_D_ARCHITECT.ignorer]: JSON.stringify(cles) });
    assert.deepEqual(lireLesIgnores(api, true), cles);
    const constat = { id: 'C43:jeu', code: 'C43', faits: {}, type: 'corriger', famille: 'regles', variants: [], layers: [] };
    assert.equal(separerLesIgnores([constat as never], cles).ignores.length, Number(cles.includes('C43:jeu')));
    assert.deepEqual(api.ecritures, []);
  });
}

test('la library et la clé du fichier anciennes restent des chaînes sans réécriture', () => {
  const api = document({ [CLES_D_ARCHITECT.libraryChoisie]: 'Atelier', [CLES_D_ARCHITECT.cleDuFichierDesTokens]: 'cle-inventee' });
  assert.equal(lireLaLibraryRangee(api), 'Atelier');
  assert.equal(rangerLaCleDuFichier({ ...api, fileKey: 'cle-inventee' }), 'cle-inventee');
  assert.equal(rangerLaCleDuFichier(api), null);
  assert.deepEqual(api.ecritures, []);
});

// e2b04108 précède le retrait des options palettes, profilUcm et associations.
for (const brut of [undefined, { vueCompacte: true, palettes: true, profilUcm: true, associations: { a: 'b' }, exceptions: {}, largeurs: { arbre: 213, nom: 111 } }]) {
  test(`les préférences ${brut ? 'anciennes' : 'absentes'} ne sont pas réécrites à la lecture`, async () => {
    const ecritures: unknown[] = [];
    const preferences = creerPreferences({ getAsync: async () => brut, setAsync: async (...args) => { ecritures.push(args); } });
    assert.deepEqual(await preferences.lire(), brut ? { vueCompacte: true, largeurs: { arbre: 213, nom: 111 } } : { vueCompacte: false, largeurs: {} });
    assert.deepEqual(ecritures, []);
  });
}

for (const niveau of [undefined, 'AA', 'AAA']) {
  test(`le niveau personnel ancien ${String(niveau)} se relit`, async () => {
    assert.equal(await lireLeNiveau({ clientStorage: { getAsync: async () => niveau } } as never), niveau === 'AAA' ? 'AAA' : 'AA');
  });
}

test('le premier journal de structure conserve scopes, alias et créations', () => {
  const lignes = [
    { sorte: 'scopes', variable: 'v1', nom: 'rayon', avant: ['ALL_SCOPES'], apres: ['CORNER_RADIUS'] },
    { sorte: 'alias-de-mode', variable: 'v2', nom: 'fond', mode: 'm', avant: null, apres: 'v1' },
    { sorte: 'creation', variable: 'v3', nom: 'bord', collection: 'c' },
  ];
  const donnees = new Map([
    ['journal-structure', JSON.stringify({ version: 2, lot: 'ancien', heure: '2026-01-01', morceaux: 1 })],
    ['journal-structure:ancien:0', JSON.stringify({ version: 2, lot: 'ancien', rang: 0, lignes })],
  ]);
  assert.deepEqual(lireLeJournalDeStructure({ lire: (cle: string) => donnees.get(cle) ?? '' } as never), { heure: '2026-01-01', lignes });
});
