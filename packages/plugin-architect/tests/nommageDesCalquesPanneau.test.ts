import { texteDesMorceaux } from './fixturesDePastille';
/** Le panneau montre C89, C90 et C91 : une question à champ libre par cible, les corrections exactes décochées, et la réponse saisie qui rejoint Corrections. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { cleDeCible } from '../src/messages/questions';
import { monterLePanneau } from '../src/ui/analyse';
import { recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { carteDAFaire, estAFaire } from '../src/ui/ignores/modele';
import { cartesDeQuestion, estUneQuestion, type ContexteDeQuestions } from '../src/ui/questions/modele';
import { statutDe } from './outils/statutDeCarte';

const { alertCorrections } = require('../galerie/etats/corrections.cjs');
const identite = { sujet: 'Alert', generation: 1 };
const variants = alertCorrections.sujet.variants as Array<{ id: string; nom: string }>;
const [premier, second] = variants;

const correction = (id: string, avant: string, apres: string, layers: string[]): Correction => ({
  id, sorte: 'nom-de-calque', cible: { layer: layers[0], layers }, avant, apres: { nom: apres }, aRelire: { regle: 'Le designer a écrit ce nom pour ce layer.', avant },
});
const cible = (layers: string[], noms: string[], extra: Record<string, unknown> = {}) => ({ layers, variants: [premier.id], type: 'FRAME', noms, presents: [], ...extra });

/** C89 : deux frames aux noms par défaut, une question à saisie par frame. */
const c89: Constat = {
  id: 'C89:Alert', code: 'C89', type: 'corriger', famille: 'export', variants: [premier.id, second.id], layers: ['alert:l:title', 'alert:l:icon'],
  faits: { proprietaire: 'Alert', calques: 2, calque1: 'Frame 12', type1: 'FRAME', variants1: premier.nom, calque2: 'Group 2', type2: 'GROUP', variants2: second.nom },
  question: { id: 'C89:Alert', candidats: [], saisie: { cibles: [cible(['alert:l:title'], ['Frame 12']), { ...cible(['alert:l:icon'], ['Group 2']), type: 'GROUP', variants: [second.id] }] } },
};
/** C90 : une correction exacte, aucune question. */
const c90: Constat = {
  id: 'C90:Alert', code: 'C90', type: 'verifier', famille: 'export', variants: [premier.id, second.id], layers: ['alert:l:message'],
  faits: { proprietaire: 'Alert', textes: 1, texte1: 'Click me', reference1: 'Label#234:0', variants1: `${premier.nom}, ${second.nom}` },
  corrections: [correction('C90:Alert:alert:l:message', 'Click me', 'Label', ['alert:l:message', 'alert:l:message-2'])],
};
/** C91 : un seul layer pilote par une propriété, deux noms. */
const c91: Constat = {
  id: 'C91:Alert', code: 'C91', type: 'verifier', famille: 'export', variants: [premier.id, second.id], layers: ['alert:l:close'],
  faits: { proprietaire: 'Alert', references: 1, reference1: 'Show icon#9:0', noms1: 2, 'nom1-1': 'Icon left', 'variants1-1': premier.nom, 'nom1-2': 'Icon', 'variants1-2': second.nom },
  question: { id: 'C91:Alert', candidats: [], saisie: { cibles: [cible(['alert:l:close'], ['Icon left', 'Icon'], { presents: ['Icon left', 'Icon'], variants: [premier.id, second.id] })] } },
};

const contexteDeQuestions: ContexteDeQuestions = { composant: 'Alert', variants, layers: new Map([['alert:l:title', 'Frame 12']]) };
const cle = (constat: Constat, rang: number): string => cleDeCible(constat.question!.id, rang);

test('une question à saisie est une question à laquelle répondre, jamais un constat à faire dans Figma', () => {
  assert.equal(estUneQuestion(c89), true);
  assert.equal(estAFaire(c89), false);
  assert.equal(estAFaire(c91), false);
  assert.equal(estAFaire(c90), false, 'C90 porte ses corrections exactes dans corrections[] : sa proposition est un point de Corrections, pas aussi de À faire');
  assert.equal(estAFaire({ ...c90, corrections: undefined }), true, 'sans sa proposition (Ne plus proposer), il reste à faire dans Figma');
});

