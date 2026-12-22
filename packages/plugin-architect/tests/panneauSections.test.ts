/**
 * Le panneau des constats du mode Composant, monté sur un DOM réduit avec les constats d'Alert : le sommaire, le filtre par élément,
 * l'en-tête des Bloquants, les bandes, les éléments tenus, Appliquer par carte, Appliquer tout et son résumé quand une partie est cachée.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, textes, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { monterLePanneau, type PanneauDesConstats } from '../src/ui/analyse';
import { noterLEnvoi, recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import type { ElementChoisi } from '../src/ui/etat';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const IDENTITE = { sujet: 'Alert', generation: 1 };

interface Banc {
  panneau: PanneauDesConstats;
  etat: { analyse: AnalyseRecue; panneau: { ouvert: boolean; largeurDeLaVue: number; element: ElementChoisi } };
  envois: { appliquer: Array<{ ids: readonly string[]; liaisons: number }>; annulees: string[]; selections: Array<readonly string[]> };
  racine: ElementDeTest;
  /** Relit l'état : une nouvelle analyse, ou un changement du panneau, puis redessine comme l'application le fait. */
  actualiser(surcharge?: Partial<AnalyseRecue>): void;
}

function monter(constats: readonly Constat[] = constatsAlert, surcharge: Partial<AnalyseRecue> = {}): Banc {
  const envois: Banc['envois'] = { appliquer: [], annulees: [], selections: [] };
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
    causes: [], progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' as ElementChoisi } };
  const app = {
    etat,
    appliquer: (ids: readonly string[], liaisons: number) => envois.appliquer.push({ ids, liaisons }),
    selectionner: (layers: readonly string[]) => envois.selections.push(layers), ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {},
    annulerLaReponse: (question: string) => envois.annulees.push(question),
  };
  const vue = { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} };
  const panneau = monterLePanneau(app as never, vue as never);
  panneau.mettreAJour();
  return {
    panneau, etat, envois, racine: comme(panneau.element),
    actualiser(suite) {
      if (suite) etat.analyse = { ...etat.analyse, ...suite } as AnalyseRecue;
      panneau.mettreAJour();
    },
  };
}

const puces = (banc: Banc): ElementDeTest[] => banc.racine.querySelectorAll('.puce-element');
const puceDe = (banc: Banc, id: string): ElementDeTest => puces(banc).find((puce) => puce.dataset.element === id) as ElementDeTest;
const sections = (banc: Banc): ElementDeTest[] => banc.racine.querySelectorAll('.section-element');
const sectionDe = (banc: Banc, id: string): ElementDeTest => sections(banc).find((section) => section.dataset.element === id) as ElementDeTest;
const bande = (section: ElementDeTest): ElementDeTest => comme(section.querySelector('.bande-element'));
const nombre = (element: ElementDeTest): string => comme(element.querySelector('.nombre')).textContent;
const pied = (banc: Banc): ElementDeTest => comme(banc.racine.querySelector('.corrections-pied'));
const boutonDePied = (banc: Banc): ElementDeTest => comme(pied(banc).querySelector('.btn-primary'));
/** Le bouton Appliquer de chaque carte de corrections : le bouton bordé de sa rangée d'actions, qui dit aussi le nombre de liaisons. */
const boutonsDeCartes = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('.carte-constat-actions button').filter((bouton) => bouton.textContent.startsWith('Appliquer'));
const lignesDeCartes = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres'));
/** La case qui coche toute la carte : celle de l'en-tête de l'encart quand il a plusieurs lignes, sinon celle de sa ligne. */
const caseDeCarte = (carte: ElementDeTest): ElementDeTest => comme(carte.querySelector('.carte-constat-titres input') ?? lignesDeCartes(carte)[0].querySelector('input'));
const toutCocherGlobal = (banc: Banc): ElementDeTest => comme(pied(banc).querySelector('.cocher-global'));
/** Monte le panneau, puis coche tout par le bouton global du pied : les corrections arrivent décochées. */
function monterCoche(): Banc {
  const banc = monter();
  toutCocherGlobal(banc).clic();
  return banc;
}
const choisir = (banc: Banc, id: string): void => {
  puceDe(banc, id).clic();
};

const bloquant = (extra: Partial<Constat> = {}): Constat => ({
  id: 'C63:b', code: 'C63', type: 'bloquant', famille: 'tokens', variants: [], layers: [], faits: { genre: 'alias-supprime', variable: 'alert/x' }, ...extra,
} as Constat);

test('le sommaire commence par Tout, puis une puce par élément qui a des points, avec son nombre', () => {
  const banc = monter();
  assert.deepEqual(puces(banc).map((puce) => [puce.dataset.element, comme(puce.querySelector('.nombre')).textContent]), [['tout', '19'], ['couleurs', '14'], ['tailles', '1'], ['tokens', '3'], ['regles', '1']]);
  assert.deepEqual(puces(banc).map((puce) => puce.getAttribute('aria-pressed')), ['true', 'false', 'false', 'false', 'false']);
  // Les éléments tenus n'ont pas de puce.
  assert.equal(puceDe(banc, 'texte'), undefined);
  assert.equal(banc.racine.querySelector('.onglets'), null);
});

test('chaque puce d’élément porte un signe de 14 px en couleur', () => {
  const banc = monter();
  assert.equal(puceDe(banc, 'tout').querySelector('.signe'), null);
  for (const [id, teinte] of [['couleurs', 'signe-teinte-couleurs'], ['tailles', 'signe-teinte-tailles'], ['tokens', 'signe-teinte-tokens'], ['regles', 'signe-teinte-regles']] as const) {
    const signe = comme(puceDe(banc, id).querySelector('.signe'));
    assert.ok(signe.classes.has('signe-14'), id);
    assert.ok(signe.classes.has(teinte), id);
  }
});

test('« Tout » montre une section par élément qui a des points, puis les éléments tenus', () => {
  const banc = monter();
  assert.deepEqual(sections(banc).map((section) => section.dataset.element), ['couleurs', 'tailles', 'tokens', 'regles', 'texte', 'variants', 'a11y']);
  assert.deepEqual(sections(banc).map((section) => bande(section).classes.has('tenue')), [false, false, false, false, true, true, true]);
  assert.deepEqual(sections(banc).slice(0, 4).map((section) => nombre(section)), ['14', '1', '3', '1']);
});

test('la bande d’une section porte un signe de 24 px en couleur, le titre, le nombre de points et le chevron', () => {
  const banc = monter();
  const tailles = bande(sectionDe(banc, 'tailles'));
  const signe = comme(tailles.querySelector('.signe'));
  assert.ok(signe.classes.has('signe-24') && signe.classes.has('signe-teinte-tailles'));
  assert.equal(comme(tailles.querySelector('.titre')).textContent, 'Tailles et forme');
  assert.equal(nombre(tailles), '1');
  assert.ok(tailles.querySelector('.chevron-svg'));
  assert.equal(tailles.tagName, 'BUTTON');
});

test('un élément tenu : signe gris, titre, coche Tenu seule, ni chevron ni bouton', () => {
  const banc = monter();
  const texte = bande(sectionDe(banc, 'texte'));
  assert.equal(texte.tagName, 'DIV');
  assert.equal(texte.querySelector('.chevron-svg'), null);
  assert.equal(texte.querySelector('button'), null);
  const signe = comme(texte.querySelector('.signe'));
  assert.ok(signe.classes.has('signe-24'));
  assert.equal(signe.classes.has('signe-informe'), false);
  assert.ok(comme(texte.querySelector('.ico')).classes.has('ton-tenu'));
  assert.equal(texte.getAttribute('aria-label'), 'Texte, Tenu');
  assert.equal(texte.textContent.trim(), 'Texte');
});

