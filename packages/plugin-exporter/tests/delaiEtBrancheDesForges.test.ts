/**
 * Régressions C2 et C4 (P50 3.3, remise des fichiers). Aucun appel réseau réel : `fetch` est remplacé.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { diagnostiquerConnexion, publishArtifact } from '../src/depot';
import type { RepositoryArtifact } from '../src/depot';
import { DELAI_D_APPEL_MS, ErreurDeForge } from '../src/forges/forge';
import { forgeGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';

type Appel = { url: string; method: string };

async function avecFetch<T>(reponse: (appel: Appel) => Response | Promise<Response>, travail: () => Promise<T>): Promise<{ resultat: T; appels: Appel[] }> {
  const appels: Appel[] = [];
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const appel = { url: String(input), method: init?.method ?? 'GET' };
    appels.push(appel);
    return reponse(appel);
  };
  try { return { resultat: await travail(), appels }; } finally { globalThis.fetch = precedent; }
}
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });

const mauvaiseBranche = { projet: 'o/r', baseBranch: 'master', jeton: 'ghp_x' };
const github = () => forgeGithub(mauvaiseBranche);
const gitlab = () => forgeGitlab({ projet: 'g/p', baseBranch: 'master', jeton: 'glpat-x' });

/** GitHub : le dépôt existe, la branche non. Toute autre lecture répond 404, comme un fichier absent. */
const githubSansBranche = ({ url }: Appel) => (url.endsWith('/repos/o/r') ? json({ full_name: 'o/r' }) : json({ message: 'Not Found' }, 404));
const gitlabSansBranche = ({ url }: Appel) => (url.endsWith('/projects/g%2Fp') ? json({ id: 1 }) : json({ message: '404 Branch Not Found' }, 404));

test('C2 GitHub : une branche de base inexistante se dit « introuvable » au test de connexion', async () => {
  const { resultat, appels } = await avecFetch(githubSansBranche, () => diagnostiquerConnexion(github()));
  assert.equal(resultat.cause, 'branche-introuvable');
  assert.equal(resultat.branche, 'master');
  assert.equal(appels[1].url.endsWith('/repos/o/r/branches/master'), true, appels[1].url);
});

test('C2 GitLab : une branche de base inexistante se dit « introuvable » au test de connexion', async () => {
  const { resultat, appels } = await avecFetch(gitlabSansBranche, () => diagnostiquerConnexion(gitlab()));
  assert.equal(resultat.cause, 'branche-introuvable');
  assert.equal(resultat.branche, 'master');
  assert.equal(appels[1].url.endsWith('/projects/g%2Fp/repository/branches/master'), true, appels[1].url);
});

test('C2 : le nom de la branche est encodé pour GitLab et garde ses barres pour GitHub', async () => {
  const gitlabBarre = forgeGitlab({ projet: 'g/p', baseBranch: 'release/2', jeton: 'glpat-x' });
  const githubBarre = forgeGithub({ projet: 'o/r', baseBranch: 'release/2', jeton: 'ghp_x' });
  const versGitlab = await avecFetch(() => json({}), () => gitlabBarre.testerDepot());
  const versGithub = await avecFetch(() => json({}), () => githubBarre.testerDepot());
  assert.equal(versGitlab.appels[1].url.endsWith('/repository/branches/release%2F2'), true);
  assert.equal(versGithub.appels[1].url.endsWith('/branches/release/2'), true);
});

test('C2 : un dépôt introuvable reste « dépôt introuvable », la branche n’est pas demandée', async () => {
  for (const fabrique of [github, gitlab]) {
    const { resultat, appels } = await avecFetch(() => json({ message: 'Not Found' }, 404), () => diagnostiquerConnexion(fabrique()));
    assert.equal(resultat.cause, 'depot-introuvable');
    assert.equal(appels.length, 1);
  }
});

test('C2 : une branche qui existe garde les lectures de fichier absent comme absentes', async () => {
  for (const [fabrique, depot] of [[github, '/repos/o/r'], [gitlab, '/projects/g%2Fp']] as const) {
    const { resultat } = await avecFetch(({ url }) => (url.includes('/contents/') || url.includes('/repository/files/')
      ? json({ message: 'Not Found' }, 404)
      : json(url.endsWith(depot) ? { id: 1 } : { name: 'master', commit: { id: 'abc' } })), () => diagnostiquerConnexion(fabrique()));
    assert.equal(resultat.cause, 'connecte');
  }
});

