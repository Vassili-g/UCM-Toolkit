import assert from 'node:assert/strict';
import test from 'node:test';
import { cachesDesDemandesOuvertes } from './aides/cacheDesForges';
import { CONFIGURATION_PAR_DEFAUT, CONTRACT_VERSION } from '@ucm-kit/core/format';
import { decodeBase64, encodeBase64, utf8ByteLength } from '../src/base64';
import {
  artifactPath,
  corpsDeLaDemande,
  exportBranchName,
  publishArtifact,
  repositoryLayout,
} from '../src/depot';
import type { RepositoryArtifact } from '../src/depot';
import { forgeGithub, sansLienAutomatiqueGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';
import { ErreurDeForge } from '../src/forges/forge';
import type { EcritureDemandee } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';
import { jugerLeDepot, lireLeDepot } from '../src/depot';

/**
 * Remplace `fetch` le temps d'un appel, et le rend toujours.
 */
async function avecFetch<T>(
  reponse: (url: string) => Response,
  travail: () => Promise<T>,
): Promise<T> {
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input) => reponse(String(input));
  try {
    return await travail();
  } finally {
    globalThis.fetch = precedent;
  }
}

/**
 * Comme `avecFetch`, mais le stub voit aussi la méthode.
 *
 * Un export complet enchaîne des GET, un POST de branche, un PUT de contenu et
 * un POST de pull request sur des URL qui se ressemblent : répondre à l'URL
 * seule confondrait la création de la branche et l'ouverture de la PR.
 */
async function avecMethode<T>(
  reponse: (url: string, method: string, corps: unknown) => Response,
  travail: () => Promise<T>,
): Promise<T> {
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input, init) => reponse(String(input), init?.method ?? 'GET',
    typeof init?.body === 'string' ? JSON.parse(init.body) : undefined);
  try {
    return await travail();
  } finally {
    globalThis.fetch = precedent;
  }
}

/** Une configuration de repository absente : le cas nominal. */
function sansConfiguration(url: string): Response | null {
  return url.includes('ucm.config.json') ? new Response('{}', { status: 404 }) : null;
}

/** Le contenu d'un fichier, tel que l'API GitHub le rend. */
function fichier(contenu: string, sha = 'existing-sha'): Response {
  return new Response(
    JSON.stringify({ type: 'file', sha, content: encodeBase64(contenu), encoding: 'base64' }),
    { status: 200 },
  );
}

const config = {
  projet: 'acme/design-system',
  baseBranch: 'main',
  jeton: 'secret-never-logged',
};
const forge = forgeGithub(config);

const plusieursFichiers: EcritureDemandee = {
  branche: 'export/tokens', base: 'main', message: 'Exporter les tokens', titre: 'Tokens', corps: 'Export',
  fichiers: [
    { chemin: 'tokens/tokens.json', contenu: '{"couleur":1}', version: { sha: 'blob-tokens' } },
    { chemin: 'tokens/sorties/color.ts', contenu: 'export const couleur = 1;\n', version: null },
  ],
};

async function publierPlusieursFichiers(scenario: { blob?: string; nouveauPresent?: boolean; refusPr?: boolean } = {}) {
  const appels: Array<{ methode: string; chemin: string; corps: unknown }> = [];
  const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
  const travail = () => forge.publier(plusieursFichiers);
  const resultat = await avecMethode((adresse, methode, corps) => {
    const url = new URL(adresse);
    const chemin = url.pathname.replace('/repos/acme/design-system', '') + url.search;
    appels.push({ methode, chemin, corps });
    if (chemin === '/git/ref/heads/main') return json({ object: { sha: 'commit-base' } });
    if (chemin === '/git/commits/commit-base') return json({ tree: { sha: 'arbre-base' } });
    if (chemin === '/git/trees/arbre-base?recursive=1') return json({ tree: [
      { path: 'tokens/tokens.json', type: 'blob', sha: scenario.blob ?? 'blob-tokens' },
      ...(scenario.nouveauPresent ? [{ path: 'tokens/sorties/color.ts', type: 'blob', sha: 'blob-sortie' }] : []),
    ], truncated: false });
    if (methode === 'POST' && chemin === '/git/trees') return json({ sha: 'arbre-export' }, 201);
    if (methode === 'POST' && chemin === '/git/commits') return json({ sha: 'commit-export' }, 201);
    if (methode === 'POST' && chemin === '/git/refs') return json({}, 201);
    if (methode === 'POST' && chemin === '/pulls') return scenario.refusPr
      ? json({ message: 'refus de la demande' }, 422)
      : json({ html_url: 'https://github.com/acme/design-system/pull/1' }, 201);
    if (methode === 'DELETE') return new Response(null, { status: 204 });
    assert.fail(`Appel inattendu ${methode} ${chemin}`);
  }, async () => {
    if (scenario.blob || scenario.nouveauPresent || scenario.refusPr) {
      await assert.rejects(travail, (erreur: unknown) => erreur instanceof ErreurDeForge
        && (scenario.refusPr ? erreur.status === 422
          : erreur.message.includes(scenario.nouveauPresent ? 'tokens/sorties/color.ts' : 'tokens/tokens.json')));
      return null;
    }
    return travail();
  });
  return { appels, resultat };
}

test('GitHub écrit deux fichiers dans un arbre et un commit avant de créer la branche', async () => {
  const { appels, resultat } = await publierPlusieursFichiers();
  assert.deepEqual(appels.map(({ methode, chemin }) => [methode, chemin]), [
    ['GET', '/git/ref/heads/main'], ['GET', '/git/commits/commit-base'],
    ['GET', '/git/trees/arbre-base?recursive=1'], ['POST', '/git/trees'],
    ['POST', '/git/commits'], ['POST', '/git/refs'], ['POST', '/pulls'],
  ]);
  assert.deepEqual(appels[3].corps, { base_tree: 'arbre-base', tree: plusieursFichiers.fichiers.map((fichier) => ({
    path: fichier.chemin, mode: '100644', type: 'blob', content: fichier.contenu,
  })) });
  assert.deepEqual(appels[4].corps, { message: 'Exporter les tokens', tree: 'arbre-export', parents: ['commit-base'] });
  assert.deepEqual(appels[5].corps, { ref: 'refs/heads/export/tokens', sha: 'commit-export' });
  assert.deepEqual(appels[6].corps, { title: 'Tokens', head: 'export/tokens', base: 'main', body: 'Export' });
  assert.deepEqual(resultat, { url: 'https://github.com/acme/design-system/pull/1', creeeLe: null });
});

test('GitHub refuse deux fichiers quand le blob lu a changé sur la base', async () => {
  const { appels } = await publierPlusieursFichiers({ blob: 'blob-modifie' });
  assert.ok(appels.every(({ methode }) => methode === 'GET'));
});

test('GitHub refuse deux fichiers quand le nouveau chemin existe sur la base', async () => {
  const { appels } = await publierPlusieursFichiers({ nouveauPresent: true });
  assert.ok(appels.every(({ methode }) => methode === 'GET'));
});

test('GitHub supprime la branche des deux fichiers quand la pull request échoue', async () => {
  const { appels } = await publierPlusieursFichiers({ refusPr: true });
  assert.deepEqual(appels.slice(-2).map(({ methode, chemin }) => [methode, chemin]), [
    ['POST', '/pulls'], ['DELETE', '/git/refs/heads/export/tokens'],
  ]);
});

