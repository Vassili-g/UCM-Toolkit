/** Une collection nouvelle nommée comme une propriété d'Object.prototype ne fait pas lever la comparaison. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { EXTENSION_AXES_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_VERSION_TOKENS, TOKENS_FORMAT_VERSION, type DocumentDeTokens, type TokenDeDocument } from '@ucm-kit/core/format';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';

const avecModes = (modes: Record<string, number>): TokenDeDocument => ({
  $type: 'number', $value: Object.values(modes)[0], $extensions: { [EXTENSION_MODES_TOKENS]: modes },
});

function doc(nouvelle?: string): DocumentDeTokens {
  const axes: Record<string, { modes: string[]; default: string }> = { theme: { modes: ['clair', 'sombre'], default: 'clair' } };
  const document: Record<string, unknown> = { theme: { espace: avecModes({ clair: 8, sombre: 16 }) } };
  if (nouvelle !== undefined) {
    Object.defineProperty(axes, nouvelle, { value: { modes: ['a', 'b'], default: 'a' }, enumerable: true, writable: true, configurable: true });
    Object.defineProperty(document, nouvelle, { value: { primary: avecModes({ a: 1, b: 2 }) }, enumerable: true, writable: true, configurable: true });
  }
  return { ...document, $extensions: { [EXTENSION_VERSION_TOKENS]: TOKENS_FORMAT_VERSION, [EXTENSION_AXES_TOKENS]: axes } } as DocumentDeTokens;
}

test('témoin : une collection nouvelle au nom ordinaire donne ses lignes « nouvelle »', () => {
  const lignes = comparerLesTokens(aplatirLesTokens(doc()), aplatirLesTokens(doc('Brand')));
  assert.deepEqual(lignes.map((l) => `${l.nature}:${l.apres?.p}`), ['nouvelle:Brand.primary']);
});

for (const nom of ['constructor', 'toString', 'hasOwnProperty']) {
  test(`une collection nouvelle nommée « ${nom} » donne ses lignes « nouvelle » sans lever`, () => {
    const nouveau = aplatirLesTokens(doc(nom));
    assert.ok(Object.keys(nouveau.m ?? {}).includes(nom), `l'aplati porte l'axe ${nom}`);
    const lignes = comparerLesTokens(aplatirLesTokens(doc()), nouveau);
    assert.deepEqual(lignes.map((l) => `${l.nature}:${l.apres?.p}`), [`nouvelle:${nom}.primary`]);
  });
}
