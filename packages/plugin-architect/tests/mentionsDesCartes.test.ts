/**
 * P42, lot 3 : les cartes de corrections et de constats citent variantes, layers et modes par les mentions du kit, jamais par une chaîne
 * `Prop=Valeur`, « N variants » ou un layer entre guillemets. Composant inventé : Pastille (quatre propriétés de variant), sa pièce
 * `.enveloppePastille`, la dépendance `Pictogramme` et son tracé `Trait`. Les quatre cartes de la maquette v3 : C92 (carte de Corrections),
 * C80, C49 et C42 (cartes À faire).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import type { Mention } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme, type ElementDeTest, type NoeudDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { avecLesMentionsDeLayers, lireLaMentionDuLayer } from '../src/mentionsDesConstats';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { monterLesCorrections } from '../src/ui/corrections';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import { etatInitial } from '../src/ui/etat';
import { monterAFaire } from '../src/ui/ignores';
import { cartesDAFaire, carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { elementsDuPanneau } from '../src/ui/panneau/elements';

import { C42, C42_ETIQUETTE, C49, C49_TOUT, C80, C92, C92_ABREGE, C92_DEUX_PORTEURS, NEUTRES, constatsDePastille, jeu, nomDe, variants, variantsDEtiquette } from './fixturesDePastille';

const constat = (id: string, code: string, famille: Constat['famille'], ids: readonly string[], layers: string[], faits: Constat['faits'], reste: Partial<Constat> = {}): Constat =>
  ({ id, code, type: 'corriger', famille, variants: [...ids], layers, faits, ...reste }) as Constat;

const tous = constatsDePastille([C92, C80, C49, C42]);
const [c92, c80, c49, c42] = tous;

const contexteAFaire: ContexteDAFaire = { composant: 'Pastille', variants, layers: new Map([['libelle', 'Libelle'], ['contour', 'Contour']]) };
const contexteDeCartes: ContexteDeCartes = { composant: 'Pastille', variants, layers: new Map(), library: null, constats: tous };

const segments = (mention: Mention | null): string[] => (mention?.segments ?? []).map(({ texte }) => texte);
/** Le texte d'un élément sans ce que ses mentions écrivent : ce qui reste est la phrase du texte. */
function texteSansMentions(noeud: NoeudDeTest): string {
  const element = noeud as unknown as ElementDeTest;
  if (element.classes?.has('mention')) return '';
  return noeud.childNodes.length === 0 ? noeud.textContent : noeud.childNodes.map(texteSansMentions).join('');
}
const mentionsDe = (element: ElementDeTest): ElementDeTest[] => element.querySelectorAll('.mention');
const texteDe = (element: ElementDeTest): string => element.textContent;

function analyseRecue(constats: readonly Constat[]): AnalyseRecue {
  return {
    identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants,
    lecture: null, causes: [], sansTokens: false, progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null,
    liaisonsDemandees: false, recueA: 0,
  };
}

function carteAFaire(c: Constat): ElementDeTest {
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyseRecue([c]), contexte: contexteAFaire });
  return comme(aFaire.cartes(cartesDAFaire([c], contexteAFaire))[0]);
}

function carteDeCorrections(c: Constat): ElementDeTest {
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: { sujet: 'Pastille', generation: 1 } });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: { sujet: 'Pastille', generation: 1 }, statut: 'complete', constats: [c], lecture: null, variants, sansTokens: false });
  const analyse = etat.analyse!;
  const cartes = elementsDuPanneau(analyse.constats, contexteDeCartes).elements.flatMap((element) => element.corrections);
  assert.equal(cartes.length, 1, 'une seule carte de corrections');
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, auChangement() {}, redessiner() {} });
  corrections.poser({ analyse, contexte: contexteDeCartes, cartes });
  corrections.commencer();
  return comme(corrections.cartes(cartes)[0]);
}