test('une section s’ouvre d’elle-même jusqu’à cinq points et se replie au-delà', () => {
  const banc = monter();
  assert.deepEqual(['couleurs', 'tailles', 'tokens', 'regles'].map((id) => bande(sectionDe(banc, id)).getAttribute('aria-expanded')), ['false', 'true', 'true', 'true']);
  // Une section fermée ne dessine pas ses cartes.
  assert.equal(sectionDe(banc, 'couleurs').children.length, 1);
  assert.ok(sectionDe(banc, 'tailles').children.length > 1);
});

test('un clic sur la bande bascule la section, et le choix survit à une nouvelle analyse du même sujet', () => {
  const banc = monter();
  bande(sectionDe(banc, 'couleurs')).clic();
  assert.equal(bande(sectionDe(banc, 'couleurs')).getAttribute('aria-expanded'), 'true');
  bande(sectionDe(banc, 'tailles')).clic();
  assert.equal(bande(sectionDe(banc, 'tailles')).getAttribute('aria-expanded'), 'false');
  banc.actualiser({ identite: { sujet: 'Alert', generation: 2 } });
  assert.deepEqual(['couleurs', 'tailles'].map((id) => bande(sectionDe(banc, id)).getAttribute('aria-expanded')), ['true', 'false']);
  // Un autre sujet oublie le choix.
  banc.actualiser({ identite: { sujet: 'Button', generation: 3 } });
  assert.deepEqual(['couleurs', 'tailles'].map((id) => bande(sectionDe(banc, id)).getAttribute('aria-expanded')), ['false', 'true']);
});

test('dans une section : les cartes de corrections, puis les questions, puis ce qui reste à faire dans Figma', () => {
  const banc = monter();
  bande(sectionDe(banc, 'couleurs')).clic();
  const enfants = sectionDe(banc, 'couleurs').children.slice(1).filter((enfant) => !enfant.classes.has('section-actions'));
  const genre = (enfant: ElementDeTest): string => (enfant.dataset.question !== undefined || enfant.classes.has('question') ? 'question' : enfant.classes.has('carte-constat') && enfant.querySelector('.carte-constat-mot-neutre') === null ? 'a-faire' : 'correction');
  const lecture = enfants.map(genre);
  assert.deepEqual([...new Set(lecture)], ['correction', 'question', 'a-faire']);
  assert.equal(lecture.indexOf('question') > lecture.lastIndexOf('correction'), true);
  assert.equal(lecture.indexOf('a-faire') > lecture.lastIndexOf('question'), true);
  assert.deepEqual(['correction', 'question', 'a-faire'].map((sorte) => lecture.filter((vue) => vue === sorte).length), [2, 3, 9]);
  // Les cartes n'ajoutent aucun signe de sorte : un seul par bande. Le bouton Sélectionner porte le signe de la sélection de Figma.
  assert.equal(sectionDe(banc, 'couleurs').querySelectorAll('.signe').filter((signe) => !comme(signe.parent).classes.has('bouton-selectionner')).length, 1);
});

test('une puce choisie ne montre que son élément ; « Tout » le rend', () => {
  const banc = monter();
  choisir(banc, 'tailles');
  assert.deepEqual(sections(banc).map((section) => section.dataset.element), ['tailles']);
  assert.deepEqual(puces(banc).map((puce) => puce.getAttribute('aria-pressed')), ['false', 'false', 'true', 'false', 'false']);
  assert.equal(banc.etat.panneau.element, 'tailles');
  choisir(banc, 'tout');
  assert.equal(sections(banc).length, 7);
  assert.equal(banc.etat.panneau.element, 'tout');
});

test('le clavier reste sur la puce choisie et sur la bande basculée, que le dessin remplace', () => {
  const banc = monter();
  const actif = (): ElementDeTest => (globalThis as unknown as { document: { activeElement: ElementDeTest } }).document.activeElement;
  choisir(banc, 'tailles');
  assert.equal(actif().dataset.element, 'tailles');
  assert.ok(actif().classes.has('puce-element'));
  assert.ok(banc.racine.contains(actif()));
  choisir(banc, 'tout');
  bande(sectionDe(banc, 'couleurs')).clic();
  assert.ok(actif().classes.has('bande-element'));
  assert.equal(comme(actif().parent).dataset.element, 'couleurs');
  assert.ok(banc.racine.contains(actif()));
});

test('un élément choisi qui n’a plus de point retombe sur « Tout »', () => {
  const banc = monter();
  choisir(banc, 'regles');
  banc.actualiser({ constats: constatsAlert.filter((constat) => constat.famille !== 'regles') });
  assert.equal(sections(banc).length, 7);
  assert.equal(puceDe(banc, 'tout').getAttribute('aria-pressed'), 'true');
});

test('l’élément choisi s’ouvre même au-delà de cinq points', () => {
  const banc = monter();
  choisir(banc, 'couleurs');
  assert.equal(bande(sectionDe(banc, 'couleurs')).getAttribute('aria-expanded'), 'true');
});

test('les Bloquants viennent en tête de « Tout », hors des sections, et la puce de leur élément porte l’icône Bloquant', () => {
  const jeu = [...constatsAlert, bloquant()];
  const banc = monter(jeu);
  const enfants = comme(banc.panneau.liste).children;
  assert.ok(enfants[0].classes.has('en-tete-bloquants'));
  assert.equal(enfants[0].querySelectorAll('.carte-constat').length, 1);
  assert.ok(comme(enfants[0].querySelector('.carte-constat')).classes.has('ton-bloquant'));
  // La section de l'élément ne répète pas la carte Bloquant ; ses points la comptent.
  const tokens = sectionDe(banc, 'tokens');
  assert.equal(nombre(tokens), '4');
  assert.equal(tokens.querySelectorAll('.carte-constat').length, 3);
  assert.ok(puceDe(banc, 'tokens').querySelector('.ico.ton-bloquant'));
  assert.equal(puceDe(banc, 'couleurs').querySelector('.ico'), null);
  assert.equal(comme(puceDe(banc, 'tout').querySelector('.nombre')).textContent, '20');
  // La vue d'un élément garde ses Bloquants.
  choisir(banc, 'tokens');
  assert.equal(banc.racine.querySelector('.en-tete-bloquants'), null);
  assert.equal(banc.racine.querySelectorAll('.carte-constat.ton-bloquant').length, 1);
});

test('sans Bloquant, « Tout » n’a pas d’en-tête', () => {
  assert.equal(monter().racine.querySelector('.en-tete-bloquants'), null);
});

test('le résumé donne le nombre de points', () => {
  const banc = monter();
  assert.match(comme(banc.racine.querySelector('.arch-resume-titre')).textContent, /19 points/);
});

test('Appliquer sur une carte n’envoie que les lignes cochées de cette carte', () => {
  const banc = monterCoche();
  const tailles = sectionDe(banc, 'tailles');
  assert.equal(boutonsDeCartes(tailles).length, 1);
  boutonsDeCartes(tailles)[0].clic();
  assert.deepEqual(banc.envois.appliquer, [{ ids: ['cor:padding-x', 'cor:padding-y'], liaisons: 2 }]);
  // Une ligne décochée ne part pas.
  comme(lignesDeCartes(tailles)[0].querySelector('input')).clic();
  boutonsDeCartes(tailles)[0].clic();
  assert.deepEqual(banc.envois.appliquer[1], { ids: ['cor:padding-y'], liaisons: 1 });
});

test('Appliquer sur la carte des règles n’envoie que l’instance de règles, sans compter de liaison', () => {
  const banc = monterCoche();
  boutonsDeCartes(sectionDe(banc, 'regles'))[0].clic();
  assert.deepEqual(banc.envois.appliquer, [{ ids: ['cor:regles'], liaisons: 0 }]);
});

