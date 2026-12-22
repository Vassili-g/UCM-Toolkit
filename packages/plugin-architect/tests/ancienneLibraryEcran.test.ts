/**
 * C86 à l'écran : la section « Variables d'une ancienne library », la carte qui relie les layers à la library active (une seule ligne,
 * arrivée décochée, dont la case coche toutes les corrections) et la carte sans correction (une carte par ancienne variable).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { analyseApplicable, recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { monterLesCorrections } from '../src/ui/corrections';
import type { ContexteDeCartes } from '../src/ui/corrections/modele';
import { etatInitial } from '../src/ui/etat';
import { ELEMENTS_DU_PANNEAU, elementDuConstat, elementsDuPanneau } from '../src/ui/panneau/elements';
import { TEXTES } from '../src/ui/textes';

const { analyseAncienneLibrary, analyseAncienneLibrarySansCorrection, alertCorrections } = require('../galerie/etats/corrections.cjs') as {
  analyseAncienneLibrary: { constats: Constat[] };
  analyseAncienneLibrarySansCorrection: { constats: Constat[] };
  alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } };
};

const IDENTITE = { sujet: 'Alert', generation: 1 };
const variants = alertCorrections.sujet.variants;

function contexteDe(constats: readonly Constat[]): ContexteDeCartes {
  return { composant: alertCorrections.sujet.nom, variants, layers: new Map(), library: null, constats };
}

test('un C86 se range dans sa section, qui n’est jamais une section tenue', () => {
  const [constat] = analyseAncienneLibrary.constats;
  assert.equal(elementDuConstat(constat), 'libraries');
  assert.equal(TEXTES.elementsDuPanneau.libelles.libraries, 'Variables d’une ancienne library');
  const avec = elementsDuPanneau(analyseAncienneLibrary.constats, contexteDe(analyseAncienneLibrary.constats));
  assert.deepEqual(avec.elements.map((element) => [element.id, element.points]), [['libraries', 1]]);
  const sans = elementsDuPanneau([], contexteDe([]));
  assert.equal(sans.tenus.includes('libraries'), false);
  assert.deepEqual([...sans.tenus, 'libraries'].sort(), [...ELEMENTS_DU_PANNEAU].sort());
});

test('les corrections d’une même ancienne variable font une carte « Relier n layers », décochée, à une ligne', () => {
  const { constats } = analyseAncienneLibrary;
  const [element] = elementsDuPanneau(constats, contexteDe(constats)).elements;
  assert.equal(element.corrections.length, 1);
  const [carte] = element.corrections;
  assert.deepEqual(carte.phrase, ['Relier 2 layers à Library Neuve']);
  assert.equal(carte.lignes.length, 2);
  assert.equal(carte.uneLigne, true);
  assert.equal(carte.lignes[0].avant, 'Colors/Info/Standard/Background');
  assert.equal(carte.lignes[0].apres, 'color/info/standard/background');
  assert.deepEqual(element.aFaire, []);
  assert.deepEqual(element.questions, []);
});

test('la carte montre une ligne ; sa case arrive décochée et coche les deux corrections', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: analyseAncienneLibrary.constats, lecture: null, variants, sansTokens: false });
  const analyse = etat.analyse!;
  assert.equal(analyseApplicable(analyse), true);
  const contexte = contexteDe(analyse.constats);
  const cartes = elementsDuPanneau(analyse.constats, contexte).elements.flatMap((element) => element.corrections);
  const aVenir: number[] = [];
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement: () => aVenir.push(corrections.liaisonsAVenir().length) });
  corrections.poser({ analyse, contexte, cartes });
  corrections.commencer();
  const [rendue] = corrections.cartes(cartes).map(comme);
  const cases = rendue.querySelectorAll('.carte-constat-case input').filter((caseACocher) => caseACocher.type === 'checkbox');
  assert.equal(cases.length, 1, 'une seule ligne de diff');
  assert.equal(cases[0].checked, false);
  assert.deepEqual(corrections.liaisonsAVenir(), []);
  cases[0].clic();
  assert.deepEqual(corrections.liaisonsAVenir().map(({ avant, apres }) => [avant, apres]), [
    ['alert/Colors/Info/Standard/Background', 'alert/color/info/standard/background'],
    ['alert/Colors/Info/Standard/Background', 'alert/color/info/standard/background'],
  ]);
  cases[0].clic();
  assert.deepEqual(corrections.liaisonsAVenir(), []);
});

test('sans correction, le constat devient une carte par ancienne variable, avec la phrase validée', () => {
  const { constats } = analyseAncienneLibrarySansCorrection;
  const [element] = elementsDuPanneau(constats, contexteDe(constats)).elements;
  assert.equal(element.id, 'libraries');
  assert.deepEqual(element.corrections, []);
  assert.equal(element.aFaire.length, 1, 'les deux variants du même layer font une carte');
  assert.equal(element.aFaire[0].groupe.length, 2);
  assert.equal(
    element.aFaire[0].phrase,
    '`Colors/Info/Standard/Icon` vient d’une library qui n’est plus activée. Aucune variable de Library Neuve ne porte ce nom. Reliez ce layer à la bonne variable dans Figma.',
  );
});

test('sans nom de library active, la carte dit qu’aucune library activée ne porte ce nom', () => {
  const [constat] = analyseAncienneLibrarySansCorrection.constats;
  const { library: _library, ...faits } = constat.faits;
  const sansNom = { ...constat, faits };
  const [element] = elementsDuPanneau([sansNom], contexteDe([sansNom])).elements;
  assert.equal(element.aFaire[0].phrase, '`Colors/Info/Standard/Icon` vient d’une library qui n’est plus activée. Aucune library activée ne porte une variable de ce nom. Reliez ce layer à la bonne variable dans Figma.');
});