for (const fournisseur of ['GitHub', 'GitLab'] as const) {
  const github = fournisseur === 'GitHub';
  const baseBranch = 'integration/tokens';
  const dossier = 'design/composants partages';
  const creerForge = () => (github ? forgeGithub : forgeGitlab)({ ...config, baseBranch });
  const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
  const entree = (path: string, type = 'blob', empreinte = 'blob-1') => github
    ? { path, type, sha: empreinte }
    : { path, type, id: empreinte };

  async function simulerListe(entrees: unknown[], ref?: string, tronque = false) {
    const appels: URL[] = [];
    const resultat = await avecFetch((adresse) => {
      const url = new URL(adresse);
      appels.push(url);
      if (github) {
        assert.equal(url.pathname, `/repos/acme/design-system/git/trees/${encodeURIComponent(ref ?? baseBranch)}`);
        assert.equal(url.searchParams.get('recursive'), '1');
      } else {
        assert.equal(url.pathname, '/api/v4/projects/acme%2Fdesign-system/repository/tree');
        assert.equal(url.searchParams.get('path'), dossier);
        assert.equal(url.searchParams.get('recursive'), 'true');
        assert.equal(url.searchParams.get('ref'), ref ?? baseBranch);
        assert.equal(url.searchParams.get('per_page'), '100');
      }
      return json(github ? { tree: entrees, truncated: tronque } : entrees);
    }, () => creerForge().listerFichiers(dossier, ref));
    assert.equal(appels.length, 1);
    return resultat;
  }

  test(`${fournisseur} liste un dossier vide`, async () => {
    assert.deepEqual(await simulerListe([]), { fichiers: [], tronque: false });
  });

  test(`${fournisseur} liste un dossier absent sans erreur`, async () => {
    const resultat = await avecFetch(() => github
      ? json({ tree: [entree('autre/a.json')], truncated: false })
      : json({ message: '404 Tree Not Found' }, 404), () => creerForge().listerFichiers(dossier));
    assert.deepEqual(resultat, { fichiers: [], tronque: false });
  });

  test(`${fournisseur} liste les blobs et les sous-dossiers sur la base`, async () => {
    const entrees = [entree(`${dossier}/A.json`), entree(`${dossier}/interne`, 'tree'),
      entree(`${dossier}/interne/B.json`, 'blob', 'blob-2')];
    if (github) entrees.push(entree(`${dossier}-voisin/C.json`), entree(dossier), entree(`${dossier}/module`, 'commit'));
    assert.deepEqual(await simulerListe(entrees), { fichiers: [
      { chemin: `${dossier}/A.json`, empreinte: 'blob-1' },
      { chemin: `${dossier}/interne/B.json`, empreinte: 'blob-2' },
    ], tronque: false });
  });

  test(`${fournisseur} liste les fichiers à la ref demandée`, async () => {
    assert.deepEqual(await simulerListe([entree(`${dossier}/A.json`)], 'exports/tokens #1'), {
      fichiers: [{ chemin: `${dossier}/A.json`, empreinte: 'blob-1' }], tronque: false,
    });
  });

  test(`${fournisseur} lève une ErreurDeForge si la liste est refusée`, async () => {
    for (const status of [401, 403, 500]) {
      await avecFetch(() => json({}, status), async () => {
        await assert.rejects(creerForge().listerFichiers(dossier),
          (erreur: unknown) => erreur instanceof ErreurDeForge && erreur.status === status);
      });
    }
  });

  if (github) {
    test('GitHub conserve les blobs reçus et signale un arbre tronqué', async () => {
      assert.deepEqual(await simulerListe([entree(`${dossier}/A.json`)], undefined, true), {
        fichiers: [{ chemin: `${dossier}/A.json`, empreinte: 'blob-1' }], tronque: true,
      });
    });
  }
}

test('la forge en mémoire simule les listes, les refs, la troncature et les erreurs', async () => {
  const liste = { fichiers: [{ chemin: 'composants/A.json', empreinte: 'blob-a' }], tronque: true };
  const appels = { total: 0 };
  const memoire = forgeEnMemoire({}, [], appels, {}, {
    main: { composants: liste },
    autre: { composants: { fichiers: [], tronque: false }, refuse: new ErreurDeForge('refus', 403) },
  });
  assert.deepEqual(await memoire.listerFichiers('composants'), liste);
  assert.deepEqual(await memoire.listerFichiers('composants', 'autre'), { fichiers: [], tronque: false });
  assert.deepEqual(await memoire.listerFichiers('absent'), { fichiers: [], tronque: false });
  await assert.rejects(memoire.listerFichiers('refuse', 'autre'), ErreurDeForge);
  assert.equal(appels.total, 4);
});

// Les deux API transportent le même historique avec des noms de champs différents.
for (const fournisseur of ['GitHub', 'GitLab'] as const) {
  const github = fournisseur === 'GitHub';
  const baseBranch = 'integration/tokens';
  const chemin = 'design/tokens partages.json';
  const dateAuteur = '2026-09-20T10:00:00Z';
  const dateFusion = '2026-09-21T10:00:00Z';
  const dateAncienne = '2026-09-16T10:00:00Z';
  const dateRecente = '2026-09-17T10:00:00Z';
  const contenu = '{"publication":1}';
  const brancheOuverte = 'ucm-exporter/export-tokens-20260917-100000';
  const creerForge = () => (github ? forgeGithub : forgeGitlab)({ ...config, baseBranch });
  const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
  const commit = (sha: string) => github
    ? { sha, commit: { author: { date: sha === 'sha-suppression' ? '2026-09-22T10:00:00Z' : dateAuteur }, committer: { date: dateFusion } } }
    : { id: sha, authored_date: sha === 'sha-suppression' ? '2026-09-22T10:00:00Z' : dateAuteur, committed_date: dateFusion };
  const demandeFusionnee = (creeeLe: string, cible = baseBranch, fusionnee = true) => github
    ? { created_at: creeeLe, merged_at: fusionnee ? dateFusion : null, base: { ref: cible } }
    : { created_at: creeeLe, state: fusionnee ? 'merged' : 'opened', target_branch: cible };
  type Scenario = {
    supprime?: boolean;
    jamais?: boolean;
    demandes?: unknown[];
    refus?: 'commits' | 'fichier' | 'demandes';
    mode?: 'merge' | 'squash';
    ouverte?: boolean;
    surLaBase?: boolean;
  };

  async function simuler<T>(scenario: Scenario, travail: (forge: ReturnType<typeof creerForge>) => Promise<T>) {
    const appels: URL[] = [];
    const shaEcrit = `sha-${scenario.mode ?? 'merge'}`;
    const resultat = await avecFetch((adresse) => {
      const url = new URL(adresse);
      appels.push(url);
      if (url.pathname.endsWith('/commits')) {
        if (scenario.refus === 'commits') return json({}, 403);
        return json(scenario.jamais ? [] : scenario.supprime
          ? [commit('sha-suppression'), commit(shaEcrit)].slice(0, Number(url.searchParams.get('per_page')))
          : [commit(shaEcrit)]);
      }
      if (/\/commits\/[^/]+\/(pulls|merge_requests)$/.test(url.pathname)) {
        assert.ok(url.pathname.includes(`/commits/${shaEcrit}/`));
        if (scenario.refus === 'demandes') return json({}, 403);
        return json(scenario.demandes ?? []);
      }
      if (url.pathname.endsWith('/pulls') || url.pathname.endsWith('/merge_requests')) {
        return json(!scenario.ouverte ? [] : [github
          ? { head: { ref: brancheOuverte }, created_at: dateRecente, html_url: 'https://forge/demande' }
          : { source_branch: brancheOuverte, project_id: 1, source_project_id: 1, created_at: dateRecente, web_url: 'https://forge/demande' }]);
      }
      if (/\/(contents|files)\//.test(url.pathname)) {
        if (url.pathname.includes('ucm.config.json')) return json({}, 404);
        if (scenario.refus === 'fichier') return json({}, 403);
        const ref = url.searchParams.get('ref');
        if (ref === 'sha-suppression' || (ref === baseBranch && !scenario.surLaBase)) return json({}, 404);
        assert.ok(ref === shaEcrit || ref === baseBranch || ref === brancheOuverte);
        const texte = ref === brancheOuverte ? '{"publication":2}' : contenu;
        return github ? fichier(texte) : json({ content: encodeBase64(texte), commit_id: shaEcrit, last_commit_id: shaEcrit });
      }
      assert.fail(`Appel inattendu : ${url.pathname}`);
    }, () => travail(creerForge()));
    return { resultat, appels };
  }

  async function urlDuJumeau(forge: ReturnType<typeof creerForge>) {
    const artifact: RepositoryArtifact = { kind: 'tokens', filename: 'tokens.json', content: '{"publication":2}', warnings: [] };
    const depot = await lireLeDepot(forge, artifact);
    assert.equal(depot.etat, 'lu');
    if (depot.etat !== 'lu') assert.fail();
    return jugerLeDepot(depot, artifact).jumeau?.url ?? null;
  }

  test(`${fournisseur} historique : fichier supprimé, contenu et date du commit qui l'a écrit`, async () => {
    const { resultat, appels } = await simuler({ supprime: true }, (forge) => forge.derniereVersion(chemin));
    assert.equal(resultat?.contenu, contenu);
    assert.equal(resultat?.creeeLe, dateAuteur);
    const historiques = appels.filter((url) => url.pathname.endsWith('/commits'));
    assert.deepEqual(historiques.map((url) => url.searchParams.get('per_page')), ['1', '2']);
    for (const url of historiques) {
      assert.equal(url.searchParams.get(github ? 'sha' : 'ref_name'), baseBranch);
      assert.equal(url.searchParams.get('path'), chemin);
    }
    assert.ok(appels.some((url) => url.searchParams.get('ref') === 'sha-merge'));
  });

  test(`${fournisseur} historique : fichier jamais publié`, async () => {
    const { resultat, appels } = await simuler({ jamais: true }, (forge) => forge.derniereVersion(chemin));
    assert.equal(resultat, null);
    assert.equal(appels.length, 1);
  });

  test(`${fournisseur} historique : commit poussé sans demande, date d'auteur`, async () => {
    const { resultat } = await simuler({}, (forge) => forge.derniereVersion(chemin));
    assert.equal(resultat?.contenu, contenu);
    assert.equal(resultat?.creeeLe, dateAuteur);
  });

  test(`${fournisseur} historique : seule une demande fusionnée vers la base date le commit`, async () => {
    const { resultat } = await simuler({ demandes: [
      demandeFusionnee('2026-09-01T10:00:00Z', 'autre-branche', false),
      demandeFusionnee('2026-09-02T10:00:00Z', 'autre-branche'),
      demandeFusionnee('2026-09-03T10:00:00Z', baseBranch, false),
      demandeFusionnee(dateAncienne),
    ] }, (forge) => forge.derniereVersion(chemin));
    assert.equal(resultat?.creeeLe, dateAncienne);
  });

  test(`${fournisseur} historique : la plus ancienne demande fusionnée convient, même sur la page suivante`, async () => {
    const demandes = Array.from({ length: 100 }, () => demandeFusionnee(dateRecente));
    const precedent = globalThis.fetch;
    // La première page doit être pleine pour imposer la lecture de la suivante.
    const { resultat } = await simuler({ demandes }, async (forge) => {
      const fetchSimule = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const url = new URL(String(input));
        if (url.searchParams.get('page') === '2') return json([demandeFusionnee(dateAncienne)]);
        return fetchSimule(input, init);
      };
      try { return await forge.derniereVersion(chemin); }
      finally { globalThis.fetch = fetchSimule; }
    });
    assert.equal(globalThis.fetch, precedent);
    assert.equal(resultat?.creeeLe, dateAncienne);
  });

  for (const refus of ['commits', 'fichier', 'demandes'] as const) {
    test(`${fournisseur} historique : refus de ${refus}, ErreurDeForge`, async () => {
      await simuler({ refus }, async (forge) => {
        await assert.rejects(forge.derniereVersion(chemin), (erreur: unknown) => erreur instanceof ErreurDeForge && erreur.status === 403);
      });
    });
  }

  for (const [nom, datePublication, attendue] of [
    ['publication fusionnée après une demande restée ouverte', dateAuteur, null],
    ['nouvelle demande après une publication fusionnée', dateAncienne, 'https://forge/demande'],
  ] as const) {
    test(`${fournisseur} historique : ${nom}, puis suppression`, async () => {
      const { resultat } = await simuler({ supprime: true, ouverte: true, demandes: [demandeFusionnee(datePublication)] }, urlDuJumeau);
      assert.equal(resultat, attendue);
    });
  }

  for (const mode of ['merge', 'squash'] as const) {
    test(`${fournisseur} historique : ancienne demande fusionnée par ${mode} après l'ouverture de la nouvelle, puis suppression`, async () => {
      const { resultat } = await simuler({ supprime: true, ouverte: true, mode, demandes: [demandeFusionnee(dateAncienne)] }, urlDuJumeau);
      assert.equal(resultat, 'https://forge/demande');
    });
  }
}
const pullRequestBody = (path: string, artifact: RepositoryArtifact) => corpsDeLaDemande(path, artifact, forge);