test('Appliquer d’une carte est inactif tant que rien n’y est coché, sans toucher aux autres cartes', () => {
  const banc = monter();
  const tailles = sectionDe(banc, 'tailles');
  assert.equal(boutonsDeCartes(tailles)[0].disabled, true);
  caseDeCarte(tailles).clic();
  assert.equal(boutonsDeCartes(tailles)[0].disabled, false);
  caseDeCarte(tailles).clic();
  assert.equal(boutonsDeCartes(tailles)[0].disabled, true);
  assert.equal(boutonsDeCartes(sectionDe(banc, 'regles'))[0].disabled, true);
  boutonsDeCartes(tailles)[0].clic();
  assert.deepEqual(banc.envois.appliquer, []);
});

test('chaque carte de corrections a son Appliquer dans sa rangée d’actions, la dernière place, et aucune case dans sa tête', () => {
  const banc = monter();
  bande(sectionDe(banc, 'couleurs')).clic();
  const cartes = sectionDe(banc, 'couleurs').querySelectorAll('.carte-constat').filter((carte) => carte.querySelector('input.case'));
  assert.equal(cartes.length >= 2, true);
  for (const carte of cartes) {
    assert.equal(carte.querySelector('.carte-constat-tete input'), null, 'la case est sur la ligne de l’encart');
    const rangee = comme(carte.querySelector('.carte-constat-actions'));
    assert.equal(carte.children[carte.children.length - 1], rangee);
    assert.equal(comme(rangee.querySelector('button')).textContent.startsWith('Appliquer'), true, 'le bouton bordé ouvre la rangée');
  }
});

test('une carte de corrections est toujours dépliée : sa tête n’a ni chevron ni bouton de repli', () => {
  const banc = monter();
  const carte = comme(sectionDe(banc, 'tailles').querySelector('.carte-constat'));
  assert.equal(carte.querySelector('.bloc-replier'), null);
  assert.equal(carte.querySelector('.carte-constat-tete button'), null);
  assert.ok(carte.querySelector('.carte-constat-encart'), 'l’encart est posé sans clic');
});

test('« Appliquer tout » envoie toutes les corrections cochées, de tous les éléments', () => {
  const banc = monterCoche();
  assert.equal(boutonDePied(banc).textContent, 'Appliquer tout');
  boutonDePied(banc).clic();
  assert.equal(banc.envois.appliquer.length, 1);
  assert.deepEqual([...banc.envois.appliquer[0].ids].sort(), ['cor:container', 'cor:icon', 'cor:padding-x', 'cor:padding-y', 'cor:regles', 'cor:texte:error', 'cor:texte:info', 'cor:texte:success', 'cor:texte:warning']);
  assert.equal(banc.envois.appliquer[0].liaisons, 8);
});

test('« Appliquer tout » écrit aussi ce que l’élément choisi ne montre pas, et le résumé le dit', () => {
  const banc = monterCoche();
  choisir(banc, 'tailles');
  const resume = comme(pied(banc).querySelector('.corrections-resume'));
  assert.match(resume.textContent, /^4 corrections cochées, dont 1 dans Tailles et forme/);
  boutonDePied(banc).clic();
  assert.equal(banc.envois.appliquer[0].ids.length, 9);
  assert.equal(banc.envois.appliquer[0].ids.includes('cor:icon'), true);
});

test('le résumé ne parle de part cachée que si une carte cochée n’est pas visible', () => {
  const banc = monterCoche();
  assert.doesNotMatch(comme(pied(banc).querySelector('.corrections-resume')).textContent, /dont/);
  choisir(banc, 'couleurs');
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^4 corrections cochées, dont 2 dans Couleurs/);
  // Les cartes des autres éléments décochées : plus rien de caché, plus de « dont ».
  choisir(banc, 'tailles');
  caseDeCarte(sectionDe(banc, 'tailles')).clic();
  choisir(banc, 'regles');
  caseDeCarte(sectionDe(banc, 'regles')).clic();
  choisir(banc, 'couleurs');
  assert.doesNotMatch(comme(pied(banc).querySelector('.corrections-resume')).textContent, /dont/);
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^2 corrections cochées/);
});

test('un élément sans carte cochée visible dit « aucune », jamais « dont 0 »', () => {
  const banc = monterCoche();
  choisir(banc, 'tokens');
  const texte = comme(pied(banc).querySelector('.corrections-resume')).textContent;
  assert.match(texte, /^4 corrections cochées, aucune dans Tokens du composant/);
  assert.doesNotMatch(texte, /dont 0/);
});

test('une case décochée dans une vue reste décochée dans l’autre', () => {
  const banc = monterCoche();
  choisir(banc, 'regles');
  caseDeCarte(sectionDe(banc, 'regles')).clic();
  choisir(banc, 'tout');
  boutonDePied(banc).clic();
  assert.equal(banc.envois.appliquer[0].ids.includes('cor:regles'), false);
});

test('le pied se recompte quand une case change et « Appliquer tout » s’éteint à zéro', () => {
  const banc = monterCoche();
  for (const id of ['tailles', 'regles']) {
    caseDeCarte(sectionDe(banc, id)).clic();
  }
  bande(sectionDe(banc, 'couleurs')).clic();
  for (let rang = 0; rang < sectionDe(banc, 'couleurs').querySelectorAll('.carte-constat').filter((candidate) => candidate.querySelector('input.case')).length; rang += 1) {
    caseDeCarte(sectionDe(banc, 'couleurs').querySelectorAll('.carte-constat').filter((candidate) => candidate.querySelector('input.case'))[rang]).clic();
  }
  assert.equal(comme(pied(banc).querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  assert.equal(boutonDePied(banc).disabled, true);
});

test('une question répondue garde sa carte avec Appliquer et Annuler la réponse, dans la section de son élément', () => {
  const question = constatsAlert.find((constat) => constat.question);
  assert.ok(question?.question);
  const reponse = { id: 'rep:1', sorte: 'liaison' as const, cible: { layer: question.layers[0], champ: 'fills' }, avant: null, apres: { nom: 'alert/colors/info/standard/title' }, aRelire: { regle: 'r', avant: null } };
  const banc = monter(constatsAlert, { repondues: { [question.question.id]: reponse } });
  bande(sectionDe(banc, 'couleurs')).clic();
  const ligne = sectionDe(banc, 'couleurs').querySelectorAll('.carte-constat').filter((carte) => carte.dataset.reponse !== undefined);
  assert.equal(ligne.length, 1);
  assert.ok(ligne[0].querySelectorAll('.carte-constat-reponse input').length > 0, 'les radios restent');
  assert.ok(ligne[0].querySelector('.carte-constat-valeurs'));
  assert.equal(boutonsDeCartes(ligne[0]).length, 1);
  const annuler = ligne[0].querySelectorAll('.carte-constat-actions .btn-texte').filter((bouton) => bouton.textContent.startsWith('Annuler'));
  assert.deepEqual(textes(annuler), ['Annuler la réponse']);
  annuler[0].clic();
  assert.deepEqual(banc.envois.annulees, [question.question.id]);
  // La correction tirée reste dans la carte, et les points ne changent pas.
  assert.equal(nombre(sectionDe(banc, 'couleurs')), '14');
});

test('une correction déjà écrite n’est plus un point', () => {
  const banc = monter(constatsAlert, { appliquees: ['cor:regles'] });
  assert.equal(bande(sectionDe(banc, 'regles')).classes.has('tenue'), true);
  assert.equal(puceDe(banc, 'regles'), undefined);
  assert.equal(comme(puceDe(banc, 'tout').querySelector('.nombre')).textContent, '18');
  assert.deepEqual(sections(banc).map((section) => section.dataset.element).slice(-4), ['texte', 'variants', 'regles', 'a11y']);
});

test('les constats ignorés se rangent sous « Ignorés », en fin de « Tout » et dans la vue de leur élément', () => {
  const ignore = constatsAlert.find((constat) => constat.famille === 'tokens') as Constat;
  const banc = monter(constatsAlert.filter((constat) => constat !== ignore), { tous: constatsAlert, ignores: [ignore.id] });
  const intertitre = banc.racine.querySelectorAll('.intertitre-structure h2');
  assert.deepEqual(textes(intertitre), ['Ignorés']);
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, 1);
  choisir(banc, 'couleurs');
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, 0);
  choisir(banc, 'tokens');
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, 1);
});

