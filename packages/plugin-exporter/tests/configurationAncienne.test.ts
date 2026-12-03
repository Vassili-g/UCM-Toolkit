import assert from 'node:assert/strict';
import test from 'node:test';
import { reprendreLAncienneConfiguration, lireInstantane } from '../src/config';

for (const forge of [undefined, 'github', 'gitlab']) {
  test(`la configuration Exporter à un dépôt reprend la forge ${String(forge)}`, async (t) => {
    const anciennes = new Map<string, unknown>([
      ['repoUrl', forge === 'gitlab' ? 'https://gitlab.com/atelier-fictif/maquette' : 'https://github.com/atelier-fictif/maquette'],
      ['baseBranch', 'creation'], ['github_pat', forge === 'gitlab' ? 'glpat-factice' : 'github_pat_factice'],
      ...(forge ? [['forge_du_jeton', forge] as [string, unknown]] : []),
    ]);
    const precedent = (globalThis as any).figma;
    t.after(() => { (globalThis as any).figma = precedent; });
    (globalThis as any).figma = { clientStorage: {
      getAsync: async (cle: string) => anciennes.get(cle),
      setAsync: async (cle: string, valeur: unknown) => { anciennes.set(cle, valeur); },
      deleteAsync: async (cle: string) => { anciennes.delete(cle); },
    } };
    await reprendreLAncienneConfiguration();
    const avant = JSON.stringify([...anciennes]);
    const instantane = await lireInstantane();
    assert.equal(instantane.validation.config?.forge, forge ?? 'github');
    assert.equal(instantane.validation.config?.baseBranch, 'creation');
    await reprendreLAncienneConfiguration();
    assert.equal(JSON.stringify([...anciennes]), avant);
    assert.equal(anciennes.has('github_pat'), false);
  });
}