/** Refuse tout appel qui dépasse la séquence de réponses du scénario. */
function fetchEnSequence(
  responses: Response[],
  calls: Array<{ url: string; method: string }>,
): typeof fetch {
  return async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? 'GET' });
    const response = responses.shift();
    if (!response) throw new Error('Unexpected fetch');
    return response;
  };
}

const LAYOUT_DECRIT = {
  components: 'src/components',
  tokens: 'src/tokens/tokens.json',
  source: 'ucm.config.json',
} as const;

test('artifactPath dérive les paths du composant et des tokens', () => {
  assert.equal(
    artifactPath({ kind: 'component', filename: 'Button.contract.json', content: '{}', warnings: [] }, LAYOUT_DECRIT),
    'src/components/Button/Button.contract.json',
  );
  // `tokens` est un chemin de fichier, jamais un dossier auquel on ajoute un nom.
  assert.equal(
    artifactPath({ kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }, LAYOUT_DECRIT),
    'src/tokens/tokens.json',
  );
});

/**
 * Le repository est seul à savoir où ses contrats vivent ; les réglages du
 * plugin sont locaux à une machine et ne savent rien de lui. Le défaut était masqué
 * par une coïncidence, les défauts des réglages décrivent justement le repository
 * de démonstration, et il se déclenche au premier repo aux conventions différentes :
 * l'export écrit là où la CI ne regarde pas, la PR s'ouvre, le contrôle ne trouve
 * rien de nouveau, tout est vert.
 */
test('la configuration du repository décide où l’export s’écrit', async () => {
  const configuration = {
    components: 'design/contrats',
    tokens: 'design/tokens/design-tokens.json',
  };
  const layout = await avecFetch(
    () => fichier(JSON.stringify(configuration)),
    () => repositoryLayout(forge),
  );

  assert.equal(layout.source, 'ucm.config.json');
  assert.equal(
    artifactPath({ kind: 'component', filename: 'Button.contract.json', content: '{}', warnings: [] }, layout),
    'design/contrats/Button/Button.contract.json',
  );
  // `tokens` est un chemin de fichier, pas un dossier : le repli du plugin
  // ajoutaient `/tokens.json`, et les deux conventions ne se distinguaient pas
  // tant que le dossier s'appelait `tokens`.
  assert.equal(
    artifactPath({ kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }, layout),
    'design/tokens/design-tokens.json',
  );
});

/**
 * Un repository qui ne se décrit pas est le cas nominal, pas une erreur : c'est
 * le critère de réussite n° 1. Ce sont alors les défauts du kit qui décident,
 * et ce sont exactement ceux que `ucm check` applique de son côté. Le plugin
 * portait ici deux chemins de repli, rangés sur le poste du designer : ils ne
 * servaient que dans ce cas précis, et ne pouvaient donc que déposer l'export
 * hors de vue du contrôle.
 */
test('un repository sans ucm.config.json prend les défauts que le contrôle applique aussi', async () => {
  const layout = await avecFetch(
    () => new Response('{}', { status: 404 }),
    () => repositoryLayout(forge),
  );

  assert.deepEqual(layout, {
    components: CONFIGURATION_PAR_DEFAUT.components,
    tokens: CONFIGURATION_PAR_DEFAUT.tokens,
    source: 'les valeurs par défaut',
  });
});

/**
 * Présent et mal formé, c'est autre chose : quelqu'un a voulu dire où écrire.
 * Retomber en silence sur les réglages déposerait le contrat ailleurs que là où
 * son propriétaire l'a demandé, et le silence est ce qui rend le défaut
 * incompréhensible ensuite.
 */
test('une configuration de repository fautive refuse l’export au lieu de deviner', async () => {
  await assert.rejects(
    () => avecFetch(() => fichier('{ pas du json'), () => repositoryLayout(forge)),
    /ucm\.config\.json du dépôt n'est pas du JSON valide/,
  );

  await assert.rejects(
    () => avecFetch(
      () => fichier(JSON.stringify({ contractVersion: '12.0' })),
      () => repositoryLayout(forge),
    ),
    /aucun numéro de version ne s'y écrit/,
  );
});

/** `encodePath` garde `..`, que `fetch` normalise vers un autre endpoint de l'API. */
test('un chemin de configuration qui sort du repository refuse l’export', async () => {
  await assert.rejects(
    () => avecFetch(
      () => fichier(JSON.stringify({ components: '../../../user' })),
      () => repositoryLayout(forge),
    ),
    /ucm\.config\.json : components\./,
  );
});

/** Un fichier vide existe : le plugin le refuse comme la CI, sans appliquer les défauts. */
test('un ucm.config.json vide refuse l’export au lieu de prendre les défauts', async () => {
  await assert.rejects(
    () => avecFetch(() => fichier(''), () => repositoryLayout(forge)),
    /ucm\.config\.json du dépôt n'est pas du JSON valide/,
  );
});

test('un fichier GitHub dont le contenu reste inconnu lève au lieu de passer pour absent', async () => {
  await assert.rejects(
    () => avecFetch(
      () => new Response(JSON.stringify({ type: 'file', sha: 's', encoding: 'none' }), { status: 200 }),
      () => forge.lireFichier('ucm.config.json'),
    ),
    /Impossible de lire le fichier ucm\.config\.json sur GitHub/,
  );
});

test('encodeBase64 préserve les caractères Unicode', () => {
  const value = '{"usage":"Être cohérent"}';
  assert.equal(encodeBase64(value), Buffer.from(value, 'utf8').toString('base64'));
  assert.equal(decodeBase64(encodeBase64(value)), value);
});

