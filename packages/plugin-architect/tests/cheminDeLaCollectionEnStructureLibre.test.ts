/**
 * P58, lot 3.8 : en structure libre, le chemin d'une variable commence par le nom de sa collection tel que le designer l'a écrit, même quand ce
 * nom ressemble à une collection UCM (`Layouts`, `Theme`). Le test lit le mode Tokens sur un fichier libre, pose la question des deux candidates,
 * répond, puis écrit l'alias sur le double de Figma : la carte cite `Layouts/…`, l'écriture vise la variable par sa clé et ne change aucun nom. Noms et couleurs inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';

import type { PluginMessage } from '../src/messages';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { oublierLaLectureGardee, traiterAvec } from '../src/sandbox/structure';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const regle: RegleDAlias = { source: 'Theme', cible: 'Layouts', type: 'COLOR' };
const modes = [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }];
const collection = (nom: string, lesModes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle: nom, nom, role: null, modes: lesModes, etat: 'lue' as const });
const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs']): VariableDuCatalogue => ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });

/** Deux variables de `Layouts` ont la valeur de `fond/accent` dans `Theme` : la carte pose une question. */
const catalogue = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Layouts'), collection('Theme', modes)],
  variables: [
    variable('cle-azur', 'azur/500', 'Layouts', { m: { valeur: BLEU } }), variable('cle-bleu', 'bleu/500', 'Layouts', { m: { valeur: BLEU } }),
    variable('cle-accent', 'fond/accent', 'Theme', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
  ],
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;
beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

async function lire(ecrire?: Parameters<typeof accesDeStructure>[0]['ecrire']) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const traiter = traiterAvec(accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue(), reglesDAlias: () => [regle], ...(ecrire ? { ecrire } : {}) }));
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const derniere = (): Structure => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { messages, premiere: derniere(), relancer: async (demande: Parameters<typeof traiter>[0]) => { messages.length = 0; await traiter(demande, contexte); return [...messages]; } };
}

test('P58 3.8 : la carte cite les candidates et la cible avec le nom de la collection du designer, pas le rôle UCM que ce nom évoque', async () => {
  const { premiere, relancer } = await lire();
  const [constat] = premiere.constats.filter(({ faits }) => faits.genre === 'alias-attendu');
  assert.deepEqual(constat.question?.candidats, [{ cle: 'cle-azur', nom: 'Layouts/azur/500' }, { cle: 'cle-bleu', nom: 'Layouts/bleu/500' }]);
  const rendus = await relancer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'cle-bleu' });
  const apres = rendus.find((m): m is Structure => m.type === 'structure')!;
  assert.deepEqual(apres.corrections.map(({ cible, apres: vers }) => [cible.mode, vers?.cle, vers?.nom, vers?.collection]), [
    ['clair', 'cle-bleu', 'Layouts/bleu/500', 'Layouts'], ['sombre', 'cle-bleu', 'Layouts/bleu/500', 'Layouts'],
  ]);
});

test('P58 3.8 : Appliquer pose l’alias sur la variable choisie et laisse les noms de Figma tels que le designer les a écrits', async () => {
  const azur = { id: 'a', key: 'cle-azur', name: 'azur/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const bleu = { id: 'b', key: 'cle-bleu', name: 'bleu/500', collection: 'c1', valuesByMode: { v: BLEU } };
  const accent = { id: 's', key: 'cle-accent', name: 'fond/accent', collection: 'm1', valuesByMode: { clair: BLEU, sombre: BLEU } };
  const atelier = atelierDEcriture({ locales: [azur, bleu, accent], declaration: '' });
  const donnees = new Map<string, string>();
  const stockage = { cles: () => [...donnees.keys()], lire: (cle: string) => donnees.get(cle) ?? '', ecrire: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, effacer: (cle: string) => { donnees.delete(cle); } };
  const { premiere, relancer } = await lire((corrections, nomsLus) => ecrireLaStructure(corrections, { api: atelier.api as unknown as ApiDeStructure, stockage, nomsLus, heure: () => 'h', lot: () => 'lot' }));
  const [constat] = premiere.constats.filter(({ faits }) => faits.genre === 'alias-attendu');
  const reponse = (await relancer({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'cle-azur' })).find((m): m is Structure => m.type === 'structure')!;
  const rendus = await relancer({ type: 'appliquer-structure', demande: 3, ids: reponse.corrections.map(({ id }) => id) });
  const appliquee = rendus.find((m) => m.type === 'structure-appliquee') as Extract<PluginMessage, { type: 'structure-appliquee' }>;
  assert.deepEqual([appliquee.ecrites, appliquee.sautees], [2, []]);
  const lue = atelier.variable('s')!;
  assert.deepEqual([lue.valuesByMode.clair, lue.valuesByMode.sombre], [alias('a'), alias('a')]);
  assert.deepEqual(['a', 'b', 's'].map((id) => atelier.variable(id)!.name), ['azur/500', 'bleu/500', 'fond/accent'], 'aucun nom de Figma ne change');
});
