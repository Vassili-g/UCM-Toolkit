/** Un token retiré d'une collection cochée imbriquée sous une collection décochée reste « retirée ». */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXTENSION_ID_TOKENS, EXTENSION_SELECTION_TOKENS, EXTENSION_VERSION_TOKENS, TOKENS_FORMAT_VERSION,
  type DocumentDeTokens, type SelectionDeTokens,
} from '@ucm-kit/core/format';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';

test('la variable retirée de « Brand/Primary » cochée est une ligne retirée, pas une collection décochée', () => {
  const selection: SelectionDeTokens = {
    collections: [
      { prefixe: 'brand', ids: ['k-brand'], exportee: false },
      { prefixe: 'brand.primary', ids: ['k-primary'], exportee: true },
    ],
    libraries: [],
  };
  const ancien: DocumentDeTokens = { brand: { primary: {
    x: { $type: 'number', $value: 8, $extensions: { [EXTENSION_ID_TOKENS]: 'id-x' } },
    y: { $type: 'number', $value: 4, $extensions: { [EXTENSION_ID_TOKENS]: 'id-y' } },
  } } } as DocumentDeTokens;
  const nouveau: DocumentDeTokens = {
    $extensions: { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION, [EXTENSION_SELECTION_TOKENS]: selection },
    brand: { primary: { y: { $type: 'number', $value: 4, $extensions: { [EXTENSION_ID_TOKENS]: 'id-y' } } } },
  } as DocumentDeTokens;
  const changements = comparerLesTokens(aplatirLesTokens(ancien), aplatirLesTokens(nouveau));
  assert.deepEqual(changements.map((c) => [c.nature, c.nature === 'collection-exclue' ? c.prefixe : c.avant?.p]),
    [['retiree', 'brand.primary.x']]);
});
