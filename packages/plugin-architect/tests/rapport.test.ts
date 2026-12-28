/**
 * Le rapport d'analyse. Côté sandbox : `preparer-le-rapport` rend la capture d'un nœud sans rien écrire, et `rapport-echoue`
 * pour un nœud absent ou une lecture qui lève. Côté interface : le lien, sa préparation, le téléchargement et l'échec.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import type { PluginMessage } from '../src/messages';
import type { MessageDeRapport } from '../src/messages/rapport';
import { NOM_DU_PRODUIT } from '../src/ui/textes';
import { mesuresDuModeTokens, type CaptureArchitect } from '../src/sandbox/capture';
import { mesurerUnePhaseDeTokens, oublierLesPassagesDuModeTokens } from '../src/lecture';
import { contenuDuRapportDeTokens, nomDuRapportDeTokens } from '../src/ui/telechargement';
import type { Contexte } from '../src/sandbox/contexte';
import { DOMAINES, tableDesTypes } from '../src/sandbox/index';
import { traiter, lireLesDonneesDuRapport } from '../src/sandbox/rapport';
import { reinitialiserLAnalyse, traiter as analyser } from '../src/sandbox/analyse';
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { traiterAvec, oublierLaLectureGardee, catalogueDeLaDerniereLectureLibre } from '../src/sandbox/structure';
import { controlerLesAliasAttendus, type CatalogueDeReference, type RegleDAlias } from '@ucm-kit/core/controles';
import { accesDeStructure } from './outils/accesDeStructure';
import { creerApplication, DELAI_DU_RAPPORT_DE_TOKENS_MS, DELAI_DU_RAPPORT_DU_COMPOSANT_MS } from '../src/ui/application';
import { monterLePanneau } from '../src/ui/analyse';
import { monterStructure } from '../src/ui/structure';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import { creerLesMesuresDuPanneau, monterLeRapportDeTokens } from '../src/ui/structure/rapport';
import { contenuDuRapport, nomDuRapport } from '../src/ui/analyse/rapport';
import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { fabriquerLeMonde } from './outils/mondeFabrique';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> } } };

const ECRITURE = /^(set|create|remove|delete|insert|append|import|clone|resize|move|load|save|flatten|group|ungroup)/;

test('le rapport Tokens conserve le message reçu et les constats gardés', () => {
  const structure = { type: 'structure' as const, demande: 7, constats: [{ ...constatsAlert[0], id: 'constat-lune' }, { ...constatsAlert[0], id: 'constat-astre', garde: 'oui' as const }], corrections: [], ignores: { constats: [], roles: [] } };
  let contenu = '';
  const rapport = monterLeRapportDeTokens({
    preparer: (retour) => retour('{}'), mesures: creerLesMesuresDuPanneau(), structure: () => structure,
    telecharger: (_nom, texte) => { contenu = texte; },
  });
  comme(comme(rapport.element).querySelector('.lien-rapport')).clic();
  const lu = JSON.parse(contenu);
  assert.equal(lu.version, 3);
  assert.equal(lu.plugin, NOM_DU_PRODUIT);
  assert.deepEqual(lu.structure, structure);
});

test('le rapport Tokens avant lecture porte null et conserve les mesures', () => {
  const mesures = { passages: [] };
  const lu = JSON.parse(contenuDuRapportDeTokens(mesures, new Date(0), null));
  assert.equal(lu.structure, null);
  assert.deepEqual(lu.mesures, mesures);
});

/** Un double qui note toute affectation et tout appel d'une méthode d'écriture : la liste doit rester vide. */
function noterLesEcritures<T extends object>(objet: T, ecritures: string[]): T {
  return new Proxy(objet, {
    set(_cible, cle) {
      ecritures.push(`affectation ${String(cle)}`);
      return true;
    },
    get(cible, cle, receveur) {
      const valeur = Reflect.get(cible, cle, receveur);
      if (typeof valeur !== 'function') return valeur;
      if (ECRITURE.test(String(cle))) ecritures.push(`appel ${String(cle)}`);
      return valeur.bind(cible);
    },
  });
}