const sansPropValeur = (texte: string): void => {
  assert.equal(/[A-Z][A-Za-z]*=\S/.test(texte), false, `aucune chaîne Prop=Valeur hors des mentions : ${texte}`);
  assert.equal(/\b\d+ variantes?\b/.test(texte), false, `aucune chaîne N variantes hors des mentions : ${texte}`);
};

test('le sandbox range la mention du layer dans le constat : porteurs de la pièce et de la dépendance, aucun pour un layer du composant', () => {
  assert.deepEqual(segments(lireLaMentionDuLayer(c92.faits)), ['Pictogramme', 'Trait']);
  assert.deepEqual(segments(lireLaMentionDuLayer(c80.faits)), ['.enveloppePastille', 'Contour']);
  assert.deepEqual(segments(lireLaMentionDuLayer(c49.faits)), ['Libelle']);
  assert.equal(lireLaMentionDuLayer(c42.faits), null, 'C42 n’est pas un code qui cite un layer');
  assert.equal(lireLaMentionDuLayer(C80.faits), null, 'le constat d’origine n’est pas modifié');
});

test('carte A, C92 : le layer Trait porté par la dépendance Pictogramme, plusieurs variantes en bouton dépliable', () => {
  const carte = carteDeCorrections(c92);
  const phrase = comme(carte.querySelector('.bloc-phrase'));
  const layerCite = mentionsDe(phrase);
  assert.equal(layerCite.length, 1);
  assert.equal(layerCite[0].classes.has('mention-layer'), true);
  assert.equal(layerCite[0].querySelector('.mention-porteur-dependance')?.textContent.includes('Pictogramme'), true);
  assert.equal(layerCite[0].querySelector('.mention-nom')?.textContent, 'Trait');
  assert.equal(texteSansMentions(phrase).trim(), 'Lier  à Color/foreground', 'la phrase lie la mention au token');
  const variantes = comme(carte.querySelector('button.mention-sujet'));
  assert.equal(variantes.getAttribute('aria-expanded'), 'false');
  assert.equal(variantes.textContent.includes('8 variantes'), true, 'sans valeur commune, le nombre seul');
  const liste = comme(carte.querySelector('.mention-liste'));
  assert.equal(liste.hidden, true);
  variantes.clic();
  assert.equal(variantes.getAttribute('aria-expanded'), 'true');
  assert.equal(liste.hidden, false);
  assert.equal(liste.querySelectorAll('.mention').length, 3, 'trois variantes montrées');
  assert.equal(liste.querySelector('.mention-autres')?.textContent, 'Voir les 5 autres');
  assert.equal(carte.querySelector('.bloc-bouton')?.tagName, 'DIV', 'un bouton dans la tête : la tête n’est pas un bouton');
  assert.equal(carte.querySelector('.bloc-replier') !== null, true, 'le chevron est un bouton à part');
  sansPropValeur(texteSansMentions(carte));
});

test('carte B, C80 : le layer de la pièce .enveloppePastille, la valeur commune puis le nombre', () => {
  const carte = carteAFaire(c80);
  const phrase = comme(carte.querySelector('.bloc-phrase'));
  const [layerCite] = mentionsDe(phrase);
  assert.equal(layerCite.classes.has('mention-layer'), true);
  assert.equal(layerCite.querySelector('.mention-porteur-piece')?.textContent.includes('.enveloppePastille'), true);
  assert.equal(layerCite.querySelector('.mention-nom')?.textContent, 'Contour');
  assert.equal(texteSansMentions(phrase).startsWith('Le stroke weight de '), true);
  assert.equal(texteSansMentions(phrase).includes('est lié à Stroke/outline-weight'), true);
  const variantes = comme(carte.querySelector('.constat-lieu button.mention-sujet'));
  assert.deepEqual(variantes.querySelectorAll('.mention-seg').map(texteDe), ['Pastille', 'Ronde', '18 variantes']);
  assert.equal(carte.querySelector('.constat-lieu .mention-layer'), null, 'le layer n’est cité qu’une fois, dans la phrase');
  sansPropValeur(texteSansMentions(carte));
});

