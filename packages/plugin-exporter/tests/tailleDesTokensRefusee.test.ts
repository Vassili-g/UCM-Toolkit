import assert from 'node:assert/strict';
import test from 'node:test';
import { publishArtifact } from '../src/depot';
import { ErreurDeForge } from '../src/forges/forge';
import { forgeGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';

const configuration = { projet: 'audit/exemple', baseBranch: 'main', jeton: 'jeton-factice' };

for (const forge of [forgeGitlab(configuration), forgeGithub(configuration)]) {
  test(`${forge.termes.forge} nomme tokens.json quand les tokens dépassent sa limite`, async () => {
    const precedent = globalThis.fetch;
    let appels = 0;
    globalThis.fetch = async () => {
      appels++;
      throw new Error('Aucun appel réseau attendu pour un fichier trop volumineux.');
    };
    try {
      const content = JSON.stringify({ famille: { $type: 'fontFamily', $value: 'x'.repeat(forge.termes.limiteDeFichier.octets) } });
      assert.ok(Buffer.byteLength(content, 'utf8') > forge.termes.limiteDeFichier.octets);
      const erreur = await publishArtifact(forge, {
        kind: 'tokens', filename: 'tokens.json', content, warnings: [],
      }).then(() => null, (cause: unknown) => cause);
      assert.ok(erreur instanceof ErreurDeForge);
      assert.equal(appels, 0);
      assert.match(erreur.message, /dépasse la limite/);
      assert.ok(erreur.message.includes(forge.termes.forge));
      assert.ok(erreur.message.includes(forge.termes.limiteDeFichier.libelle));
      assert.match(erreur.message, /téléchargement local/);
      assert.match(erreur.message, /tokens\.json/, 'Le refus doit identifier les tokens que le designer publie.');
    } finally {
      globalThis.fetch = precedent;
    }
  });
}
