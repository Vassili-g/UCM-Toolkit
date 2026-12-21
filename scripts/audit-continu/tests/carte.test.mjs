import { test } from 'node:test';
import assert from 'node:assert/strict';
test('verifierCouverture détecte un orphelin et un absent', async () => {
  const { verifierCouverture } = await import('../lib/carte.mjs');
  assert.deepEqual(verifierCouverture({ unites: [{ fichiers: ['a', 'absent'] }] }, [{ chemin: 'a' }, { chemin: 'orphelin' }]), { orphelins: ['orphelin'], absents: ['absent'] });
});
