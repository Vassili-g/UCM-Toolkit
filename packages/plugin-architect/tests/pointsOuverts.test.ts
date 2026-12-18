/**
 * Un seul nombre pour le designer : celui des cartes (« points ») que le panneau montre. La pastille de la barre, la ligne du sceau, la
 * puce « Tout », les sections et la marque du sceau dans Figma le lisent au même endroit (`nombreDePoints`) ; une carte regroupe plusieurs
 * constats, et le nombre de constats ne s'affiche plus.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { monterLePanneau } from '../src/ui/analyse';
import { creerBarre } from '../src/ui/barre';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { elementsDuPanneau, estUneInformation, nombreDePoints } from '../src/ui/panneau/elements';
import { marqueDuMessage, pointsDuSceau } from '../src/sandbox/sceau';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const IDENTITE = { sujet: 'Alert', generation: 1 };
const VARIANTS = alertCorrections.sujet.variants;

/** Le C24 d'une icône dans un variant : les C24 d'une même icône forment une seule carte (D6). */
function c24(icone: string, variant: { id: string }, rang: number): Constat {
  const id = `C24:${icone}:${rang}`;
  return {
    id, code: 'C24', type: 'corriger', famille: 'liaisons', variants: [variant.id], layers: ['sizeWrapper'],
    faits: { token: `Alert/Color/${rang}/foreground`, role: 'foreground', attendu: 'background', champ: 'fills', surcharge: `I${icone};3:429`, calque: 'Vector', chemin: `${icone} › Vector`, indice: 0 },
    question: { id, candidats: [] },
  };
}
const troisSurUneCarte = VARIANTS.slice(0, 3).map((variant, rang) => c24('arrow-left', variant, rang + 1));
const contexte = { composant: 'Alert', variants: VARIANTS, layers: new Map<string, string>(), constats: troisSurUneCarte };

test('trois constats d’une même carte font un seul point', () => {
  assert.equal(nombreDePoints(elementsDuPanneau(troisSurUneCarte, contexte)), 1);
  const autreIcone = c24('arrow-right', VARIANTS[0], 4);
  assert.equal(nombreDePoints(elementsDuPanneau([...troisSurUneCarte, autreIcone], { ...contexte, constats: [...troisSurUneCarte, autreIcone] })), 2);
});

function monter(constats: readonly Constat[]) {
  const etat = etatInitial();
  etat.disposition = 'etroite';
  etat.composant.lecture = alertCorrections as never;
  etat.composant.selection = { id: 'l:1', nom: 'Alert' } as never;
  const app = {
    etat, configurationOuverte: () => false, appliquer() {}, selectionner() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, garder() {}, nePlusIgnorer() {},
    ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  const barre = creerBarre(app as never);
  const recevoir = (message: object): void => {
    recevoirUneAnalyse(etat, message as never);
    barre.mettreAJour?.();
    panneau.mettreAJour();
  };
  recevoir({ type: 'analyse', analyse: IDENTITE, statut: 'complete', constats, lecture: null, variants: VARIANTS, sansTokens: false });
  const racine = comme(panneau.element);
  const lignesDuSceau = (): ElementDeTest[] => racine.querySelectorAll('.alerte').filter((ligne) => /pour l’export/.test(ligne.textContent));
  const pastille = (): string | null => comme(barre.element).querySelector('.pastille-compte')?.textContent ?? null;
  const tout = (): string => comme(comme(racine.querySelectorAll('.puce-element').find((puce) => puce.dataset.element === 'tout')).querySelector('.nombre')).textContent;
  const sections = (): number => racine.querySelectorAll('.section-element').reduce((somme, section) => somme + Number(section.querySelector('.bande-element .nombre')?.textContent ?? 0), 0);
  return { recevoir, lignesDuSceau, pastille, tout, sections };
}

test('la pastille, la ligne du sceau, « Tout » et les sections disent le même nombre : celui des cartes', () => {
  const retenus = constatsAlert.filter((constat) => !estUneInformation(constat));
  const banc = monter(constatsAlert);
  const points = Number(banc.tout());
  assert.ok(points > 0 && points < retenus.length, `les cartes (${points}) regroupent des constats (${retenus.length})`);
  // Le message du sandbox peut compter autrement : le panneau ne le relit pas.
  banc.recevoir({ type: 'sceau', analyse: IDENTITE, etat: 'non-pose', raison: 'constats-ouverts', ouverts: retenus.length });
  assert.equal(banc.pastille(), String(points));
  assert.equal(banc.tout(), String(points));
  assert.equal(banc.sections(), points);
  assert.equal(banc.lignesDuSceau()[0].textContent, `Pas encore validé pour l’export. ${points} points restent ouverts. Corrigez-les ou ignorez-les.`);
});

test('trois constats sur une carte donnent « 1 point reste ouvert » et une pastille à 1', () => {
  const banc = monter(troisSurUneCarte);
  banc.recevoir({ type: 'sceau', analyse: IDENTITE, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 3 });
  assert.equal(banc.tout(), '1');
  assert.equal(banc.pastille(), '1');
  assert.equal(banc.lignesDuSceau()[0].textContent, 'Pas encore validé pour l’export. 1 point reste ouvert. Corrigez-le ou ignorez-le.');
});

test('la marque du sceau dans Figma dit des points, au pluriel et au singulier', () => {
  const analyse = IDENTITE;
  const pluriel = marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 15 });
  assert.equal(pluriel.detail, '15 points ouverts');
  assert.equal(pluriel.relance, 'Pas encore validé pour l’export. 15 points ouverts.');
  const singulier = marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 });
  assert.equal(singulier.detail, '1 point ouvert');
  assert.equal(singulier.relance, 'Pas encore validé pour l’export. 1 point ouvert.');
});

test('le sandbox compte les cartes des constats qui retiennent le sceau, pas leurs constats', () => {
  assert.equal(pointsDuSceau(troisSurUneCarte, null), 1);
  assert.equal(pointsDuSceau([], null), 0);
  const information: Constat = { ...troisSurUneCarte[0], id: 'C67:i', code: 'C67', type: 'info', question: undefined };
  assert.equal(pointsDuSceau([...troisSurUneCarte, information], null), 1, 'une information n’est pas un point');
});
