/**
 * Les forges du lot 4.2 de P52 : lister un dossier sans ses sous-dossiers, et retirer des fichiers dans la même demande que les écritures.
 * Les réponses sont simulées ; les noms de fichiers sont inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { forgeGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';
import { ErreurDeForge } from '../src/forges/forge';
import type { EcritureDemandee } from '../src/forges/forge';

type Appel = { methode: string; chemin: string; corps: unknown };

/** Remplace `fetch` le temps d'un travail ; `reponse` voit la méthode, le chemin sans le préfixe de l'API, la requête et le corps. */
async function avecFetch<T>(reponse: (appel: Appel) => Response, travail: () => Promise<T>): Promise<{ resultat: T | undefined; erreur: unknown; appels: Appel[] }> {
  const appels: Appel[] = [];
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    const appel = {
      methode: init?.method ?? 'GET',
      chemin: decodeURIComponent(url.pathname.replace(/^\/api\/v4/, '').replace('/repos/acme/design-system', '')) + url.search,
      corps: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    appels.push(appel);
    return reponse(appel);
  };
  try {
    return { resultat: await travail(), erreur: undefined, appels };
  } catch (erreur) {
    return { resultat: undefined, erreur, appels };
  } finally {
    globalThis.fetch = precedent;
  }
}

const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
const github = forgeGithub({ projet: 'acme/design-system', baseBranch: 'main', jeton: 'jeton-jamais-logue' });
const gitlab = forgeGitlab({ projet: 'acme/design-system', baseBranch: 'main', jeton: 'jeton-jamais-logue' });

/* ---------- Lister un dossier ---------- */

test('GitHub liste les blobs du dossier en descendant l’arbre segment par segment, sans recursive', async () => {
  const { resultat, appels } = await avecFetch(({ chemin }) => {
    if (chemin === '/git/trees/main') return json({ tree: [{ path: 'src', type: 'tree', sha: 'arbre-src' }, { path: 'tokens.json', type: 'blob', sha: 'b0' }] });
    if (chemin === '/git/trees/arbre-src') return json({ tree: [{ path: 'tokens', type: 'tree', sha: 'arbre-tokens' }, { path: 'index.ts', type: 'blob', sha: 'b1' }] });
    if (chemin === '/git/trees/arbre-tokens') return json({ tree: [
      { path: 'color.ts', type: 'blob', sha: 'b2' }, { path: 'sous', type: 'tree', sha: 'arbre-sous' }, { path: 'lien', type: 'commit', sha: 'c1' },
    ] });
    assert.fail(`Appel inattendu ${chemin}`);
  }, () => github.listerLeDossier('src/tokens'));
  assert.deepEqual(resultat, [{ chemin: 'src/tokens/color.ts', empreinte: 'b2' }]);
  assert.deepEqual(appels.map(({ chemin }) => chemin), ['/git/trees/main', '/git/trees/arbre-src', '/git/trees/arbre-tokens']);
});

test('GitHub rend une liste vide pour un dossier absent et lit la ref demandée', async () => {
  const { resultat, appels } = await avecFetch(({ chemin }) => (chemin === '/git/trees/export/tokens #1'
    ? json({ tree: [{ path: 'autre', type: 'tree', sha: 'x' }] })
    : json({ message: 'Not Found' }, 404)), () => github.listerLeDossier('src/tokens', 'export/tokens #1'));
  assert.deepEqual(resultat, []);
  assert.equal(appels.length, 1);
  const absent = await avecFetch(() => json({ message: 'Not Found' }, 404), () => github.listerLeDossier('src/tokens'));
  assert.deepEqual(absent.resultat, []);
});

test('GitHub refuse un arbre tronqué plutôt que de croire le dossier plus petit', async () => {
  const { erreur } = await avecFetch(() => json({ tree: [], truncated: true }), () => github.listerLeDossier('src'));
  assert.ok(erreur instanceof ErreurDeForge);
});

test('GitLab liste le dossier sans recursive, en suivant la pagination', async () => {
  const page1 = Array.from({ length: 100 }, (_, i) => ({ path: `src/tokens/f${i}.ts`, type: i === 0 ? 'tree' : 'blob', id: `id-${i}` }));
  const page2 = [{ path: 'src/tokens/color.ts', type: 'blob', id: 'id-c' }];
  const { resultat, appels } = await avecFetch(({ chemin }) => {
    const url = new URL(`https://gitlab.com${chemin}`);
    assert.equal(url.searchParams.get('path'), 'src/tokens');
    assert.equal(url.searchParams.get('ref'), 'main');
    assert.equal(url.searchParams.has('recursive'), false);
    return json(url.searchParams.get('page') === '2' ? page2 : page1);
  }, () => gitlab.listerLeDossier('src/tokens'));
  assert.equal(resultat?.length, 100, '99 blobs de la page 1 et 1 de la page 2');
  assert.deepEqual(resultat?.at(-1), { chemin: 'src/tokens/color.ts', empreinte: 'id-c' });
  assert.equal(appels.length, 2);
  const absent = await avecFetch(() => json({ message: '404 Tree Not Found' }, 404), () => gitlab.listerLeDossier('src/tokens', 'autre'));
  assert.deepEqual(absent.resultat, []);
});