test('carte C, C49 : le layer du composant sans porteur, le mode Dark seul, la collection au survol, plusieurs variantes avec valeurs communes', () => {
  const carte = carteAFaire(c49);
  const phrase = comme(carte.querySelector('.bloc-phrase'));
  const [mode] = mentionsDe(phrase);
  assert.equal(mode.classes.has('mention-mode'), true);
  assert.equal(mode.textContent, 'Dark');
  assert.equal(mode.getAttribute('title'), 'Collection Theme');
  assert.equal(texteSansMentions(phrase), 'Le texte manque de contraste en .');
  const lieu = comme(carte.querySelector('.constat-lieu'));
  const layerCite = comme(lieu.querySelector('.mention-layer'));
  assert.equal(layerCite.querySelector('.mention-sep'), null, 'aucun porteur, aucun séparateur');
  assert.equal(layerCite.querySelector('.mention-nom')?.textContent, 'Libelle');
  const variantes = comme(lieu.querySelector('button.mention-sujet'));
  assert.deepEqual(variantes.querySelectorAll('.mention-seg').map(texteDe), ['Pastille', 'Neutre', 'Ronde', '5 variantes']);
  sansPropValeur(texteSansMentions(carte));
});

test('carte C, C49 sur quatre collections dont trois à un mode : la carte ne cite que le mode de Theme', () => {
  const mode = (theme: string): string => `Components en Mode 1, Brand en Default, Size en Regular, Theme en ${theme}`;
  const quatre = constat('C49:quatre', 'C49', 'contraste', NEUTRES, ['libelle'], { ...C49.faits, mode: mode('Dark'), rapports: JSON.stringify([[mode('Light'), 7.1]]) });
  const carte = carteAFaire(avecLesMentionsDeLayers(jeu, [quatre])[0]);
  const citees = mentionsDe(comme(carte.querySelector('.bloc-phrase'))).filter((m) => m.classes.has('mention-mode'));
  assert.equal(citees.length, 1, 'un seul mode cité');
  assert.equal(citees[0].textContent, 'Dark');
  assert.equal(citees[0].getAttribute('title'), 'Collection Theme');
  for (const absent of ['Mode 1', 'Default', 'Regular']) assert.equal(carte.textContent.includes(absent), false, `« ${absent} » n’est pas cité`);
});

test('carte D, C42 : une variante sujet de la phrase, la paire de Figma au survol, aucun bouton', () => {
  const carte = carteAFaire(c42);
  const phrase = comme(carte.querySelector('.bloc-phrase'));
  const [variante] = mentionsDe(phrase);
  assert.equal(variante.tagName, 'SPAN', 'une variante seule ne réagit pas au clic');
  assert.equal(variante.classes.has('mention-sujet'), true);
  assert.deepEqual(variante.querySelectorAll('.mention-seg').map(texteDe), ['Pastille', 'Primaire', 'Ronde', 'Survol', 'Moyenne']);
  assert.equal(variante.getAttribute('title'), nomDe('Primaire', 'Ronde', 'Survol', 'Moyenne'));
  assert.equal(texteSansMentions(phrase), ' a une interaction vers un layer supprimé.');
  assert.equal(carte.querySelector('button.mention'), null);
  sansPropValeur(texteSansMentions(carte));
});

test('la carte À faire garde le texte seul de sa phrase pour les noms accessibles, mention comprise', () => {
  const { phrase, morceaux } = carteDAFaire(c80, contexteAFaire);
  assert.equal(phrase.startsWith('Le stroke weight de .enveloppePastille Contour est lié à'), true);
  assert.equal(morceaux?.some((morceau) => typeof morceau !== 'string' && 'mention' in morceau), true);
  assert.equal(phrase.includes('\u0001'), false);
});

test('sans mention dans le constat, le kit cite le layer par son nom', () => {
  const { phrase, morceaux } = carteDAFaire(C80, contexteAFaire);
  assert.equal(phrase.startsWith('Le stroke weight de Contour est lié à'), true);
  assert.ok(morceaux?.some((m) => typeof m !== 'string' && 'mention' in m && m.mention.sorte === 'layer'));
});

