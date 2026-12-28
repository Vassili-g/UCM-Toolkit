import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lireReglages } from '../lib/chemins.mjs';
test('chemins expose les constantes du plan', async () => {
  const c = await import('../lib/chemins.mjs');
  assert.equal(c.LENTILLES.length, 11);
  assert.equal(c.lentillesDe('controles-couleurs-et-mapping').length, 5);
  assert.ok(c.lentillesDe('exporter-publication-forges').includes('securite'));
  assert.ok(!c.lentillesDe('exporter-publication-forges').some(l => c.LENTILLES_EN_PAUSE.includes(l)));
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
test('chaque lentille a sa définition, et chaque unité réservée existe dans la carte', async () => {
  const { readFile } = await import('node:fs/promises');
  const { LENTILLES, LENTILLES_APPROFONDIES, lentillesDe } = await import('../lib/chemins.mjs');
  const { UNITES } = await import('../carte-definition.mjs');
  const definitions = JSON.parse(await readFile(new URL('../prompts/lentilles.json', import.meta.url), 'utf8'));
  assert.deepEqual([...new Set([...LENTILLES, ...LENTILLES_APPROFONDIES])].sort(), Object.keys(definitions).sort());
  const avec = l => UNITES.filter(u => lentillesDe(u.id).includes(l)).length;
  assert.deepEqual([avec('securite'), avec('anciens-fichiers'), avec('parcours')], [6, 19, 19]);
});

test('un reglages.json absent donne des réglages vides, un reglages.json illisible se dit', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'ucm-reglages-'));
  try {
    assert.deepEqual(lireReglages(dossier), {});
    writeFileSync(join(dossier, 'reglages.json'), '{ "clone": "D:/autre-clone", }');
    assert.throws(() => lireReglages(dossier), /Corrigez .*reglages\.json : le JSON est illisible/);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});

test("une heure mal écrite dans reglages.json arrête le lancement, une heure juste ou absente non", async () => {
  const avant = process.env.AUDIT_ETAT;
  const charger = async (reglages) => {
    const dossier = mkdtempSync(join(tmpdir(), 'ucm-heure-'));
    writeFileSync(join(dossier, 'reglages.json'), JSON.stringify(reglages));
    process.env.AUDIT_ETAT = dossier;
    try { return await import(`../lib/chemins.mjs?heure=${encodeURIComponent(JSON.stringify(reglages))}`); }
    finally {
      if (avant === undefined) delete process.env.AUDIT_ETAT; else process.env.AUDIT_ETAT = avant;
      rmSync(dossier, { recursive: true, force: true });
    }
  };
  await assert.rejects(charger({ heureArret: '7:30' }), /Corrigez .*reglages\.json : « heureArret » vaut "7:30"/);
  await assert.rejects(charger({ heureDernierLancement: '24:00' }), /Corrigez .*reglages\.json : « heureDernierLancement » vaut "24:00"/);
  assert.equal((await charger({ heureArret: '19:20' })).HEURE_ARRET, '19:20');
  assert.equal((await charger({})).HEURE_ARRET, null);
});