test('utf8ByteLength reste disponible sans TextEncoder', () => {
  assert.equal(utf8ByteLength('Être cohérent'), Buffer.byteLength('Être cohérent', 'utf8'));
});

test('decodeBase64 accepte les retours à la ligne GitHub et refuse une Base64 invalide', () => {
  // Charge utile volontairement neutre : ce test porte sur le décodage Base64,
  // pas sur le nom du produit (un nom en dur ici casse à chaque renommage).
  assert.equal(decodeBase64('ZGVzaWdu\nIHN5c3RlbQ=='), 'design system');
  assert.throws(() => decodeBase64('%%%='), /Base64 invalide/);
});

test('exportBranchName inclut le type d’artefact et les secondes (anti-collision)', () => {
  // Exporter le contrat puis les tokens dans la même minute est le flux
  // courant : les deux branches doivent différer.
  assert.equal(
    exportBranchName('tokens', new Date(2026, 6, 17, 9, 5, 42)),
    'ucm-exporter/export-tokens-20260717-090542',
  );
  assert.equal(
    exportBranchName('component', new Date(2026, 6, 17, 9, 5, 42)),
    'ucm-exporter/export-component-20260717-090542',
  );
});

/** Publie un tokens.json identique à celui de la base, et note chaque URL appelée. */
function publierDesTokensInchanges(calls: string[] = []) {
  return avecFetch(
    (url) => {
      calls.push(url);
      return sansConfiguration(url) ?? sansExportEnVol(url) ?? fichier('{"same":true}\n');
    },
    () => publishArtifact(forge, {
      kind: 'tokens',
      filename: 'tokens.json',
      content: '{"same":true}\n',
      warnings: [],
    }),
  );
}

const TOKENS_INCHANGES = {
  status: 'unchanged',
  creeeLe: null,
  path: 'tokens.json',
  source: 'les valeurs par défaut',
  ou: 'branche main',
  pullRequestUrl: null,
};

test('publishArtifact ne crée aucune branche si le fichier est inchangé', async () => {
  const calls: string[] = [];
  const result = await publierDesTokensInchanges(calls);

  assert.deepEqual(result, TOKENS_INCHANGES);
  // La configuration du repository, le
  // fichier lui-même, puis les demandes ouvertes, car une demande plus récente
  // et différente (M1) ferait publier, puis l'historique pour dater la base.
  assert.equal(calls.length, 4);
});

test('publishArtifact fonctionne dans un runtime Figma sans TextEncoder', async () => {
  const previousTextEncoder = (globalThis as any).TextEncoder;
  (globalThis as any).TextEncoder = undefined;

  try {
    assert.deepEqual(await publierDesTokensInchanges(), TOKENS_INCHANGES);
  } finally {
    (globalThis as any).TextEncoder = previousTextEncoder;
  }
});

test('publishArtifact compare aussi un fichier GitHub supérieur à 1 Mo via son blob', async () => {
  const calls: string[] = [];
  const content = '{"same":true}\n';
  const result = await avecFetch(
    (url) => {
      calls.push(url);
      const absente = sansConfiguration(url);
      if (absente) return absente;
      const sansDemande = sansExportEnVol(url);
      if (sansDemande) return sansDemande;
      if (url.includes('/git/blobs/')) {
        return new Response(
          JSON.stringify({ content: encodeBase64(content), encoding: 'base64' }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ type: 'file', sha: 'large-sha', content: '', encoding: 'none' }),
        { status: 200 },
      );
    },
    () => publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content, warnings: [] }),
  );

  assert.deepEqual(result, {
    status: 'unchanged',
    creeeLe: null,
    path: 'tokens.json',
    source: 'les valeurs par défaut',
    ou: 'branche main',
    pullRequestUrl: null,
  });
  assert.ok(calls.some((appel) => /\/git\/blobs\/large-sha$/.test(appel)));
});

test('publishArtifact ignore meta.exportedAt pour détecter un contrat inchangé', async () => {
  const contractOnRepo = JSON.stringify({
    name: 'Button',
    meta: { contractVersion: '3.0', exportedAt: '2026-07-17T16:11:07.100Z' },
    props: {},
  }, null, 2);
  const reExported = contractOnRepo.replace('2026-07-17T16:11:07.100Z', '2026-07-25T10:00:00.000Z');

  const calls: string[] = [];
  const result = await avecFetch(
    (url) => {
      calls.push(url);
      return sansConfiguration(url) ?? sansExportEnVol(url) ?? fichier(contractOnRepo);
    },
    () => publishArtifact(forge, {
      kind: 'component',
      filename: 'Button.contract.json',
      content: reExported,
      warnings: [],
    }),
  );

  // Seul l'horodatage diffère : aucun changement design, donc aucune PR.
  assert.deepEqual(result, {
    status: 'unchanged',
    creeeLe: null,
    path: 'components/Button/Button.contract.json',
    source: 'les valeurs par défaut',
    ou: 'branche main',
    pullRequestUrl: null,
  });
  assert.equal(calls.length, 3);
});

