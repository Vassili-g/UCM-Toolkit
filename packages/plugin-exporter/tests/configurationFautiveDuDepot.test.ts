import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLeDepot, repositoryLayout } from '../src/depot';
import { ErreurDeDescription, ErreurDeForge } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const artefact = { kind: 'tokens', filename: 'tokens.json' } as const;

for (const [nom, contenu] of [
  ['JSON invalide', '{'],
  ['chemin des tokens vide', JSON.stringify({ tokens: '' })],
] as const) {
  test(`${nom} : la lecture conserve le refus de configuration`, async () => {
    const forge = forgeEnMemoire({ main: { 'ucm.config.json': contenu } });
    // Le contrôle prouve que cette entrée atteint le refus réel du parseur.
    await assert.rejects(repositoryLayout(forge), ErreurDeDescription);
    await assert.rejects(
      lireLeDepot(forge, artefact),
      ErreurDeDescription,
      'Une configuration fautive doit lever ErreurDeDescription, sans devenir un dépôt non lu.',
    );
  });
}

test('une panne de forge conserve un état non lu', async () => {
  const forge = forgeEnMemoire({});
  forge.lireFichier = async () => { throw new ErreurDeForge('Forge indisponible.'); };
  assert.deepEqual(await lireLeDepot(forge, artefact), { etat: 'non-lu', raison: 'Forge indisponible.' });
});

test('un dépôt sans configuration reste lisible', async () => {
  assert.equal((await lireLeDepot(forgeEnMemoire({}), artefact)).etat, 'lu');
});

test('un export local ne demande aucune forge', async () => {
  assert.deepEqual(await lireLeDepot(null, artefact), { etat: 'local' });
});
