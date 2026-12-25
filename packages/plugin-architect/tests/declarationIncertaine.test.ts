// une déclaration illisible ou future se juge comme UCM ; le catalogue ne doit pas porter architecture 'libre'.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, jugeeCommeUcm, architectureDuDocument } from '@ucm-kit/core/referentiel';
import type { ReleveDeComposant } from '@ucm-kit/core/controles';
import { catalogueDeFigma, reinitialiserLAnalyse } from '../src/sandbox/analyse';

function contexteAvec(declaration: string): any {
  const donnees = new Map<string, string>([[`${ESPACE_ARCHITECT}/${CLE_ARCHITECTURE_DU_FICHIER}`, declaration]]);
  const stockage = new Map<string, unknown>();
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, v: unknown) { stockage.set(cle, v); } },
    root: {
      getSharedPluginData(espace: string, cle: string) { return donnees.get(`${espace}/${cle}`) ?? ''; },
      setSharedPluginData(espace: string, cle: string, v: string) { donnees.set(`${espace}/${cle}`, v); },
    },
    currentPage: {},
    teamLibrary: {
      async getAvailableLibraryVariableCollectionsAsync() { return []; },
      async getVariablesInLibraryCollectionAsync() { return []; },
    },
    variables: {
      getLocalVariableCollectionsAsync: async () => [{ id: 'tokens', key: 'tokens', name: 'Tokens', modes: [{ modeId: 'm', name: 'Light' }], defaultModeId: 'm', remote: false }],
      getLocalVariablesAsync: async () => [{ id: 'v', key: 'v', name: 'Button/color/background', variableCollectionId: 'tokens', resolvedType: 'COLOR', valuesByMode: {}, scopes: [] }],
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => null,
    },
  };
  return { figma, emettre: () => {} };
}

const releve = { jeu: { cle: 'cle-button', id: 'jeu', nom: 'Button' }, variants: [], proprietes: [], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] } } as unknown as ReleveDeComposant;

for (const [nom, declaration] of [['illisible', '{pas du json'], ['future', '{"version":2,"ucm":true}']] as const) {
  test(`déclaration ${nom} : le catalogue ne se lit pas en structure libre`, async () => {
    reinitialiserLAnalyse();
    const contexte = contexteAvec(declaration);
    assert.equal(architectureDuDocument(contexte.figma.root), nom, 'témoin : la déclaration est classée comme annoncé');
    assert.equal(jugeeCommeUcm(architectureDuDocument(contexte.figma.root)), true, 'témoin : le kit la juge comme UCM');
    const catalogue = await catalogueDeFigma(releve, { leve: false }, contexte);
    assert.notEqual(catalogue.architecture, 'libre', 'le catalogue porte architecture libre pour une déclaration jugée UCM');
    reinitialiserLAnalyse();
  });
}

test('témoin : une déclaration libre donne bien un catalogue libre', async () => {
  reinitialiserLAnalyse();
  const catalogue = await catalogueDeFigma(releve, { leve: false }, contexteAvec('{"version":1,"ucm":false}'));
  assert.equal(catalogue.architecture, 'libre');
  reinitialiserLAnalyse();
});
