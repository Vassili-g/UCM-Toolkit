/** L'écriture et l'Historique des alias de mode, avec une cible locale ou importée, en structure libre et UCM. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import type { ApiDeLiaisons } from '../src/ecriture/liaisons';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import { traiter as configurer } from '../src/sandbox/configuration';
import type { Contexte } from '../src/sandbox/contexte';
import { ecrituresDeFigma, traiterAvec } from '../src/sandbox/corrections';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const SOMBRE = 'C:theme:Sombre';
const CLAIR = 'C:theme:Clair';
const ancienne: VariableDEcriture = { id: 'V:100', key: 'cle-100', name: 'gris-100', collection: 'C:base', valuesByMode: {} };
const autre: VariableDEcriture = { ...ancienne, id: 'V:200', key: 'cle-200', name: 'gris-200' };
const nouvelle: VariableDEcriture = { ...ancienne, id: 'V:900', key: 'cle-900', name: 'gris-900' };
const correction: Correction = {
  id: 'alias-fond', sorte: 'alias-de-mode', cible: { variable: 'cle-fond', mode: SOMBRE }, avant: ancienne.key,
  apres: { cle: nouvelle.key, nom: 'Base/gris-900' }, aRelire: { regle: 'Cible déclarée par le designer', avant: ancienne.key },
};

function fichier(declaration: string, distante = false, initiale: unknown = alias(ancienne.id)) {
  const cible = { ...nouvelle, remote: distante };
  const atelier = atelierDEcriture({
    declaration,
    collections: [{ id: 'C:base', name: 'Base', modes: ['Clair', 'Sombre'] }, { id: 'C:theme', name: 'Thème', modes: ['Clair', 'Sombre'] }],
    locales: [ancienne, autre, { id: 'V:fond', key: 'cle-fond', name: 'fond', collection: 'C:theme', valuesByMode: { [CLAIR]: alias(ancienne.id), [SOMBRE]: initiale } }, ...(distante ? [] : [cible])],
    importables: distante ? [cible] : [],
  });
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(atelier.api as unknown as PluginAPI) };
  const fond = atelier.variable('V:fond')!;
  return { atelier, options, fond };
}

const declarations = [
  ['sans déclaration', ''],
  ['structure libre', texteDeLArchitectureDuFichier(false)],
  ['structure UCM', texteDeLArchitectureDuFichier(true)],
] as const;

for (const [nom, declaration] of declarations) {
  for (const distante of [false, true]) {
    test(`${nom}, cible ${distante ? 'distante' : 'locale'} : écrire puis annuler remet l'alias précédent`, async () => {
      const { atelier, options, fond } = fichier(declaration, distante);
      assert.deepEqual(await ecrireLaStructure([correction], options), { ecrites: [correction.id], sautees: [], sansAnnulation: [] });
      assert.deepEqual(fond.valuesByMode[SOMBRE], alias(nouvelle.id));
      assert.deepEqual(fond.valuesByMode[CLAIR], alias(ancienne.id));
      assert.deepEqual(atelier.journal.filter((ligne) => ligne.startsWith('import:')), distante ? [`import:${nouvelle.key}`] : []);
      assert.deepEqual(lireLeJournalDeStructure(options.stockage)?.lignes, [
        { sorte: 'alias-de-mode', variable: 'V:fond', nom: 'fond', mode: SOMBRE, avant: ancienne.id, apres: nouvelle.id },
      ]);
      const rendu = await annulerLeDernierLotDeStructure(options);
      assert.deepEqual([rendu.defaites, rendu.sautees, rendu.restantes], [1, [], 0]);
      assert.deepEqual(fond.valuesByMode[SOMBRE], alias(ancienne.id));
      assert.equal(lireLeJournalDeStructure(options.stockage), undefined);
      if (distante) {
        assert.ok(await atelier.api.variables.getVariableByIdAsync(nouvelle.id), 'la variable importée reste accessible');
        assert.ok(!(await atelier.api.variables.getLocalVariablesAsync()).some(({ id }) => id === nouvelle.id));
        assert.ok(!atelier.journal.some((ligne) => ligne.startsWith('supprimer:')));
      }
    });
  }

  test(`${nom} : un alias modifié depuis l'analyse saute fait-faux`, async () => {
    const { atelier, options, fond } = fichier(declaration, true, alias(autre.id));
    const rendu = await ecrireLaStructure([correction], options);
    assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: correction.id, motif: 'fait-faux' }], sansAnnulation: [] });
    assert.deepEqual(fond.valuesByMode[SOMBRE], alias(autre.id));
    assert.ok(!atelier.journal.some((ligne) => ligne.startsWith('import:') || ligne.startsWith('mode:')));
  });

  test(`${nom} : un import refusé saute cible-introuvable sans changer la valeur`, async () => {
    const { atelier, options, fond } = fichier(declaration, true);
    const api = { ...options.api, variables: { ...options.api.variables, importVariableByKeyAsync: async () => { throw new Error('Import refusé'); } } };
    const rendu = await ecrireLaStructure([correction], { ...options, api });
    assert.deepEqual(rendu.sautees, [{ id: correction.id, motif: 'cible-introuvable' }]);
    assert.deepEqual(rendu.ecrites, []);
    assert.deepEqual(fond.valuesByMode[SOMBRE], alias(ancienne.id));
    assert.ok(!atelier.journal.some((ligne) => ligne.startsWith('mode:')));
  });
}

for (const distante of [false, true]) {
  for (const opacity of [70, alias('V:opacite')]) {
    test(`structure libre, cible ${distante ? 'distante' : 'locale'} : la couleur composée garde son opacité ${typeof opacity}`, async () => {
      const initiale = { color: alias(ancienne.id), opacity };
      const { options, fond } = fichier(texteDeLArchitectureDuFichier(false), distante, initiale);
      const rendu = await ecrireLaStructure([correction], options);
      assert.deepEqual(rendu.sautees, []);
      assert.deepEqual(fond.valuesByMode[SOMBRE], { color: alias(nouvelle.id), opacity });
      assert.equal((await annulerLeDernierLotDeStructure(options)).defaites, 1);
      assert.deepEqual(fond.valuesByMode[SOMBRE], initiale);
    });
  }
}

test('hors UCM : les scopes et les renommages restent non-ucm', async () => {
  const { options, fond } = fichier('');
  const scopes: Correction = { ...correction, id: 'scopes', sorte: 'scope', avant: '', apres: { nom: 'ALL_SCOPES' }, aRelire: { regle: 'r', avant: '' } };
  const nom: Correction = { ...correction, id: 'nom', sorte: 'variable', avant: 'fond', apres: { nom: 'surface' }, aRelire: { regle: 'r', avant: 'fond' } };
  assert.deepEqual((await ecrireLaStructure([scopes, nom], options)).sautees, [{ id: 'scopes', motif: 'non-ucm' }, { id: 'nom', motif: 'non-ucm' }]);
  assert.equal(fond.name, 'fond');
});

for (const changement of ['alias', 'opacite', 'nom', 'suppression'] as const) {
  test(`structure libre : le changement de ${changement} pendant l'import reste intact`, async () => {
    const initiale = { color: alias(ancienne.id), opacity: 70 };
    const { atelier, options, fond } = fichier('', true, initiale);
    const valeurChoisie = changement === 'alias' ? { ...initiale, color: alias(autre.id) } : { ...initiale, opacity: 35 };
    const api: ApiDeStructure = { ...options.api, variables: { ...options.api.variables,
      importVariableByKeyAsync: async (cle) => {
        const importee = await options.api.variables.importVariableByKeyAsync(cle);
        const variable = fond as unknown as import('../src/ecriture/structure').VariableEcrivable;
        if (changement === 'alias' || changement === 'opacite') variable.setValueForMode(SOMBRE, valeurChoisie);
        if (changement === 'nom') variable.name = 'surface';
        if (changement === 'suppression') variable.remove();
        return importee;
      },
    } };
    const rendu = await ecrireLaStructure([correction], { ...options, api });
    assert.deepEqual(rendu.ecrites, []);
    assert.deepEqual(rendu.sautees, [{ id: correction.id, motif: changement === 'alias' || changement === 'opacite' ? 'fait-faux' : 'objet-change' }]);
    assert.deepEqual(fond.valuesByMode[SOMBRE], changement === 'alias' || changement === 'opacite' ? valeurChoisie : initiale);
    assert.equal(atelier.journal.filter((ligne) => ligne.startsWith('mode:')).length, changement === 'alias' || changement === 'opacite' ? 1 : 0);
  });
}

test('structure libre : une valeur saisie peut viser une cible distante et revenir par l’Historique', async () => {
  const initiale = { r: 0.1, g: 0.1, b: 0.1, a: 1 };
  const { options, fond } = fichier('', true, initiale);
  const depuisLaSaisie: Correction = { ...correction, aRelire: { regle: 'Cible déclarée par le designer', avant: null, valeurSaisie: initiale } };
  const rendu = await ecrireLaStructure([depuisLaSaisie], options);
  assert.deepEqual(rendu.ecrites, [correction.id]);
  assert.deepEqual(rendu.sautees, []);
  assert.deepEqual(fond.valuesByMode[SOMBRE], alias(nouvelle.id));
  assert.equal((await annulerLeDernierLotDeStructure(options)).defaites, 1);
  assert.deepEqual(fond.valuesByMode[SOMBRE], initiale);
});

for (const distante of [false, true]) {
  test(`Appliquer puis Historique sur le double, cible ${distante ? 'distante' : 'locale'}`, async () => {
    reinitialiserLAnalyse();
    const { atelier, options, fond } = fichier(texteDeLArchitectureDuFichier(false), distante);
    const messages: PluginMessage[] = [];
    const contexte = { figma: atelier.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
    const analyse = commencerUneAnalyse('Carte', ['jeu'], contexte);
    const constat: Constat = { id: correction.id, code: 'C63', type: 'corriger', famille: 'tokens', variants: [], layers: [], faits: { variable: 'fond' }, correction };
    retenirLesCorrections(analyse, [constat]);
    await traiterAvec(ecrituresDeFigma({ structure: options, liaisons: atelier.api as unknown as ApiDeLiaisons }))({ type: 'appliquer-corrections', analyse, ids: [correction.id] }, contexte);
    const applique = messages.find((m) => m.type === 'corrections-appliquees');
    assert.ok(applique?.type === 'corrections-appliquees');
    assert.deepEqual([applique.ecrites, applique.sautees], [1, []]);
    assert.deepEqual(fond.valuesByMode[SOMBRE], alias(nouvelle.id));
    assert.equal(atelier.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
    await configurer({ type: 'annuler-structure', demande: 1 }, contexte);
    const annule = messages.find((m) => m.type === 'structure-annulee');
    assert.ok(annule?.type === 'structure-annulee');
    assert.deepEqual([annule.defaites, annule.sautees, annule.restantes], [1, [], 0]);
    assert.deepEqual(fond.valuesByMode[SOMBRE], alias(ancienne.id));
  });
}
