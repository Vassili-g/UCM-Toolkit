/** Le panneau des constats monté sur le DOM réduit, avec une analyse complète d'Alert : les tests de sélection s'en servent. */
import type { Constat } from '@ucm-kit/core/controles';

import type { PanneauDesConstats } from '../../src/ui/analyse';
import { comme, type ElementDeTest } from '../../../plugin-socle/tests/aides/domDeTest';

export interface PanneauMonte {
  panneau: PanneauDesConstats;
  racine: ElementDeTest;
  /** Les layers de chaque appel à `app.selectionner`, dans l'ordre. */
  selections: Array<readonly string[]>;
}

/** À appeler après `poserLeDom` : les modules de l'interface lisent `document` à l'appel. */
export function monterLePanneauDAlert(constats: readonly Constat[], surcharge: Record<string, unknown> = {}): PanneauMonte {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { monterLePanneau } = require('../../src/ui/analyse') as typeof import('../../src/ui/analyse');
  const { alertCorrections } = require('../../galerie/etats/corrections.cjs') as { alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };
  const selections: PanneauMonte['selections'] = [];
  const analyse = {
    identite: { sujet: 'Alert', generation: 1 }, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, ...surcharge,
  };
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, selectionner: (layers: readonly string[]) => selections.push(layers),
    appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { panneau, racine: comme(panneau.element), selections };
}