test('les deux forges lèvent une ErreurDeForge quand la liste est refusée', async () => {
  for (const forge of [github, gitlab]) {
    const { erreur } = await avecFetch(() => json({}, 403), () => forge.listerLeDossier('src/tokens'));
    assert.ok(erreur instanceof ErreurDeForge && erreur.status === 403);
  }
});

/* ---------- Écrire et supprimer dans la même demande ---------- */

const melange: EcritureDemandee = {
  branche: 'export/tokens', base: 'main', message: 'Exporter', titre: 'Tokens', corps: 'Corps',
  fichiers: [
    { chemin: 'tokens.json', contenu: '{}\n', version: { sha: 'b-tokens', commitId: 'c-base', lastCommitId: 'l-tokens' } },
    { chemin: 'src/tokens/dimension.ts', contenu: 'dimension\n', version: null },
  ],
  suppressions: [
    { chemin: 'src/tokens/shadow.ts', version: { sha: 'b-shadow', commitId: 'c-base', lastCommitId: 'l-shadow' } },
    { chemin: 'src/tokens/legacy.json', version: { sha: 'b-legacy', commitId: 'c-base', lastCommitId: 'l-legacy' } },
  ],
};

function repondreGithub(scenario: { blobs?: Record<string, string>; refusPr?: boolean } = {}) {
  const blobs = scenario.blobs ?? { 'tokens.json': 'b-tokens', 'src/tokens/shadow.ts': 'b-shadow', 'src/tokens/legacy.json': 'b-legacy' };
  return ({ methode, chemin }: Appel) => {
    if (chemin === '/git/ref/heads/main') return json({ object: { sha: 'commit-base' } });
    if (chemin === '/git/commits/commit-base') return json({ tree: { sha: 'arbre-base' } });
    if (chemin === '/git/trees/arbre-base?recursive=1') return json({ tree: Object.entries(blobs).map(([path, sha]) => ({ path, type: 'blob', sha })), truncated: false });
    if (methode === 'POST' && chemin === '/git/trees') return json({ sha: 'arbre-export' }, 201);
    if (methode === 'POST' && chemin === '/git/commits') return json({ sha: 'commit-export' }, 201);
    if (methode === 'POST' && chemin === '/git/refs') return json({}, 201);
    if (methode === 'POST' && chemin === '/pulls') return scenario.refusPr ? json({ message: 'refus' }, 422) : json({ html_url: 'https://github.com/acme/design-system/pull/3' }, 201);
    if (methode === 'DELETE') return new Response(null, { status: 204 });
    assert.fail(`Appel inattendu ${methode} ${chemin}`);
  };
}

test('GitHub écrit deux fichiers et en retire deux dans un seul arbre, par `sha: null`', async () => {
  const { resultat, appels } = await avecFetch(repondreGithub(), () => github.publier(melange));
  assert.deepEqual(resultat, { url: 'https://github.com/acme/design-system/pull/3', creeeLe: null });
  assert.deepEqual(appels.map(({ methode, chemin }) => [methode, chemin]), [
    ['GET', '/git/ref/heads/main'], ['GET', '/git/commits/commit-base'], ['GET', '/git/trees/arbre-base?recursive=1'],
    ['POST', '/git/trees'], ['POST', '/git/commits'], ['POST', '/git/refs'], ['POST', '/pulls'],
  ]);
  assert.deepEqual(appels[3].corps, { base_tree: 'arbre-base', tree: [
    { path: 'tokens.json', mode: '100644', type: 'blob', content: '{}\n' },
    { path: 'src/tokens/dimension.ts', mode: '100644', type: 'blob', content: 'dimension\n' },
    { path: 'src/tokens/shadow.ts', mode: '100644', type: 'blob', sha: null },
    { path: 'src/tokens/legacy.json', mode: '100644', type: 'blob', sha: null },
  ] });
});

test('GitHub retire un seul fichier par l’arbre, sans appel à l’API Contents', async () => {
  const { appels, erreur } = await avecFetch(repondreGithub(), () => github.publier({
    ...melange, fichiers: [], suppressions: [melange.suppressions![0]],
  }));
  assert.equal(erreur, undefined);
  assert.equal(appels.some(({ chemin }) => chemin.startsWith('/contents/')), false);
  assert.deepEqual((appels.find(({ chemin }) => chemin === '/git/trees')!.corps as { tree: unknown[] }).tree,
    [{ path: 'src/tokens/shadow.ts', mode: '100644', type: 'blob', sha: null }]);
});

test('GitHub refuse sans rien créer un fichier à retirer qui a changé sur la base ou qui a disparu', async () => {
  for (const blobs of [
    { 'tokens.json': 'b-tokens', 'src/tokens/shadow.ts': 'autre-version', 'src/tokens/legacy.json': 'b-legacy' },
    { 'tokens.json': 'b-tokens', 'src/tokens/legacy.json': 'b-legacy' },
  ] as Array<Record<string, string>>) {
    const { erreur, appels } = await avecFetch(repondreGithub({ blobs }), () => github.publier(melange));
    assert.ok(erreur instanceof ErreurDeForge && erreur.message.includes('src/tokens/shadow.ts'));
    assert.equal(appels.some(({ methode, chemin }) => methode === 'POST' && chemin === '/git/refs'), false, 'aucune branche créée');
  }
});

