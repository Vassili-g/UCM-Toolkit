/** Un alias vers un chemin long doit garder son chemin entier dans la lecture `a`. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_ID_TOKENS, type DocumentDeTokens } from '@ucm-kit/core/format';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';

const couleur = (r: number) => ({ $type: 'color' as const, $value: { colorSpace: 'srgb' as const, components: [r, 0, 0] as [number, number, number], alpha: 1 } });
const publication = (cible: string): DocumentDeTokens => ({
  primitives: { couleurs: { marque: { primaire: { 500: couleur(1) }, secondaire: { 500: couleur(0.5) } } } },
  theme: { fond: { $type: 'color', $value: `{${cible}}`, $extensions: { [EXTENSION_ID_TOKENS]: 'k1' } } },
} as unknown as DocumentDeTokens);

test('un alias changé vers un autre chemin long se lit par ses deux chemins entiers', () => {
  const avant = aplatirLesTokens(publication('primitives.couleurs.marque.primaire.500'));
  const apres = aplatirLesTokens(publication('primitives.couleurs.marque.secondaire.500'));
  const lignes = comparerLesTokens(avant, apres);
  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].nature, 'modifiee');
  assert.notEqual(lignes[0].avant?.a?.[''], lignes[0].apres?.a?.[''], 'les deux lectures de la ligne doivent différer');
  assert.equal(lignes[0].avant?.a?.[''], '@primitives.couleurs.marque.primaire.500');
  assert.equal(lignes[0].apres?.a?.[''], '@primitives.couleurs.marque.secondaire.500');
});
