/**
 * Tour 2, paquet G, écriture : un lot interrompu après une mutation garde son point d'annulation (G-T2-4), une liaison relit le layer
 * après l'attente de l'import (G-T2-5), et un clic sur Appliquer pose un seul point d'annulation, structure comprise (G-T2-6).
 * Chaque test rejoue l'écriture jusqu'à `src/ecriture/` et compte les `commitUndo` de l'atelier de Figma.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { releveVide } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import * as ecritureDuSocle from 'ucm-plugin-socle/src/composant/template/ecriture';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import type { PortDEcritureDesRegles } from '../src/ecriture/regles';
import type { ApiDeStructure } from '../src/ecriture/structure';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import { ecrituresDeFigma, traiterAvec } from '../src/sandbox/corrections';
import { atelierDEcriture } from './figmaDeTest';

const points = (journal: readonly string[]): number => journal.filter((ligne) => ligne === 'commitUndo').length;

// G-T2-4

const creation: Correction = { id: 'C43:Medaille', sorte: 'regles', cible: { layer: 'jeu' }, avant: null, apres: { nom: 'creer' }, aRelire: { regle: 'regles', avant: null } };

async function creerLesRegles(echec: 'aucun' | 'apres-creation' | 'sans-trace' | 'interruption-nettoyee') {
  const atelier = atelierDEcriture();
  const port: PortDEcritureDesRegles = {
    composant: async () => ({ id: 'jeu' } as ComponentSetNode), releve: async () => releveVide(),
    resoudre: async () => ({ sources: {} as never, refus: null }), presentes: async () => new Set(), conteneur: async () => null,
    ajouter: async () => ({ conteneur: {} as InstanceNode, regles: 0 }),
    creer: async () => {
      if (echec === 'sans-trace') throw new Error('Figma refuse avant tout');
      if (echec === 'interruption-nettoyee') throw new (ecritureDuSocle as unknown as { CreationInterrompue: new (message: string, restes: number, collees: number) => Error }).CreationInterrompue('Figma refuse', 0, 0);
      const bloc = atelier.layer('bloc', 'INSTANCE', { name: 'Règles de Medaille' });
      if (echec === 'apres-creation') throw new Error('refus après création du bloc');
      return { conteneur: bloc as unknown as InstanceNode, regles: 1 };
    },
  };
  const resultat = await ecrireLeLot([creation], { modeles: new Map([[creation.id, { nom: 'Medaille', sections: [] }]]), portDeRegles: port }, atelier.api as unknown as ApiDeLiaisons);
  return { resultat, annulations: points(atelier.journal) };
}

test('G-T2-4 : la création achevée pose un point d’annulation', async () => {
  const { resultat, annulations } = await creerLesRegles('aucun');
  assert.deepEqual(resultat.ecrites, [creation.id]);
  assert.equal(annulations, 1);
});

test('G-T2-4 : un bloc créé puis laissé par un refus de Figma finit aussi son lot d’annulation', async () => {
  const { resultat, annulations } = await creerLesRegles('apres-creation');
  assert.equal(resultat.peutAvoirEcrit, true);
  assert.deepEqual(resultat.sautees, [{ id: creation.id, motif: 'conteneur-reste' }]);
  assert.equal(annulations, 1, 'le bloc créé reste sans frontière d’annulation');
});

test('G-T2-4 : une erreur non structurée de création peut avoir écrit : le lot pose son point', async () => {
  const { resultat, annulations } = await creerLesRegles('sans-trace');
  assert.equal(resultat.peutAvoirEcrit, true);
  assert.equal(annulations, 1);
});

test('G-T2-4 : une interruption qui établit que tout est nettoyé ne pose aucun point', async () => {
  const { resultat, annulations } = await creerLesRegles('interruption-nettoyee');
  assert.equal(resultat.peutAvoirEcrit, undefined);
  assert.deepEqual(resultat.sautees, [{ id: creation.id, motif: 'erreur' }]);
  assert.equal(annulations, 0);
});

// G-T2-5

const cible = { id: 'V:cible', key: 'cible', name: 'Medaille/Color/background' };
const concurrente = { id: 'V:designer', key: 'designer', name: 'Medaille/Color/foreground' };
const solide = (g: number) => ({ type: 'SOLID', color: { r: 1, g, b: 0 }, boundVariables: {} });
const liaisonDuFond: Correction = {
  id: 'C25:fond', sorte: 'liaison', cible: { layer: 'fond', champ: 'fills', indice: 0 }, avant: null,
  apres: { cle: cible.key, nom: cible.name }, aRelire: { regle: 'token du composant', avant: null },
};

async function lierPendantUnImport(pendantImport: 'rien' | 'ajout' | 'liaison' | 'suppression') {
  const atelier = atelierDEcriture({ importables: [cible], lisibles: [concurrente] });
  const fond = atelier.layer('fond', 'FRAME', { fills: [solide(0)] });
  const importer = atelier.api.variables.importVariableByKeyAsync;
  const api = {
    ...atelier.api,
    variables: {
      ...atelier.api.variables,
      importVariableByKeyAsync: async (cle: string) => {
        // La pause de l'import laisse au designer le temps de modifier le layer.
        if (pendantImport === 'ajout') fond.fills = [solide(0), solide(1)];
        if (pendantImport === 'liaison') fond.fills = [{ ...solide(0), boundVariables: { color: { type: 'VARIABLE_ALIAS', id: concurrente.id } } }];
        if (pendantImport === 'suppression') (fond as { removed?: boolean }).removed = true;
        return importer(cle);
      },
    },
  } as unknown as ApiDeLiaisons;
  const resultat = await ecrireLeLot([liaisonDuFond], { modeles: new Map() }, api);
  return { resultat, peintures: fond.fills as Array<{ boundVariables: { color?: { id: string } } }> };
}

test('G-T2-5 : sans modification pendant l’import, la correction se lie', async () => {
  const { resultat, peintures } = await lierPendantUnImport('rien');
  assert.deepEqual(resultat.ecrites, [liaisonDuFond.id]);
  assert.equal(peintures[0].boundVariables.color?.id, cible.id);
});

test('G-T2-5 : une peinture ajoutée pendant l’import n’est pas supprimée', async () => {
  const { resultat, peintures } = await lierPendantUnImport('ajout');
  assert.equal(peintures.length, 2, 'la copie de fills relue avant l’import efface la seconde peinture');
  assert.equal(peintures[0].boundVariables.color?.id, cible.id);
  assert.deepEqual(resultat.ecrites, [liaisonDuFond.id]);
});

test('G-T2-5 : une liaison posée pendant l’import n’est pas écrasée, la correction est sautée', async () => {
  const { resultat, peintures } = await lierPendantUnImport('liaison');
  assert.equal(peintures[0].boundVariables.color?.id, concurrente.id, 'la relecture ne protège pas la pause de l’import');
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: liaisonDuFond.id, motif: 'fait-faux' }]);
});

test('G-T2-5 : un layer supprimé pendant l’import saute la correction', async () => {
  const { resultat } = await lierPendantUnImport('suppression');
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: liaisonDuFond.id, motif: 'objet-change' }]);
});

// G-T2-6

const ancienne = { id: 'V:avant', key: 'avant', name: 'primary/light/600', scopes: [], valuesByMode: {}, collection: 'brands' };
const visee = { id: 'V:apres', key: 'apres', name: 'primary/surface/default', scopes: [], valuesByMode: {}, collection: 'theme' };
const token = { id: 'V:token', key: 'token', name: 'Medaille/Color/background', scopes: [], collection: 'components', valuesByMode: { light: { type: 'VARIABLE_ALIAS', id: ancienne.id } } };
const alias: Correction = {
  id: 'C63:token:light', sorte: 'alias-de-mode', cible: { variable: token.key, mode: 'light' }, avant: ancienne.key,
  apres: { cle: visee.key, nom: visee.name }, aRelire: { regle: 'viser le thème', avant: ancienne.key },
};
const liaison: Correction = {
  id: 'C25:fond', sorte: 'liaison', cible: { layer: 'fond', champ: 'fills', indice: 0 }, avant: null,
  apres: { cle: token.key, nom: token.name }, aRelire: { regle: 'lier au token', avant: null },
};

/** Un clic sur Appliquer : le traitement réel du domaine, branché sur les écritures réelles et un seul atelier Figma. */
async function appliquer(corrections: readonly Correction[], atelier = atelierDEcriture({ locales: [ancienne, visee, token] })) {
  reinitialiserLAnalyse();
  atelier.layer('fond', 'FRAME', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const messages: Array<{ type: string; ecrites?: number; sautees?: unknown[] }> = [];
  const contexte = { figma: {} as PluginAPI, envoyer: (message: never) => messages.push(message), surveillerLeDocument() {} };
  const analyse = commencerUneAnalyse('Medaille', ['jeu'], contexte);
  const constats: Constat[] = corrections.map((correction) => ({
    id: correction.id, code: correction.sorte === 'alias-de-mode' ? 'C63' : 'C25', type: 'corriger', famille: 'liaisons', variants: [], layers: correction.cible.layer ? [correction.cible.layer] : [],
    faits: correction.sorte === 'alias-de-mode' ? { variable: token.name } : ({} as Constat['faits']), correction,
  }));
  retenirLesCorrections(analyse, constats);
  const ecritures = ecrituresDeFigma({
    liaisons: atelier.api as unknown as ApiDeLiaisons,
    structure: { api: atelier.api as unknown as ApiDeStructure, stockage, heure: () => 'h', lot: () => 'lot' },
  });
  await traiterAvec(ecritures)({ type: 'appliquer-corrections', analyse, ids: corrections.map(({ id }) => id) }, contexte as never);
  const bilan = messages.find(({ type }) => type === 'corrections-appliquees')!;
  return { atelier, bilan };
}

test('G-T2-6 : Appliquer une liaison pose un seul point d’annulation', async () => {
  const { atelier, bilan } = await appliquer([liaison]);
  assert.equal(bilan.ecrites, 1);
  assert.equal(points(atelier.journal), 1);
});

test('G-T2-6 : Appliquer un alias C63 seul pose un seul point d’annulation, après l’écriture', async () => {
  const { atelier, bilan } = await appliquer([alias]);
  assert.equal(bilan.ecrites, 1);
  assert.equal(points(atelier.journal), 1);
  assert.equal(atelier.journal[atelier.journal.length - 1], 'commitUndo');
});

test('G-T2-6 : Appliquer un alias C63 avec une liaison garde un seul lot Ctrl+Z, après les deux écritures', async () => {
  const { atelier, bilan } = await appliquer([alias, liaison]);
  assert.equal(bilan.ecrites, 2);
  assert.deepEqual(bilan.sautees, []);
  assert.equal(points(atelier.journal), 1, 'Appliquer scinde le même lot en deux opérations Ctrl+Z');
  assert.equal(atelier.journal[atelier.journal.length - 1], 'commitUndo');
  const unePeinture = atelier.journal.findIndex((ligne) => ligne.startsWith('peinture:'));
  const unAlias = atelier.journal.findIndex((ligne) => ligne.startsWith('mode:'));
  assert.ok(unePeinture >= 0 && unAlias >= 0);
  assert.ok(atelier.journal.indexOf('commitUndo') > Math.max(unePeinture, unAlias));
});

test('G-T2-6 : un alias écrit et une liaison sautée posent encore le point de l’alias', async () => {
  const sansCible = { ...liaison, id: 'C25:absent', cible: { layer: 'disparu', champ: 'fills', indice: 0 } };
  const { atelier, bilan } = await appliquer([alias, sansCible]);
  assert.equal(bilan.ecrites, 1);
  assert.equal(points(atelier.journal), 1);
});
