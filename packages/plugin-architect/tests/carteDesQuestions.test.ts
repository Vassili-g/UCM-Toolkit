/** P43, phase A : les questions à choix, de la carte commune à la liaison écrite. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat, ReleveDeComposant } from '@ucm-kit/core/controles';
import { objetsRepetes, erreursDeCarte } from '@ucm-kit/core/referentiel';
import * as questions from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes, type ContexteDeQuestions } from '../src/ui/questions/modele';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { commencerUneAnalyse, retenirLesCorrections, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { traiter } from '../src/sandbox/questions';
import { traiterAvec } from '../src/sandbox/corrections';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';
import { atelierDEcriture } from './figmaDeTest';

const contexte: ContexteDeQuestions = { composant: 'Pastille', variants: [{ id: 'v1', nom: 'Severity=error, Variant=outlined' }], layers: new Map([['L1', 'container']]) };
const A5: Constat = {
  id: 'a5', code: 'C25', type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['L1'],
  faits: { calque: 'container', champ: 'fills', valeur: '#fdecec', memeValeur: 1 },
  question: { id: 'a5', candidats: [{ cle: 'outlined', nom: 'pastille/color/error/outlined/background' }, { cle: 'standard', nom: 'pastille/color/error/background' }] },
};
const groupeDe = (constat = A5, ctx = contexte) => regrouperLesCartes([carteDeQuestion(constat, ctx)!], {})[0];
const convertir = (constat = A5, plusTard = false) => questions.carteDeQuestionCommune(groupeDe(constat), contexte, { selectionnes: [], inactif: false, plusTard });

test('A5 : question, variante et layer, valeur en dur et deux tokens sans répétition', () => {
  const carte = convertir();
  assert.deepEqual(carte.tete, { gabarit: 'question' });
  assert.deepEqual(carte.ou.map(({ sorte }) => sorte), ['variante', 'layer']);
  assert.deepEqual(objetsRepetes(carte), []);
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.encart?.forme, 'choix');
  if (carte.encart?.forme !== 'choix') return;
  const actuel = carte.encart.actuel?.valeur[0];
  assert.ok(actuel && 'mention' in actuel);
  assert.equal(actuel.mention.sorte, 'en-dur');
  assert.match(JSON.stringify(carte.encart.actuel), /#fdecec/);
  assert.equal(carte.encart.reponses.length, 2);
  assert.deepEqual(carte.encart.reponses.map(({ texte }) => 'mention' in texte[0] ? texte[0].mention.sorte : undefined), ['token', 'token']);
  assert.deepEqual(carte.encart.reponses.map(({ meta }) => meta), ['même valeur', 'même valeur']);
  assert.equal(carte.encart.propose, 'outlined');
});

test('A6 : le token proche porte sa valeur et son écart, avec la conséquence', () => {
  const proche: Constat = { ...A5, id: 'a6', code: 'C29', famille: 'tailles', faits: { champ: 'cornerRadius', valeur: 13, proche: 1 }, question: { id: 'a6', candidats: [{ cle: 'r14', nom: 'jauge/size/radius', valeur: 14 }] } };
  const carte = questions.carteDeQuestionCommune(groupeDe(proche, { ...contexte, composant: 'Jauge' }), { ...contexte, composant: 'Jauge' }, { selectionnes: [], inactif: false, plusTard: false });
  assert.equal(carte.encart?.forme, 'choix');
  if (carte.encart?.forme !== 'choix') return;
  assert.equal(carte.encart.reponses[0].meta, '14 px, +1 px');
  assert.equal(carte.encart.propose, 'r14');
  assert.match(JSON.stringify(carte.consequence), /Lier change le rendu de ce layer\./);
  assert.deepEqual(objetsRepetes(carte), []);
});

test('C25 sans preuve de valeur égale ne dit pas même valeur', () => {
  const carte = convertir({ ...A5, faits: { calque: 'container', champ: 'fills' } });
  assert.equal(carte.encart?.forme, 'choix');
  if (carte.encart?.forme !== 'choix') return;
  assert.deepEqual(carte.encart.reponses.map(({ meta }) => meta), [undefined, undefined]);
});

test('Lier est principale, Sélectionner et Plus tard visibles, les deux retraits rares', () => {
  const actions = convertir().actions!;
  assert.equal(actions.find(({ id }) => id === 'lier')?.principale, true);
  for (const id of ['selectionner', 'plus-tard']) assert.equal(actions.find((a) => a.id === id)?.rare, undefined);
  for (const id of ['ne-plus-proposer', 'ignorer']) assert.equal(actions.find((a) => a.id === id)?.rare, true);
});

test('Plus tard ne garde que Répondre maintenant et retire les choix', () => {
  const carte = convertir(A5, true);
  assert.equal(carte.etat, 'plus-tard');
  assert.equal(carte.encart, undefined);
  assert.deepEqual(carte.actions?.map(({ libelle }) => libelle), ['Répondre maintenant']);
});

test('choisir le second token puis Lier écrit sa liaison dans Figma', async () => {
  poserLeDom();
  reinitialiserLAnalyse();
  const candidat = { id: 'id-standard', key: 'standard', name: 'jauge/size/radius' };
  const atelier = atelierDEcriture({ locales: [candidat] });
  const jeu = atelier.jeuDeVariants('jeu', ['Size=small']);
  const layer = atelier.layer('L1', 'RECTANGLE', { name: 'container', cornerRadius: 13, boundVariables: {} }, (jeu.children as Record<string, unknown>[])[0]);
  const constat: Constat = { ...A5, code: 'C29', famille: 'tailles', faits: { champ: 'cornerRadius', valeur: 13 }, question: { id: A5.id, candidats: [{ cle: 'outlined', nom: 'jauge/size/radius' }, { cle: 'standard', nom: candidat.name }] } };
  const releve: ReleveDeComposant = {
    version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Jauge' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'v1', nom: 'Size=small', valeurs: { Size: 'small' }, modesEffectifs: {}, layers: [{ id: 'L1', nom: 'container', type: 'RECTANGLE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, liaisons: [], peintures: [], valeursEnDur: [{ champ: 'cornerRadius', valeur: 13 }] }] }],
  };
  const envoyes: PluginMessage[] = [];
  const ctx = { figma: atelier.api, envoyer: (m: PluginMessage) => envoyes.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('Jauge', ['jeu'], ctx);
  retenirLesCorrections(analyse, [constat], releve);
  const demandes: { question: string; reponse: string }[] = [];
  const vue = questions.monterLesQuestions({ repondre: (question, reponse) => demandes.push({ question, reponse }), annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, redessiner() {} });
  vue.poser({ identite: analyse, statut: 'complete', perimee: false, repondues: {}, variants: releve.variants, ecriture: null } as never);
  const groupes = [groupeDe(constat, { composant: 'Jauge', variants: releve.variants, layers: contexte.layers })];
  const [element] = vue.cartes(groupes).map(comme);
  const radios = element.querySelectorAll('input');
  assert.equal(radios.length, 2);
  assert.equal(radios[0].checked, true);
  radios[0].checked = false;
  radios[1].checked = true;
  radios[1].dispatchEvent(new Event('change'));
  assert.equal(demandes.length, 0);
  const redessine = comme(vue.cartes(groupes)[0]);
  assert.equal(redessine.querySelectorAll('input')[1].checked, true);
  comme(redessine.querySelectorAll('button').find((b) => b.textContent === 'Lier')).clic();
  assert.deepEqual(demandes, [{ question: A5.id, reponse: 'standard' }]);
  await traiter({ type: 'repondre', analyse, ...demandes[0] }, ctx);
  const appliquer = traiterAvec({ lot: (corrections) => ecrireLeLot(corrections, {}, atelier.api as unknown as ApiDeLiaisons), selectionner: async () => {} });
  await appliquer({ type: 'appliquer-corrections', analyse, ids: [A5.id] }, ctx);
  assert.deepEqual(layer.boundVariables, { cornerRadius: { type: 'VARIABLE_ALIAS', id: candidat.id } });
  const resultat = envoyes.find((m) => m.type === 'corrections-appliquees');
  assert.ok(resultat?.type === 'corrections-appliquees');
  assert.equal(resultat.ecrites, 1);
  assert.deepEqual(resultat.sautees, []);
});