test('le composant sans token est un point de « Tokens du composant », avec sa carte en tête de ce qui reste à faire', () => {
  const banc = monter([], { sansTokens: true });
  assert.deepEqual(puces(banc).map((puce) => [puce.dataset.element, comme(puce.querySelector('.nombre')).textContent]), [['tout', '1'], ['tokens', '1']]);
  const tokens = sectionDe(banc, 'tokens');
  assert.equal(tokens.querySelectorAll('.carte-constat').length, 1);
  assert.equal(bande(sectionDe(banc, 'couleurs')).classes.has('tenue'), true);
});

test('les liaisons d’une préparation sont une carte de corrections de « Tokens du composant », avec son Appliquer', () => {
  const correction = { id: 'prep:1', sorte: 'liaison' as const, cible: { layer: 'alert:l:gauche', champ: 'paddingLeft' }, avant: null, apres: { nom: 'alert/sizes/padding-x' }, aRelire: { regle: 'r', avant: null } };
  const banc = monter([], { liaisons: { preparation: 'p', corrections: [correction], enAttente: [] } });
  assert.deepEqual(puces(banc).map((puce) => puce.dataset.element), ['tout', 'tokens']);
  toutCocherGlobal(banc).clic();
  const tokens = sectionDe(banc, 'tokens');
  assert.match(comme(tokens.querySelector('.carte-constat-phrase')).textContent, /^Lier les layers de Alert à leurs tokens/);
  boutonsDeCartes(tokens)[0].clic();
  assert.deepEqual(banc.envois.appliquer, [{ ids: ['prep:1'], liaisons: 1 }]);
});

test('une analyse périmée garde sommaire, sections et cartes sous la note, et la ligne du lot au-dessus', () => {
  const banc = monter(constatsAlert, { perimee: true, cause: 'document' });
  assert.notEqual(banc.racine.querySelector('.sommaire-elements'), null);
  assert.ok(sections(banc).length > 0);
  assert.ok(banc.racine.querySelectorAll('.carte-constat').length > 0);
  assert.match(banc.racine.textContent, /Les constats datent d’avant le changement\. Cliquez Actualiser pour relire\./);
  banc.actualiser({ lot: { resume: '8 layers liés', ecrites: 8, sautees: 0, appliquees: [] } });
  assert.ok(sections(banc).length > 0);
  assert.match(comme(banc.panneau.liste).textContent, /8 layers liés/);
  assert.match(comme(banc.panneau.liste).textContent, /Ctrl\+Z/);
});

/** La ligne du lot écrit, telle que le panneau périmé la montre : une réussite verte, ou une alerte du ton que le lot mérite. */
function ligneDuLot(lot: AnalyseRecue['lot']): ElementDeTest {
  const banc = monter(constatsAlert, { perimee: true, cause: 'ecriture', lot });
  return comme(comme(banc.panneau.liste).children[0]);
}

test('un lot entièrement écrit reste la ligne verte de réussite, avec son Ctrl+Z', () => {
  const ligne = ligneDuLot({ resume: '8 layers liés', ecrites: 8, sautees: 0, appliquees: [] });
  assert.ok(ligne.classes.has('resultat'));
  assert.match(ligne.textContent, /Ctrl\+Z/);
});

test('un lot écrit en partie est une alerte « à vérifier », pas une ligne verte', () => {
  const ligne = ligneDuLot({ resume: '2 layers liés. 1 correction sautée : 1 car le composant a changé depuis l’analyse.', ecrites: 2, sautees: 1, appliquees: [] });
  assert.equal(ligne.classes.has('resultat'), false);
  assert.ok(ligne.classes.has('alerte'));
  assert.ok(ligne.classes.has('ton-verifier'));
  assert.match(ligne.textContent, /1 correction sautée/);
  assert.match(ligne.textContent, /Ctrl\+Z/);
});

test('un lot où rien n’est écrit et des corrections sont sautées est une alerte bloquante, sans Ctrl+Z', () => {
  const ligne = ligneDuLot({ resume: 'Aucune correction écrite. 9 corrections sautées : 9 car Figma a refusé l’écriture.', ecrites: 0, sautees: 9, appliquees: [] });
  assert.equal(ligne.classes.has('resultat'), false);
  assert.ok(ligne.classes.has('alerte'));
  assert.ok(ligne.classes.has('ton-bloquant'));
  assert.match(ligne.textContent, /Aucune correction écrite/);
  assert.doesNotMatch(ligne.textContent, /Ctrl\+Z/);
});

test('un lot sans écriture ni saut est une information, pas une réussite', () => {
  const ligne = ligneDuLot({ resume: 'Aucune correction écrite', ecrites: 0, sautees: 0, appliquees: [] });
  assert.equal(ligne.classes.has('resultat'), false);
  assert.ok(ligne.classes.has('ton-info'));
});

test('sur une analyse périmée, aucun geste d’écriture ni d’Ignorer n’est actif ni envoyé ; Actualiser les rend', () => {
  const banc = monter(constatsAlert, { perimee: true, cause: 'document' });
  // Sélectionner ne change pas le document : il reste actif sur une analyse périmée (demande du mainteneur).
  const estSelectionner = (bouton: ElementDeTest): boolean => /^Sélectionn/.test(bouton.textContent ?? '');
  const tous = (): ElementDeTest[] => [
    ...banc.racine.querySelectorAll('.btn-texte').filter((bouton) => !bouton.classes.has('carte-constat-plus')), ...banc.racine.querySelectorAll('.btn-primary'),
    ...banc.racine.querySelectorAll('input'),
  ];
  const gestes = (): ElementDeTest[] => tous().filter((geste) => !estSelectionner(geste));
  assert.ok(gestes().length > 0);
  assert.equal(gestes().every((geste) => geste.disabled), true, 'tous les gestes d’écriture sont inactifs');
  assert.ok(tous().some((geste) => estSelectionner(geste) && !geste.disabled), 'Sélectionner reste actif');
  for (const geste of gestes()) geste.clic();
  assert.deepEqual(banc.envois.appliquer, []);
  banc.actualiser({ perimee: false, cause: null });
  assert.equal(gestes().some((geste) => !geste.disabled), true, 'la liste revient active');
  assert.equal(boutonsDeCartes(banc.racine).some((bouton) => !bouton.disabled) || toutCocherGlobal(banc).disabled === false, true);
});

test('pendant une écriture, la note et un pied inactif remplacent la liste', () => {
  const banc = monter(constatsAlert, { ecriture: { liaisons: 8, ids: [] } });
  assert.equal(sections(banc).length, 0);
  assert.match(comme(banc.panneau.liste).textContent, /Écriture de 8 liaisons en cours\./);
  assert.equal(boutonDePied(banc).disabled, true);
});

test('le sommaire et la liste sont deux hôtes durables que corps.ts peut masquer', () => {
  const banc = monter();
  const { sommaire, liste } = banc.panneau;
  comme(sommaire).hidden = true;
  comme(liste).hidden = true;
  banc.actualiser();
  assert.equal(banc.panneau.sommaire, sommaire);
  assert.equal(banc.panneau.liste, liste);
  assert.equal(comme(sommaire).hidden, true);
  assert.equal(comme(liste).hidden, true);
});

