/**
 * La lecture du dépôt (réseau, une fois) et son jugement (pur, rejoué) : le
 * jumeau ne se mesure qu'à la dernière publication (M1 du plan du mode Tokens).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { jugerLeDepot, lireAvantEcriture, lireLeDepot } from '../src/depot';
import type { DepotLu, RepositoryArtifact } from '../src/depot';
import type { DemandeOuverte } from '../src/forges/forge';
import { ErreurDeForge } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const BRANCHE_ANCIENNE = 'ucm-exporter/export-tokens-20260916-100000';
const BRANCHE_RECENTE = 'ucm-exporter/export-tokens-20260917-100000';

const construit: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: '{"a":1}', warnings: [] };
const autre = '{"a":2}';

const demande = (branche: string, creeeLe: string | null): DemandeOuverte => ({ branche, url: `https://forge/${branche}`, creeeLe });
const ancienne = demande(BRANCHE_ANCIENNE, '2026-09-16T10:00:00Z');
const recente = demande(BRANCHE_RECENTE, '2026-09-17T10:00:00Z');

async function lu(...args: Parameters<typeof forgeEnMemoire>): Promise<DepotLu> {
  const etat = await lireLeDepot(forgeEnMemoire(...args), construit);
  assert.equal(etat.etat, 'lu');
  return etat as DepotLu;
}

test('base seule : la lecture rend la disposition, le fichier de la base et aucune demande', async () => {
  const depot = await lu({ main: { 'tokens.json': autre } });
  assert.equal(depot.path, 'tokens.json');
  assert.equal(depot.surLaBase?.contenu, autre);
  assert.deepEqual(depot.enVol, []);
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('la lecture rend les axes déclarés sous modes dans ucm.config.json', async () => {
  const depot = await lu({ main: { 'ucm.config.json': '{"modes":{"theme":"data-theme"}}' } });
  assert.deepEqual(depot.layout.modes, { theme: 'data-theme' });
});

test('base et deux demandes ouvertes : la plus récente par date de création gagne, quel que soit l\'ordre de la liste', async () => {
  const depot = await lu(
    { main: { 'tokens.json': construit.content }, [BRANCHE_ANCIENNE]: { 'tokens.json': construit.content }, [BRANCHE_RECENTE]: { 'tokens.json': autre } },
    [recente, ancienne],
  );
  assert.deepEqual(depot.enVol.map((vol) => [vol.branche, vol.creeeLe]), [[BRANCHE_RECENTE, recente.creeeLe], [BRANCHE_ANCIENNE, ancienne.creeeLe]]);
  assert.equal(jugerLeDepot(depot, { ...construit, content: autre }).jumeau?.url, recente.url);
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('base identique au contenu construit, demande plus récente différente : le verdict permet de publier', async () => {
  const depot = await lu({ main: { 'tokens.json': construit.content }, [BRANCHE_RECENTE]: { 'tokens.json': autre } }, [recente]);
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('deux demandes dont seule l\'ancienne est identique : le verdict ouvre une demande nouvelle', async () => {
  const depot = await lu(
    { main: {}, [BRANCHE_ANCIENNE]: { 'tokens.json': construit.content }, [BRANCHE_RECENTE]: { 'tokens.json': autre } },
    [ancienne, recente],
  );
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('une demande sans date passe après les demandes datées', async () => {
  const depot = await lu(
    { main: {}, [BRANCHE_ANCIENNE]: { 'tokens.json': autre }, [BRANCHE_RECENTE]: { 'tokens.json': construit.content } },
    [demande(BRANCHE_RECENTE, null), ancienne],
  );
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('erreur de forge : le dépôt est non lu, distinct d\'un dépôt sans fichier', async () => {
  const forge = forgeEnMemoire({});
  forge.lireFichier = async () => { throw new ErreurDeForge('Limite de requêtes atteinte.'); };
  const etat = await lireLeDepot(forge, construit);
  assert.deepEqual(etat, { etat: 'non-lu', raison: 'Limite de requêtes atteinte.' });
  const sansFichier = await lu({ main: {} });
  assert.equal(sansFichier.surLaBase, null);
});

test('export local : aucun appel à la forge', async () => {
  const appels = { total: 0 };
  forgeEnMemoire({}, [], appels);
  assert.deepEqual(await lireLeDepot(null, construit), { etat: 'local' });
  assert.equal(appels.total, 0);
});

test('le jugement sans réseau rend le verdict de lireAvantEcriture sur les mêmes données', async () => {
  const cas: Array<[string, Parameters<typeof forgeEnMemoire>, string]> = [
    ['base identique', [{ main: { 'tokens.json': construit.content } }], construit.content],
    ['demande identique', [{ main: {}, [BRANCHE_RECENTE]: { 'tokens.json': construit.content } }, [recente]], construit.content],
    ['demande plus récente différente', [{ main: { 'tokens.json': construit.content }, [BRANCHE_RECENTE]: { 'tokens.json': autre } }, [recente]], construit.content],
  ];
  for (const [nom, args, contenu] of cas) {
    const artefact = { ...construit, content: contenu };
    const verdict = await lireAvantEcriture(forgeEnMemoire(...args), artefact);
    const jugement = jugerLeDepot(await lu(...args), artefact);
    assert.deepEqual([jugement.jumeau, jugement.refus], [verdict.jumeau, verdict.refus], nom);
  }
});
