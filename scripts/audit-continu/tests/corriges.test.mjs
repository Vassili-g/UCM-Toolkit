import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { relireLesConfirmes, toutPasse } from '../lib/corriges.mjs';

test('une preuve passe quand au moins un test a tourné et qu’aucun n’échoue', () => {
  assert.equal(toutPasse(0, '# pass 2\n# fail 0'), true);
  assert.equal(toutPasse(0, '# pass 0\n# fail 0'), false);
  assert.equal(toutPasse(1, '# pass 2\n# fail 1'), false);
});

test('seul un constat confirmé dont la preuve passe se clôt ; ses jugements restent', async t => {
  const dossier = await mkdtemp(join(tmpdir(), 'audit-corriges-'));
  t.after(() => rm(dossier, { recursive: true, force: true }));
  await mkdir(join(dossier, 'constats')); await mkdir(join(dossier, 'preuves'));
  const poser = async (id, statut, categorie = 'bug', preuve = true) => {
    await writeFile(join(dossier, 'constats', `${id}.json`), JSON.stringify({ id, statut, categorie, jugements: [{ statut }] }));
    if (preuve) await writeFile(join(dossier, 'preuves', `${id}.test.ts`), '');
  };
  await poser('corrige-1', 'confirme'); await poser('ouvert-1', 'confirme'); await poser('lent-1', 'confirme', 'performance');
  await poser('nu-1', 'confirme-sans-test', 'bug', false); await poser('attente-1', 'a-juger');
  const bilan = await relireLesConfirmes({ dossier, commit: 'abc1234', maintenant: () => '2026-12-25T00:00:00Z', jouer: async preuve => preuve.includes('corrige-1') });
  assert.deepEqual(bilan, { corriges: ['corrige-1'], ouverts: ['ouvert-1'], sansPreuve: ['lent-1', 'nu-1'] });
  const lire = async id => JSON.parse(await readFile(join(dossier, 'constats', `${id}.json`), 'utf8'));
  assert.deepEqual(await lire('corrige-1'), { id: 'corrige-1', statut: 'corrige', categorie: 'bug', jugements: [{ statut: 'confirme' }], corrige: { date: '2026-12-25T00:00:00Z', commit: 'abc1234' } });
  assert.equal((await lire('ouvert-1')).statut, 'confirme');
  assert.equal((await lire('attente-1')).statut, 'a-juger');
});