test('le passage par un résultat provisoire puis au final garde les sections ouvertes ou fermées par le designer', () => {
  const banc = monter();
  bande(sectionDe(banc, 'couleurs')).clic();
  bande(sectionDe(banc, 'tailles')).clic();
  banc.actualiser({ statut: 'provisoire' });
  banc.actualiser({ statut: 'complete' });
  assert.deepEqual(['couleurs', 'tailles'].map((id) => bande(sectionDe(banc, id)).getAttribute('aria-expanded')), ['true', 'false']);
});

test('le défilement du panneau se rend après le redessin, même quand le redessin le ramène à zéro', () => {
  const banc = monter();
  const pile = comme(banc.racine.children[0]);
  const remplacer = pile.replaceChildren.bind(pile);
  pile.replaceChildren = (...enfants) => {
    (banc.racine as unknown as { scrollTop: number }).scrollTop = 0;
    remplacer(...enfants);
  };
  (banc.racine as unknown as { scrollTop: number; scrollLeft: number }).scrollTop = 240;
  (banc.racine as unknown as { scrollLeft: number }).scrollLeft = 12;
  banc.actualiser({ statut: 'complete' });
  assert.equal((banc.racine as unknown as { scrollTop: number }).scrollTop, 240);
  assert.equal((banc.racine as unknown as { scrollLeft: number }).scrollLeft, 12);
});

test('pendant le provisoire, le panneau montre les constats avec la barre, Annuler et la mention, sans section tenue ni pied', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  assert.ok(sections(banc).length > 0, 'les constats provisoires sont rangés par section');
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false, 'aucune section tenue');
  assert.equal(banc.racine.querySelector('.corrections-pied'), null, 'le pied des corrections est masqué');
  assert.equal(banc.racine.querySelector('.jauge')?.getAttribute('aria-valuenow'), '0.35', 'la jauge rend la fraction lue');
  assert.match(banc.racine.textContent, /Lecture des composants imbriqués, 19 points/);
  assert.match(banc.racine.textContent, /Annuler/);
  assert.match(banc.racine.textContent, /L’analyse des composants imbriqués est en cours\. D’autres points peuvent s’ajouter\./);
  assert.doesNotMatch(banc.racine.textContent, /s’afficheront à la fin/);
});

test('au final, la mention, la barre, Annuler, les sections tenues et le pied reviennent ou disparaissent', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  banc.actualiser({ statut: 'complete', progression: null });
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.doesNotMatch(banc.racine.textContent, /composants imbriqués est en cours/);
  assert.doesNotMatch(banc.racine.textContent, /Annuler/);
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), true);
  assert.notEqual(banc.racine.querySelector('.corrections-pied'), null);
});

test('après Annuler pendant le provisoire, le panneau montre l’écran annulé et plus les constats provisoires', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  banc.actualiser({ statut: 'annulee', constats: [], tous: [], variants: [], progression: null });
  assert.equal(sections(banc).length, 0);
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.match(banc.racine.textContent, /L’analyse a été annulée\./);
  assert.match(banc.racine.textContent, /Aucun constat n’a été rendu\./);
  assert.doesNotMatch(banc.racine.textContent, /composants imbriqués est en cours/);
});

test('après l’arrêt du moteur pendant le provisoire, le panneau montre l’écran arrêté et plus les constats provisoires', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  const bloquantDuMoteur = { id: 'C42:0', code: 'C42', type: 'bloquant', famille: 'export', variants: [], layers: [], faits: { message: 'boum' } } as Constat;
  banc.actualiser({ statut: 'arretee', constats: [bloquantDuMoteur], tous: [bloquantDuMoteur], variants: [], progression: null });
  assert.equal(sections(banc).length, 0);
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.equal(banc.racine.querySelector('.corrections-pied'), null);
  assert.match(banc.racine.textContent, /L’analyse s’est arrêtée\./);
  assert.match(banc.racine.textContent, /Message de l’exporteur : boum/);
  assert.match(banc.racine.textContent, /Aucun autre contrôle n’a été fait\./);
  assert.doesNotMatch(banc.racine.textContent, /composants imbriqués est en cours/);
});

test('le final partielle après le provisoire montre la bannière de ses causes et le pied, sans section tenue', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  banc.actualiser({ statut: 'partielle', progression: null, causes: [{ cause: 'layers', lus: 2000, total: 2640 }] });
  assert.deepEqual(textes(banc.racine.querySelectorAll('ul.causes li')), ['Le moteur a lu 2 000 layers sur 2 640.']);
  assert.match(banc.racine.textContent, /Analyse partielle\./);
  assert.match(banc.racine.textContent, /Les constats portent sur la partie lue\./);
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.doesNotMatch(banc.racine.textContent, /composants imbriqués est en cours/);
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false);
  assert.notEqual(banc.racine.querySelector('.corrections-pied'), null);
});

const LIGNES_DES_CAUSES = {
  variants: ['Le moteur a lu 54 variantes sur 90.', { cause: 'variants', lus: 54, total: 90 }],
  layers: ['Le moteur a lu 2 000 layers sur 2 640.', { cause: 'layers', lus: 2000, total: 2640 }],
  moteurSansTotal: ['Le moteur n’a pas lu tout le composant.', { cause: 'layers', lus: 2000, total: null }],
  lectures: ['3 lectures ont échoué.', { cause: 'lectures', nombre: 3 }],
  regles: ['Les règles d’utilisation n’ont pas pu être lues.', { cause: 'regles' }],
  niveau: ['Le niveau du fichier n’a pas pu être lu. Le niveau AA s’applique.', { cause: 'niveau' }],
  ignores: ['Les constats ignorés n’ont pas pu être lus. Ils s’affichent de nouveau.', { cause: 'ignores' }],
  declarationIllisible: ['La déclaration rangée dans ce fichier est illisible.', { cause: 'declaration', etat: 'illisible' }],
  declarationFuture: ['La déclaration rangée dans ce fichier est illisible. Elle vient d’une version plus récente d’UCM Architect.', { cause: 'declaration', etat: 'future' }],
  catalogueNomme: ['Activez la library « UCM Tokens » dans les libraries du fichier (Assets, Libraries), puis cliquez Actualiser.', { cause: 'catalogue', library: 'UCM Tokens' }],
  catalogueSansNom: ['Activez la library de tokens dans les libraries du fichier (Assets, Libraries), puis cliquez Actualiser.', { cause: 'catalogue', library: null }],
} as const;

for (const [nom, [ligne, cause]] of Object.entries(LIGNES_DES_CAUSES)) {
  test(`une analyse partielle dit la cause « ${nom} » en une ligne, sans section tenue`, () => {
    const banc = monter(constatsAlert, { statut: 'partielle', causes: [cause] });
    assert.deepEqual(textes(banc.racine.querySelectorAll('ul.causes li')), [ligne]);
    assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false);
  });
}

test('une analyse partielle cumule une ligne par cause, dans l’ordre du message, et ne dit jamais « N lus sur N »', () => {
  const causes = [LIGNES_DES_CAUSES.variants[1], LIGNES_DES_CAUSES.lectures[1], LIGNES_DES_CAUSES.regles[1], LIGNES_DES_CAUSES.niveau[1], LIGNES_DES_CAUSES.ignores[1]];
  const banc = monter(constatsAlert, { statut: 'partielle', causes });
  assert.deepEqual(textes(banc.racine.querySelectorAll('ul.causes li')), [LIGNES_DES_CAUSES.variants[0], LIGNES_DES_CAUSES.lectures[0], LIGNES_DES_CAUSES.regles[0], LIGNES_DES_CAUSES.niveau[0], LIGNES_DES_CAUSES.ignores[0]]);
  const egal = monter(constatsAlert, { statut: 'partielle', causes: [{ cause: 'variants', lus: 90, total: 90 }, { cause: 'layers', lus: 300, total: 300 }] });
  assert.deepEqual(textes(egal.racine.querySelectorAll('ul.causes li')), ['Le moteur n’a pas lu toutes les variantes.', 'Le moteur n’a pas lu tout le composant.']);
});

