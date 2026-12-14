/**
 * En structure libre (déclaration absente ou libre), le mode Composant montre Analyser et le panneau des constats au lieu de l'alerte
 * « hors UCM » : la ligne des collections qui portent les tokens, un message d'absence sans Préparation quand il n'y a aucun token,
 * ni ligne de sceau, ni Ignorer, ni « Ne plus proposer ». Le mode Tokens garde l'alerte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { indexer } from '../src/indexation';
import { monterLePanneau } from '../src/ui/analyse';
import { creerApplication } from '../src/ui/application';
import { creerBarre } from '../src/ui/barre';
import { recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import { etatInitial, type Etat } from '../src/ui/etat';
import { TEXTES } from '../src/ui/textes';
import { TEXTES_PREPARATION } from '../src/ui/textes/preparation';
import { creerAlerteHorsUcm, estHorsUcm } from '../src/ui/vues/horsUcm';

const { alertCorrections, constatsAlert } = require('../galerie/etats/corrections.cjs') as {
  alertCorrections: { releve: Parameters<typeof indexer>[0]; sujet: { nom: string; variants: Array<{ id: string; nom: string }> } };
  constatsAlert: Constat[];
};

const IDENTITE = { sujet: 'alert-set', generation: 1 };
const parId = (id: string): Constat => constatsAlert.find((constat) => constat.id === id)!;
/** Deux corrections, une question à candidats : de quoi voir chaque menu « ⋯ » du panneau. */
const CONSTATS = [parId('C16:8'), parId('C16:9'), parId('C16:12')];

function monterLePanneauLibre(surcharge: Partial<AnalyseRecue> = {}, architecture: Etat['architecture'] = 'libre') {
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats: CONSTATS, tous: CONSTATS, ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, architecture: 'libre', ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections, index: indexer(alertCorrections.releve) }, analyse, architecture, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } } as unknown as Etat;
  const ouvertures = { configuration: 0, collections: 0 };
  const app = { etat, selectionner() {}, appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() { ouvertures.configuration += 1; }, ouvrirLesCollectionsDesTokens() { ouvertures.collections += 1; }, rendre() {}, annulerLaReponse() {}, servirDeModele() {} };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { etat, racine: comme(panneau.element), ouvertures };
}

const actions = (racine: ElementDeTest): string[] => racine.querySelectorAll('.carte-constat-actions button').map((bouton) => bouton.textContent);

function monterLaBarre(architecture: Etat['architecture'], disposition: 'large' | 'etroite') {
  const etat = etatInitial();
  etat.disposition = disposition;
  etat.architecture = architecture;
  const app = creerApplication(etat, () => ({ rendre() {}, ouvrirLaConfiguration() {}, fermerLaConfiguration() {}, configurationOuverte: () => false }) as never);
  const barre = creerBarre(app);
  barre.mettreAJour?.();
  return comme(comme(barre.element).querySelector('.btn-compact'));
}

test('en mode Composant, Analyser reste visible hors UCM ; en mode Tokens, la barre ne le montre pas', () => {
  for (const architecture of ['absente', 'libre'] as const) {
    assert.equal(monterLaBarre(architecture, 'etroite').hidden, false, architecture);
    assert.equal(monterLaBarre(architecture, 'large').hidden, true, architecture);
  }
});

test('le mode Tokens garde la définition de « hors UCM »', () => {
  assert.deepEqual(['absente', 'libre', 'ucm', 'illisible', 'future', null].map(estHorsUcm), [true, true, false, false, false, false]);
  const alerte = comme(creerAlerteHorsUcm({ ouvrirLaConfiguration() {} } as never));
  assert.ok(alerte.textContent.includes(TEXTES.horsUcm.titre));
  assert.ok(alerte.textContent.includes(TEXTES.horsUcm.declarer));
});