function banc() {
  const monde = fabriquerLeMonde();
  const ecritures: string[] = [];
  const envoyes: PluginMessage[] = [];
  const figma = noterLesEcritures(monde.figma as object, ecritures) as unknown as PluginAPI;
  const contexte: Contexte = { figma, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  return { ecritures, envoyes, contexte };
}

test('le sandbox déclare preparer-le-rapport dans la table des types', () => {
  assert.equal(tableDesTypes().get('preparer-le-rapport'), 'rapport');
  assert.ok(DOMAINES.rapport);
});

test('rapport.ts rend la capture du jeu en JSON, sans rien écrire', async () => {
  const b = banc();
  await traiter({ type: 'preparer-le-rapport', demande: 7, sujet: 'jeu' }, b.contexte);
  assert.equal(b.envoyes.length, 1);
  const message = b.envoyes[0] as Extract<MessageDeRapport, { type: 'rapport-pret' }>;
  assert.equal(message.type, 'rapport-pret');
  assert.equal(message.demande, 7);
  const capture = JSON.parse(message.capture) as CaptureArchitect;
  assert.ok(capture.noeuds.jeu);
  assert.ok(capture.noeuds.repos);
});

test('le rapport d’un composant analysé porte la durée de chaque étape, sans que l’interface reçoive la trace', async () => {
  reinitialiserLAnalyse();
  const b = banc();
  await analyser({ type: 'analyser', demande: 1 }, b.contexte);
  const analyse = b.envoyes.find((message) => message.type === 'analyse');
  assert.ok(analyse && !('mesure' in analyse));
  await traiter({ type: 'preparer-le-rapport', demande: 2, sujet: 'jeu' }, b.contexte);
  const message = b.envoyes[b.envoyes.length - 1] as Extract<MessageDeRapport, { type: 'rapport-pret' }>;
  const { mesure } = JSON.parse(message.capture) as { mesure: TraceDeMesure };
  assert.ok(mesure.etapes.some(({ nom }) => nom === 'releve'));
  assert.ok(mesure.etapes.every(({ ms }) => typeof ms === 'number'));
  assert.equal(typeof mesure.totalMs, 'number');
  reinitialiserLAnalyse();
  await traiter({ type: 'preparer-le-rapport', demande: 3, sujet: 'jeu' }, b.contexte);
  const sans = b.envoyes[b.envoyes.length - 1] as Extract<MessageDeRapport, { type: 'rapport-pret' }>;
  assert.equal('mesure' in (JSON.parse(sans.capture) as object), false);
});

test('rapport.ts capture le jeu entier quand on lui donne un de ses variants', async () => {
  const b = banc();
  await traiter({ type: 'preparer-le-rapport', demande: 8, sujet: 'repos' }, b.contexte);
  const message = b.envoyes[0] as Extract<MessageDeRapport, { type: 'rapport-pret' }>;
  assert.equal(message.type, 'rapport-pret');
  const capture = JSON.parse(message.capture) as CaptureArchitect;
  assert.equal(capture.jeu, 'jeu');
});

test('rapport.ts rend rapport-echoue pour un identifiant absent', async () => {
  const b = banc();
  await traiter({ type: 'preparer-le-rapport', demande: 3, sujet: 'inconnu' }, b.contexte);
  assert.deepEqual(b.envoyes, [{ type: 'rapport-echoue', demande: 3 }]);
});

test('rapport.ts rend rapport-echoue quand la lecture du nœud lève', async () => {
  const b = banc();
  const contexte: Contexte = { ...b.contexte, figma: { getNodeByIdAsync: async () => { throw new Error('illisible'); } } as unknown as PluginAPI };
  await traiter({ type: 'preparer-le-rapport', demande: 4, sujet: 'jeu' }, contexte);
  assert.deepEqual(b.envoyes, [{ type: 'rapport-echoue', demande: 4 }]);
});

// L'interface

// La clé publiée du jeu, qui n'est pas un identifiant de nœud : la demande doit porter celui de la lecture.
const IDENTITE = { sujet: 'cle-publiee-du-jeu', generation: 1 };

test('le rapport porte la justification de chaque constat ignoré', () => {
  const justifications = { 'C32:nom': { texte: 'Terme métier partagé.', date: '2026-01-01T00:00:00.000Z' } };
  const analyse = { statut: 'complete', recueA: 1, tous: [], ignores: ['C32:nom'], justifications } as unknown as AnalyseRecue;
  const rapport = JSON.parse(contenuDuRapport({ id: 'jeu', nom: 'Alert' }, analyse, '{}', new Date(0)));
  assert.deepEqual(rapport.analyse.justifications, justifications);
});

test('le rapport Tokens joint les justifications des clés encore ignorées', async () => {
  const justification = { texte: 'Terme métier.', date: '2026-01-01T00:00:00.000Z' };
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: { root: { getSharedPluginData: (_espace: string, cle: string) => cle === 'ignorer' ? '["C94:nom"]' : JSON.stringify({ 'C94:nom': justification, orpheline: justification }) } } as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  await traiter({ type: 'preparer-le-rapport-de-tokens', demande: 1 }, contexte);
  const message = envoyes[0];
  assert.equal(message.type, 'rapport-de-tokens-pret');
  if (message.type !== 'rapport-de-tokens-pret') return;
  assert.deepEqual(JSON.parse(message.mesures).justifications, { 'C94:nom': justification });
});

function monter(surcharge: Partial<AnalyseRecue> = {}, constats: readonly Constat[] = constatsAlert) {
  const demandes: Array<{ sujet: string; auRetour: (capture: string | null) => void }> = [];
  const telechargements: Array<{ nom: string; contenu: string; type: string }> = [];
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats, tous: constats, ignores: ['C1:x'], repondues: {}, variants: alertCorrections.sujet.variants, lecture: null, causes: [], sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 12, dureeMs: 345, ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: alertCorrections }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' } };
  const app = {
    etat, selectionner() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {},
    preparerLeRapport: (sujet: string, auRetour: (capture: string | null) => void) => demandes.push({ sujet, auRetour }),
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never, {
    telecharger: (nom, contenu, type) => telechargements.push({ nom, contenu, type }),
    maintenant: () => new Date('2026-10-28T09:08:07.000Z'),
  });
  panneau.mettreAJour();
  const racine = comme(panneau.element);
  const lien = (): ElementDeTest | null => racine.querySelector('.lien-rapport');
  return { racine, demandes, telechargements, lien, etat };
}