test('une analyse partielle sans constat ne dit pas « aucun constat » et ne montre aucune section tenue', () => {
  const banc = monter([], { statut: 'partielle', causes: [LIGNES_DES_CAUSES.regles[1]], tous: [] });
  assert.doesNotMatch(banc.racine.textContent, /Aucun constat sur/);
  assert.equal(sections(banc).length, 0);
});

test('tous les constats ignorés : le panneau dit « Aucun constat visible, N ignorés. » et garde « Ne plus ignorer »', () => {
  const ignorables = constatsAlert.filter((constat) => constat.type !== 'info');
  const banc = monter([], { tous: constatsAlert, ignores: ignorables.map((constat) => constat.id) });
  assert.equal(comme(banc.racine.querySelector('.vide-ignores')).textContent, `Aucun constat visible, ${ignorables.length} ignorés.`);
  assert.doesNotMatch(banc.racine.textContent, /Aucun constat sur/);
  assert.deepEqual(textes(banc.racine.querySelectorAll('.intertitre-structure h2')), ['Ignorés']);
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, ignorables.length);
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette .btn-texte').length >= ignorables.length, true);
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false);
  assert.equal(banc.racine.querySelector('.corrections-pied'), null);
});

test('ignorer le dernier constat garde la liste des ignorés, au singulier pour un seul', () => {
  const dernier = constatsAlert[0];
  const banc = monter([dernier]);
  assert.equal(banc.racine.querySelector('.vide-ignores'), null);
  banc.actualiser({ constats: [], tous: [dernier], ignores: [dernier.id] });
  assert.equal(comme(banc.racine.querySelector('.vide-ignores')).textContent, 'Aucun constat visible, 1 ignoré.');
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, 1);
  assert.doesNotMatch(banc.racine.textContent, /Aucun constat sur/);
  banc.actualiser({ constats: [dernier], ignores: [] });
  assert.equal(banc.racine.querySelector('.vide-ignores'), null);
});

test('sans constat ni ignoré, l’alerte « Aucun constat » reste', () => {
  const banc = monter([]);
  assert.match(banc.racine.textContent, /Aucun constat sur/);
  assert.equal(banc.racine.querySelector('.vide-ignores'), null);
});

test('un Actualiser refusé pendant une écriture garde le verrou, dit pourquoi et laisse Appliquer tout inactif', () => {
  const banc = monter();
  toutCocherGlobal(banc).clic();
  noterLEnvoi(banc.etat as never, ['cor:padding-x'], 2);
  banc.actualiser();
  assert.equal(boutonDePied(banc).disabled, true);
  recevoirUneAnalyse(banc.etat as never, { type: 'occupe', analyse: IDENTITE, demande: 7 });
  banc.actualiser();
  assert.notEqual(banc.etat.analyse.ecriture, null, 'l’écriture continue');
  assert.equal(boutonDePied(banc).disabled, true, 'Appliquer tout reste inactif');
  assert.match(banc.racine.textContent, /Une opération est déjà en cours\./);
  assert.match(banc.racine.textContent, /L’écriture continue\. Actualisez quand elle est finie\./);
  recevoirUneAnalyse(banc.etat as never, { type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 1, sautees: [], resume: 'Fait.' } as never);
  banc.actualiser();
  assert.equal(banc.etat.analyse.ecriture, null);
  assert.doesNotMatch(banc.racine.textContent, /Une opération est déjà en cours\./);
});

test('une écriture refusée pour occupe n’a rien écrit : le verrou tombe et aucune alerte ne parle d’écriture', () => {
  const banc = monter();
  noterLEnvoi(banc.etat as never, ['cor:padding-x'], 2);
  recevoirUneAnalyse(banc.etat as never, { type: 'occupe', analyse: IDENTITE });
  banc.actualiser();
  assert.equal(banc.etat.analyse.ecriture, null);
  assert.doesNotMatch(banc.racine.textContent, /L’écriture continue/);
});

test('une péremption pendant le provisoire garde les constats consultables sous l’alerte périmée, sans barre, mention, tenue ni pied', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  banc.actualiser({ perimee: true, cause: 'document' });
  assert.ok(sections(banc).length > 0);
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false);
  assert.equal(banc.racine.querySelector('.corrections-pied'), null);
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.match(banc.racine.textContent, /Le composant a changé depuis l’analyse\./);
  assert.match(banc.racine.textContent, /Cliquez Actualiser pour relire\./);
  assert.match(banc.racine.textContent, /19 points/);
  assert.doesNotMatch(banc.racine.textContent, /composants imbriqués est en cours|Annuler|analysé à/);
  assert.ok(boutonsDeCartes(banc.racine).length > 0);
  assert.equal(boutonsDeCartes(banc.racine).every((bouton) => bouton.disabled), true, 'aucune écriture possible');
});

test('une péremption pendant en-cours remplace la progression par l’alerte périmée', () => {
  const banc = monter([], { statut: 'en-cours', progression: { lus: 5, total: 11, phase: 'releve', fraction: 0.14 } });
  banc.actualiser({ perimee: true, cause: 'document' });
  assert.equal(banc.racine.querySelector('.jauge'), null);
  assert.match(banc.racine.textContent, /Le composant a changé depuis l’analyse\./);
  assert.doesNotMatch(banc.racine.textContent, /Annuler|s’afficheront à la fin/);
});

/* ---------- La section Informations (U5) ---------- */

const LAYER = (alertCorrections as unknown as { calques: Array<{ id: string; nom: string }> }).calques[0];
const NOM_DES_VARIANTS = alertCorrections.sujet.variants.map((variant) => variant.nom);
const informations = (): Constat[] => [
  { id: 'C53', code: 'C53', type: 'info', famille: 'contraste', variants: [NOM_DES_VARIANTS[0]], layers: [], faits: { variantsExclus: 1 } },
  { id: 'C49:degrade', code: 'C49', type: 'info', famille: 'contraste', variants: NOM_DES_VARIANTS.slice(0, 2), layers: [LAYER.id], limite: true, faits: { cause: 'degrade', champ: 'fills', usage: 'texte', calque: LAYER.nom } },
  { id: 'C49:borne', code: 'C49', type: 'info', famille: 'contraste', variants: [], layers: [], limite: true, faits: { borne: 5000, combinaisonsMesurees: 5000, combinaisonsNonMesurees: 12 } },
];
const sectionDesInformationsOuNull = (banc: Banc): ElementDeTest | null => banc.racine.querySelectorAll('.section-element').find((section) => section.dataset.element === 'informations') ?? null;
const sectionDesInformations = (banc: Banc): ElementDeTest => comme(sectionDesInformationsOuNull(banc));
const lignes = (banc: Banc): ElementDeTest[] => sectionDesInformations(banc).querySelectorAll('.carte-constat');

test('la section Informations vient en dernier, repliée, avec son nombre et un signe gris', () => {
  const banc = monter([...constatsAlert, ...informations()]);
  const toutes = sections(banc);
  assert.equal(toutes[toutes.length - 1], sectionDesInformations(banc));
  const laBande = bande(sectionDesInformations(banc));
  assert.equal(laBande.tagName, 'BUTTON');
  assert.equal(laBande.getAttribute('aria-expanded'), 'false');
  assert.equal(comme(laBande.querySelector('.titre')).textContent, 'Informations');
  assert.equal(nombre(laBande), '3');
  assert.ok(laBande.querySelector('.chevron-svg'));
  const signe = comme(laBande.querySelector('.signe'));
  assert.ok(signe.classes.has('signe-24'));
  assert.equal(signe.classes.has('signe-informe'), false);
  // Repliée, elle ne dessine pas ses lignes.
  assert.equal(lignes(banc).length, 0);
});