test('publishArtifact supprime la branche quand l’ouverture de la PR échoue', async () => {
  const previousFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string }> = [];
  const responses = [
    // Le repository ne se décrit pas : les défauts du kit décident.
    new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 }),
    new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 }),
    // Aucun export en vol : la recherche de collision liste les pull
    // requests ouvertes avant d'écrire, et ne trouve rien à comparer.
    new Response(JSON.stringify([]), { status: 200 }),
    new Response(JSON.stringify({ object: { sha: 'base-sha' } }), { status: 200 }),
    new Response(JSON.stringify({ ref: 'created' }), { status: 201 }),
    new Response(JSON.stringify({ content: { sha: 'file-sha' } }), { status: 201 }),
    // La PR est refusée : la branche et son commit ne doivent pas rester.
    new Response(JSON.stringify({ message: 'Validation Failed' }), { status: 422 }),
    new Response(null, { status: 204 }),
  ];
  globalThis.fetch = fetchEnSequence(responses, calls);

  try {
    await assert.rejects(
      publishArtifact(
        forge,
        { kind: 'component', filename: 'Button.contract.json', content: '{}', warnings: [] },
        new Date(2026, 6, 17, 9, 5),
      ),
      /GitHub a répondu 422/,
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      ['GET', 'GET', 'GET', 'GET', 'POST', 'PUT', 'POST', 'DELETE'],
    );
    assert.match(calls[7].url, /git\/refs\/heads\/ucm-exporter\/export-component-20260717-090500$/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('publishArtifact crée branche, commit et PR pour un nouveau fichier', async () => {
  const previousFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string }> = [];
  const responses = [
    // Le repository ne se décrit pas : les défauts du kit décident.
    new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 }),
    new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 }),
    // Aucun export en vol : la recherche de collision liste les pull
    // requests ouvertes avant d'écrire, et ne trouve rien à comparer.
    new Response(JSON.stringify([]), { status: 200 }),
    new Response(JSON.stringify({ object: { sha: 'base-sha' } }), { status: 200 }),
    new Response(JSON.stringify({ ref: 'created' }), { status: 201 }),
    new Response(JSON.stringify({ content: { sha: 'file-sha' } }), { status: 201 }),
    new Response(JSON.stringify({ html_url: 'https://github.com/acme/design-system/pull/12' }), { status: 201 }),
  ];
  globalThis.fetch = fetchEnSequence(responses, calls);

  try {
    const result = await publishArtifact(
      forge,
      { kind: 'component', filename: 'Button.contract.json', content: '{}', warnings: [] },
      new Date(2026, 6, 17, 9, 5),
    );
    assert.deepEqual(result, {
      status: 'created',
      creeeLe: null,
      path: 'components/Button/Button.contract.json',
      branch: 'ucm-exporter/export-component-20260717-090500',
      pullRequestUrl: 'https://github.com/acme/design-system/pull/12',
      source: 'les valeurs par défaut',
    });
    assert.deepEqual(calls.map((call) => call.method), ['GET', 'GET', 'GET', 'GET', 'POST', 'PUT', 'POST']);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

/**
 * Le plugin refuse un contrat dont la version sort de la fenêtre de lecture.
 */
function contratFigma(name: string, nodeId: string, componentKey?: string): string {
  return JSON.stringify({
    name,
    meta: {
      contractVersion: '3.0',
      exportedAt: '2026-09-04T10:00:00.000Z',
      figma: { fileName: 'DS', nodeId, ...(componentKey ? { componentKey } : {}) },
    },
  });
}

/** Aucun export en vol ni historique : les listes de la forge sont vides. */
function sansExportEnVol(url: string): Response | null {
  return /\/(pulls|commits)\?/.test(url) ? new Response('[]', { status: 200 }) : null;
}

test('deux composants Figma distincts au même chemin : l’export est refusé, rien n’est écrit', async () => {
  const calls: Array<{ url: string; method: string }> = [];
  await assert.rejects(
    avecMethode(
      (url, method) => {
        calls.push({ url, method });
        return sansConfiguration(url)
          ?? sansExportEnVol(url)
          ?? fichier(contratFigma('Icon / Button', '12:345'));
      },
      () => publishArtifact(forge, {
        kind: 'component',
        filename: 'IconButton.contract.json',
        content: contratFigma('IconButton', '67:890'),
        warnings: [],
      }),
    ),
    (erreur: Error) => {
      // Le message doit nommer les deux composants et le geste : un refus qui
      // dit seulement « collision » ne se corrige pas, le designer ne sait pas
      // quel autre composant est en cause.
      assert.match(erreur.message, /« IconButton » et « Icon \/ Button »/);
      assert.match(erreur.message, /IconButton\/IconButton\.contract\.json/);
      assert.match(erreur.message, /Renommez l'un des deux composants dans Figma/);
      return true;
    },
  );

  // Le refus tombe avant toute écriture. Une branche créée puis abandonnée
  // laisserait une trace que personne n'ira nettoyer.
  assert.deepEqual(calls.map((call) => call.method), ['GET', 'GET', 'GET']);
});

/** Un contrat qui dit de quel fichier Figma il vient, ou qui ne le dit pas. */
function contratDuFichier(name: string, nodeId: string, fileName?: string): string {
  return JSON.stringify({
    name,
    meta: {
      contractVersion: '3.0',
      exportedAt: '2026-09-04T10:00:00.000Z',
      figma: { ...(fileName ? { fileName } : {}), nodeId },
    },
  });
}

/** Le refus que produit l'export de `candidat` sur un dépôt qui porte `existant`. */
async function refusPour(existant: string, candidat: string): Promise<string> {
  let message = '';
  await avecMethode(
    (url) => sansConfiguration(url) ?? sansExportEnVol(url) ?? fichier(existant),
    () => assert.rejects(
      publishArtifact(forge, {
        kind: 'component',
        filename: 'Button.contract.json',
        content: candidat,
        warnings: [],
      }),
      (erreur: Error) => {
        message = erreur.message;
        return true;
      },
    ),
  );
  return message;
}

test('deux composants de deux fichiers Figma : le refus nomme chaque fichier', async () => {
  const message = await refusPour(
    contratDuFichier('Button', '12:345', 'Fichier de recette'),
    contratDuFichier('Button', '67:890', 'Design system'),
  );

  assert.equal(
    message,
    '« Button » vient du fichier « Design system », et le contrat « Button » du dépôt vient du '
      + 'fichier « Fichier de recette ». Les deux s\'écrivent dans '
      + '`components/Button/Button.contract.json` : cet export écraserait le contrat existant '
      + '(branche main). Choisissez un autre dépôt dans la configuration du plugin, ou renommez '
      + 'l\'un des deux composants dans Figma, puis relancez l\'export.',
  );
});

test('deux composants d’un même fichier Figma : le refus nomme le fichier une fois', async () => {
  const message = await refusPour(
    contratDuFichier('button', '12:345', 'Design system'),
    contratDuFichier('Button', '67:890', 'Design system'),
  );

  assert.equal(
    message,
    'Le fichier « Design system » porte deux composants avec le même identifiant : « Button » '
      + 'et « button ». Cet export écraserait le contrat de « button » dans '
      + '`components/Button/Button.contract.json` (branche main). Renommez l\'un des deux '
      + 'composants dans Figma, puis relancez l\'export.',
  );
});

test('un contrat existant sans nom de fichier garde le refus qui nomme les composants', async () => {
  const message = await refusPour(
    contratDuFichier('Button', '12:345'),
    contratDuFichier('Button', '67:890', 'Design system'),
  );

  assert.equal(
    message,
    '« Button » et « Button » produisent le même identifiant : leurs deux contrats s\'écrivent '
      + 'dans `components/Button/Button.contract.json`, et cet export écraserait celui de '
      + '« Button » (branche main). Renommez l\'un des deux composants dans Figma, puis '
      + 'relancez l\'export.',
  );
});

test('le même composant réexporté après un renommage dans Figma passe', async () => {
  // Le pendant obligatoire du test précédent. Un garde-fou qui refuse tout est
  // aussi inutile qu'un garde-fou qui ne refuse rien, et c'est exactement ce
  // qu'aurait produit `contract.name` comme arbitre de l'identité.
  const result = await avecMethode(
    (url, method) => {
      if (method === 'POST') {
        return new Response(JSON.stringify({ html_url: 'https://github.com/acme/ds/pull/7' }), { status: 201 });
      }
      if (method === 'PUT') return new Response(JSON.stringify({ content: { sha: 'x' } }), { status: 201 });
      return sansConfiguration(url)
        ?? sansExportEnVol(url)
        ?? (url.includes('/git/ref/heads/')
          ? new Response(JSON.stringify({ object: { sha: 'base-sha' } }), { status: 200 })
          : fichier(contratFigma('Icon / Button', '12:345')));
    },
    () => publishArtifact(forge, {
      kind: 'component',
      filename: 'IconButton.contract.json',
      content: contratFigma('IconButton', '12:345'),
      warnings: [],
    }),
  );

  assert.equal(result.status, 'created');
});

test('une collision encore en vol dans une pull request ouverte est vue', async () => {
  // Le trou que la lecture sur la seule branche de base laissait : un contrat
  // qui n'existe que dans une PR d'export ouverte y est invisible. Deux
  // composants en collision exportés coup sur coup ouvriraient deux PR sur le
  // même chemin, et la collision ne se révélerait qu'à la fusion de la
  // seconde, en écrasant la première.
  const branche = 'ucm-exporter/export-component-20260904-090000';
  await assert.rejects(
    avecMethode(
      (url) => {
        if (url.includes('/pulls?')) {
          return new Response(JSON.stringify([
            // Une PR humaine ordinaire : elle ne porte pas le préfixe d'export
            // et n'est jamais ouverte, sinon le coût de l'export suivrait
            // l'activité du repository.
            { head: { ref: 'feature/refonte-des-couleurs' } },
            { head: { ref: branche } },
          ]), { status: 200 });
        }
        const absente = sansConfiguration(url);
        if (absente) return absente;
        // Le chemin est libre sur la branche de base ; il est pris en vol.
        if (url.includes(`ref=${encodeURIComponent(branche)}`)) {
          return fichier(contratFigma('Icon / Button', '12:345'));
        }
        return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
      },
      () => publishArtifact(forge, {
        kind: 'component',
        filename: 'IconButton.contract.json',
        content: contratFigma('IconButton', '67:890'),
        warnings: [],
      }),
    ),
    new RegExp(`pull request d'export ouverte, branche ${branche}`),
  );
});

test('un contrat déjà présent sans identité Figma lisible refuse plutôt que d’écraser', async () => {
  // Écrit à la main, ou par un autre outil. Passer outre écraserait peut-être
  // le travail de quelqu'un sans un mot, le défaut même que la collision supprime.
  await assert.rejects(
    avecMethode(
      (url) => sansConfiguration(url)
        ?? sansExportEnVol(url)
        ?? fichier(JSON.stringify({ name: 'IconButton', meta: { contractVersion: '3.0' } })),
      () => publishArtifact(forge, {
        kind: 'component',
        filename: 'IconButton.contract.json',
        content: contratFigma('IconButton', '67:890'),
        warnings: [],
      }),
    ),
    /aucune identité Figma lisible/,
  );
});

test('un contrat vide déjà présent refuse plutôt que d’écraser', async () => {
  await assert.rejects(
    avecMethode(
      (url) => sansConfiguration(url) ?? sansExportEnVol(url) ?? fichier(''),
      () => publishArtifact(forge, {
        kind: 'component',
        filename: 'IconButton.contract.json',
        content: contratFigma('IconButton', '67:890'),
        warnings: [],
      }),
    ),
    /aucune identité Figma lisible/,
  );
});

test('les tokens ne passent pas par la détection de collision', async () => {
  // `tokens.json` est unique par repository : son chemin ne se dispute avec
  // rien, et il ne porte aucune identité Figma à comparer. Un contrat trouvé
  // dans cet état (aucune identité lisible) ferait refuser l'export ; des
  // tokens, non, ils s'écrivent.
  //
  // Les pull requests ouvertes sont interrogées, parce que le
  // doublon, lui, ne demande qu'un chemin et deux exports. C'est exactement ce
  // que ce test sépare : regarder n'est pas refuser.
  const branche = 'ucm-exporter/export-tokens-20260904-090000';
  const result = await avecMethode(
    (url, method) => {
      if (method === 'POST') {
        return new Response(JSON.stringify({ html_url: 'https://github.com/acme/ds/pull/8' }), { status: 201 });
      }
      if (method === 'PUT') return new Response(JSON.stringify({ content: { sha: 'x' } }), { status: 201 });
      if (url.includes('/pulls?')) {
        return new Response(JSON.stringify([{ head: { ref: branche } }]), { status: 200 });
      }
      const absente = sansConfiguration(url);
      if (absente) return absente;
      // Des tokens plus anciens attendent déjà dans une pull request : sans
      // identité à comparer, il n'y a rien à refuser.
      if (url.includes(`ref=${encodeURIComponent(branche)}`)) return fichier('{"ancien":true}');
      if (url.includes('/git/ref/heads/')) {
        return new Response(JSON.stringify({ object: { sha: 'base-sha' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    },
    () => publishArtifact(forge, {
      kind: 'tokens',
      filename: 'tokens.json',
      content: '{"nouveau":true}',
      warnings: [],
    }),
  );

  assert.equal(result.status, 'created');
});

/**
 * Le contrôle d'immobilité ne lisait autrefois que la branche de base, c'est-à-dire
 * l'endroit où un export en attente de fusion n'est justement pas encore.
 * Réexporter sans avoir rien changé ouvrait donc une seconde pull request en
 * tout point identique à la première, sans un mot : la perte silencieuse que
 * les deux contrôles voisins referment ailleurs, ici en double exemplaire.
 */
test('un artefact identique déjà déposé en vol ne crée pas un second export', async () => {
  const branche = 'ucm-exporter/export-component-20260904-090000';
  const enVol = contratFigma('IconButton', '67:890');
  // Seul l'horodatage diffère, comme après n'importe quel réexport. La
  // comparaison en vol est la même que celle de la branche de base : un second
  // test d'égalité aurait fini par ne plus neutraliser les mêmes champs.
  const reexporte = enVol.replace('2026-09-04T10:00:00.000Z', '2026-09-05T08:30:00.000Z');
  const calls: Array<{ url: string; method: string }> = [];

  const result = await avecMethode(
    (url, method) => {
      calls.push({ url, method });
      if (url.includes('/pulls?')) {
        return new Response(JSON.stringify([
          { head: { ref: branche }, html_url: 'https://github.com/acme/design-system/pull/12' },
        ]), { status: 200 });
      }
      const absente = sansConfiguration(url);
      if (absente) return absente;
      // Le chemin est libre sur la branche de base : le contrat n'existe que
      // dans la pull request ouverte.
      if (url.includes(`ref=${encodeURIComponent(branche)}`)) return fichier(enVol);
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    },
    () => publishArtifact(forge, {
      kind: 'component',
      filename: 'IconButton.contract.json',
      content: reexporte,
      warnings: [],
    }),
  );

  assert.deepEqual(result, {
    status: 'unchanged',
    creeeLe: null,
    path: 'components/IconButton/IconButton.contract.json',
    source: 'les valeurs par défaut',
    // L'endroit fait partie du verdict. « Aucun changement » tout court
    // enverrait chercher sur la branche de base un fichier qui n'y est pas
    // encore, et le designer conclurait que son export s'est perdu.
    ou: `pull request d'export ouverte, branche ${branche}`,
    // Le geste qui reste est de fusionner : le verdict porte la page où il se
    // fait.
    pullRequestUrl: 'https://github.com/acme/design-system/pull/12',
  });
  // Quatre lectures, aucune écriture : la configuration, la branche de base,
  // les pull requests ouvertes, puis le fichier sur celle qui porte l'export.
  assert.deepEqual(calls.map((call) => call.method), ['GET', 'GET', 'GET', 'GET']);
});

test('des tokens identiques déjà déposés en vol ne créent pas un second export', async () => {
  // Le doublon n'est pas une maladie des contrats : il ne demande qu'un chemin
  // et deux exports. `tokens.json` n'a qu'un chemin, et c'est toujours le même
  // : le cas est donc plus facile à produire là qu'ailleurs.
  const branche = 'ucm-exporter/export-tokens-20260904-090000';
  const result = await avecMethode(
    (url) => {
      if (url.includes('/pulls?')) {
        return new Response(JSON.stringify([{ head: { ref: branche } }]), { status: 200 });
      }
      const absente = sansConfiguration(url);
      if (absente) return absente;
      if (url.includes(`ref=${encodeURIComponent(branche)}`)) return fichier('{"same":true}\n');
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    },
    () => publishArtifact(forge, {
      kind: 'tokens',
      filename: 'tokens.json',
      content: '{"same":true}\n',
      warnings: [],
    }),
  );

  assert.deepEqual(result, {
    status: 'unchanged',
    creeeLe: null,
    path: 'tokens.json',
    source: 'les valeurs par défaut',
    ou: `pull request d'export ouverte, branche ${branche}`,
    // La liste des pull requests n'a rendu aucune URL : le verdict le dit au
    // lieu d'en inventer une.
    pullRequestUrl: null,
  });
});

test('un réexport corrigé pendant qu’une pull request est ouverte n’est pas bloqué', async () => {
  // Le pendant obligatoire du doublon, et la raison pour laquelle le contrôle n'est
  // pas un refus : corriger dans Figma puis réexporter est le geste normal.
  // Refuser ici demanderait au designer de fermer une pull request pour avoir
  // le droit d'en proposer une meilleure.
  const branche = 'ucm-exporter/export-component-20260904-090000';
  const result = await avecMethode(
    (url, method) => {
      if (method === 'POST') {
        return new Response(JSON.stringify({ html_url: 'https://github.com/acme/ds/pull/13' }), { status: 201 });
      }
      if (method === 'PUT') return new Response(JSON.stringify({ content: { sha: 'x' } }), { status: 201 });
      if (url.includes('/pulls?')) {
        return new Response(JSON.stringify([{ head: { ref: branche } }]), { status: 200 });
      }
      const absente = sansConfiguration(url);
      if (absente) return absente;
      if (url.includes(`ref=${encodeURIComponent(branche)}`)) {
        return fichier(contratFigma('IconButton', '67:890'));
      }
      if (url.includes('/git/ref/heads/')) {
        return new Response(JSON.stringify({ object: { sha: 'base-sha' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    },
    () => publishArtifact(forge, {
      kind: 'component',
      filename: 'IconButton.contract.json',
      // Le même nœud Figma, renommé depuis : ni un doublon, ni une collision.
      content: contratFigma('Icon Button', '67:890'),
      warnings: [],
    }),
  );

  assert.equal(result.status, 'created');
});

/** Un artefact réduit à ce que le corps de la pull request regarde. */
function artefactPourPr(
  kind: 'component' | 'tokens',
  content: string,
  warnings: string[] = [],
) {
  return { kind, filename: kind === 'tokens' ? 'tokens.json' : 'X.contract.json', content, warnings };
}

/** Un contrat réduit au champ que l'en-tête annonce. */
function contratEn(version: unknown): string {
  return JSON.stringify({ name: 'Alert', meta: { contractVersion: version } });
}

test('le corps de la pull request porte les avertissements de l’export', () => {
  // C'est la page que le plugin ouvre juste après l'export : les constats
  // destinés au designer y arrivent sans qu'il ait à ouvrir le JSON ni le
  // journal du plugin.
  const sain = pullRequestBody('src/tokens/tokens.json', artefactPourPr('tokens', '{}'));
  assert.match(sain, /Fichier : `src\/tokens\/tokens\.json`/);
  assert.match(sain, /Aucun avertissement d'export\./);

  const signale = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('12.0'), [
      'Icône « triangle-exclamation » : sa taille change selon les variantes.',
      'Calque « row », espacement : aucune variable Figma n’est reliée.',
    ]),
  );
  assert.match(signale, /## ⚠️ Points à vérifier avant d’utiliser cet export \(2 points\)/);
  assert.match(signale, /- Icône « triangle-exclamation » /);
  assert.match(signale, /- Calque « row », espacement /);
  assert.match(signale, /### Action/);
  assert.match(signale, /Ces avertissements ne bloquent pas automatiquement la fusion/);
  assert.doesNotMatch(signale, /—|\w+\(s\)/);
});

test('un corps de pull request trop long pour GitHub s’arrête avant la limite et compte ce qu’il omet', () => {
  // GitHub refuse en 422 un corps de plus de 65 536 caractères : la branche
  // était supprimée et l'export entier échouait pour un composant trop signalé.
  const avertissements = Array.from({ length: 2_000 }, (_, i) =>
    `Calque « row-${i} », espacement : aucune variable Figma n’est reliée à cette valeur.`);
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('12.0'), avertissements),
  );
  assert.ok(corps.length <= 65_536, `${corps.length} caractères`);
  assert.match(corps, /\(2000 points\)/);
  assert.match(corps, /- Calque « row-0 »/);
  const listes = corps.split('\n').filter((ligne) => ligne.startsWith('- Calque')).length;
  assert.ok(listes < 2_000);
  assert.match(corps, new RegExp(`${2_000 - listes} autres points ne tiennent pas dans cette page`));
  assert.match(corps, /### Action/);

  const court = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('12.0'), avertissements.slice(0, 3)),
  );
  assert.doesNotMatch(court, /ne tiennent pas/);
});

test('l’en-tête annonce le schéma que porte le contrat déposé', () => {
  // C'est le seul champ qui décide si le fichier entier est lisible par
  // le repository, et il est enfoui dans un diff de plusieurs milliers de
  // lignes. Sur la couverture, celui qui fusionne le voit sans ouvrir le JSON.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('12.0')),
  );
  assert.match(corps, /Schéma de contrat : `12\.0`/);
  // Il reste un en-tête : la liste des gestes n'a rien gagné.
  assert.match(corps, /Aucun avertissement d'export\./);
});

test('le schéma annoncé est celui du FICHIER, pas celui du plugin', () => {
  // La mutation que ce test attrape : annoncer `CONTRACT_VERSION`. Le corps
  // deviendrait un énoncé sur le plugin déguisé en énoncé sur le fichier, et
  // un contrat produit par une autre version, le seul cas où la ligne sert à
  // quelque chose, serait annoncé faux. Le contenu ci-dessous ne peut pas
  // être celui du plugin courant : il n'existe aucun schéma 3.0 aujourd'hui.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('3.0')),
  );
  assert.match(corps, /Schéma de contrat : `3\.0`/);
  assert.equal(corps.includes(CONTRACT_VERSION), false);
});

test('une version illisible est annoncée telle quelle, une version absente est nommée', () => {
  // Annoncer la valeur fautive telle qu'elle est écrite est ce qui permet de
  // la rapprocher du rapport de CI, qui la cite pareil. La corriger ou la
  // taire ferait de cette ligne un troisième avis sur la version.
  const informe = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', contratEn('douze')),
  );
  assert.match(informe, /Schéma de contrat : `douze`/);

  // Le plugin en écrit toujours une : ce cas vient d'un artefact produit
  // ailleurs, et le contrôle du repository le refusera pour champ absent. La
  // cause se lit ici en une ligne au lieu de se chercher dans le rapport.
  for (const contenu of [contratEn(undefined), contratEn(12), '{}', 'pas du JSON']) {
    const corps = pullRequestBody(
      'src/components/Alert/Alert.contract.json',
      artefactPourPr('component', contenu),
    );
    assert.match(corps, /Schéma de contrat : absent du fichier/);
    assert.match(corps, /le contrôle du dépôt refusera ce contrat/);
  }
});

/** Un tokens.json réduit à sa marque racine. */
function tokensEn(version: unknown): string {
  return JSON.stringify({ $extensions: { 'com.ucm.formatVersion': version }, a: {} });
}

test('l’en-tête de tokens.json annonce la version du format lue dans le fichier', () => {
  const corps = pullRequestBody('src/tokens/tokens.json', artefactPourPr('tokens', tokensEn(1)));
  assert.match(corps, /^Version du format de tokens : `1`$/m);

  // La mutation attrapée : annoncer `TOKENS_FORMAT_VERSION`. Aucun plugin ne
  // produit encore la version 2, donc cette ligne ne peut venir que du fichier.
  const future = pullRequestBody('src/tokens/tokens.json', artefactPourPr('tokens', tokensEn(2)));
  assert.match(future, /^Version du format de tokens : `2`$/m);
});

test('une marque absente ou illisible est nommée dans l’en-tête de tokens.json', () => {
  const origine = pullRequestBody('src/tokens/tokens.json', artefactPourPr('tokens', '{"a":{}}'));
  assert.match(origine, /^Version du format de tokens : absente du fichier, qui est dans la forme d’origine\.$/m);

  for (const contenu of [tokensEn('1'), tokensEn(0), 'pas du JSON', '[]']) {
    const corps = pullRequestBody('src/tokens/tokens.json', artefactPourPr('tokens', contenu));
    assert.match(
      corps,
      /^Version du format de tokens : illisible\. Le contrôle du dépôt refusera ce fichier\.$/m,
      contenu,
    );
    assert.doesNotMatch(corps, /—/);
  }
});

test('tokens.json ne reçoit aucun schéma de contrat', () => {
  // Ce n'est pas un contrat mais un arbre DTCG : il ne porte aucun schéma UCM.
  // Lui en annoncer un (fût-ce celui du plugin) inventerait une version que
  // le fichier ne contient pas, et l'absence de ligne n'est donc pas un oubli.
  const corps = pullRequestBody(
    'src/tokens/tokens.json',
    artefactPourPr('tokens', JSON.stringify({ color: { bg: { $value: '#fff' } } })),
  );
  assert.equal(corps.includes('Schéma de contrat'), false);
  assert.match(corps, /Fichier : `src\/tokens\/tokens\.json`/);
});

test('un avertissement n’ouvre aucun lien depuis le corps de la pull request', () => {
  // Le message cite les intitulés de Figma tels quels ; GitHub, lui, relie
  // `@nom` à un compte et `#123` à une issue. Le nom d'une variante de règle y
  // ouvrait le profil d'un inconnu, notifié à chaque export, au lieu de donner
  // au designer le mot à taper dans son composant. Seul le code échappe à
  // l'autoliaison.
  const corps = pullRequestBody(
    'src/components/StressTest/StressTest.contract.json',
    artefactPourPr('component', contratEn('12.0'), [
      'Layer « skull » : aucune règle @icons n’indique quelle icône il dessine. Ajoutez une '
        + 'règle @icons dont le calque « icon » porte ce nom, puis réexportez.',
      'Layer « #12 », espacement : aucune variable Figma n’est reliée.',
    ]),
  );
  assert.match(corps, /- Layer « skull » : aucune règle `@icons` n’indique quelle icône/);
  assert.match(corps, /Ajoutez une règle `@icons` dont/);
  assert.match(corps, /Layer « `#12` », espacement/);
  assert.doesNotMatch(corps, /[^`]@icons/);
  assert.doesNotMatch(corps, /[^`]#12/);
});

test('une note d’export n’atteint pas le corps de la pull request', () => {
  // La PR est le seul canal que le designer relit à froid, et ce qu'il y lit
  // décide s'il relira la suivante. Une note dit elle-même qu'aucune
  // modification n'est demandée : la publier ici, c'est lui apprendre que ces
  // listes se survolent, et le jour où un avertissement demandera un geste il
  // le survolera aussi. Les notes vivent dans `meta.diagnostics` et dans le
  // journal du plugin.
  const note = 'Layer « TilesGrid » : ses lignes de taille fixe sont publiées en pixels, '
    + "exception propre aux pistes FIXED d'une grille.";
  const corps = pullRequestBody(
    'src/components/StressTest/StressTest.contract.json',
    artefactPourPr('component', contratEn('12.0')),
  );
  assert.match(corps, /Aucun avertissement d'export\./);
  assert.doesNotMatch(corps, /Notes d’export/);
  assert.equal(corps.includes(note), false);
  assert.equal(corps.includes('TilesGrid'), false);

  // Un avertissement, lui, garde toute la page : la liste ne contient plus que
  // ce qui nomme un geste, et la consigne finale porte donc sur chaque ligne.
  const signale = pullRequestBody(
    'src/components/StressTest/StressTest.contract.json',
    artefactPourPr('component', contratEn('12.0'), [
      'Calque « row », espacement : aucune variable Figma n’est reliée.',
    ]),
  );
  assert.match(signale, /\(1 point\)/);
  assert.match(signale, /Corrigez chaque point/);
  assert.doesNotMatch(signale, /Notes d’export/);
});

test('l’en-tête dit d’où vient le composant, puisque le lien a disparu', () => {
  // La distribution par la Community interdit `enablePrivatePluginApi`,
  // donc `figma.fileKey`, donc `meta.figma.url` : le raccourci d'un clic vers
  // le composant source n'existe plus. La décision demandait que la traçabilité par
  // `fileName` et `nodeId` soit constatée sur une pull request réelle et pas en
  // principe : elle est donc écrite là où la revue a lieu.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', JSON.stringify({
      name: 'Alert',
      meta: { contractVersion: '12.0', figma: { fileName: 'Design System', nodeId: '12:345' } },
    })),
  );
  assert.match(corps, /Composant Figma : « Alert » — fichier « Design System », nœud `12:345`/);
  // Aucun lien inventé : le champ décide, pas la distribution supposée.
  assert.equal(corps.includes(']('), false);
});

test('un contrat qui porte encore une URL la rend en lien', () => {
  // Un export antérieur au passage à la Community, ou un plugin chargé en développement dans une
  // organisation. La couverture lit le fichier plutôt que de déduire ce que la
  // distribution courante devrait produire : c'est la même règle que pour le
  // schéma, et la déduction se tromperait exactement sur les contrats anciens.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', JSON.stringify({
      name: 'Alert',
      meta: {
        contractVersion: '12.0',
        figma: {
          fileName: 'Design System',
          nodeId: '12:345',
          url: 'https://www.figma.com/design/ABC/Design%20System?node-id=12-345',
        },
      },
    })),
  );
  assert.match(corps, /\[« Alert »\]\(https:\/\/www\.figma\.com\/design\/ABC\//);
});

test('un intitulé Figma reste inerte dans l’en-tête comme dans la liste', () => {
  // Un composant nommé `@icons` ouvrirait le profil d'un inconnu, notifié à
  // chaque export. La règle qui protège la liste protège l'en-tête : un second
  // traitement du même risque aurait fini par diverger de celui-ci.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', JSON.stringify({
      name: '@icons',
      meta: { contractVersion: '12.0', figma: { fileName: '#12 Design', nodeId: '12:345' } },
    })),
  );
  assert.match(corps, /Composant Figma : « `@icons` »/);
  assert.match(corps, /fichier « `#12` Design »/);
  assert.doesNotMatch(corps, /[^`]@icons/);
});

test('une référence à l’issue d’un autre dépôt reste inerte', () => {
  assert.equal(sansLienAutomatiqueGithub('Calque icones/menu#12, puis #3.'), 'Calque `icones/menu#12`, puis `#3`.');
});

test('une origine illisible s’omet au lieu de redire le défaut', () => {
  // Le contrat cassé est déjà nommé une fois par la ligne de schéma. Une
  // seconde ligne « origine absente » n'apprendrait rien et entraînerait la
  // page vers ce que la règle des notes interdit.
  const corps = pullRequestBody(
    'src/components/Alert/Alert.contract.json',
    artefactPourPr('component', '{}'),
  );
  assert.match(corps, /Schéma de contrat : absent du fichier/);
  assert.equal(corps.includes('Composant Figma'), false);
});

test('tokens.json n’est le portrait d’aucun composant', () => {
  // Ses variables viennent du fichier entier : lui attribuer une origine de
  // composant serait faux, pas seulement inutile.
  const corps = pullRequestBody(
    'src/tokens/tokens.json',
    artefactPourPr('tokens', JSON.stringify({ color: { bg: { $value: '#fff' } } })),
  );
  assert.equal(corps.includes('Composant Figma'), false);
});

test('la liste des pull requests ouvertes ne passe jamais par le cache du navigateur', async () => {
  // Régression : GitHub sert cette liste avec `max-age=60`. Une PR fermée sans
  // fusion restait listée une minute, et l'export la disait déjà déposée.
  const caches = await cachesDesDemandesOuvertes(forge);
  assert.ok(caches.length > 0);
  assert.deepEqual(caches, caches.map(() => 'no-store'));
});

// Un proxy d'entreprise ou un portail captif sert une page HTML en 200 : c'est une panne de forge, jamais une SyntaxError.
for (const [nom, forge] of [
  ['GitHub', () => forgeGithub({ projet: 'o/r', baseBranch: 'main', jeton: 'ghp_x' })],
  ['GitLab', () => forgeGitlab({ projet: 'g/p', baseBranch: 'main', jeton: 'glpat-x' })],
] as const) {
  const portail = () => new Response('<html><body>Veuillez vous authentifier</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });

  test(`${nom} : une réponse 200 non JSON se lit comme un dépôt non lu`, async () => {
    const etat = await avecFetch(portail, () => lireLeDepot(forge(), { kind: 'tokens', filename: 'tokens.json' }));
    assert.equal(etat.etat, 'non-lu');
  });

  test(`${nom} : publier sur une réponse 200 non JSON rend une ErreurDeForge`, async () => {
    await avecFetch(portail, async () => {
      await assert.rejects(
        publishArtifact(forge(), { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }),
        (erreur: unknown) => erreur instanceof ErreurDeForge && erreur.status === 200,
      );
    });
  });
}

// exporter-publication-forges-018
const jsonDeLaForge = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });

function serveurGithubAvecReponsePerdue(perdreLaReponseDesPulls: boolean) {
  const etat = { branches: new Set<string>(), pulls: [] as Array<{ head: string; html_url: string; state: string }>, appels: [] as string[] };
  const faux = async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const methode = init?.method ?? 'GET';
    etat.appels.push(`${methode} ${url.pathname}${url.search}`);
    if (methode === 'GET' && url.pathname.endsWith('/git/ref/heads/main')) return jsonDeLaForge({ object: { sha: 'base-sha' } });
    if (methode === 'POST' && url.pathname.endsWith('/git/refs')) {
      const { ref } = JSON.parse(String(init?.body)) as { ref: string };
      etat.branches.add(ref.replace('refs/heads/', ''));
      return jsonDeLaForge({ ref }, 201);
    }
    if (methode === 'PUT' && url.pathname.includes('/contents/')) return jsonDeLaForge({ content: { sha: 'file-sha' } }, 201);
    if (methode === 'POST' && url.pathname.endsWith('/pulls')) {
      const { head } = JSON.parse(String(init?.body)) as { head: string };
      const pr = { head, html_url: 'https://github.com/o/r/pull/7', state: 'open' };
      etat.pulls.push(pr);
      // La PR existe côté GitHub ; la connexion coupe avant que la réponse n'arrive.
      if (perdreLaReponseDesPulls) throw new TypeError('fetch failed');
      return jsonDeLaForge({ ...pr, created_at: '2026-12-30T10:00:00Z' }, 201);
    }
    if (methode === 'GET' && url.pathname.endsWith('/pulls')) {
      const head = url.searchParams.get('head')?.split(':').at(-1);
      return jsonDeLaForge(etat.pulls.filter((pr) => !head || pr.head === head).map((pr) => ({ ...pr, head: { ref: pr.head } })));
    }
    if (methode === 'DELETE' && url.pathname.includes('/git/refs/heads/')) {
      const branche = decodeURIComponent(url.pathname.split('/git/refs/heads/')[1]);
      etat.branches.delete(branche);
      // GitHub ferme la PR dont la branche de tête disparaît.
      for (const pr of etat.pulls) if (pr.head === branche) pr.state = 'closed';
      return new Response(null, { status: 204 });
    }
    return jsonDeLaForge({ message: 'Not Found' }, 404);
  };
  return { etat, faux };
}