test('le lien n’apparaît que sur une analyse rendue qui porte des constats', () => {
  assert.ok(monter().lien());
  assert.ok(monter({ statut: 'partielle' }).lien());
  assert.equal(monter({ statut: 'provisoire' }).lien(), null);
  assert.equal(monter({ perimee: true }).lien(), null);
  assert.equal(monter({ ecriture: { liaisons: 0, ids: ['C1:a'] } }).lien(), null);
  assert.equal(monter({}, []).lien(), null);
  assert.equal(monter({ statut: 'partielle' }, []).lien(), null);
});

test('le lien dit son libellé et son infobulle, et reste un bouton focalisable', () => {
  const { lien } = monter();
  assert.equal(lien()?.textContent, 'Télécharger le rapport d’analyse');
  assert.equal(lien()?.title, 'Les points relevés et la description du composant, avec ses variables. Pour signaler un problème.');
  assert.equal(lien()?.tagName, 'BUTTON');
  assert.equal(lien()?.type, 'button');
});

test('le clic envoie la demande avec le sujet, puis la réponse déclenche le téléchargement', () => {
  const b = monter();
  b.lien()?.clic();
  assert.deepEqual(b.demandes.map((demande) => demande.sujet), ['alert:0']);
  assert.equal(b.lien()?.textContent, 'Préparation du rapport…');
  assert.equal(b.lien()?.disabled, true);
  b.lien()?.clic();
  assert.equal(b.demandes.length, 1);
  b.demandes[0].auRetour(JSON.stringify({ noeuds: { jeu: { id: 'jeu' } } }));
  assert.equal(b.telechargements.length, 1);
  const [{ nom, contenu, type }] = b.telechargements;
  assert.equal(type, 'application/json');
  assert.match(nom, /^ucm-architect-rapport-.+-2026-10-28-09-08-07\.json$/);
  const rapport = JSON.parse(contenu);
  assert.equal(rapport.version, 1);
  assert.equal(rapport.composant.id, 'alert:0');
  assert.equal(rapport.analyse.statut, 'complete');
  assert.equal(rapport.analyse.constats.length, constatsAlert.length);
  assert.deepEqual(rapport.analyse.ignores, ['C1:x']);
  assert.deepEqual(rapport.capture, { noeuds: { jeu: { id: 'jeu' } } });
  assert.equal(b.lien()?.textContent, 'Télécharger le rapport d’analyse');
  assert.equal(b.lien()?.disabled, false);
});

test('une sélection changée pendant la préparation ne renomme pas le rapport', () => {
  const b = monter();
  b.lien()?.clic();
  b.etat.composant.lecture = { ...alertCorrections, sujet: { ...alertCorrections.sujet, ...{ id: 'bouton:9', nom: 'Bouton Primaire' } } };
  b.demandes[0].auRetour(JSON.stringify({ noeuds: { jeu: { id: 'alert:0' } } }));
  const [{ nom, contenu }] = b.telechargements;
  assert.deepEqual(JSON.parse(contenu).composant, { id: 'alert:0', nom: alertCorrections.sujet.nom });
  assert.doesNotMatch(nom, /Bouton-Primaire/);
});