function carteAFaireDe(c: Constat, composant: string, desVariants: readonly { id: string; nom: string }[]): ElementDeTest {
  const contexte: ContexteDAFaire = { composant, variants: desVariants, layers: new Map([['libelle', 'Libelle']]) };
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyseRecue([c]), contexte });
  return comme(aFaire.cartes(cartesDAFaire([c], contexte))[0]);
}

test('un constat sur un composant sans variants cite le composant seul, qu’il ne nomme aucune variante ou le composant lui-même', () => {
  const seul = [{ id: 'solo', nom: 'Pastille' }];
  const nommant = { ...constatsDePastille([C49_TOUT])[0], variants: ['solo'] };
  assert.deepEqual(comme(carteAFaireDe(nommant, 'Pastille', seul).querySelector('.constat-lieu .mention-sujet')).querySelectorAll('.mention-seg').map(texteDe), ['Pastille']);
  const carte = carteAFaireDe(constatsDePastille([C49_TOUT])[0], 'Pastille', seul);
  const lieu = comme(carte.querySelector('.constat-lieu'));
  const composant = comme(lieu.querySelector('.mention-sujet'));
  assert.equal(composant.tagName, 'SPAN');
  assert.deepEqual(composant.querySelectorAll('.mention-seg').map(texteDe), ['Pastille']);
  assert.equal(carte.textContent.includes('Toutes les variantes'), false);
});

test('un constat sans variante sur un jeu de variants cite « toutes les variantes »', () => {
  const carte = carteAFaireDe(constatsDePastille([C49_TOUT])[0], 'Pastille', variants);
  const lieu = comme(carte.querySelector('.constat-lieu'));
  assert.deepEqual(lieu.querySelectorAll('.mention-sujet .mention-seg').map(texteDe), ['Pastille', 'toutes les variantes']);
});

test('carte A, C92 sur le pictogramme que porte la pièce : deux porteurs, chacun avec l’encre de son rôle', () => {
  const carte = carteDeCorrections(constatsDePastille([C92_DEUX_PORTEURS])[0]);
  const layerCite = comme(carte.querySelector('.bloc-phrase .mention-layer'));
  assert.equal(layerCite.querySelector('.mention-porteur-piece')?.textContent.includes('.enveloppePastille'), true);
  assert.equal(layerCite.querySelector('.mention-porteur-dependance')?.textContent.includes('Pictogramme'), true);
  assert.equal(layerCite.querySelector('.mention-nom')?.textContent, 'Trait');
});

test('carte A, C92 au fond de quatre porteurs : les porteurs du milieu s’abrègent, le chemin complet est au survol', () => {
  const carte = carteDeCorrections(constatsDePastille([C92_ABREGE])[0]);
  const layerCite = comme(carte.querySelector('.bloc-phrase .mention-layer'));
  assert.equal(layerCite.querySelectorAll('.mention-ellipse').length, 1);
  assert.equal(layerCite.getAttribute('title'), '.enveloppePastille › Pictogramme › Medaillon › Cadre › Trait');
  assert.equal(layerCite.querySelector('.mention-porteur-piece')?.textContent.includes('.enveloppePastille'), true);
  assert.equal(layerCite.querySelector('.mention-porteur-dependance')?.textContent.includes('Cadre'), true);
});

test('carte D, C42 sur Etiquette : Type et Size valent Default, les deux valeurs gardent le nom de leur propriété', () => {
  const carte = carteAFaireDe(C42_ETIQUETTE, 'Etiquette', variantsDEtiquette);
  const [variante] = mentionsDe(comme(carte.querySelector('.bloc-phrase')));
  assert.deepEqual(variante.querySelectorAll('.mention-seg').map(texteDe), ['Etiquette', 'Type=Default', 'Size=Default']);
  assert.equal(variante.getAttribute('title'), 'Type=Default, Size=Default');
});