const ecritureDePerteDeReponse = {
  branche: 'ucm-exporter/export-component-20261230-102433',
  base: 'main',
  fichiers: [{ chemin: 'components/Button/Button.contract.json', contenu: '{}', version: null }],
  message: 'Export Button',
  titre: 'Export Button',
  corps: 'corps',
};

test('exporter-publication-forges-018 : une réponse perdue de POST /pulls ne supprime pas la branche de la PR créée', async () => {
  const { etat, faux } = serveurGithubAvecReponsePerdue(true);
  const precedent = globalThis.fetch;
  globalThis.fetch = faux as typeof fetch;
  try {
    const erreur = await forgeGithub({ projet: 'o/r', baseBranch: 'main', jeton: 'ghp_x' }).publier(ecritureDePerteDeReponse).then(() => null, (e: unknown) => e);
    // Le plugin a bien vu une panne réseau.
    assert.ok(erreur === null || erreur instanceof ErreurDeForge);
  } finally {
    globalThis.fetch = precedent;
  }
  assert.equal(etat.pulls.length, 1, 'GitHub a créé la pull request');
  assert.equal(etat.branches.has(ecritureDePerteDeReponse.branche), true, `la branche de la PR créée a été supprimée ; appels : ${etat.appels.join(' | ')}`);
  assert.equal(etat.pulls[0].state, 'open', 'la PR créée a été refermée par la suppression de sa branche');
});


test('une mention après un accent grave sans fermeture part en code, une mention déjà en code reste telle', () => {
  assert.equal(sansLienAutomatiqueGithub('Layer « `@icons », espacement'), 'Layer « `` `@icons `` », espacement');
  assert.equal(sansLienAutomatiqueGithub('ajoutez une règle `@icons`.'), 'ajoutez une règle `@icons`.');
});