test('GitHub retire la branche quand la demande échoue après un mélange d’écritures et de suppressions', async () => {
  const { erreur, appels } = await avecFetch(repondreGithub({ refusPr: true }), () => github.publier(melange));
  assert.ok(erreur instanceof ErreurDeForge && erreur.status === 422);
  assert.deepEqual(appels.slice(-2).map(({ methode, chemin }) => [methode, chemin]), [['POST', '/pulls'], ['DELETE', '/git/refs/heads/export/tokens']]);
});

test('GitHub refuse une demande sans fichier à écrire ni à retirer', async () => {
  const { erreur, appels } = await avecFetch(repondreGithub(), () => github.publier({ ...melange, fichiers: [], suppressions: [] }));
  assert.ok(erreur instanceof ErreurDeForge);
  assert.equal(appels.some(({ methode }) => methode === 'POST'), false);
});

function repondreGitlab(scenario: { refusMr?: boolean; refusCommit?: boolean } = {}) {
  return ({ methode, chemin }: Appel) => {
    if (methode === 'POST' && chemin === '/projects/acme/design-system/repository/commits') {
      return scenario.refusCommit ? json({ message: 'A file with this name doesn\'t exist' }, 400) : json({ id: 'commit-export' }, 201);
    }
    if (methode === 'POST' && chemin === '/projects/acme/design-system/merge_requests') {
      return scenario.refusMr ? json({ message: 'refus' }, 409) : json({ web_url: 'https://gitlab.com/acme/design-system/-/merge_requests/3' }, 201);
    }
    if (methode === 'DELETE') return new Response(null, { status: 204 });
    assert.fail(`Appel inattendu ${methode} ${chemin}`);
  };
}

test('GitLab écrit, met à jour et supprime dans un seul commit, depuis la version lue', async () => {
  const { resultat, appels } = await avecFetch(repondreGitlab(), () => gitlab.publier(melange));
  assert.deepEqual(resultat, { url: 'https://gitlab.com/acme/design-system/-/merge_requests/3', creeeLe: null });
  const commit = appels.find(({ chemin }) => chemin.endsWith('/repository/commits'))!;
  assert.deepEqual(commit.corps, {
    branch: 'export/tokens', start_sha: 'c-base', commit_message: 'Exporter',
    actions: [
      { action: 'update', file_path: 'tokens.json', content: '{}\n', last_commit_id: 'l-tokens' },
      { action: 'create', file_path: 'src/tokens/dimension.ts', content: 'dimension\n' },
      { action: 'delete', file_path: 'src/tokens/shadow.ts', last_commit_id: 'l-shadow' },
      { action: 'delete', file_path: 'src/tokens/legacy.json', last_commit_id: 'l-legacy' },
    ],
  });
});

test('GitLab retire seulement des fichiers : la version lue donne le commit de départ', async () => {
  const { appels, erreur } = await avecFetch(repondreGitlab(), () => gitlab.publier({ ...melange, fichiers: [], suppressions: [melange.suppressions![1]] }));
  assert.equal(erreur, undefined);
  const commit = appels.find(({ chemin }) => chemin.endsWith('/repository/commits'))!;
  assert.equal((commit.corps as { start_sha: string }).start_sha, 'c-base');
  assert.deepEqual((commit.corps as { actions: unknown[] }).actions, [{ action: 'delete', file_path: 'src/tokens/legacy.json', last_commit_id: 'l-legacy' }]);
});

test('GitLab ne crée rien quand le commit est refusé, et retire la branche quand la merge request échoue', async () => {
  const refuse = await avecFetch(repondreGitlab({ refusCommit: true }), () => gitlab.publier(melange));
  assert.ok(refuse.erreur instanceof ErreurDeForge && refuse.erreur.status === 400);
  assert.equal(refuse.appels.some(({ chemin }) => chemin.endsWith('/merge_requests')), false);
  assert.equal(refuse.appels.some(({ methode }) => methode === 'DELETE'), false);
  const echec = await avecFetch(repondreGitlab({ refusMr: true }), () => gitlab.publier(melange));
  assert.ok(echec.erreur instanceof ErreurDeForge && echec.erreur.status === 409);
  assert.equal(echec.appels.at(-1)!.methode, 'DELETE');
  assert.ok(echec.appels.at(-1)!.chemin.endsWith('/repository/branches/export/tokens'));
});

test('GitLab refuse une demande sans fichier à écrire ni à retirer', async () => {
  const { erreur, appels } = await avecFetch(repondreGitlab(), () => gitlab.publier({ ...melange, fichiers: [], suppressions: [] }));
  assert.ok(erreur instanceof ErreurDeForge);
  assert.equal(appels.length, 0);
});
