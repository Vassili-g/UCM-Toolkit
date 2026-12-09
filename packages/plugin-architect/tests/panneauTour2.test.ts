/**
 * Tour 2, paquet G, panneau : une proposition de `corrections[]` compte un point et devient une carte appliquée une fois écrite (G-T2-1), une carte C86
 * groupée garde les mesures de chaque variable homonyme (G-T2-2), une carte C80 n'accuse que les coins ou les côtés liés (G-T2-3).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerCouches, type CatalogueDeReference, type Constat, type Correction, type ReleveDeComposant } from '@ucm-kit/core/controles';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { cleDeCible } from '../src/messages/questions';
import { monterLePanneau } from '../src/ui/analyse';
import { noterLEnvoi, rattacherLeContrasteAuxLibrariesAnciennes, recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { cartesDAFaire, estAFaire } from '../src/ui/ignores/modele';
import { elementsDuPanneau } from '../src/ui/panneau/elements';

const { alertCorrections } = require('../galerie/etats/corrections.cjs');

// G-T2-1 : corrections[]

const renommage = (id: string, avant: string, apres: string): Correction => ({
  id, sorte: 'nom-de-calque', cible: { layer: id, layers: [id] }, avant, apres: { nom: apres }, aRelire: { regle: 'nom de propriété', avant, reference: 'Label#1:0' },
});
const variants = [{ id: 'v', nom: 'State=Default' }];
const c90 = (corrections: Correction[]): Constat => ({
  id: 'C90:Medaille', code: 'C90', type: 'verifier', famille: 'export', variants: ['v'], layers: corrections.map(({ id }) => id),
  faits: { proprietaire: 'Medaille', textes: 1, texte1: 'Bonjour (Label#1:0)', variants1: 'State=Default' }, corrections,
});
const unTexte = renommage('texte', 'Bonjour', 'Label');

function elementTokens(constat: Constat) {
  const contexte = { composant: 'Medaille', variants, layers: new Map([['texte', 'Bonjour']]), library: null, constats: [constat] };
  return elementsDuPanneau([constat], contexte).elements.find(({ id }) => id === 'tokens')!;
}

test('G-T2-1 : un constat dont corrections[] porte la proposition n’est pas aussi à faire dans Figma', () => {
  const constat = c90([unTexte]);
  assert.equal(estAFaire(constat), false);
  const element = elementTokens(constat);
  assert.equal(element.corrections.length, 1);
  assert.equal(element.aFaire.length, 0);
  assert.equal(element.points, 1);
});

test('G-T2-1 : sans proposition, le constat reste à faire dans Figma', () => {
  assert.equal(estAFaire({ ...c90([unTexte]), corrections: undefined }), true);
  assert.equal(estAFaire({ ...c90([unTexte]), corrections: [] }), true);
});

const identite = { sujet: 'Medaille', generation: 1 };

function panneauApresEcriture(constat: Constat, ecrites: readonly string[], repondues: Record<string, Correction> = {}) {
  const lecture = { ...alertCorrections, sujet: { ...alertCorrections.sujet, id: 'jeu', nom: 'Medaille', variants } };
  const etat = { composant: { lecture }, analyse: null, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  recevoirUneAnalyse(etat as never, { type: 'analyse-commencee', analyse: identite });
  recevoirUneAnalyse(etat as never, { type: 'analyse', analyse: identite, statut: 'complete', constats: [constat], lecture: null, variants, sansTokens: false });
  for (const [question, correction] of Object.entries(repondues)) recevoirUneAnalyse(etat as never, { type: 'question-repondue', analyse: identite, question, correction });
  const app = { etat, selectionner() {}, appliquer() {}, rendre() {}, annulerLaReponse() {}, ignorer() {}, ignorerLaProposition() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, repondre() {} };
  const panneau = monterLePanneau(app as never, { poserLesCorrections() {}, poserLaSelectionDuPlugin() {} } as never);
  panneau.mettreAJour();
  const avant = comme(panneau.element).textContent;
  if (ecrites.length > 0) {
    noterLEnvoi(etat as never, [...ecrites], 0);
    recevoirUneAnalyse(etat as never, { type: 'corrections-appliquees', analyse: identite, ecrites: ecrites.length, sautees: [], resume: `${ecrites.length} layer renommé` });
    panneau.mettreAJour();
  }
  return { avant, apres: comme(panneau.element).textContent, element: comme(panneau.element) };
}

/** Les cartes du panneau, avec leur texte et ce que leur tête dit : une carte appliquée porte « Appliquée ». */
function cartesDuPanneau(element: ReturnType<typeof comme>) {
  return element.querySelectorAll('.carte-constat').map((carte) => ({
    appliquee: comme(carte.querySelector('.carte-constat-tete .gravite')).textContent.trim() === 'Appliquée',
    texte: carte.textContent,
    cases: carte.querySelectorAll('input').length,
    boutons: carte.querySelectorAll('button').map((bouton) => bouton.textContent.trim()),
  }));
}

