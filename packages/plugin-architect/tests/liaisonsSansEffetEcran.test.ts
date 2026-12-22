/**
 * C93 à l'écran : les corrections `delier` d'un composant font une seule carte « Retirer n liaisons qui ne dessinent rien », à une ligne,
 * cochée d'avance ; le designer peut la décocher, et une nouvelle pose de la même analyse ne la recoche pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { TEXTES_DES_CONSTATS } from '@ucm-kit/core/controles';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { monterLesCorrections } from '../src/ui/corrections';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import { etatInitial } from '../src/ui/etat';
import { elementsDuPanneau } from '../src/ui/panneau/elements';

const IDENTITE = { sujet: 'Pastille', generation: 1 };
const variants = [{ id: 'v1', nom: 'State=Focus' }, { id: 'v2', nom: 'State=Pressed' }];

function c93(variant: string, layer: string, champ: string, rayon: boolean): Constat {
  const id = `C93:${variant}:${layer}:${champ}`;
  const correction: Correction = {
    id, sorte: 'delier', cible: { layer, champ, variable: 'cle-radius' }, avant: rayon ? 'Radius/md' : 'Stroke/Ring',
    apres: { nom: '', ...(rayon ? { valeur: 0 } : {}) }, aRelire: { axes: {}, regle: 'La liaison se retire.', avant: rayon ? 'Radius/md' : 'Stroke/Ring' },
  };
  return { id, code: 'C93', type: 'corriger', famille: 'liaisons', variants: [variant], layers: [layer], faits: { calque: variant === 'v1' ? 'State=Focus' : 'State=Pressed', champ, variable: correction.avant ?? '', nature: rayon ? 'rayon' : 'epaisseur' }, correction };
}

const CONSTATS = [c93('v1', '1:1', 'topLeftRadius', true), c93('v1', '1:1', 'strokeWeight', false), c93('v2', '2:1', 'topLeftRadius', true)];
const contexte: ContexteDeCartes = { composant: 'Pastille', variants, layers: new Map(), library: null, constats: CONSTATS };

test('C67 : la carte reprend exposerIcone et arrive cochée sans recocher un choix retiré', () => {
  const constat: Constat = { id: 'C67:icon', code: 'C67', type: 'corriger', famille: 'regles', variants: ['v1'], layers: ['i1'], faits: { calque: 'icon', cause: 'exposition-manquante' },
    correction: { id: 'C67:icon', sorte: 'exposition-instance', cible: { layer: 'i1', layers: ['i1'] }, avant: 'icon', apres: { nom: 'icon' }, aRelire: { avant: 'icon', regle: '@icons modifiable' } } };
  const contexteIcone = { ...contexte, constats: [constat] };
  const cartes = cartesDeCorrections([constat], contexteIcone);
  assert.deepEqual(cartes[0].phrase, [TEXTES_DES_CONSTATS.informationsDuPanneau.exposerIcone('icon')]);
  assert.equal(cartes[0].section, 'regles');
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: [constat], lecture: null, variants, sansTokens: false });
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  const entree = { analyse: etat.analyse!, contexte: contexteIcone, cartes };
  corrections.poser(entree);
  corrections.commencer();
  const cases = () => comme(corrections.cartes(cartes)[0]).querySelectorAll('.carte-constat-case input').filter((caseACocher) => caseACocher.type === 'checkbox');
  assert.equal(cases()[0].checked, true);
  cases()[0].clic();
  corrections.poser(entree);
  assert.equal(cases()[0].checked, false);
});

test('les corrections delier font une carte à une ligne, quel que soit le champ ou le variant', () => {
  const cartes = cartesDeCorrections(CONSTATS, contexte);
  assert.equal(cartes.length, 1);
  assert.deepEqual(cartes[0].phrase, ['Retirer 3 liaisons qui ne dessinent rien']);
  assert.equal(cartes[0].uneLigne, true);
  assert.equal(cartes[0].lignes.length, 3);
  assert.deepEqual(cartesDeCorrections(CONSTATS.slice(0, 1), contexte)[0].phrase, ['Retirer 1 liaison qui ne dessine rien']);
});

test('la carte arrive cochée ; décochée, elle le reste à la pose suivante de la même analyse', () => {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: IDENTITE });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: IDENTITE, statut: 'complete', constats: CONSTATS, lecture: null, variants, sansTokens: false });
  const analyse = etat.analyse!;
  const cartes = elementsDuPanneau(analyse.constats, contexte).elements.flatMap((element) => element.corrections);
  const appliquees: string[][] = [];
  const corrections = monterLesCorrections({ appliquer: (ids) => appliquees.push([...ids]), selectionner() {}, ignorer() {}, ignorerLesConstats() {}, montrerLesRegles() {}, auChangement() {} });
  corrections.poser({ analyse, contexte, cartes });
  corrections.commencer();
  const cases = () => comme(corrections.cartes(cartes)[0]).querySelectorAll('.carte-constat-case input').filter((caseACocher) => caseACocher.type === 'checkbox');
  assert.equal(cases().length, 1);
  assert.equal(cases()[0].checked, true);
  cases()[0].clic();
  assert.equal(cases()[0].checked, false);
  corrections.poser({ analyse, contexte, cartes });
  assert.equal(cases()[0].checked, false);
});
