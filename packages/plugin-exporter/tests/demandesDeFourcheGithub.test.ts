import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeBase64 } from '../src/base64';
import { forgeGithub } from '../src/forges/github';
import { jugerLeDepot, lireLeDepot } from '../src/depot';
import type { RepositoryArtifact } from '../src/depot';

const BRANCHE = 'ucm-exporter/export-tokens-20261226-090000';
const CONTENU = '{"publication":2}';

function json(corps: unknown, status = 200): Response {
  return new Response(JSON.stringify(corps), { status });
}

async function avecFetch<T>(reponse: (url: URL) => Response, travail: () => Promise<T>): Promise<T> {
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input) => reponse(new URL(String(input)));
  try {
    return await travail();
  } finally {
    globalThis.fetch = precedent;
  }
}

/**
 * equipe/design : le fichier manque sur main ; une vieille branche locale du même
 * nom que la PR de fourche porte le contenu à publier. La seule PR ouverte vient
 * de fourche/design.
 */
function depot(url: URL): Response {
  if (url.pathname.endsWith('/pulls')) {
    return json([{
      head: { ref: BRANCHE, repo: { full_name: 'fourche/design' } },
      base: { ref: 'main', repo: { full_name: 'equipe/design' } },
      html_url: 'https://github.com/equipe/design/pull/42',
      created_at: '2026-12-26T09:00:00Z',
    }]);
  }
  if (url.pathname.includes('/contents/')) {
    if (url.pathname.includes('ucm.config.json')) return json({}, 404);
    const ref = url.searchParams.get('ref');
    if (ref === BRANCHE) {
      return json({ type: 'file', sha: 'vieux', content: encodeBase64(CONTENU), encoding: 'base64' });
    }
    return json({}, 404);
  }
  return json({}, 404);
}

test('une PR venue d’une fourche n’est pas lue comme une branche du dépôt', async () => {
  const forge = forgeGithub({ projet: 'equipe/design', baseBranch: 'main', jeton: 'x' });
  const demandes = await avecFetch(depot, () => forge.demandesOuvertes());
  assert.deepEqual(demandes, [], 'la PR de fourche ne doit pas être retenue');
});

test('une PR de fourche au même nom de branche ne fait pas un jumeau', async () => {
  const forge = forgeGithub({ projet: 'equipe/design', baseBranch: 'main', jeton: 'x' });
  const artifact: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: CONTENU, warnings: [] };
  const lu = await avecFetch(depot, () => lireLeDepot(forge, artifact));
  assert.equal(lu.etat, 'lu');
  if (lu.etat !== 'lu') assert.fail();
  const jugement = jugerLeDepot(lu, artifact);
  assert.equal(jugement.jumeau, null, `jumeau fictif : ${JSON.stringify(jugement.jumeau)}`);
});