test('le panneau montre l’analyse hors UCM au lieu de l’alerte', () => {
  for (const architecture of ['absente', 'libre'] as const) {
    const { racine } = monterLePanneauLibre({}, architecture);
    assert.ok(racine.querySelectorAll('.carte-constat').length >= 2, `${architecture} ${racine.querySelectorAll('.carte-constat').length} ${racine.textContent.slice(0, 200)}`);
    assert.ok(!racine.textContent.includes('n’est pas déclaré UCM'), architecture);
    assert.ok(actions(racine).some((libelle) => libelle.startsWith('Appliquer')));
    assert.ok(actions(racine).includes('Lier'));
  }
});

test('la ligne des collections nomme le composant et suit l’ordre du message', () => {
  const un = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs'] }).racine.textContent;
  assert.ok(un.includes('Tokens de Alert lus dans Couleurs.'), un.slice(0, 300));
  const deux = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs', 'Mesures'] }).racine.textContent;
  assert.ok(deux.includes('Tokens de Alert lus dans Couleurs, Mesures.'));
  const trois = monterLePanneauLibre({ collectionsDesTokens: ['A', 'B', 'C'] }).racine.textContent;
  assert.ok(trois.includes('lus dans A, B, C.'));
  assert.ok(!monterLePanneauLibre({}).racine.textContent.includes('Tokens de Alert lus'), 'sans collections, aucune ligne');
});

test('la ligne des collections porte « Changer » dans la même alerte, et son clic ouvre le choix des collections dans la Configuration', () => {
  const { racine, ouvertures } = monterLePanneauLibre({ collectionsDesTokens: ['Couleurs'] });
  const alertes = racine.querySelectorAll('.alerte').filter((alerte) => alerte.textContent.includes('Tokens de Alert lus dans Couleurs.'));
  assert.equal(alertes.length, 1);
  const liens = alertes[0].querySelectorAll('button');
  assert.deepEqual(liens.map((lien) => lien.textContent), ['Changer']);
  liens[0].clic();
  assert.deepEqual(ouvertures, { configuration: 0, collections: 1 });
  assert.equal(monterLePanneauLibre({}).racine.querySelectorAll('button').some((lien) => lien.textContent === 'Changer'), false, 'sans ligne, pas de lien');
});

test('sans token, le message d’absence remplace tous les constats et la Préparation', () => {
  const { racine } = monterLePanneauLibre({ sansTokens: true });
  const texte = racine.textContent;
  assert.ok(texte.includes('Aucun token de Alert trouvé'));
  assert.equal(racine.querySelectorAll('.carte-constat').length, 0);
  assert.ok(!texte.includes(TEXTES_PREPARATION.preparationAlerteTexte('Alert')), 'la carte « sans token » de la Préparation n’y est plus');
  assert.equal(actions(racine).length, 0, 'aucun bouton');
});

test('sans token, l’alerte porte « Changer », qui ouvre le choix des collections', () => {
  const { racine, ouvertures } = monterLePanneauLibre({ sansTokens: true });
  const alertes = racine.querySelectorAll('.alerte').filter((alerte) => alerte.textContent.includes('Aucun token de Alert trouvé'));
  assert.equal(alertes.length, 1);
  const liens = alertes[0].querySelectorAll('button');
  assert.deepEqual(liens.map((lien) => [lien.textContent, lien.getAttribute('data-action')]), [['Changer', 'changer-les-collections']]);
  liens[0].clic();
  assert.deepEqual(ouvertures, { configuration: 0, collections: 1 });
  const { ETATS } = require('../galerie/etats/analyse.cjs') as { ETATS: Array<{ id: string; regarder: string }> };
  assert.ok(ETATS.find(({ id }) => id === 't-libre-sans-token')!.regarder.includes('Changer'));
});

test('sans token en structure UCM, la carte de Préparation reste', () => {
  const { racine } = monterLePanneauLibre({ sansTokens: true, constats: [], tous: [], architecture: 'ucm' }, 'ucm');
  assert.ok(racine.textContent.includes(TEXTES_PREPARATION.preparationAlerteTexte('Alert')));
});