test('un échec de préparation écrit la ligne d’échec à côté du lien, qui reste actif', () => {
  const b = monter();
  b.lien()?.clic();
  b.demandes[0].auRetour(null);
  assert.equal(b.telechargements.length, 0);
  assert.equal(comme(b.racine.querySelector('.note-rapport')).textContent, 'Le rapport n’a pas pu être préparé.');
  assert.equal(b.lien()?.disabled, false);
  b.lien()?.clic();
  assert.equal(b.demandes.length, 2);
});

test('le nom du fichier nettoie le nom du composant', () => {
  assert.equal(nomDuRapport('Bouton / Été (v2)', new Date('2026-01-02T03:04:05Z')), 'ucm-architect-rapport-Bouton-Ete-v2-2026-01-02-03-04-05.json');
  assert.equal(nomDuRapport('///', new Date('2026-01-02T03:04:05Z')), 'ucm-architect-rapport-composant-2026-01-02-03-04-05.json');
});

test('le contenu du rapport garde tous les constats, ignorés compris', () => {
  const analyse = { statut: 'complete', recueA: 1, ignores: ['a'], constats: [], tous: constatsAlert } as unknown as AnalyseRecue;
  const rapport = JSON.parse(contenuDuRapport({ id: 'x', nom: 'X' }, analyse, '{}', new Date(0)));
  assert.equal(rapport.analyse.constats.length, constatsAlert.length);
  assert.equal(rapport.analyse.dureeMs, null);
});

test('l’application envoie la demande et ignore la réponse d’une demande plus ancienne', () => {
  const envoyes: unknown[] = [];
  (globalThis as { parent?: unknown }).parent = { postMessage: (message: unknown) => envoyes.push(message) };
  const app = creerApplication({} as never, () => ({}) as never);
  const retours: Array<string | null> = [];
  app.preparerLeRapport('Alert', (capture) => retours.push(capture));
  app.preparerLeRapport('Alert', (capture) => retours.push(capture));
  const demandes = envoyes.map((envoi) => (envoi as { pluginMessage: { type: string; demande: number; sujet: string } }).pluginMessage);
  assert.deepEqual(demandes.map(({ type, sujet }) => [type, sujet]), [['preparer-le-rapport', 'Alert'], ['preparer-le-rapport', 'Alert']]);
  app.recevoirLeRapport({ type: 'rapport-pret', demande: demandes[0].demande, capture: '{}' });
  assert.deepEqual(retours, []);
  app.recevoirLeRapport({ type: 'rapport-pret', demande: demandes[1].demande, capture: '{"a":1}' });
  assert.deepEqual(retours, ['{"a":1}']);
  app.recevoirLeRapport({ type: 'rapport-echoue', demande: demandes[1].demande });
  assert.deepEqual(retours, ['{"a":1}']);
});

test('le rapport du mode Tokens porte les durées et les appels de chaque phase, sans nom de variable', () => {
  oublierLesPassagesDuModeTokens();
  mesurerUnePhaseDeTokens('lire-releve', (appels) => { appels.getLocalVariablesAsync = 1; });
  const date = new Date('2026-11-04T10:20:30Z');
  assert.equal(nomDuRapportDeTokens(date), 'ucm-architect-rapport-tokens-2026-11-04-10-20-30.json');
  const contenu = JSON.parse(contenuDuRapportDeTokens(mesuresDuModeTokens(), date)) as { mode: string; mesures: { passages: Array<{ phase: string; ms: number; appels: Record<string, number> }> } };
  assert.equal(contenu.mode, 'tokens');
  assert.deepEqual(contenu.mesures.passages.map(({ phase, appels }) => [phase, appels]), [['lire-releve', { getLocalVariablesAsync: 1 }]]);
  oublierLesPassagesDuModeTokens();
});

// Le rapport du mode Tokens, de la demande au téléchargement

test('le sandbox déclare preparer-le-rapport-de-tokens et rend le journal des phases, sans rien écrire', async () => {
  assert.equal(tableDesTypes().get('preparer-le-rapport-de-tokens'), 'rapport');
  oublierLesPassagesDuModeTokens();
  mesurerUnePhaseDeTokens('lire-structure', (appels) => { appels.getLocalVariablesAsync = 2; });
  const b = banc();
  await traiter({ type: 'preparer-le-rapport-de-tokens', demande: 11 }, b.contexte);
  assert.equal(b.envoyes.length, 1);
  const message = b.envoyes[0] as Extract<MessageDeRapport, { type: 'rapport-de-tokens-pret' }>;
  assert.equal(message.type, 'rapport-de-tokens-pret');
  assert.equal(message.demande, 11);
  const mesures = JSON.parse(message.mesures) as { mode: string; passages: Array<{ phase: string; appels: Record<string, number> }> };
  assert.equal(mesures.mode, 'tokens');
  assert.deepEqual(mesures.passages.map(({ phase, appels }) => [phase, appels]), [['lire-structure', { getLocalVariablesAsync: 2 }]]);
  assert.deepEqual(b.ecritures, []);
  oublierLesPassagesDuModeTokens();
});

