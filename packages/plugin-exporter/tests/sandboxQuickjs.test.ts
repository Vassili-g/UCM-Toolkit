/**
 * QuickJS, le moteur du sandbox Figma, doit compiler le bundle réel de l'exporteur
 * et exécuter le sérialiseur sur un tableau imbriqué avant tout essai dans Figma.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { getQuickJS } from 'quickjs-emscripten';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { pertesDEtatAttendues } from '@ucm-kit/core/lecteurs/navigateur';
// @ts-expect-error Les cas du banc sont un module JavaScript sans déclaration.
import { CAS_CONFORMES } from '../../kit/tests/banc/cas-conformes.mjs';

function compiler(entree: string, options: { iife?: string } = {}): string {
  return buildSync({
    entryPoints: [path.resolve(__dirname, entree)],
    bundle: true, write: false, platform: 'browser', target: 'chrome80', logLevel: 'silent',
    ...(options.iife ? { format: 'iife' as const, globalName: options.iife } : {}),
  }).outputFiles[0].text;
}

async function executer<T>(travail: (executer: (code: string) => unknown) => T): Promise<T> {
  const vm = (await getQuickJS()).createVm();
  try {
    return travail((code) => {
      const resultat = vm.evalCode(code);
      if (resultat.error) {
        const erreur = vm.dump(resultat.error);
        resultat.error.dispose();
        assert.fail(JSON.stringify(erreur));
      }
      const valeur = vm.dump(resultat.value);
      resultat.value.dispose();
      return valeur;
    });
  } finally {
    vm.dispose();
  }
}

test('le sandbox de l’exporteur démarre dans QuickJS', async () => {
  const bundle = compiler('../src/code.ts');
  await executer((run) => {
    run(`
      var ouvertures = 0;
      var __html__ = '';
      var setTimeout = function (rappel) { rappel(); };
      var figma = {
        showUI: function () { ouvertures++; },
        on: function () {},
        notify: function () {},
        currentPage: { selection: [] },
        ui: { resize: function () {}, show: function () {}, postMessage: function () {} },
        clientStorage: { getAsync: async function () {}, setAsync: async function () {} },
        root: { name: 'fichier', getSharedPluginData: function () { return ''; } }
      };
    `);
    run(bundle);
    assert.equal(run('ouvertures'), 1);
  });
});

// P22 n° 25 : `structuredClone`, absent de QuickJS, levait dans la résolution des occurrences ; l'exception avalée retirait
// UCM_PIECE_APPARIEMENT_AMBIGU du contrat écrit dans Figma, que `ucm check` refusait (point 14).
test('QuickJS rend les pertes d’état que le kit exige, appariement ambigu compris', async () => {
  const bundle = compiler('../../kit/src/lecteurs/navigateur.mjs', { iife: 'lecteurs' });
  const contrat = CAS_CONFORMES.find((cas: { id: string }) => cas.id === 'A13c-appariement-ambigu').contrat();
  const attendues = pertesDEtatAttendues(contrat);
  assert.ok(attendues.some(({ code }) => code === 'UCM_PIECE_APPARIEMENT_AMBIGU'));
  await executer((run) => {
    assert.equal(run('typeof structuredClone'), 'undefined');
    assert.deepEqual(run(`${bundle}\nlecteurs.pertesDEtatAttendues(${JSON.stringify(contrat)})`), attendues);
  });
});

test('QuickJS exécute le sérialiseur sur un tableau imbriqué', async () => {
  const bundle = compiler('../../plugin-socle/src/composant/contract/serializeJson.ts', { iife: 'serialiseur' });
  const entree = { a: { b: [null, { valeur: 1 }, [2, 3]] } };
  await executer((run) => {
    assert.equal(run(`${bundle}\nserialiseur.serializeJson(${JSON.stringify(entree)})`), serializeJson(entree));
  });
});