test('une carte de question par cible, rangée par la clé de la cible, avec le titre, la suggestion et les noms actuels', () => {
  const cartes = cartesDeQuestion(c89, contexteDeQuestions);
  assert.deepEqual(cartes.map(({ id }) => id), [cle(c89, 0), cle(c89, 1)]);
  assert.equal(cartes[0].titreEnTexte, 'Nommer le layer Frame 12');
  assert.deepEqual(cartesDeQuestion(c91, contexteDeQuestions).map(({ meta }) => meta.includes('Noms actuels Icon left, Icon.')), [true]);
  const suggeree = cartesDeQuestion({ ...c89, question: { id: 'C89:Alert', candidats: [], saisie: { cibles: [cible(['x'], ['Text 1'], { propose: 'Label' })] } } }, contexteDeQuestions);
  assert.ok(suggeree[0].meta.includes('Nom suggéré Label'));
  assert.ok(suggeree[0].meta.includes('Le nouveau nom deviendra celui du layer dans le contrat.'));
});

test('une correction exacte de C89, C90 ou C91 fait une carte de Corrections, avec sa ligne Renommer', () => {
  const cartes = cartesDeCorrections([c90], { composant: 'Alert', variants, layers: new Map(), constats: [c90] });
  assert.equal(cartes.length, 1);
  assert.equal(texteDesMorceaux(cartes[0].phrase), 'Le layer sera renommé');
  assert.deepEqual([cartes[0].lignes[0].avant, cartes[0].lignes[0].apres], ['Click me', 'Label'], 'les deux noms sont dans l’encart, pas dans la phrase');
  assert.deepEqual(cartes[0].layers, ['alert:l:message', 'alert:l:message-2']);
  assert.ok(texteDesMorceaux(cartes[0].meta).includes('2 variantes'));
  assert.equal(cartes[0].lignes[0].correction.sorte, 'nom-de-calque');
});

test('la carte d’un C90 à faire dit le texte qui suit son contenu, la propriété sans son suffixe et la note du nouveau nom', () => {
  const carte = carteDAFaire(c90, { composant: 'Alert', variants, layers: new Map() });
  assert.equal(carte.phrase, 'Le nom du layer texte Click me reprend son contenu. La propriété Label peut modifier ce contenu.');
  assert.ok(statutDe(carte)?.startsWith('Donnez-lui un nom fixe'));
  assert.ok(statutDe(carte)?.includes('Le nouveau nom deviendra celui du layer dans le contrat. Les instances déjà posées perdront les changements faits sur ce layer.'));
});

test('la carte de C89 écrit un layer, plusieurs layers, et un composant interne', () => {
  const contexte = { composant: 'Alert', variants, layers: new Map<string, string>() };
  const sansQuestion = { ...c89, question: undefined };
  assert.equal(carteDAFaire({ ...sansQuestion, faits: { proprietaire: 'Alert', calques: 1, calque1: 'Frame 12', type1: 'FRAME' } }, contexte).phrase, 'Le layer Frame 12 garde le nom que Figma lui a donné.');
  assert.equal(carteDAFaire(sansQuestion, contexte).phrase, '2 layers gardent le nom que Figma leur a donné : Frame 12, Group 2.');
  assert.equal(carteDAFaire({ ...sansQuestion, faits: { proprietaire: 'Badge', calques: 1, calque1: 'Frame 12', type1: 'FRAME' } }, contexte).phrase,
    'Dans le composant interne Badge, le layer Frame 12 garde le nom que Figma lui a donné.');
  const icones = carteDAFaire({ ...sansQuestion, faits: { proprietaire: 'Alert', calques: 1, calque1: 'Icon', type1: 'FRAME', reglesIcones: 'Icon, Arrow' } }, contexte);
  assert.ok(icones.phrase.endsWith('Des règles @icons citent les layers Icon, Arrow. Renommez chaque layer avec sa règle.'));
  assert.equal(statutDe(icones), 'Renommez-le d’après son rôle');
});

test('la carte de C91 compte les variants de chaque nom', () => {
  const carte = carteDAFaire({ ...c91, question: undefined }, { composant: 'Alert', variants, layers: new Map() });
  assert.equal(carte.phrase, 'La propriété Show icon pilote le layer Icon left dans Alert info standard et Icon dans Alert info outlined.');
  assert.equal(statutDe(carte), 'Vérifiez qu’il s’agit du même layer, puis donnez-lui un seul nom');
});

function analyseRecue(constats: readonly Constat[]): AnalyseRecue {
  return {
    identite, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants,
    lecture: null, causes: [], sansTokens: false, progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null,
    liaisonsDemandees: false, recueA: 0,
  };
}