test('l’application envoie la demande de tokens et lui rend ses mesures, ou null à l’échec', () => {
  const envoyes: unknown[] = [];
  (globalThis as { parent?: unknown }).parent = { postMessage: (message: unknown) => envoyes.push(message) };
  const app = creerApplication({} as never, () => ({}) as never);
  const retours: Array<string | null> = [];
  app.preparerLeRapportDeTokens((mesures) => retours.push(mesures));
  const [{ pluginMessage }] = envoyes as Array<{ pluginMessage: { type: string; demande: number } }>;
  assert.equal(pluginMessage.type, 'preparer-le-rapport-de-tokens');
  app.recevoirLeRapport({ type: 'rapport-de-tokens-pret', demande: pluginMessage.demande, mesures: '{"passages":[]}' });
  assert.deepEqual([...retours], ['{"passages":[]}']);
  app.preparerLeRapportDeTokens((mesures) => retours.push(mesures));
  const demande = (envoyes[1] as { pluginMessage: { demande: number } }).pluginMessage.demande;
  app.recevoirLeRapport({ type: 'rapport-echoue', demande });
  assert.deepEqual([...retours], ['{"passages":[]}', null]);
});

test('le lien du mode Tokens télécharge les mesures du sandbox avec le rendu et les tailles, sans nom de variable', () => {
  const mesures = creerLesMesuresDuPanneau();
  mesures.noterLaTaille('releve', 1200);
  mesures.noterLaTaille('structure', 340);
  mesures.noterLeRendu(12.5);
  const demandes: Array<(mesures: string | null) => void> = [];
  const telechargements: Array<{ nom: string; contenu: string; type: string }> = [];
  const rapport = monterLeRapportDeTokens({
    preparer: (auRetour) => demandes.push(auRetour), mesures, maintenant: () => new Date('2026-11-04T10:20:30Z'),
    telecharger: (nom, contenu, type) => telechargements.push({ nom, contenu, type }),
  });
  assert.equal(rapport.element.hidden, true);
  rapport.poser(true);
  assert.equal(rapport.element.hidden, false);
  const lien = (): ElementDeTest => comme(comme(rapport.element).querySelector('.lien-rapport'));
  assert.equal(lien().textContent, 'Télécharger le rapport d’analyse');
  lien().clic();
  assert.equal(lien().textContent, 'Préparation du rapport…');
  demandes[0](JSON.stringify({ version: 1, mode: 'tokens', passages: [{ phase: 'lire-releve', ms: 30, appels: { getLocalVariablesAsync: 1 } }] }));
  const [{ nom, contenu, type }] = telechargements;
  assert.equal(type, 'application/json');
  assert.equal(nom, 'ucm-architect-rapport-tokens-2026-11-04-10-20-30.json');
  const rapportLu = JSON.parse(contenu) as { mode: string; mesures: { passages: Array<{ phase: string; ms: number }>; tailles: Record<string, number> } };
  assert.equal(rapportLu.mode, 'tokens');
  assert.deepEqual(rapportLu.mesures.passages.map(({ phase, ms }) => [phase, ms]), [['lire-releve', 30], ['rendu', 12.5]]);
  assert.deepEqual(rapportLu.mesures.tailles, { releve: 1200, structure: 340 });
  assert.doesNotMatch(contenu, /primary|surface|brands/);
  assert.equal(lien().textContent, 'Télécharger le rapport d’analyse');
});

test('un échec du rapport de tokens écrit la ligne d’échec et laisse le lien actif', () => {
  const demandes: Array<(mesures: string | null) => void> = [];
  const telechargements: unknown[] = [];
  const rapport = monterLeRapportDeTokens({ preparer: (auRetour) => demandes.push(auRetour), mesures: creerLesMesuresDuPanneau(), telecharger: (...args) => telechargements.push(args) });
  comme(comme(rapport.element).querySelector('.lien-rapport')).clic();
  demandes[0](null);
  assert.equal(telechargements.length, 0);
  assert.equal(comme(comme(rapport.element).querySelector('.note-rapport')).textContent, 'Le rapport n’a pas pu être préparé.');
  assert.equal(comme(comme(rapport.element).querySelector('.lien-rapport')).disabled, false);
});

