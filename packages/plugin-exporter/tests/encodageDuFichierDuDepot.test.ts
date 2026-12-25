import assert from 'node:assert/strict';
import test from 'node:test';

import { diagnostiquerConnexion, lireLeDepot } from '../src/depot';
import { forgeGithub } from '../src/forges/github';

// ucm.config.json écrit en UTF-16 petit-boutiste avec BOM, comme le fait `echo … >` sous PowerShell 5.1.
const UTF16 = Buffer.from('\uFEFF{"components":"design/contrats"}', 'utf16le').toString('base64');

async function avecGithub<T>(travail: () => Promise<T>): Promise<T> {
  const precedent = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/contents/ucm.config.json')) {
      return new Response(JSON.stringify({ type: 'file', sha: 's1', content: UTF16, encoding: 'base64' }), { status: 200 });
    }
    if (url.includes('/branches/')) return new Response(JSON.stringify({ name: 'main' }), { status: 200 });
    if (url.endsWith('/repos/acme/ds')) return new Response(JSON.stringify({ full_name: 'acme/ds' }), { status: 200 });
    return new Response('{}', { status: 404 });
  };
  try {
    return await travail();
  } finally {
    globalThis.fetch = precedent;
  }
}

const forge = forgeGithub({ projet: 'acme/ds', baseBranch: 'main', jeton: 'x' });

test('un ucm.config.json qui n\'est pas de l\'UTF-8 se range comme un dépôt mal décrit, pas comme une forge indisponible', async () => {
  const diagnostic = await avecGithub(() => diagnostiquerConnexion(forge));
  assert.equal(diagnostic.cause, 'depot-mal-decrit');
  assert.match(diagnostic.detail ?? '', /ucm\.config\.json/);
});

test('la lecture du dépôt ne lève pas une URIError brute', async () => {
  await assert.rejects(
    () => avecGithub(() => lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' })),
    (erreur: Error) => {
      assert.notEqual(erreur.name, 'URIError');
      assert.match(erreur.message, /ucm\.config\.json/);
      return true;
    },
  );
});
