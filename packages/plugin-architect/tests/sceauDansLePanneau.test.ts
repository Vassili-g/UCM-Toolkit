/**
 * P34, lot 3.3 : le panneau des constats montre l'état du sceau de validation sous le résumé. Chaque état du message `sceau` donne sa
 * ligne et son ton ; sans message, une analyse d'une autre identité ou périmée, aucune ligne.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { monterLePanneau } from '../src/ui/analyse';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import type { MessageDuSceau } from '../src/messages/sceau';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const IDENTITE = { sujet: 'Alert', generation: 1 };
const VARIANTS = alertCorrections.sujet.variants;

function monter(constats: readonly Constat[]) {
  const etat = { composant: { lecture: alertCorrections }, analyse: null, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, appliquer() {}, selectionner() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  const recevoir = (message: object): void => {
    recevoirUneAnalyse(etat as never, message as never);
    panneau.mettreAJour();
  };
  recevoir({ type: 'analyse', analyse: IDENTITE, statut: 'complete', constats, lecture: null, variants: VARIANTS, sansTokens: false });
  /** Les enfants du panneau, dans l'ordre : le résumé d'abord. */
  const enfants = (): ElementDeTest[] => comme(comme(panneau.element).children[0]).children;
  const lignes = (): ElementDeTest[] => enfants().filter((enfant) => enfant.classes.has('alerte') && /pour l’export/.test(enfant.textContent));
  /** Le nombre de la puce « Tout » : les points du panneau, 0 sans puce. */
  const points = (): number => Number(comme(panneau.element).querySelectorAll('.puce-element').find((puce) => puce.dataset.element === 'tout')?.querySelector('.nombre')?.textContent ?? 0);
  return { recevoir, enfants, lignes, points };
}

const sceau = (reste: object): object => ({ type: 'sceau', analyse: IDENTITE, ...reste });
const tenu = (ligne: ElementDeTest): boolean => ligne.classes.has('ton-tenu');
const verifier = (ligne: ElementDeTest): boolean => ligne.classes.has('ton-verifier');

/** `Omit` ne se distribue pas sur une union : chaque forme du message garde ses champs. */
type SansEnTete<M> = M extends unknown ? Omit<M, 'type' | 'analyse'> : never;
type EtatDuSceau = SansEnTete<MessageDuSceau>;

/** Le texte d'une ligne : fixe, ou fonction du nombre de points du panneau pour `constats-ouverts` (le nombre du message ne s'affiche qu'à défaut de point). */
const CAS: ReadonlyArray<readonly [string, EtatDuSceau, 'tenu' | 'verifier', string | ((points: number) => string)]> = [
  ['pose', { etat: 'pose', date: '2026-12-08T09:00:00.000Z' }, 'tenu', 'Validé pour l’export.'],
  ['deja-valide', { etat: 'deja-valide', date: '2026-12-08T09:00:00.000Z' }, 'tenu', 'Validé pour l’export.'],
  ['un point', { etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 }, 'verifier', (points: number) => `Pas encore validé pour l’export. ${points === 1 ? '1 point reste ouvert. Corrigez-le ou ignorez-le.' : `${points} points restent ouverts. Corrigez-les ou ignorez-les.`}`],
  ['trois points', { etat: 'non-pose', raison: 'constats-ouverts', ouverts: 3 }, 'verifier', (points: number) => `Pas encore validé pour l’export. ${points === 1 ? '1 point reste ouvert. Corrigez-le ou ignorez-le.' : `${points} points restent ouverts. Corrigez-les ou ignorez-les.`}`],
  ['analyse partielle', { etat: 'non-pose', raison: 'analyse-partielle' }, 'verifier', 'Pas validé pour l’export. L’analyse n’a pas tout lu. Relancez l’analyse.'],
  ['lecture échouée', { etat: 'non-pose', raison: 'lecture-echouee' }, 'verifier', 'Pas validé pour l’export. Architect n’a pas pu décrire ce composant. Relancez l’analyse. S’il reste, signalez-le par Rapport.'],
  ['écriture refusée', { etat: 'non-pose', raison: 'ecriture-refusee' }, 'verifier', 'Pas validé pour l’export. Figma n’a pas laissé enregistrer la validation. Vérifiez que vous pouvez modifier ce fichier, puis relancez l’analyse.'],
];

for (const [nom, constats] of [['avec des constats', constatsAlert], ['sans constat', []]] as const) {
  test(`chaque état du sceau donne sa ligne et son ton, juste après le résumé (${nom})`, () => {
    const banc = monter(constats);
    assert.equal(banc.lignes().length, 0, 'sans message sceau, aucune ligne');
    for (const [cas, message, ton, texte] of CAS) {
      banc.recevoir(sceau(message));
      const lignes = banc.lignes();
      assert.equal(lignes.length, 1, cas);
      const attendu = typeof texte === 'function' ? texte(banc.points() > 0 ? banc.points() : (message as { ouverts: number }).ouverts) : texte;
      assert.equal(lignes[0].textContent, attendu, cas);
      assert.equal(ton === 'tenu' ? tenu(lignes[0]) : verifier(lignes[0]), true, `${cas} : ton ${ton}`);
      assert.equal(banc.enfants()[0].classes.has('arch-resume'), true);
      assert.equal(banc.enfants()[1], lignes[0], `${cas} : la ligne suit le résumé`);
    }
  });
}

test('un message d’une autre identité est ignoré, une nouvelle analyse retire la ligne', () => {
  const banc = monter(constatsAlert);
  banc.recevoir(sceau({ etat: 'non-pose', raison: 'lecture-echouee' }));
  banc.recevoir({ type: 'sceau', analyse: { sujet: 'Autre', generation: 1 }, etat: 'pose', date: 'x' });
  banc.recevoir({ type: 'sceau', analyse: { sujet: 'Alert', generation: 9 }, etat: 'pose', date: 'x' });
  assert.deepEqual(banc.lignes().map((ligne) => verifier(ligne)), [true]);
  assert.match(banc.lignes()[0].textContent, /Architect n’a pas pu décrire/);

  banc.recevoir({ type: 'analyse-commencee', analyse: { ...IDENTITE, generation: 2 } });
  banc.recevoir({ type: 'analyse', analyse: { ...IDENTITE, generation: 2 }, statut: 'complete', constats: constatsAlert, lecture: null, variants: VARIANTS, sansTokens: false });
  assert.equal(banc.lignes().length, 0);
});

test('une analyse périmée ne montre plus la ligne du sceau', () => {
  const banc = monter(constatsAlert);
  banc.recevoir(sceau({ etat: 'pose', date: 'x' }));
  assert.equal(banc.lignes().length, 1);
  banc.recevoir({ type: 'perime', analyse: IDENTITE, cause: 'document' });
  assert.equal(banc.lignes().length, 0);
});