test('la structure mesure la taille de releve et de structure et le rendu, et montre le lien après la première lecture', () => {
  const fabrique = (): ElementDeTest => comme(document.createElement('div'));
  const pied = fabrique();
  const tokens = { hote: () => fabrique(), ignores: fabrique(), haut: fabrique(), pied: fabrique(), poserLaStructure() {}, poserLesGestes() {}, poserLaRegle() {}, choix: () => 'tout', attente: () => ({ structure: false, noms: false }), surAttente: () => () => {} };
  const coquille = { tokens, pied, renommages: () => SANS_RENOMMAGES };
  const envoyes: Array<{ type: string; demande: number }> = [];
  const demandes: Array<(mesures: string | null) => void> = [];
  const telechargements: Array<{ contenu: string }> = [];
  let tic = 0;
  const structure = monterStructure(coquille as never, {
    envoyer: (message) => envoyes.push(message as never), noms: { nom: () => null, cle: () => null },
    preparerLeRapport: (auRetour) => demandes.push(auRetour), telecharger: (_nom, contenu) => telechargements.push({ contenu }), horloge: () => (tic += 5),
  });
  const lien = comme(pied.querySelector('.pied-rapport'));
  assert.equal(lien.hidden, true);
  structure.noterLaTaille('releve', 999);
  structure.demander();
  const message = { type: 'structure' as const, demande: envoyes[0].demande, constats: [], corrections: [], ignores: { constats: [], roles: [] } };
  structure.recevoir(message as never);
  assert.equal(lien.hidden, false);
  comme(lien.querySelector('.lien-rapport')).clic();
  demandes[0]('{"passages":[]}');
  const { mesures } = JSON.parse(telechargements[0].contenu) as { mesures: { passages: Array<{ phase: string; ms: number }>; tailles: Record<string, number> } };
  assert.deepEqual(mesures.passages, [{ phase: 'rendu', ms: 5, appels: {} }]);
  assert.deepEqual(mesures.tailles, { releve: 999, structure: JSON.stringify(message).length });
});

// Un sandbox qui ne répond pas (code.js plus ancien que ui.html ignore le type de la demande)

function appliSansReponse(): ReturnType<typeof creerApplication> {
  (globalThis as { parent?: unknown }).parent = { postMessage() {} };
  return creerApplication({} as never, () => ({}) as never);
}

test('sans réponse du sandbox, la demande de tokens rend null au bout du délai, une seule fois, et une réponse tardive est ignorée', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const app = appliSansReponse();
  const retours: Array<string | null> = [];
  app.preparerLeRapportDeTokens((mesures) => retours.push(mesures));
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS - 1);
  assert.deepEqual(retours, []);
  contexte.mock.timers.tick(1);
  assert.deepEqual(retours, [null]);
  app.recevoirLeRapport({ type: 'rapport-de-tokens-pret', demande: 1, mesures: '{}' });
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS);
  assert.deepEqual(retours, [null]);
});

test('la réponse du sandbox arrête la minuterie, et une nouvelle demande remplace l’ancienne et la sienne', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const app = appliSansReponse();
  const retours: Array<string | null> = [];
  app.preparerLeRapportDeTokens((mesures) => retours.push(`premier:${mesures}`));
  app.recevoirLeRapport({ type: 'rapport-de-tokens-pret', demande: 1, mesures: 'a' });
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS * 2);
  assert.deepEqual(retours, ['premier:a']);
  app.preparerLeRapportDeTokens((mesures) => retours.push(`deuxième:${mesures}`));
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS / 2);
  app.preparerLeRapportDeTokens((mesures) => retours.push(`troisième:${mesures}`));
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS - 1);
  assert.deepEqual(retours, ['premier:a']);
  contexte.mock.timers.tick(1);
  assert.deepEqual(retours, ['premier:a', 'troisième:null']);
});

test('sans réponse du sandbox, la demande du composant rend null au bout de son délai', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const app = appliSansReponse();
  const retours: Array<string | null> = [];
  app.preparerLeRapport('1:2', (capture) => retours.push(capture));
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DU_COMPOSANT_MS - 1);
  assert.deepEqual(retours, []);
  contexte.mock.timers.tick(1);
  assert.deepEqual(retours, [null]);
  assert.equal(DELAI_DU_RAPPORT_DE_TOKENS_MS, 120_000);
});

