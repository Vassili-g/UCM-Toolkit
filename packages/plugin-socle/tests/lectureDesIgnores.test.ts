/** La lecture des clés d'Ignorer que le sceau fige : Architect les range, l'Exporter les relit par cette seule fonction. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import { lireLesIgnores } from '../src/sceau/ignores';

const racine = (lire: (espace: string, cle: string) => string) => ({ root: { getSharedPluginData: lire } });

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
