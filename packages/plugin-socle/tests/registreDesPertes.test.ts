/** Chaque réglage omis possède ses textes pour le panneau et pour la perte publiée. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CHAMPS_3D_ET_TEMPORELS, REGISTRE_DES_PERTES, PERTES_DE_PEINTURE } from '../src/composant/contract/unsupportedProperties';
import { phraseDeLaPropriete } from '../src/composant/contract/pertesDesPieces';

test('chaque propriété de contour, de transformation et de grille émise a une entrée complète', () => {
  const source = readFileSync(join(__dirname, '../src/composant/contract/unsupportedProperties.ts'), 'utf8');
  const proprietes = new Set([
    ...CHAMPS_3D_ET_TEMPORELS,
    ...Object.keys(PERTES_DE_PEINTURE),
    'textAlignHorizontal', 'textAlignVertical', 'maxLines', 'textTruncation',
    'strokesIncludedInLayout',
    ...[...source.matchAll(/(?:propriete: |ajouter\()'([^']+)'/g)].map(([, propriete]) => propriete),
  ]);
  for (const propriete of ['opacity', 'blendMode']) proprietes.delete(propriete);
  for (const propriete of proprietes) {
    const entree = REGISTRE_DES_PERTES[propriete];
    assert.ok(entree, propriete);
    for (const champ of ['manque', 'geste', 'texteDePerte'] as const) assert.ok(entree[champ].length > 0, `${propriete}.${champ}`);
    assert.ok(phraseDeLaPropriete(propriete, []).includes(entree.texteDePerte), propriete);
  }
  assert.deepEqual(Object.keys(REGISTRE_DES_PERTES).sort(), [...proprietes].sort());
});