test('C2 GitHub : à la publication, un 404 sur la référence de la base nomme la branche, pas l’adresse', async () => {
  const artefact: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] };
  const { resultat } = await avecFetch(
    ({ url }) => (url.includes('/contents/') || url.includes('/git/ref/heads/') ? json({ message: 'Not Found' }, 404) : json(url.includes('/git/trees/') ? { tree: [] } : [])),
    () => publishArtifact(github(), artefact).then(() => null, (erreur: unknown) => erreur),
  );
  assert.ok(resultat instanceof ErreurDeForge);
  assert.equal((resultat as ErreurDeForge).brancheIntrouvable, 'master');
});

test('C2 GitLab : à la publication, un 404 sur la branche de base nomme la branche, pas l’adresse', async () => {
  const artefact: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] };
  const { resultat } = await avecFetch(
    ({ url }) => (url.includes('/repository/files/') || url.includes('/repository/branches/') ? json({ message: '404 Not Found' }, 404) : json([])),
    () => publishArtifact(gitlab(), artefact).then(() => null, (erreur: unknown) => erreur),
  );
  assert.ok(resultat instanceof ErreurDeForge);
  assert.equal((resultat as ErreurDeForge).brancheIntrouvable, 'master');
});

/**
 * C4 : un faux `setTimeout` capture le minuteur du délai et le déclenche à la main, sans attendre 30 s réelles.
 */
async function avecMinuteurFaux<T>(travail: (minuteurs: Array<{ delai: number; declencher: () => void; efface: boolean }>) => Promise<T>): Promise<T> {
  const minuteurs: Array<{ delai: number; declencher: () => void; efface: boolean }> = [];
  const { setTimeout: vrai, clearTimeout: vraiEfface } = globalThis;
  globalThis.setTimeout = ((rappel: () => void, delai: number) => {
    const minuteur = { delai, declencher: rappel, efface: false };
    minuteurs.push(minuteur);
    return minuteur;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((minuteur: { efface: boolean }) => { minuteur.efface = true; }) as unknown as typeof clearTimeout;
  try { return await travail(minuteurs); } finally { globalThis.setTimeout = vrai; globalThis.clearTimeout = vraiEfface; }
}

for (const [nom, fabrique, hote] of [['GitHub', github, 'api.github.com'], ['GitLab', gitlab, 'gitlab.com']] as const) {
  test(`C4 ${nom} : un appel qui ne répond jamais échoue après le délai, comme un échec réseau`, async () => {
    await avecMinuteurFaux(async (minuteurs) => {
      const { resultat } = await avecFetch(() => new Promise<Response>(() => {}), async () => {
        const attente = fabrique().testerDepot().then(() => null, (erreur: unknown) => erreur);
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(minuteurs.length, 1);
        assert.equal(minuteurs[0].delai, DELAI_D_APPEL_MS);
        minuteurs[0].declencher();
        return attente;
      });
      assert.ok(resultat instanceof ErreurDeForge);
      assert.equal((resultat as ErreurDeForge).message, `Impossible de joindre ${hote}.`);
      assert.equal((resultat as ErreurDeForge).status, null);
      assert.equal(minuteurs[0].efface, true);
    });
  });

  test(`C4 ${nom} : un appel qui répond à temps efface son minuteur, et le diagnostic est « réseau » après le délai`, async () => {
    await avecMinuteurFaux(async (minuteurs) => {
      await avecFetch(() => json({}), async () => { await fabrique().testerDepot(); });
      assert.equal(minuteurs.length, 2);
      assert.deepEqual(minuteurs.map(({ efface }) => efface), [true, true]);
      const { resultat } = await avecFetch(() => new Promise<Response>(() => {}), async () => {
        const diagnostic = diagnostiquerConnexion(fabrique());
        await new Promise((resolve) => setImmediate(resolve));
        minuteurs.at(-1)!.declencher();
        return diagnostic;
      });
      assert.equal(resultat.cause, 'reseau');
    });
  });
}

test('le délai d’un appel de forge est de 30 secondes', () => {
  assert.equal(DELAI_D_APPEL_MS, 30_000);
});
