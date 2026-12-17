/**
 * Un point que le moteur écrit pour tous les variants (`pousserPourLesVariants`) vise des racines de variant, que `constatsDuMoteur` range
 * dans `variants`. Sa carte doit proposer Sélectionner, et le clic envoie ces racines au sandbox.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import {
  declarerLesRacinesDeVariants, localisationsDe, partiesDe, pousserPourLesVariants,
} from 'ucm-plugin-socle/src/composant/contract/localisation';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { monterLePanneau } from '../src/ui/analyse';
import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { carteDAFaire, layersASelectionner } from '../src/ui/ignores/modele';

const { alertCorrections } = require('../galerie/etats/corrections.cjs') as { alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const RACINES = [{ id: '1:10', name: 'Size=Large, AvecPuce=false' }, { id: '1:11', name: 'Size=Small, AvecPuce=false' }];

/** Le constat que le moteur rend pour « width : aucune variable associée sur des variants sans auto layout », vu par les deux racines. */
function constatDeRacines(): Constat {
  const canal: string[] = [];
  declarerLesRacinesDeVariants(canal, RACINES);
  for (const racine of RACINES) {
    pousserPourLesVariants(canal, racine, {
      famille: 'variables',
      titre: 'width : aucune variable associée sur des variants sans auto layout.',
      impact: 'Le contrat ne transmettra pas la largeur des variants concernés.',
      action: 'Reliez width à une variable dans chaque variant concerné, puis réexportez.',
    });
  }
  const moteur = { warnings: [...new Set(canal)], parties: partiesDe(canal), localisations: localisationsDe(canal) };
  const [constat] = constatsDuMoteur(moteur, new Set(RACINES.map(({ id }) => id)));
  return constat;
}

test('un point du moteur écrit pour les variants range ses racines dans variants, et Sélectionner les vise', () => {
  const constat = constatDeRacines();
  assert.deepEqual([constat.variants, constat.layers], [['1:10', '1:11'], []]);
  assert.deepEqual(layersASelectionner(constat), ['1:10', '1:11']);
  const contexte = { composant: 'Cellule', variants: RACINES.map(({ id, name }) => ({ id, nom: name })), layers: new Map(RACINES.map(({ id, name }) => [id, name])) };
  assert.deepEqual(carteDAFaire(constat, contexte).aSelectionner, ['1:10', '1:11']);
});

test('un point du moteur sur une racine et un layer sélectionne les deux, sans doublon', () => {
  const constat = { ...constatDeRacines(), layers: ['1:10', 'l1'] };
  assert.deepEqual(layersASelectionner(constat), ['1:10', '1:11', 'l1']);
});

test('un constat du kit garde ses layers : ses variants ne sont pas des cibles', () => {
  const constat: Constat = { id: 'C80:x', code: 'C80', type: 'corriger', famille: 'tailles', variants: ['v1', 'v2'], layers: ['l1'], faits: {} };
  assert.deepEqual(layersASelectionner(constat), ['l1']);
});

test('le clic sur Sélectionner envoie les racines de variant au sandbox', () => {
  const constat = constatDeRacines();
  const selections: Array<readonly string[]> = [];
  const analyse = {
    identite: { sujet: 'Alert', generation: 1 }, statut: 'complete', constats: [constat], tous: [constat], ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, selectionner: (layers: readonly string[]) => selections.push(layers),
    appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  const racine = comme(panneau.element);
  const carte: ElementDeTest = comme(racine.querySelector('.carte-constat'));
  const bouton = comme(carte.querySelector('.bouton-selectionner') ?? carte.querySelector('.carte-constat-actions button'));
  assert.equal(bouton.textContent, 'Sélectionner');
  bouton.clic();
  assert.deepEqual(selections, [['1:10', '1:11']]);
});