test('G-T2-1 : après l’écriture, la carte de la correction reste dans le panneau, appliquée, sans case ni Appliquer', () => {
  const { avant, element } = panneauApresEcriture(c90([unTexte]), [unTexte.id]);
  assert.ok(avant.includes('Le layer sera renommé') && avant.includes('Bonjour'));
  const cartes = cartesDuPanneau(element);
  assert.deepEqual(cartes.filter((carte) => !carte.appliquee && carte.texte.includes('Le layer sera renommé')), [], 'la carte déjà appliquée n’est plus proposée');
  const appliquees = cartes.filter((carte) => carte.appliquee);
  assert.equal(appliquees.length, 1);
  assert.match(appliquees[0].texte, /Le layer sera renommé/);
  assert.match(appliquees[0].texte, /Bonjour/);
  assert.equal(appliquees[0].cases, 0);
  assert.equal(appliquees[0].boutons.includes('Appliquer'), false);
});

test('G-T2-1 : écrire une correction de corrections[] garde les autres du constat', () => {
  const autre = renommage('autre', 'Salut', 'Titre');
  const { element } = panneauApresEcriture(c90([unTexte, autre]), [unTexte.id]);
  const cartes = cartesDuPanneau(element);
  assert.ok(!cartes.some((carte) => !carte.appliquee && carte.texte.includes('Bonjour')), 'la correction écrite ne se propose plus');
  assert.ok(cartes.some((carte) => carte.appliquee && carte.texte.includes('Bonjour')));
  assert.ok(cartes.some((carte) => !carte.appliquee && carte.texte.includes('Le layer sera renommé') && carte.texte.includes('Salut')));
});

/** C89 : deux cibles à saisie, dont la première a reçu une réponse. */
const cible = (layers: string[], noms: string[]) => ({ layers, variants: ['v'], type: 'FRAME', noms, presents: [] as string[] });
const c89: Constat = {
  id: 'C89:Medaille', code: 'C89', type: 'corriger', famille: 'export', variants: ['v'], layers: ['a', 'b'],
  faits: { proprietaire: 'Medaille', calques: 2, calque1: 'Frame 1', type1: 'FRAME', variants1: 'State=Default', calque2: 'Frame 2', type2: 'FRAME', variants2: 'State=Default' },
  question: { id: 'C89:Medaille', candidats: [], saisie: { cibles: [cible(['a'], ['Frame 1']), cible(['b'], ['Frame 2'])] } },
};

test('G-T2-1 : une réponse à saisie écrite devient une carte appliquée, la cible sans réponse reste une question', () => {
  const reponse = renommage(cleDeCible('C89:Medaille', 0), 'Frame 1', 'badge');
  const { avant, apres, element } = panneauApresEcriture(c89, [reponse.id], { [reponse.id]: reponse });
  assert.ok(avant.includes('Le layer sera renommé') && avant.includes('badge'));
  const cartes = cartesDuPanneau(element);
  assert.ok(!cartes.some((carte) => !carte.appliquee && carte.texte.includes('Le layer sera renommé')), 'la réponse écrite ne doit plus se proposer');
  assert.ok(cartes.some((carte) => carte.appliquee && carte.texte.includes('badge')));
  assert.ok(apres.includes('Nommer le layer Frame 2'), 'la cible sans réponse reste à trancher');
});

// G-T2-2 : C86 groupée

const c86 = (cle: string, variant: string): Constat => ({
  id: `C86:${cle}:${variant}`, code: 'C86', type: 'corriger', famille: 'liaisons', variants: [variant], layers: [`fond-${variant}`],
  faits: { ancienne: 'Medaille/Color/background', cleVariable: cle, library: 'Ancienne', champ: 'fills', calque: 'Fond' },
});
const limite = (cle: string, variant: string, nombreDeMesures: number): Constat => ({
  id: `C49:limite:${cle}:${variant}`, code: 'C49', type: 'info', famille: 'contraste', variants: [variant], layers: [`fond-${variant}`], limite: true,
  faits: { raison: 'variable-inaccessible', cleVariable: cle, nombreDeMesures },
});
const contexteDeMedaille = {
  composant: 'Medaille', variants: [{ id: 'v0', nom: 'State=0' }, { id: 'v1', nom: 'State=1' }], layers: new Map([['fond-v0', 'Fond'], ['fond-v1', 'Fond']]),
};
function cartesDesAnciennes(cles: [string, string]) {
  const tous = [c86(cles[0], 'v0'), c86(cles[1], 'v1'), limite(cles[0], 'v0', 2), limite(cles[1], 'v1', 3)];
  const visibles = rattacherLeContrasteAuxLibrariesAnciennes(tous);
  assert.equal(visibles.length, 2, 'les limites ont quitté les Informations');
  return cartesDAFaire(visibles, contexteDeMedaille);
}