test('le lien du mode Tokens, sans réponse du sandbox, écrit la ligne d’échec au lieu de rester sur « Préparation du rapport… »', (contexte) => {
  contexte.mock.timers.enable({ apis: ['setTimeout'] });
  const app = appliSansReponse();
  const telechargements: unknown[] = [];
  const rapport = monterLeRapportDeTokens({
    preparer: (auRetour) => app.preparerLeRapportDeTokens(auRetour), mesures: creerLesMesuresDuPanneau(), telecharger: (...args) => telechargements.push(args),
  });
  const lien = (): ElementDeTest => comme(comme(rapport.element).querySelector('.lien-rapport'));
  lien().clic();
  assert.equal(lien().textContent, 'Préparation du rapport…');
  contexte.mock.timers.tick(DELAI_DU_RAPPORT_DE_TOKENS_MS);
  assert.equal(lien().textContent, 'Télécharger le rapport d’analyse');
  assert.equal(lien().disabled, false);
  assert.equal(comme(comme(rapport.element).querySelector('.note-rapport')).textContent, 'Le rapport n’a pas pu être préparé.');
  assert.equal(telechargements.length, 0);
});

// Les données de rejeu du rapport Tokens (P58 1.8)

function catalogueInvente(): CatalogueDeReference {
  const modes = [{ id: 'm1', nom: 'Clair' }, { id: 'm2', nom: 'Sombre' }];
  return {
    version: 1, library: null, architecture: 'libre',
    collections: [
      { cle: 'cp', nom: 'Primitives', role: null, modes, modeParDefaut: 'm1', etat: 'lue' },
      { cle: 'cs', nom: 'Sémantiques', role: null, modes, modeParDefaut: 'm1', etat: 'lue' },
    ],
    variables: [
      { cle: 'v1', nom: 'bleu/500', collection: 'cp', type: 'COLOR', etat: 'presente', scopes: ['ALL_FILLS'], valeurs: { m1: { valeur: { r: 0, g: 0, b: 1, a: 1 } }, m2: { valeur: { r: 0, g: 0, b: 1, a: 1 } } } },
      { cle: 'v2', nom: 'fond/accent', collection: 'cs', type: 'COLOR', etat: 'presente', scopes: ['FRAME_FILL'], valeurs: { m1: { alias: 'v1' }, m2: { valeur: { r: 0, g: 0, b: 1, a: 1 } } } },
    ],
  };
}

const REGLES_INVENTEES: RegleDAlias[] = [{ source: 'Sémantiques', cible: 'Primitives', type: 'COLOR' }];

function accesDuRapport(catalogue: CatalogueDeReference | null, plus: Parameters<typeof accesDeStructure>[0] = {}) {
  return accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => catalogue, reglesDAlias: () => REGLES_INVENTEES, choixDePaires: () => [],
    choixDesJeux: () => ({ champs: [], espaces: false, exceptions: [] }), styles: async () => [], ...plus,
  });
}

const contexteSeul = (): Contexte => ({ figma: {} as PluginAPI, envoyer() {}, surveillerLeDocument() {} });

test('le rapport Tokens porte catalogue, declarations et styles à son niveau, au téléchargement', () => {
  const donnees = { catalogue: catalogueInvente(), declarations: { architecture: 'libre', reglesDAlias: REGLES_INVENTEES }, styles: [] };
  const lu = JSON.parse(contenuDuRapportDeTokens({ mode: 'tokens', passages: [], ...donnees }, new Date(0)));
  assert.deepEqual(lu.catalogue, donnees.catalogue);
  assert.deepEqual(lu.declarations, donnees.declarations);
  assert.deepEqual(lu.styles, []);
  assert.deepEqual(lu.mesures, { mode: 'tokens', passages: [] });
});

test('le catalogue et les déclarations relus par JSON.parse redonnent les mêmes constats, au kit et à traiterAvec', async () => {
  const origine = catalogueInvente();
  const lues = await lireLesDonneesDuRapport(accesDuRapport(origine), contexteSeul());
  const relu = JSON.parse(JSON.stringify(lues)) as typeof lues;
  assert.deepEqual(relu.catalogue, origine);
  assert.equal(relu.declarations.architecture, 'libre');
  const regles = relu.declarations.reglesDAlias as RegleDAlias[];
  assert.deepEqual(regles, REGLES_INVENTEES);
  const dOrigine = controlerLesAliasAttendus(origine, REGLES_INVENTEES);
  assert.ok(dOrigine.length > 0, 'le catalogue inventé porte un constat d\u2019alias attendu');
  assert.deepEqual(controlerLesAliasAttendus(relu.catalogue as CatalogueDeReference, regles), dOrigine);

  const constatsDe = async (catalogue: CatalogueDeReference, reglesDeclarees: RegleDAlias[]) => {
    oublierLaLectureGardee();
    const messages: PluginMessage[] = [];
    await traiterAvec(accesDuRapport(catalogue, { reglesDAlias: () => reglesDeclarees }))({ type: 'lire-structure', demande: 1 }, { ...contexteSeul(), envoyer: (m) => messages.push(m) });
    const structure = messages.find((m) => m.type === 'structure');
    assert.ok(structure && structure.type === 'structure');
    return structure.constats;
  };
  const avant = await constatsDe(origine, REGLES_INVENTEES);
  assert.ok(avant.some((c) => c.faits.genre === 'alias-attendu'));
  assert.deepEqual(await constatsDe(relu.catalogue as CatalogueDeReference, regles), avant);
});

