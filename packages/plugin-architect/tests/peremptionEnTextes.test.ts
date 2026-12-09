/**
 * L'alerte d'une analyse périmée dit pourquoi : une autre sélection n'a rien changé dans le document, ses trois textes ne disent pas que
 * « le composant a changé ». Le changement du document et l'écriture gardent les textes d'origine. Le détail que le sandbox joint à
 * `perime` ne s'affiche pas, et le rapport d'analyse le porte sous `analyse.peremption`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { TEXTE_DE_L_ANALYSE_PERIMEE } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import type { CauseDePeremption, DetailDePeremption } from '../src/messages/analyse';
import { monterLePanneau } from '../src/ui/analyse';
import { contenuDuRapport } from '../src/ui/analyse/rapport';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { TEXTES_ANALYSE } from '../src/ui/textes/analyse';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const IDENTITE = { sujet: 'Alert', generation: 1 };
const T = TEXTES_ANALYSE.panneauDesConstats;

function monter() {
  const etat = { composant: { lecture: alertCorrections }, analyse: null, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = { etat, appliquer() {}, selectionner() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {} };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  const recevoir = (message: object): void => {
    recevoirUneAnalyse(etat as never, message as never);
    panneau.mettreAJour();
  };
  /** Le texte de l'alerte de péremption : celle qui porte le titre. */
  const alerte = (titre: string): ElementDeTest | undefined => comme(comme(panneau.element).children[0]).children.find((enfant) => enfant.textContent.includes(titre));
  return { etat, recevoir, alerte };
}

const complete = { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: constatsAlert, lecture: null, variants: alertCorrections.sujet.variants, sansTokens: false };

const TEXTES_D_UN_CHANGEMENT = { titre: TEXTE_DE_L_ANALYSE_PERIMEE, texte: 'Les constats datent d’avant le changement. Cliquez Actualiser pour relire.' };
const TEXTES_D_UNE_SELECTION = { titre: 'Un autre composant est sélectionné.', texte: 'Les constats sont ceux du composant analysé. Cliquez Analyser pour analyser la sélection.' };

test('les textes de la cause selection sont ceux du lot, mot pour mot', () => {
  assert.equal(T.selectionTitre, TEXTES_D_UNE_SELECTION.titre);
  assert.equal(T.selectionMeta, 'Les constats sont ceux du composant analysé.');
  assert.equal(T.selectionTexte, 'Cliquez Analyser pour analyser la sélection.');
  assert.equal(TEXTES_D_UN_CHANGEMENT.titre, 'Le composant a changé depuis l’analyse.', 'le texte du document ne change pas');
});

for (const [cause, attendu] of [['selection', TEXTES_D_UNE_SELECTION], ['document', TEXTES_D_UN_CHANGEMENT], ['ecriture', TEXTES_D_UN_CHANGEMENT]] as const) {
  test(`une analyse complète périmée par la cause ${cause} montre ses textes`, () => {
    const { recevoir, alerte } = monter();
    recevoir(complete);
    assert.equal(alerte(attendu.titre), undefined, 'aucune alerte avant la péremption');
    recevoir({ type: 'perime', analyse: IDENTITE, cause });
    const trouvee = alerte(attendu.titre);
    assert.ok(trouvee, `l’alerte « ${attendu.titre} »`);
    assert.ok(trouvee.textContent.includes(attendu.texte), trouvee.textContent);
    const autre = cause === 'selection' ? TEXTES_D_UN_CHANGEMENT : TEXTES_D_UNE_SELECTION;
    assert.equal(alerte(autre.titre), undefined, 'jamais le titre de l’autre cause');
  });

  test(`une analyse périmée pendant sa lecture par la cause ${cause} montre ses textes`, () => {
    const { recevoir, alerte } = monter();
    recevoir({ type: 'analyse-commencee', analyse: IDENTITE });
    recevoir({ type: 'perime', analyse: IDENTITE, cause });
    const trouvee = alerte(attendu.titre);
    assert.ok(trouvee, `l’alerte « ${attendu.titre} »`);
    assert.ok(trouvee.textContent.includes(cause === 'selection' ? T.selectionTexte : T.perimeTexte), trouvee.textContent);
  });
}

test('le détail de péremption se garde dans l’état sans s’afficher, et le rapport le porte sous analyse.peremption', () => {
  const detail: DetailDePeremption = { source: 'noeud', type: 'DELETE', id: '12:34', proprietes: ['fills'], portee: 'inconnue', raison: 'parent-de-suppression-inconnu' };
  const { etat, recevoir, alerte } = monter();
  recevoir(complete);
  const intact = contenuDuRapport({ id: 'x', nom: 'Alert' }, etat.analyse as never, '{}', new Date(0));
  assert.equal(JSON.parse(intact).analyse.peremption, undefined, 'une analyse à jour ne porte aucune péremption');
  recevoir({ type: 'perime', analyse: IDENTITE, cause: 'document', detail });
  assert.deepEqual((etat.analyse as unknown as { detailDePeremption: unknown }).detailDePeremption, detail);
  assert.equal(alerte('parent-de-suppression-inconnu'), undefined, 'le détail ne s’affiche pas');
  const rapport = JSON.parse(contenuDuRapport({ id: 'x', nom: 'Alert' }, etat.analyse as never, '{}', new Date(0)));
  assert.deepEqual(rapport.analyse.peremption, { cause: 'document', detail });
});

test('le rapport d’une analyse périmée sans détail porte la cause et un détail nul', () => {
  const { etat, recevoir } = monter();
  recevoir(complete);
  const cause: CauseDePeremption = 'selection';
  recevoir({ type: 'perime', analyse: IDENTITE, cause });
  const rapport = JSON.parse(contenuDuRapport({ id: 'x', nom: 'Alert' }, etat.analyse as never, '{}', new Date(0)));
  assert.deepEqual(rapport.analyse.peremption, { cause, detail: null });
});