test('G-T2-2 : deux variables de même nom et de clés différentes ne partagent pas une carte', () => {
  const cartes = cartesDesAnciennes(['ancienne-a', 'ancienne-b']);
  assert.equal(cartes.length, 2);
  const phrases = cartes.map(({ phrase }) => phrase);
  assert.ok(phrases.some((phrase) => phrase.includes('bloque 2 mesures')), phrases.join(' | '));
  assert.ok(phrases.some((phrase) => phrase.includes('bloque 3 mesures')), phrases.join(' | '));
});

test('G-T2-2 : la même variable dans deux variants garde une carte et ses cinq mesures', () => {
  const cartes = cartesDesAnciennes(['ancienne-a', 'ancienne-a']);
  assert.equal(cartes.length, 1);
  assert.match(cartes[0].phrase, /bloque 5 mesures/);
});

// G-T2-3 : C80 groupée

const COINS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: 'm', nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: 'var', nom: 'Radius/md', type: 'FLOAT', etat: 'presente', collection: 'layout', valeurs: { m: { valeur: 6 } } }],
};
function carteDesCoins(liés: number) {
  const releve: ReleveDeComposant = {
    version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Medaille' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'v', nom: 'State=Default', valeurs: { State: 'Default' }, modesEffectifs: {}, layers: [{
      id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, effetVisible: false, decoupe: false,
      valeursEnDur: COINS.slice(liés).map((champ) => ({ champ, valeur: 0 })),
      peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }],
      liaisons: COINS.slice(0, liés).map((champ) => ({ champ, porteur: 'fond', variable: { id: 'var', cle: 'var', nom: 'Radius/md', collection: 'Layout', collectionCle: 'layout', distante: false } })),
    }] }],
  };
  const constats = controlerCouches(releve, catalogue);
  assert.equal(constats.length, liés);
  assert.ok(constats.every(({ code }) => code === 'C80'));
  const cartes = cartesDAFaire(constats, { composant: 'Medaille', variants: [{ id: 'v', nom: 'State=Default' }], layers: new Map([['fond', 'Fond']]) });
  assert.equal(cartes.length, 1);
  return cartes[0];
}

test('G-T2-3 : quatre coins liés se disent « chaque coin »', () => {
  assert.match(carteDesCoins(4).phrase, /chaque coin/);
});

test('G-T2-3 : deux coins liés nomment ces deux coins et jamais « chaque coin »', () => {
  const { phrase } = carteDesCoins(2);
  assert.doesNotMatch(phrase, /chaque coin/);
  assert.match(phrase, /haut gauche/);
  assert.match(phrase, /haut droit/);
  assert.doesNotMatch(phrase, /bas gauche|bas droit/);
});

test('G-T2-3 : deux côtés d’épaisseur liés ne disent pas les quatre côtés', () => {
  const c80 = (champ: string): Constat => ({
    id: `C80:v:fond:${champ}`, code: 'C80', type: 'corriger', famille: 'tailles', variants: ['v'], layers: ['fond'],
    faits: { token: 'Stroke/sm', couche: 'Layout', champ, calque: 'Fond' },
  });
  const contexte = { composant: 'Medaille', variants: [{ id: 'v', nom: 'State=Default' }], layers: new Map([['fond', 'Fond']]) };
  const deux = cartesDAFaire([c80('strokeTopWeight'), c80('strokeLeftWeight')], contexte);
  assert.equal(deux.length, 1);
  assert.match(deux[0].phrase, /haut/);
  assert.match(deux[0].phrase, /gauche/);
  assert.doesNotMatch(deux[0].phrase, /bas|droit/);
  const quatre = cartesDAFaire(['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].map(c80), contexte);
  assert.equal(quatre.length, 1);
  assert.doesNotMatch(quatre[0].phrase, /haut|gauche|bas|droit/);
});
