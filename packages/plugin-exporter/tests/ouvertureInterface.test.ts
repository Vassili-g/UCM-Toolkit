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
    const app = { className: '', enfants: [] as unknown[], append(...elements: unknown[]) { this.enfants.push(...elements); }, setAttribute() {}, removeAttribute() {} };
    const element = () => ({ hidden: false, append() {}, setAttribute() {} });
    const notes: string[] = [];
    const carte = () => {
      let analysee = false;
      return {
        element: element(), estAnalysee: () => analysee,
        marquerAnalysee() { analysee = true; },
        reinitialiser() { analysee = false; },
        afficher() {}, marquerOccupee() {}, attendreLaPremiereLecture() {}, reveler() {}, recevoirBase() {},
        commencerPublication() {}, terminerPublication() {},
        publicationBloquee: () => false, nomDuFichier: () => null,
        ecrireNote(_etat: string, texte: string) { notes.push(texte); },
      };
    };
    let actualiser = () => {};
    let publier = () => {};
    let actualisationVisible = false;
    const envois: unknown[] = [];
    const modules: Record<string, unknown> = {
      './calculDesTokensEcran': { creerCircuitDesTokens: () => ({ recevoir: () => false, changer() {}, invalider() {} }) },
      './components/Barre': { createBarre: (options: { onActualiser: () => void }) => {
        actualiser = options.onActualiser;
        return { element: element(), mettreAJour(etat: { actualiser: boolean }) { actualisationVisible = etat.actualiser; } };
      } },
      'ucm-plugin-socle/src/ui/EnTete': {},
      'ucm-plugin-socle/src/ui/EcranDeChargement': { createEcranDeChargement: () => ({ element: element(), suivre() {}, terminer() {} }) },
      '../../../../docs/marque/logos/ucm-exporter.svg': '',
      './components/ConfigurationPage': { createConfigurationPage: () => ({ element: element(), afficherVersion() {}, acceptRemoteSettings() {}, fermer: element() }) },
      './components/ListeDesDepots': { createListeDesDepots: () => ({
        destination: element(), gestion: element(), nouvelAjout() {}, vueParDefaut: () => 'ajout', accepterReglages() {},
        recevoirEnregistrement() {}, recevoirTest() {}, signalerIllisible() {}, montrerLActifEnEchec() {}, liberer() {},
      }) },
      './components/VueComposant': { createVueComposant: carte },
      './components/CarteTokens': { createCarteTokens: carte },
      '@ucm-kit/core/format': { CONFIGURATION_PAR_DEFAUT: { tokens: 'tokens.json' } },
      'ucm-plugin-socle/src/composant/contract/nomDuContrat': { componentContractFilename: (nom: string) => `${nom}.contract.json` },
      './components/PiedDePublication': {
        createPiedDePublication: (options: { onPublier: () => void }) => {
          publier = options.onPublier;
          return { element: element(), mettreAJour() {}, poserLaDestination() {}, geler() {}, montrerLaVue() {}, tiroirOuvert: () => false, fermerLeTiroir() {}, bouton: () => null };
        },
      },
      './textes': { TEXTES: { enTete: { configuration: 'Configuration' }, chargement: { jauge: 'Avancement', selection: 'Lecture…' } } },
      'ucm-plugin-socle/src/ui/ResizeGrip': { createResizeGrip: element },
      './pont': { versSandbox: (message: unknown) => {
        envois.push(message);
        if (immediat) recevoir('tokens');
      } },
    };
    const contexte = {
      exports: {}, onmessage: undefined as undefined | ((event: unknown) => void),
      document: { getElementById: () => app, createElement: element, addEventListener() {} },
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
      assert.equal(app.enfants.length, 1);
      contexte.onmessage!({ data: { pluginMessage: { type: 'schema-version', version: '15.0' } } });
      assert.equal(app.enfants.length, 1);
      recevoir('tokens');
    }
    // `mode` ne suffit pas : sans le réglage « Gérer les tokens », la vue Composant s'afficherait avant celle du sandbox.
    // Seul l'écran de chargement est monté.
    assert.equal(app.enfants.length, 1);
    contexte.onmessage!({ data: { pluginMessage: { type: 'settings', settings: { depots: [], actif: null, destination: 'local', tokens: false, exportLocal: false } } } });
    assert.equal(app.enfants.length, 6);
    recevoir('composant');
    assert.equal(app.enfants.length, 6);
    const message = (pluginMessage: unknown) => contexte.onmessage!({ data: { pluginMessage } });
    message({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: 'balise-action', operation: 7 });
    message({ type: 'cible', selectionId: 'balise-action', cible: { nom: 'BaliseAction' } });
    assert.equal(actualisationVisible, false);
    message({ type: 'verdict', texte: 'Contrat prêt', etat: 'success', action: 'Télécharger', operation: 7 });
    assert.ok(notes.includes('Contrat prêt'));
    assert.equal(actualisationVisible, true);
    publier();
    assert.deepEqual(JSON.parse(JSON.stringify(envois.at(-1))), { type: 'publier', genre: 'component', composantId: 'balise-action', operation: 8 });
    message({ type: 'status', state: 'success', text: 'Téléchargement terminé', operation: 8 });
    actualiser();
    assert.deepEqual(JSON.parse(JSON.stringify(envois.at(-1))), { type: 'analyser-composant', composantId: 'balise-action', operation: 9 });
    message({ type: 'status', state: 'error', text: 'Lecture interrompue', operation: 9 });
    assert.equal(actualisationVisible, true);
  });
}
