/** Le bundle réel attend le mode du sandbox avant de monter l'interface. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = ts.transpileModule(readFileSync(join(__dirname, '../src/ui/index.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

for (const immediat of [false, true]) {
  test(`le premier rendu attend mode, reçu ${immediat ? 'en réponse immédiate à ui-ready' : 'après ui-ready'}`, () => {
    const app = { className: '', enfants: [] as unknown[], append(...elements: unknown[]) { this.enfants.push(...elements); } };
    const element = () => ({ hidden: false, append() {}, setAttribute() {} });
    const carte = () => ({ element: element(), estAnalysee: () => false });
    const envois: unknown[] = [];
    const modules: Record<string, unknown> = {
      './components/Barre': { createBarre: () => ({ element: element(), mettreAJour() {} }) },
      'ucm-plugin-socle/src/ui/EnTete': {},
      './components/ConfigurationPage': { createConfigurationPage: () => ({ element: element() }) },
      './components/CarteComposant': { createCarteComposant: carte },
      './components/CarteTokens': { createCarteTokens: carte },
      '@ucm-kit/core/format': { CONFIGURATION_PAR_DEFAUT: { tokens: 'tokens.json' } },
      'ucm-plugin-socle/src/composant/contract/nomDuContrat': { componentContractFilename: (nom: string) => `${nom}.contract.json` },
      './components/PiedDePublication': {
        createPiedDePublication: () => ({ element: element(), mettreAJour() {}, bouton: () => null }),
      },
      './textes': { TEXTES: { enTete: { configuration: 'Configuration' } } },
      './components/PiedDePage': { createPiedDePage: () => ({ element: element(), afficherVersion() {} }) },
      'ucm-plugin-socle/src/ui/ResizeGrip': { createResizeGrip: element },
      './pont': { versSandbox: (message: unknown) => {
        envois.push(message);
        if (immediat) recevoir('tokens');
      } },
    };
    const contexte = {
      exports: {}, onmessage: undefined as undefined | ((event: unknown) => void),
      document: { getElementById: () => app, createElement: element },
      window: { addEventListener() {} },
      require: (nom: string) => { assert.ok(nom in modules, nom); return modules[nom]; },
    };
    function recevoir(mode: string) {
      assert.equal(typeof contexte.onmessage, 'function');
      contexte.onmessage!({ data: { pluginMessage: { type: 'mode', mode } } });
    }
    runInNewContext(source, contexte);
    assert.equal(envois.length, 1);
    if (!immediat) {
      assert.equal(app.enfants.length, 0);
      contexte.onmessage!({ data: { pluginMessage: { type: 'schema-version', version: '15.0' } } });
      assert.equal(app.enfants.length, 0);
      recevoir('tokens');
    }
    assert.equal(app.enfants.length, 6);
    recevoir('composant');
    assert.equal(app.enfants.length, 6);
  });
}
