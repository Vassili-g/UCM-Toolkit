import { test } from 'node:test';
import assert from 'node:assert/strict';
test('chemins expose les constantes du plan', async () => {
  const c = await import('../lib/chemins.mjs');
  assert.equal(c.LENTILLES.length, 8);
  assert.equal(c.DUREE_SESSION_MS, 90 * 60_000);
  assert.equal(c.EXPIRATION_RESERVATION_MS, 2 * 3600_000);
  assert.equal(c.ECHECS_MAX, 2);
  assert.equal(c.CONSTATS_MAX, 5);
});
test('lireReglages rend les réglages du dossier, ou rien', async () => {
  const { mkdtemp, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path');
  const { lireReglages } = await import('../lib/chemins.mjs');
  const d = await mkdtemp(join(tmpdir(), 'reglages-'));
  assert.deepEqual(lireReglages(d), {});
  await writeFile(join(d, 'reglages.json'), '\uFEFF{"heureArret":"19:20"}');
  assert.deepEqual(lireReglages(d), { heureArret: '19:20' });
});
