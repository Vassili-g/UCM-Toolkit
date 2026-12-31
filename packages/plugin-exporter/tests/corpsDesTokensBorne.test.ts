/** La liste des collections exclues tient dans le corps d'une demande de fusion. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { corpsDeLaDemande } from '../src/depot';
import type { Forge } from '../src/forges/forge';
import { sansLienAutomatiqueGithub } from '../src/forges/github';
import { TERMES_GITHUB } from '../src/forges/termes';

const forge = { sansLienAutomatique: sansLienAutomatiqueGithub, termes: TERMES_GITHUB } as unknown as Forge;

const collections = Array.from({ length: 1000 }, (_, i) => ({
  prefixe: `collection-${String(i).padStart(4, '0')}-${'a'.repeat(60)}`,
  key: `C${i}`,
  exportee: false,
}));
const tokens = {
  color: { primary: { $type: 'color', $value: '#ff0000' } },
  $extensions: { 'com.ucm.selection': { collections } },
};
const content = JSON.stringify(tokens);

test('sans avertissement, le corps des tokens tient sous la limite GitHub', () => {
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content, warnings: [] }, forge);
  assert.match(corps, /exclues de cet export/);
  assert.ok(corps.length <= TERMES_GITHUB.limiteDeCorps, `corps de ${corps.length} caractères pour une limite de ${TERMES_GITHUB.limiteDeCorps}`);
});

test('avec un avertissement, le corps des tokens tient sous la limite GitHub', () => {
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content, warnings: ['Un point à vérifier.'] }, forge);
  assert.ok(corps.length <= TERMES_GITHUB.limiteDeCorps, `corps de ${corps.length} caractères pour une limite de ${TERMES_GITHUB.limiteDeCorps}`);
});

test('la liste des fichiers de sortie tient sous la limite GitHub, et le corps compte ceux qu\'il omet', () => {
  const fichiers = Array.from({ length: 800 }, (_, i) => ({ chemin: `src/${'a'.repeat(70)}/${i}/tokens.ts`, etat: 'nouveau' as const }));
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content: JSON.stringify({ a: { $type: 'string', $value: 'b' } }), warnings: [] }, forge, false, { provenance: 'depot', fichiers });
  assert.ok(corps.length <= TERMES_GITHUB.limiteDeCorps, `corps de ${corps.length} caractères pour une limite de ${TERMES_GITHUB.limiteDeCorps}`);
  assert.match(corps, /^- et \d+ autres$/m);
});
