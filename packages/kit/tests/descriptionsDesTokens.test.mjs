/** Les lecteurs et la feuille CSS ignorent les descriptions des feuilles DTCG. */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { catalogueDepuisTokens } from '../src/controles/projection-dtcg.js';
import { indexerTokensDtcg, referencesAbsentes } from '../src/lecteurs/tokens-dtcg.mjs';
import { tokensCss } from '../../cli/src/tokens-css.mjs';

function document(description = false) {
  const feuille = {
    $value: { value: 8, unit: 'px' }, $type: 'dimension',
    ...(description ? { $description: 'Espace entre les cartes' } : {}),
  };
  return {
    $extensions: { 'com.ucm.formatVersion': 2 },
    layout: { espace: feuille, marge: {
      $value: '{layout.espace}', $type: 'dimension',
      ...(description ? { $description: '{description.absente}' } : {}),
    } },
  };
}

test('le catalogue reste identique avec les descriptions', () => {
  assert.deepEqual(catalogueDepuisTokens(document(true)), catalogueDepuisTokens(document()));
});

test('les références absentes restent identiques avec les descriptions', () => {
  const references = ['{layout.espace}', '{layout.marge}', '{layout.absente}'];
  const lire = (avec) => referencesAbsentes(references, indexerTokensDtcg(document(avec)));
  assert.deepEqual(lire(true), ['{layout.absente}']);
  assert.deepEqual(lire(true), lire(false));
  assert.equal(indexerTokensDtcg(document(true)).size, 2);
});

test('ucm tokens css écrit les mêmes octets avec les descriptions', () => {
  const racine = mkdtempSync(join(tmpdir(), 'ucm-descriptions-'));
  try {
    writeFileSync(join(racine, 'ucm.config.json'), JSON.stringify({ tokens: 'tokens.json', components: 'components' }));
    const produire = (avec) => {
      writeFileSync(join(racine, 'tokens.json'), JSON.stringify(document(avec)));
      const erreurs = [];
      assert.equal(tokensCss(['css', '--out', 'tokens.css'], { racine, ecrire() {}, alerter: (texte) => erreurs.push(texte) }), 0, erreurs.join('\n'));
      return readFileSync(join(racine, 'tokens.css'), 'utf8');
    };
    const sans = produire(false);
    assert.match(sans, /--layout-espace: 8px/);
    assert.equal(produire(true), sans);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