test('une information ne compte ni dans « Tout », ni dans le sommaire, ni dans le résumé, ni dans les cartes', () => {
  const banc = monter([...constatsAlert, ...informations()]);
  assert.deepEqual(puces(banc).map((puce) => [puce.dataset.element, comme(puce.querySelector('.nombre')).textContent]), [['tout', '19'], ['couleurs', '14'], ['tailles', '1'], ['tokens', '3'], ['regles', '1']]);
  assert.match(comme(banc.racine.querySelector('.arch-resume-titre')).textContent, /19 points/);
  bande(sectionDesInformations(banc)).clic();
  assert.equal(banc.racine.querySelectorAll('.bloc.ton-info').length, 0);
  assert.equal(banc.racine.querySelectorAll('.carte-constat-muette').length, 0);
});

test('ouverte, la section montre une carte par information : tête Information, phrase, ligne Où, sans geste ni chevron', () => {
  const banc = monter([...constatsAlert, ...informations()]);
  bande(sectionDesInformations(banc)).clic();
  assert.equal(bande(sectionDesInformations(banc)).getAttribute('aria-expanded'), 'true');
  const toutes = lignes(banc);
  assert.equal(toutes.length, 3);
  const phrase = (carte: ElementDeTest): string => comme(carte.querySelector('.carte-constat-phrase')).textContent;
  assert.match(phrase(toutes[0]), /^Alertinfostandard est désactivée\. Le contraste et la taille de leur cible ne sont pas contrôlés\./);
  assert.match(phrase(toutes[1]), new RegExp(`^Contraste non mesuré : le fill du layer ${LAYER.nom} est un dégradé\.`));
  assert.match(phrase(toutes[2]), /^12 paires de couleurs non mesurées sur 5012\.$/);
  assert.ok(toutes[1].querySelector('.carte-constat-ou'));
  assert.equal(toutes[2].querySelector('.carte-constat-ou'), null);
  for (const carte of toutes) {
    assert.ok(carte.classes.has('ton-info'));
    assert.equal(comme(carte.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'Information');
    assert.equal(carte.querySelector('.carte-constat-geste'), null, 'une information n’a pas de geste');
    assert.equal(carte.querySelector('.bloc-replier'), null);
    assert.equal(carte.querySelectorAll('.chevron-svg').length, carte.querySelectorAll('.mention .chevron-svg').length + carte.querySelectorAll('.carte-constat-chevron').length);
  }
});

test('Sélectionner n’existe que sur une information qui vise des layers, et sélectionne ces layers', () => {
  const banc = monter([...constatsAlert, ...informations()]);
  bande(sectionDesInformations(banc)).clic();
  const [exclus, degrade, borne] = lignes(banc);
  assert.equal(exclus.querySelector('.carte-constat-actions'), null);
  assert.equal(borne.querySelector('.carte-constat-actions'), null);
  const bouton = comme(degrade.querySelector('.carte-constat-actions button'));
  assert.equal(bouton.textContent.trim(), 'Sélectionner');
  bouton.clic();
  assert.deepEqual(banc.envois.selections, [[LAYER.id]]);
  // Les layers sont sélectionnés par le plugin : le bouton le dit, et la section reste ouverte.
  const apres = comme(lignes(banc)[1].querySelector('.carte-constat-actions button'));
  assert.equal(apres.textContent.trim(), 'Sélectionnés');
  assert.equal(apres.disabled, true);
  assert.equal(bande(sectionDesInformations(banc)).getAttribute('aria-expanded'), 'true');
});

test('la section Informations reste ouverte à une nouvelle analyse du même sujet et se replie quand le sujet change', () => {
  const banc = monter([...constatsAlert, ...informations()]);
  bande(sectionDesInformations(banc)).clic();
  banc.actualiser({ identite: { sujet: 'Alert', generation: 2 } });
  assert.equal(bande(sectionDesInformations(banc)).getAttribute('aria-expanded'), 'true');
  banc.actualiser({ identite: { sujet: 'Button', generation: 3 } });
  assert.equal(bande(sectionDesInformations(banc)).getAttribute('aria-expanded'), 'false');
});

test('sans information, la section n’existe pas ; une puce d’élément ne la montre pas', () => {
  const banc = monter();
  assert.equal(sectionDesInformationsOuNull(banc), null);
  const avec = monter([...constatsAlert, ...informations()]);
  choisir(avec, 'tailles');
  assert.equal(sectionDesInformationsOuNull(avec), null);
});

test('des informations seules : tous les éléments sont tenus, la section Informations suit, le sommaire est vide', () => {
  const banc = monter(informations());
  assert.equal(banc.racine.querySelector('.sommaire-elements'), null);
  assert.deepEqual(sections(banc).map((section) => section.dataset.element), ['couleurs', 'tailles', 'texte', 'tokens', 'variants', 'regles', 'a11y', 'informations']);
  assert.equal(nombre(bande(sectionDesInformations(banc))), '3');
});

test('un constat info déjà ignoré n’apparaît pas sous « Ignorés »', () => {
  const infos = informations();
  const banc = monter(constatsAlert, { tous: [...constatsAlert, ...infos], ignores: [infos[0].id] });
  assert.equal(banc.racine.querySelectorAll('.intertitre-structure').length, 0);
  assert.equal(sectionDesInformationsOuNull(banc), null);
});

const casesDe = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('input.case');
const boutonsTexte = (racine: ElementDeTest): string[] => textes(racine.querySelectorAll('.section-actions .btn-texte'));

test('à l’arrivée aucune case n’est cochée, le pied le dit et Appliquer tout est inactif', () => {
  const banc = monter();
  const cases = casesDe(banc.racine);
  assert.equal(cases.length > 0, true);
  assert.equal(cases.filter((element) => element.checked).length, 0);
  assert.equal(cases.filter((element) => element.indeterminate).length, 0);
  assert.equal(comme(pied(banc).querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  assert.equal(boutonDePied(banc).disabled, true);
  boutonDePied(banc).clic();
  assert.deepEqual(banc.envois.appliquer, []);
});

test('un nouveau résultat du même sujet décoche les corrections conservées et ajoutées', () => {
  const banc = monterCoche();
  const regles = constatsAlert.find((constat) => constat.correction?.sorte === 'regles');
  assert.ok(regles?.correction);
  const ajoutee: Constat = { ...regles, id: 'regles:nouvelles', correction: { ...regles.correction, id: 'cor:regles:nouvelles' } };
  const constats = [...constatsAlert, ajoutee];
  recevoirUneAnalyse(banc.etat as never, {
    type: 'analyse', analyse: { ...IDENTITE, generation: 2 }, statut: 'complete', constats,
    variants: alertCorrections.sujet.variants, lecture: null, sansTokens: false,
  });
  banc.actualiser();
  choisir(banc, 'couleurs');
  assert.ok(casesDe(banc.racine).length > 0);
  assert.ok(casesDe(banc.racine).every((element) => !element.checked && !element.indeterminate));
  choisir(banc, 'regles');
  assert.equal(boutonsDeCartes(banc.racine).length, 2);
  assert.ok(casesDe(banc.racine).every((element) => !element.checked && !element.indeterminate));
  assert.equal(comme(pied(banc).querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  assert.equal(boutonDePied(banc).disabled, true);
  boutonDePied(banc).clic();
  assert.equal(banc.envois.appliquer.length, 0);
  toutCocherGlobal(banc).clic();
  boutonDePied(banc).clic();
  assert.ok(banc.envois.appliquer[0].ids.includes(ajoutee.correction!.id), 'la correction ajoutée est cochable');
});

test('la réponse à une question arrive cochée et garde les coches du designer', () => {
  const question = constatsAlert.find((constat) => constat.question);
  assert.ok(question?.question);
  const banc = monterCoche();
  boutonDePied(banc).clic();
  const avant = banc.envois.appliquer[0];
  const correction = {
    id: 'rep:decochage', sorte: 'liaison' as const, cible: { layer: question.layers[0], champ: 'fills' }, avant: null,
    apres: { nom: 'alert/colors/info/standard/title' }, aRelire: { regle: 'r', avant: null },
  };
  recevoirUneAnalyse(banc.etat as never, { type: 'question-repondue', analyse: IDENTITE, question: question.question.id, correction });
  banc.actualiser();
  choisir(banc, 'couleurs');
  const carte = sectionDe(banc, 'couleurs').querySelectorAll('.carte-constat').find((element) => element.textContent.includes(correction.apres.nom.replace('alert/', '')));
  assert.ok(carte);
  const cases = casesDe(carte);
  assert.ok(cases.length > 0);
  assert.ok(cases.every((element) => element.checked));
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^5 corrections cochées/);
  boutonDePied(banc).clic();
  assert.deepEqual([...banc.envois.appliquer[1].ids].sort(), [...avant.ids, correction.id].sort());
  caseDeCarte(carte).clic();
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^4 corrections cochées/);
  boutonDePied(banc).clic();
  assert.deepEqual(banc.envois.appliquer[2], avant, 'seules les anciennes coches partent');
});

test('chaque section qui a des cases porte Tout cocher et Tout décocher sous sa bande ; les autres n’en ont pas', () => {
  const banc = monter();
  bande(sectionDe(banc, 'couleurs')).clic();
  for (const id of ['couleurs', 'tailles', 'regles']) {
    const section = sectionDe(banc, id);
    assert.deepEqual(boutonsTexte(section), ['Tout cocher', 'Tout décocher'], id);
    assert.equal(section.children.indexOf(comme(section.querySelector('.section-actions'))), 1, id);
  }
  // La section Tokens n'a que des constats à faire dans Figma : aucune case.
  assert.equal(sectionDe(banc, 'tokens').querySelector('.section-actions'), null);
  assert.equal(sectionDe(banc, 'texte').querySelector('.section-actions'), null);
});

test('« Tout cocher » d’une section ne coche que ses cases, « Tout décocher » les vide', () => {
  const banc = monter();
  const tailles = sectionDe(banc, 'tailles');
  comme(tailles.querySelectorAll('.section-actions .btn-texte')[0]).clic();
  assert.equal(casesDe(tailles).every((element) => element.checked), true);
  assert.equal(casesDe(sectionDe(banc, 'regles')).some((element) => element.checked), false);
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^1 correction cochée/);
  boutonDePied(banc).clic();
  assert.deepEqual([...banc.envois.appliquer[0].ids].sort(), ['cor:padding-x', 'cor:padding-y']);
  comme(sectionDe(banc, 'tailles').querySelectorAll('.section-actions .btn-texte')[1]).clic();
  assert.equal(casesDe(sectionDe(banc, 'tailles')).some((element) => element.checked), false);
  assert.equal(comme(pied(banc).querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  assert.equal(boutonDePied(banc).disabled, true);
});

test('« Tout cocher » du pied coche toutes les corrections du panneau, même celles que la vue cache', () => {
  const banc = monter();
  choisir(banc, 'tailles');
  toutCocherGlobal(banc).clic();
  assert.match(comme(pied(banc).querySelector('.corrections-resume')).textContent, /^4 corrections cochées, dont 1 dans Tailles et forme/);
  assert.equal(boutonDePied(banc).disabled, false);
  choisir(banc, 'tout');
  assert.equal(casesDe(banc.racine).filter((element) => !element.checked).length, 0);
});

test('une déclaration annoncée illisible ou plus récente est dite sous une analyse complète, une seule fois quand l’analyse la dit déjà', () => {
  for (const architecture of ['illisible', 'future'] as const) {
    const banc = monter([], { statut: 'complete', tous: [] });
    (banc.etat as unknown as { architecture: string }).architecture = architecture;
    banc.actualiser();
    const attendu = architecture === 'future' ? LIGNES_DES_CAUSES.declarationFuture[0] : LIGNES_DES_CAUSES.declarationIllisible[0];
    assert.equal(banc.racine.textContent.includes(attendu), true, architecture);
    const avecLaCause = monter([], { statut: 'partielle', tous: [], causes: [{ cause: 'declaration', etat: architecture }] });
    (avecLaCause.etat as unknown as { architecture: string }).architecture = architecture;
    avecLaCause.actualiser();
    assert.equal(avecLaCause.racine.textContent.split(attendu).length - 1, 1, 'la cause suffit : pas de seconde alerte');
  }
});

test('Q-F89-14 : quand plusieurs états se superposent, un seul écran suit l’ordre arrêtée, annulée, périmée, partielle, complète', () => {
  const partielle = { statut: 'partielle', causes: [LIGNES_DES_CAUSES.regles[1]] } as const;
  const bannieres = (banc: Banc): string => textes(banc.racine.querySelectorAll('.alerte-titre')).join('|');
  const seule = monter(constatsAlert, partielle);
  assert.match(bannieres(seule), /Analyse partielle\./);
  assert.doesNotMatch(bannieres(seule), /a changé/);
  const perimeeEtPartielle = monter(constatsAlert, { ...partielle, perimee: true, cause: 'document' });
  assert.match(bannieres(perimeeEtPartielle), /Le composant a changé depuis l’analyse\./);
  assert.doesNotMatch(bannieres(perimeeEtPartielle), /Analyse partielle\./, 'la partielle cède à la périmée');
  assert.equal(perimeeEtPartielle.racine.querySelectorAll('.section-element').length > 0, true, 'la liste reste sous la note');
  const arretee = monter(constatsAlert, { statut: 'arretee', perimee: true, causes: partielle.causes });
  assert.match(bannieres(arretee), /L’analyse s’est arrêtée\./);
  assert.doesNotMatch(bannieres(arretee), /a changé|partielle/);
  const annulee = monter(constatsAlert, { statut: 'annulee', perimee: true, causes: partielle.causes });
  assert.match(bannieres(annulee), /L’analyse a été annulée\./);
  assert.doesNotMatch(bannieres(annulee), /a changé|partielle/);
});

test('N-23 : le provisoire dessine les cartes de corrections et de règles, sans case active ni pied, et le final les remplace', () => {
  const banc = monter(constatsAlert, { statut: 'provisoire', progression: { lus: 11, total: 11, phase: 'imbriques', fraction: 0.35 } });
  const cartesProvisoires = boutonsDeCartes(banc.racine);
  assert.ok(cartesProvisoires.length > 0, 'les cartes de corrections sont dessinées');
  assert.ok(cartesProvisoires.every((bouton) => bouton.disabled === true), 'aucune carte n’autorise l’écriture');
  const casesActives = banc.racine.querySelectorAll('input').filter((champ) => champ.disabled !== true);
  assert.equal(casesActives.length, 0, 'aucune case n’est active');
  assert.equal(banc.racine.querySelector('.corrections-pied'), null);
  assert.equal(sections(banc).some((section) => bande(section).classes.has('tenue')), false);
  banc.actualiser({ statut: 'complete', progression: null });
  assert.ok(boutonsDeCartes(banc.racine).length >= cartesProvisoires.length, 'le final garde les cartes');
  assert.ok(boutonsDeCartes(banc.racine).every((bouton) => bouton.disabled === true), 'aucune case n’est cochée : Appliquer reste inactif');
  assert.notEqual(banc.racine.querySelector('.corrections-pied'), null);
});