function monterLePanneauDeNommage(constats: readonly Constat[]) {
  const etat = { composant: { lecture: alertCorrections }, analyse: analyseRecue(constats), architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const reponses: Array<[string, string]> = [];
  const app = {
    etat, selectionner() {}, appliquer() {}, rendre() {}, annulerLaReponse() {}, ignorer() {}, ignorerLaProposition() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {},
    repondre: (question: string, reponse: string) => reponses.push([question, reponse]),
  };
  const panneau = monterLePanneau(app as never, { poserLesCorrections() {}, poserLaSelectionDuPlugin() {} } as never);
  panneau.mettreAJour();
  return {
    etat, reponses, racine: comme(panneau.element),
    recevoir(message: Parameters<typeof recevoirUneAnalyse>[1]) {
      recevoirUneAnalyse(etat as never, message);
      panneau.mettreAJour();
    },
  };
}
const champs = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('.carte-constat-saisie');
const cartesDeQuestions = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('.carte-constat').filter((carte) => carte.dataset.question !== undefined);
const saisir = (champ: ElementDeTest, texte: string): void => {
  (champ as unknown as { value: string }).value = texte;
  champ.dispatchEvent(new Event('input'));
};
const bouton = (racine: ElementDeTest, libelle: string): ElementDeTest => {
  const trouve = racine.querySelectorAll('button').find((candidat) => candidat.textContent === libelle);
  assert.ok(trouve, `bouton ${libelle}`);
  return trouve;
};

test('le panneau pose un champ libre par cible, sans réponse retenue d’avance, et son bouton attend un nom', () => {
  const banc = monterLePanneauDeNommage([c89]);
  const saisies = champs(banc.racine);
  assert.equal(saisies.length, 2);
  assert.ok(saisies.every((champ) => ((champ as unknown as { value?: string }).value ?? '') === ''));
  const cartes = cartesDeQuestions(banc.racine);
  assert.equal(bouton(cartes[0], 'Renommer').disabled, true);
  saisir(saisies[0], 'badge');
  assert.equal(bouton(cartesDeQuestions(banc.racine)[0], 'Renommer').disabled, false);
});

test('la saisie part au sandbox avec la clé de sa cible', () => {
  const banc = monterLePanneauDeNommage([c89]);
  saisir(champs(banc.racine)[1], 'groupe');
  bouton(cartesDeQuestions(banc.racine)[1], 'Renommer').clic();
  assert.deepEqual(banc.reponses, [[cle(c89, 1), 'groupe']]);
});

test('un refus du sandbox s’affiche sous le champ et la cible reste à trancher', () => {
  const banc = monterLePanneauDeNommage([c89]);
  banc.recevoir({ type: 'question-repondue', analyse: identite, question: cle(c89, 0), correction: null, refus: 'barre-oblique' });
  assert.ok(banc.racine.textContent.includes('Un nom de layer ne contient pas de « / ».'));
  assert.equal(champs(banc.racine).length, 2);
  banc.recevoir({ type: 'question-repondue', analyse: identite, question: cle(c89, 0), correction: null, refus: 'nom-par-defaut' });
  assert.ok(banc.racine.textContent.includes('Ce nom est celui que Figma donne par défaut. Écrivez un nom qui dit le rôle du layer.'));
  banc.recevoir({ type: 'question-repondue', analyse: identite, question: cle(c89, 0), correction: null, refus: 'vide' });
  assert.ok(banc.racine.textContent.includes('Écrivez un nom.'));
});

test('une réponse admise remplace la carte par sa ligne et devient une carte de Corrections, décochée', () => {
  const banc = monterLePanneauDeNommage([c89]);
  banc.recevoir({ type: 'question-repondue', analyse: identite, question: cle(c89, 0), correction: correction(cle(c89, 0), 'Frame 12', 'badge', ['alert:l:title']) });
  assert.equal(champs(banc.racine).length, 1, 'la cible répondue n’a plus de champ');
  assert.ok(banc.racine.textContent.includes('Le layer sera renommé'));
  assert.ok(banc.racine.textContent.includes('Frame 12') && banc.racine.textContent.includes('badge'), 'l’encart dit l’ancien et le nouveau nom');
  const cases = banc.racine.querySelectorAll('input').filter((candidat) => candidat.type === 'checkbox');
  assert.ok(cases.length > 0);
  assert.ok(cases.every((candidat) => !candidat.checked), 'aucune correction ne démarre cochée');
});

test('les corrections exactes du kit arrivent décochées dans Corrections, sans seconde carte À faire pour le même constat', () => {
  const banc = monterLePanneauDeNommage([c90]);
  assert.ok(banc.racine.textContent.includes('Le layer sera renommé'));
  assert.ok(banc.racine.textContent.includes('Click me') && banc.racine.textContent.includes('Label'), 'l’encart dit l’ancien et le nouveau nom');
  assert.ok(!banc.racine.textContent.includes('Le layer texte Click me prend le nom de son texte'), 'la proposition fait un seul point');
  const cases = banc.racine.querySelectorAll('input').filter((candidat) => candidat.type === 'checkbox');
  assert.ok(cases.length > 0 && cases.every((candidat) => !candidat.checked));
});
