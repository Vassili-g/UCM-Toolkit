/**
 * La lecture du dépôt (réseau, une fois) et son jugement (pur, rejoué) : le
 * jumeau ne se mesure qu'à la dernière publication (M1 du plan du mode Tokens).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { jugerLeDepot, lireAvantEcriture, lireLeDepot } from '../src/depot';
import type { DepotLu, RepositoryArtifact } from '../src/depot';
import type { DemandeOuverte, Forge } from '../src/forges/forge';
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
  return lireUnDepot(forgeEnMemoire(...args));
}

async function lireUnDepot(forge: Forge, artifact = construit): Promise<DepotLu> {
  const etat = await lireLeDepot(forge, artifact);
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

test('historique lu : la lecture garde le contenu daté au chemin déclaré par le dépôt', async () => {
  const forge = forgeEnMemoire({ main: { 'ucm.config.json': '{"tokens":"design/tokens.json"}' } });
  const version = { contenu: autre, version: { sha: 'publication' }, creeeLe: recente.creeeLe };
  const chemins: string[] = [];
  forge.derniereVersion = async (chemin) => { chemins.push(chemin); return version; };
  const depot = await lireUnDepot(forge);
  assert.deepEqual(depot.historique, { etat: 'lu', derniereVersion: version });
  assert.deepEqual(chemins, ['design/tokens.json']);
});

test('historique refusé : le dépôt reste lu et une demande ouverte passe devant la base sans date', async () => {
  const forge = forgeEnMemoire({ main: { 'tokens.json': construit.content }, [BRANCHE_RECENTE]: { 'tokens.json': autre } }, [recente]);
  forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé.', 403); };
  const depot = await lireUnDepot(forge);
  assert.deepEqual(depot.historique, { etat: 'non-lu', raison: 'Historique refusé.' });
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
  assert.equal(jugerLeDepot(depot, { ...construit, content: autre }).jumeau?.url, recente.url);
});

test('historique refusé sans fichier ni demande : distinct d\'un fichier jamais publié', async () => {
  const forge = forgeEnMemoire({}, [], { total: 0 }, { 'tokens.json': new ErreurDeForge('Historique refusé.', 403) });
  const depot = await lireUnDepot(forge);
  assert.equal(depot.historique?.etat, 'non-lu');
  assert.deepEqual((await lu({})).historique, { etat: 'lu', derniereVersion: null });
});

test('un défaut interne de lecture de l\'historique remonte', async () => {
  const forge = forgeEnMemoire({});
  forge.derniereVersion = async () => { throw new TypeError('Défaut interne.'); };
  await assert.rejects(lireLeDepot(forge, construit), TypeError);
});

test('une publication datée sur la base passe devant une demande ouverte plus ancienne', async () => {
  const forge = forgeEnMemoire(
    { main: { 'tokens.json': construit.content }, [BRANCHE_ANCIENNE]: { 'tokens.json': autre } }, [ancienne], { total: 0 },
    { 'tokens.json': { contenu: construit.content, version: { sha: 'publication' }, creeeLe: recente.creeeLe } },
  );
  const depot = await lireUnDepot(forge);
  assert.equal(jugerLeDepot(depot, construit).jumeau?.ou, 'branche main');
  assert.equal(jugerLeDepot(depot, { ...construit, content: autre }).jumeau, null);
});

test('une publication supprimée plus récente écarte le jumeau d\'une ancienne demande et reste publiable', async () => {
  const forge = forgeEnMemoire({ [BRANCHE_ANCIENNE]: { 'tokens.json': autre } }, [ancienne]);
  forge.derniereVersion = async () => ({ contenu: construit.content, version: { sha: 'publication' }, creeeLe: recente.creeeLe });
  const depot = await lireUnDepot(forge);
  assert.equal(jugerLeDepot(depot, { ...construit, content: autre }).jumeau, null);
  assert.equal(jugerLeDepot(depot, construit).jumeau, null);
});

test('un contrat de composant ne lit pas l\'historique et conserve son jugement', async () => {
  const artifact: RepositoryArtifact = { kind: 'component', filename: 'Button.contract.json', content: '{}', warnings: [] };
  const forge = forgeEnMemoire({ main: { 'components/Button/Button.contract.json': '{}' } });
  forge.derniereVersion = async () => { assert.fail('Un contrat ne lit pas l\'historique.'); };
  const depot = await lireUnDepot(forge, artifact);
  assert.equal(depot.historique, null);
  assert.equal(jugerLeDepot(depot, artifact).jumeau?.ou, 'branche main');
  assert.deepEqual(jugerLeDepot(depot, artifact).jumeau, (await lireAvantEcriture(forge, artifact)).jumeau);
});

test('les branches des demandes se lisent à plusieurs, six au plus, et gardent leur ordre', async () => {
  const demandes = Array.from({ length: 15 }, (_, rang) => demande(`ucm-exporter/export-tokens-20260917-1000${String(rang).padStart(2, '0')}`, null));
  const forge = forgeEnMemoire(Object.fromEntries(demandes.map(({ branche }) => [branche, { 'tokens.json': branche }])), demandes);
  const lire = forge.lireFichier.bind(forge);
  let enVol = 0;
  let maximum = 0;
  forge.lireFichier = async (chemin, ref) => {
    enVol += 1;
    maximum = Math.max(maximum, enVol);
    // Les premières demandes répondent les dernières : l'ordre rendu ne suit pas celui des réponses.
    const rang = demandes.findIndex(({ branche }) => branche === ref);
    await new Promise((suite) => setTimeout(suite, rang < 0 ? 0 : 15 - rang));
    enVol -= 1;
    return lire(chemin, ref);
  };
  const depot = await lireUnDepot(forge);
  assert.equal(maximum, 6);
  assert.deepEqual(depot.enVol.map(({ branche }) => branche), demandes.map(({ branche }) => branche));
});
