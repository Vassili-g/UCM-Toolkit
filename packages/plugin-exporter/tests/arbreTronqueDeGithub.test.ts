import assert from 'node:assert/strict';
import test from 'node:test';
import { forgeGithub } from '../src/forges/github';
import type { EcritureDemandee } from '../src/forges/forge';

// Reprend le remplacement temporaire de fetch de sortiesDansLesForges.test.ts.
// La réponse tronquée omet un blob que la base conserve réellement.
async function publier(tronque: boolean, versionne: boolean) {
  const precedent = globalThis.fetch;
  const creations: string[] = [];
  const base = [
    { path: 'tokens.json', type: 'blob', sha: 'b-tokens' },
    { path: 'src/tokens/couleurs.ts', type: 'blob', sha: 'b-couleurs' },
  ];
  const json = (corps: unknown) => new Response(JSON.stringify(corps), { status: 200 });
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    const chemin = url.pathname.replace('/repos/acme/design-system', '') + url.search;
    const methode = init?.method ?? 'GET';
    if (methode !== 'GET') creations.push(`${methode} ${chemin}`);
    if (chemin === '/git/ref/heads/main') return json({ object: { sha: 'commit-base' } });
    if (chemin === '/git/commits/commit-base') return json({ tree: { sha: 'arbre-base' } });
    if (chemin === '/git/trees/arbre-base?recursive=1') return json({ tree: tronque ? base.slice(0, 1) : base, truncated: tronque });
    if (methode === 'POST' && chemin === '/git/trees') return json({ sha: 'arbre-export' });
    if (methode === 'POST' && chemin === '/git/commits') return json({ sha: 'commit-export' });
    if (methode === 'POST' && chemin === '/git/refs') return json({});
    if (methode === 'POST' && chemin === '/pulls') return json({ html_url: 'https://github.com/acme/design-system/pull/3' });
    assert.fail(`Appel inattendu ${methode} ${chemin}`);
  };
  const ecriture: EcritureDemandee = {
    branche: 'export/tokens', base: 'main', message: 'Exporter', titre: 'Tokens', corps: 'Tokens',
    fichiers: [
      { chemin: 'tokens.json', contenu: '{}', version: { sha: 'b-tokens' } },
      { chemin: 'src/tokens/couleurs.ts', contenu: 'export const couleur = "rouge";', version: versionne ? { sha: 'b-couleurs' } : null },
    ],
  };
  let erreur: unknown;
  let resultat: unknown;
  try {
    resultat = await forgeGithub({ projet: 'acme/design-system', baseBranch: 'main', jeton: 'factice' }).publier(ecriture);
  } catch (e) {
    erreur = e;
  } finally {
    globalThis.fetch = precedent;
  }
  return { erreur, resultat, creations };
}

test('Témoin : un arbre complet refuse la création sur un chemin déjà présent', async () => {
  const r = await publier(false, false);
  assert.match(String(r.erreur), /Le fichier src\/tokens\/couleurs.ts a changé/);
  assert.deepEqual(r.creations, []);
});

test('Un arbre tronqué ne suffit pas à autoriser une création sur un chemin omis', async () => {
  const r = await publier(true, false);
  assert.ok(r.erreur, `La publication doit être refusée avant écriture, résultat reçu : ${JSON.stringify(r.resultat)}, créations : ${r.creations.join(', ')}`);
  assert.deepEqual(r.creations, []);
});

test('Un blob omis dans un arbre tronqué ne doit pas être annoncé comme changé', async () => {
  const r = await publier(true, true);
  // Une lecture incomplète peut refuser la publication, sans inventer un changement.
  assert.doesNotMatch(String(r.erreur), /Le fichier src\/tokens\/couleurs.ts a changé/);
});
