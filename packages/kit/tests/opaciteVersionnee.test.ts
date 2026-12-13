/** Les couleurs composées gardent leur alpha lors du passage des pourcentages aux fractions. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueDepuisTokens } from '../src/controles/projection-dtcg.js';
import { couleurDeLiaison } from '../src/controles/accessibilite.js';
import type { VariantLu } from '../src/controles/releve.js';

const variant = { id: 'v', nom: 'v', valeurs: {}, layers: [], modesEffectifs: {} } as VariantLu;

for (const version of [1, 2, 3, 4]) {
  test(`une opacité aliasée en version ${version} multiplie l'alpha par 0,7`, () => {
    const { catalogue } = catalogueDepuisTokens({
      $extensions: { 'com.ucm.formatVersion': version },
      couleur: {
        base: { $type: 'color', $value: { colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.8 } },
        voile: {
          $type: 'color', $value: { colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.56 },
          $extensions: { 'com.ucm.aliasOpacity': { unique: { reference: '{couleur.base}', opacity: 0.7, opacityReference: '{taux.relais}' } } },
        },
      },
      taux: { source: { $type: 'number', $value: version >= 3 ? 0.7 : 70 }, relais: { $type: 'number', $value: '{taux.source}' } },
    });
    assert.deepEqual(couleurDeLiaison(catalogue, variant, { modes: new Map(), etiquette: 'base' }, 'couleur|voile'), { r: 0.2, g: 0.3, b: 0.4, a: 0.8 * 0.7 });
  });
}
