/** La lecture des clés d'Ignorer que le sceau fige : Architect les range, l'Exporter les relit par cette seule fonction. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import { lireLesGardes, lireLesIgnores, lireLesJustificationsDesIgnores, lireLesNotesDesIgnores } from '../src/sceau/ignores';

const racine = (lire: (espace: string, cle: string) => string) => ({ root: { getSharedPluginData: lire } });

test('les justifications se lisent séparément des clés d’Ignorer', () => {
  const justification = { texte: 'Terme métier.', date: '2026-01-01T00:00:00.000Z' };
  const api = racine((_espace, cle) => cle === CLES_D_ARCHITECT.ignorer ? '["C32:nom"]' : JSON.stringify({ 'C32:nom': justification }));
  assert.deepEqual(lireLesIgnores(api), ['C32:nom']);
  assert.deepEqual(lireLesJustificationsDesIgnores(api), { 'C32:nom': justification });
});

test('les justifications vides ou mal formées sont écartées', () => {
  const date = '2026-01-01T00:00:00.000Z';
  const valeurs = { vide: { texte: '  ', date }, dateInvalide: { texte: 'Terme.', date: 'hier' }, sansDate: { texte: 'Terme.' }, scalaire: 1, nulle: null };
  assert.deepEqual(lireLesJustificationsDesIgnores(racine(() => JSON.stringify(valeurs))), {});
  for (const lire of [() => '', () => '[1]', () => 'null', () => '{illisible', () => { throw new Error('Lecture refusée'); }]) {
    assert.deepEqual(lireLesJustificationsDesIgnores(racine(lire)), {});
  }
});

test('les clés rangées se lisent à leur adresse, les valeurs qui ne sont pas du texte sont écartées', () => {
  const adresses: string[] = [];
  const api = racine((espace, cle) => { adresses.push(`${espace}|${cle}`); return '["C30:fond","proposition:C31:bord",3,null]'; });
  assert.deepEqual(lireLesIgnores(api), ['C30:fond', 'proposition:C31:bord']);
  assert.deepEqual(adresses, [`${ESPACE_ARCHITECT}|${CLES_D_ARCHITECT.ignorer}`]);
});

test('sans donnée, aucune clé, même en lecture stricte', () => {
  assert.deepEqual(lireLesIgnores(racine(() => '')), []);
  assert.deepEqual(lireLesIgnores(racine(() => ''), true), []);
});

test('une donnée illisible ou une lecture qui lève ne donne aucune clé, et lève en lecture stricte', () => {
  for (const lire of [() => 'pas du json', () => '{"a":1}', () => { throw new Error('nœud supprimé'); }]) {
    assert.deepEqual(lireLesIgnores(racine(lire)), []);
    assert.throws(() => lireLesIgnores(racine(lire), true));
  }
});

test('la lecture n’exige pas le droit d’écrire', () => {
  assert.deepEqual(lireLesIgnores({ root: { getSharedPluginData: () => '["C30:fond"]' } }), ['C30:fond']);
});

test('une marque « gardé » se lit à part des justifications, et seulement pour une clé rangée', () => {
  const date = '2026-01-01T00:00:00.000Z';
  const notes = { 'C92:a': { garde: true, date }, 'C88:b': { garde: true, date }, 'C32:nom': { texte: 'Terme métier.', date }, mal: { garde: 'oui', date }, sansDate: { garde: true } };
  const api = racine((_espace, cle) => cle === CLES_D_ARCHITECT.ignorer ? '["C92:a","C32:nom"]' : JSON.stringify(notes));
  assert.deepEqual(lireLesGardes(api), ['C92:a']);
  assert.deepEqual(lireLesJustificationsDesIgnores(api), { 'C32:nom': { texte: 'Terme métier.', date } });
  assert.deepEqual(Object.keys(lireLesNotesDesIgnores(api)), ['C92:a', 'C88:b', 'C32:nom']);
  assert.deepEqual(lireLesIgnores(api), ['C92:a', 'C32:nom'], 'la liste que le sceau fige ne change pas');
});

test('un document sans marque ne garde rien, et une lecture qui lève non plus', () => {
  const api = racine((_espace, cle) => cle === CLES_D_ARCHITECT.ignorer ? '["C32:nom"]' : '{}');
  assert.deepEqual(lireLesGardes(api), []);
  assert.deepEqual(lireLesGardes(racine(() => { throw new Error('Lecture refusée'); })), []);
  assert.deepEqual(lireLesNotesDesIgnores(racine(() => '{illisible')), {});
});
