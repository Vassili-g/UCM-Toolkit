/** Un réglage Figma d'un style de texte changé seul (casse) est un changement de la liste. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_STYLE_FIGMA, type DocumentDeTokens } from '@ucm-kit/core/format';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';

const style = (extension?: Record<string, unknown>): DocumentDeTokens => ({ styles: { typography: { titre: {
  $type: 'typography',
  $value: { fontFamily: 'Orbe', fontSize: { value: 18, unit: 'px' }, fontWeight: 400, lineHeight: 1.5, letterSpacing: { value: 0, unit: 'px' } },
  ...(extension ? { $extensions: { [EXTENSION_STYLE_FIGMA]: extension } } : {}),
} } } }) as DocumentDeTokens;

for (const [nom, avant, apres] of [
  ['casse ajoutée', undefined, { textCase: 'UPPER' }],
  ['casse changée', { textCase: 'LOWER' }, { textCase: 'UPPER' }],
  ['retrait changé', { paragraphIndent: 4 }, { paragraphIndent: 8 }],
] as const) {
  test(`P47 ${nom} dans com.ucm.figmaStyle donne une ligne modifiée`, () => {
    assert.notEqual(JSON.stringify(style(avant)), JSON.stringify(style(apres)));
    const changements = comparerLesTokens(aplatirLesTokens(style(avant)), aplatirLesTokens(style(apres)));
    assert.ok(changements.some((c) => c.nature === 'modifiee' && c.apres?.p === 'styles.typography.titre'),
      `aucune ligne : ${JSON.stringify(changements)}`);
  });
}
