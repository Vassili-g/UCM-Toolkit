import assert from 'node:assert/strict';
import test from 'node:test';

import { catalogueDepuisTokens } from '@ucm-kit/core/controles';
import { corpsDeLaDemande } from '../src/depot';
import type { Forge } from '../src/forges/forge';

const tokens = {
  color: { primary: { $type: 'color', $value: '#ff0000' } },
  $extensions: {
    'com.ucm.selection': {
      collections: [{ prefixe: 'color', key: 'C1', exportee: true }],
      libraries: [{ prefixe: 'brands', key: 'L1', exportee: false }],
    },
  },
};

const forge = { sansLienAutomatique: (texte: string) => texte } as unknown as Forge;

test('le corps de la demande nomme les mêmes collections exclues que le kit', () => {
  const kit = catalogueDepuisTokens(tokens, 'libre').catalogue.exclusions?.collections ?? [];
  assert.deepEqual(kit, ['brands']);
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content: JSON.stringify(tokens), warnings: [] }, forge);
  assert.match(corps, /exclue de cet export : `brands`/);
});
