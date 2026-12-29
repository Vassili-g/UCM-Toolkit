/**
 * Une publication qui échoue faute de réseau
 * doit proposer le geste de la cause `reseau` (vérifier la connexion, réessayer),
 * pas renvoyer vers le mainteneur du plugin.
 *
 * Le calcul du geste reprend celui de `signalerEchecDePublication` (`code.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { etatDeConnexion, gesteApresEchecDePublication } from '../src/connexion';
import { publishArtifact } from '../src/depot';
import type { RepositoryArtifact } from '../src/depot';
import { ErreurDeForge } from '../src/forges/forge';
import { forgeGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';
import { TERMES_GITHUB, TERMES_GITLAB } from '../src/forges/termes';

const artefact: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] };

async function horsLigne<T>(travail: () => Promise<T>): Promise<T> {
  const precedent = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try { return await travail(); } finally { globalThis.fetch = precedent; }
}

/** Le geste que `signalerEchecDePublication` calcule. */
function gesteCommeLeRouteur(error: unknown, termes: typeof TERMES_GITHUB): string {
  const message = error instanceof Error ? error.message : 'Erreur inconnue.';
  const statut = error instanceof ErreurDeForge ? error.status : null;
  const brancheIntrouvable = error instanceof ErreurDeForge ? error.brancheIntrouvable ?? null : null;
  return gesteApresEchecDePublication(statut, termes, message, brancheIntrouvable, error instanceof ErreurDeForge && error.horsLigne);
}

for (const [nom, forge, termes] of [
  ['GitHub', () => forgeGithub({ projet: 'acme/design-system', baseBranch: 'main', jeton: 'ghp_x' }), TERMES_GITHUB],
  ['GitLab', () => forgeGitlab({ projet: 'acme/design-system', baseBranch: 'main', jeton: 'glpat-x' }), TERMES_GITLAB],
] as const) {
  test(`${nom} : une publication hors ligne propose de vérifier la connexion, pas d'écrire au mainteneur du plugin`, async () => {
    const erreur = await horsLigne(() => publishArtifact(forge(), artefact).then(() => null, (e: unknown) => e));
    assert.ok(erreur instanceof ErreurDeForge, 'la publication doit échouer par une ErreurDeForge');
    assert.equal((erreur as ErreurDeForge).status, null);
    const geste = gesteCommeLeRouteur(erreur, termes);
    assert.equal(geste, etatDeConnexion('reseau', { termes }).geste);
    assert.doesNotMatch(geste, /mainteneur du plugin/);
  });
}
