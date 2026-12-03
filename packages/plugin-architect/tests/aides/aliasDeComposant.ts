/** Le catalogue et le double d'écriture partagés par les parcours C20 d'alias et de valeur hors échelle. */
import type { CatalogueDeReference, VariableDuCatalogue } from '@ucm-kit/core/controles';
import assert from 'node:assert/strict';
import { ecrireLaStructure, type ApiDeStructure } from '../../src/ecriture/structure';
import { creerPortDeRegles } from '../../src/ecriture/noms';
import { traiterAvec, oublierLaLectureGardee, type Acces } from '../../src/sandbox/structure';
import type { Contexte } from '../../src/sandbox/contexte';
import type { PluginMessage } from '../../src/messages';
import { monterLesCorrections } from '../../src/ui/structure/corrections';
import type { CorrectionsLues } from '../../src/ui/structure/lecture';
import { atelierDEcriture } from '../figmaDeTest';

export const MODE = 'clair';
export const variableDAlias = (cle: string, nom: string, collection: string, valeurs: NonNullable<VariableDuCatalogue['valeurs']>): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', valeurs });

export function catalogueDAlias(tokens: VariableDuCatalogue[]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: MODE, nom: 'Light' }], etat: 'lue' })),
    variables: [variableDAlias('p20', 'Dimension/20', 'primitives', { [MODE]: { valeur: 20 } }), variableDAlias('s5', 'Sizing/5', 'layout', { [MODE]: { alias: 'p20' } }), ...tokens],
  };
}

export function atelierDAlias(initial: CatalogueDeReference) {
  const a = atelierDEcriture({ locales: initial.variables.map((v) => ({
    id: `id-${v.cle}`, key: v.cle, name: v.nom, collection: v.collection, type: v.type,
    valuesByMode: Object.fromEntries(Object.entries(v.valeurs ?? {}).map(([mode, valeur]) => [mode, 'alias' in valeur ? { type: 'VARIABLE_ALIAS', id: `id-${valeur.alias}` } : valeur.valeur])),
  })) });
  const options = { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) };
  let lectures = 0;
  const acces: Acces = {
    catalogue: async () => {
      lectures++;
      return { ...initial, variables: initial.variables.map((v) => ({ ...v, valeurs: Object.fromEntries(Object.entries(a.variable(`id-${v.cle}`)!.valuesByMode).map(([mode, valeur]) => {
        const alias = valeur as { type?: string; id?: string };
        return [mode, alias.type === 'VARIABLE_ALIAS' ? { alias: alias.id!.slice(3) } : { valeur: valeur as number }];
      })) })) };
    },
    reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...options, nomsLus }),
    rangement: () => { throw new Error('aucun rangement attendu'); },
  };
  return { a, options, acces, lectures: () => lectures };
}

export async function lireLaStructureDAlias(acces: Acces) {
  const messages: PluginMessage[] = [];
  const contexte = { figma: {}, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  oublierLaLectureGardee();
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lue = messages.at(-1);
  assert.ok(lue?.type === 'structure');
  return { messages, contexte, traiter, lue };
}

export function rendreLesAlias(lecture: CorrectionsLues) {
  const hotes = { manquantes: document.createElement('div'), crans: document.createElement('div'), modes: document.createElement('div'), scopes: document.createElement('div') };
  const rendu = monterLesCorrections({ element: document.createElement('div'), hotes, auChangement() {} });
  rendu.poser(lecture);
  return { hotes, rendu };
}