test('une lecture refusée ou qui lève rend quand même le rapport, catalogue null avec sa raison', async () => {
  oublierLaLectureGardee();
  const echec = { catalogueLibre: async () => { throw new Error('Figma refuse la lecture des variables'); }, styles: async () => { throw new Error('styles illisibles'); }, reglesDAlias: () => { throw new Error('règles illisibles'); } };
  const lues = await lireLesDonneesDuRapport(accesDuRapport(null, echec), contexteSeul());
  assert.equal(lues.catalogue, null);
  assert.equal(lues.catalogueRaison, 'Figma refuse la lecture des variables');
  assert.equal(lues.styles, null);
  assert.equal(lues.declarations.reglesDAlias, null);
  assert.equal(lues.declarations.raisons?.reglesDAlias, 'règles illisibles');
  assert.equal(lues.declarations.architecture, 'libre');

  // Par le sandbox : un fichier dont la lecture lève envoie `rapport-de-tokens-pret` avec catalogue null, jamais `rapport-echoue`.
  const envoyes: PluginMessage[] = [];
  const sansVariables = { root: { getSharedPluginData: () => '' } } as unknown as PluginAPI;
  await traiter({ type: 'preparer-le-rapport-de-tokens', demande: 3 }, { figma: sansVariables, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} });
  const message = envoyes[0] as Extract<MessageDeRapport, { type: 'rapport-de-tokens-pret' }>;
  assert.equal(message.type, 'rapport-de-tokens-pret');
  const mesures = JSON.parse(message.mesures);
  assert.equal(mesures.catalogue, null);
  assert.equal(typeof mesures.catalogueRaison, 'string');
});

test('le rapport prend le catalogue gardé sans relire Figma, et relit s’il est absent', async () => {
  const garde = catalogueInvente();
  let relectures = 0;
  const acces = accesDuRapport(garde, { catalogueLibre: async () => { relectures += 1; return garde; } });
  const prise = await lireLesDonneesDuRapport(acces, contexteSeul(), garde);
  assert.equal(relectures, 0);
  assert.equal(prise.catalogueSource, 'analyse');
  assert.deepEqual(prise.catalogue, garde);
  const relue = await lireLesDonneesDuRapport(acces, contexteSeul(), null);
  assert.equal(relectures, 1);
  assert.equal(relue.catalogueSource, 'relecture');
});

test('le lecteur du catalogue gardé rend null sans lecture, et un catalogue périmé par une écriture n’est pas pris', async () => {
  oublierLaLectureGardee();
  assert.equal(catalogueDeLaDerniereLectureLibre(), null);
  const catalogue = catalogueInvente();
  await traiterAvec(accesDuRapport(catalogue))({ type: 'lire-structure', demande: 1 }, contexteSeul());
  assert.deepEqual(catalogueDeLaDerniereLectureLibre(), catalogue);
  oublierLaLectureGardee();
  assert.equal(catalogueDeLaDerniereLectureLibre(), null);
});

test('le rapport du composant et celui du mode Tokens s’attendent chacun de leur côté', () => {
  const envoyes: { pluginMessage: { type: string; demande: number } }[] = [];
  (globalThis as { parent?: unknown }).parent = { postMessage: (message: never) => envoyes.push(message) };
  const app = creerApplication({} as never, () => ({}) as never);
  const retours: string[] = [];
  app.preparerLeRapport('Alert', (capture) => retours.push(`composant ${capture}`));
  app.preparerLeRapportDeTokens((mesures) => retours.push(`tokens ${mesures}`));
  const [composant, tokens] = envoyes.map(({ pluginMessage }) => pluginMessage.demande);
  app.recevoirLeRapport({ type: 'rapport-pret', demande: composant, capture: '{}' });
  app.recevoirLeRapport({ type: 'rapport-echoue', demande: tokens });
  assert.deepEqual(retours, ['composant {}', 'tokens null']);
});