test('hors UCM, aucune carte ne propose Ignorer ni Ne plus proposer ; en structure UCM, elles les proposent', () => {
  const libre = actions(monterLePanneauLibre().racine);
  assert.ok(libre.length > 0);
  assert.deepEqual(libre.filter((libelle) => /Ignorer|Ne plus proposer/.test(libelle)), []);
  const ucm = actions(monterLePanneauLibre({ architecture: 'ucm' }, 'ucm').racine);
  assert.ok(ucm.some((libelle) => /Ne plus proposer/.test(libelle)), ucm.join('|'));
  assert.ok(ucm.some((libelle) => /Ignorer/.test(libelle)), ucm.join('|'));
});

test('hors UCM, ni ligne de sceau ni section Ignorés', () => {
  const sceau = { type: 'sceau', analyse: IDENTITE, etat: 'pose' } as never;
  const ignore = parId('C16:0');
  const { racine } = monterLePanneauLibre({ sceau, ignores: [ignore.id], tous: [...CONSTATS, ignore] });
  assert.ok(!racine.textContent.includes(TEXTES.panneauDesConstats.sceau.valide));
  assert.ok(!racine.textContent.includes(TEXTES.aFaireDuComposant.ignores));
  const ucm = monterLePanneauLibre({ architecture: 'ucm', sceau, collectionsDesTokens: ['Couleurs'] }, 'ucm').racine.textContent;
  assert.ok(ucm.includes(TEXTES.panneauDesConstats.sceau.valide));
  assert.ok(!ucm.includes('Tokens de Alert lus'));
});

test('l’analyse retient l’architecture et les collections du message', () => {
  const etat = { analyse: null, composant: { selection: null } } as unknown as Etat;
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [], lecture: null, variants: [], sansTokens: false, architecture: 'libre', collectionsDesTokens: ['Couleurs'] });
  assert.equal(etat.analyse?.architecture, 'libre');
  assert.deepEqual(etat.analyse?.collectionsDesTokens, ['Couleurs']);
});

test('les états de la galerie rendent la ligne des collections, trois corrections et une question, sans Ignorer', () => {
  const { ETATS } = require('../galerie/etats/analyse.cjs') as { ETATS: Array<{ id: string; atteinte: Array<{ message?: { type: string; constats?: Constat[]; collectionsDesTokens?: string[]; sansTokens?: boolean } }> }> };
  const message = (id: string) => ETATS.find((etat) => etat.id === id)!.atteinte.map((etape) => etape.message).find((m) => m?.type === 'analyse')!;
  const avec = message('t-libre');
  const { racine } = monterLePanneauLibre({ constats: avec.constats, tous: avec.constats, collectionsDesTokens: avec.collectionsDesTokens });
  assert.ok(racine.textContent.includes('lus dans Couleurs, Mesures.'));
  assert.ok(racine.querySelectorAll('button').some((lien) => lien.textContent === 'Changer' && lien.getAttribute('data-action') === 'changer-les-collections'), 't-libre montre le lien Changer');
  assert.equal(avec.constats!.filter(({ correction }) => correction !== undefined).length, 3);
  assert.equal(racine.querySelectorAll('.carte-constat').length, 3);
  assert.equal(actions(racine).filter((libelle) => libelle.startsWith('Appliquer')).length, 2);
  assert.equal(actions(racine).filter((libelle) => libelle === 'Lier').length, 1);
  assert.deepEqual(actions(racine).filter((libelle) => /Ignorer|Ne plus proposer/.test(libelle)), []);
  const sans = message('t-libre-sans-token');
  assert.ok(monterLePanneauLibre({ constats: [], tous: [], sansTokens: sans.sansTokens }).racine.textContent.includes('Aucun token de Alert trouvé'));
});
