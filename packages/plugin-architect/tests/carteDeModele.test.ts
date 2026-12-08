/**
 * La carte du modèle (C81) du panneau des constats, montée sur le DOM réduit : la carte commune du socle avec sa phrase, la variante
 * modèle dans la conséquence, l'encart qui liste les layers et leur token, sa ligne d'actions, le clic qui envoie `servir-de-modele` et la
 * réponse `modele-propose` qui la remplace par les corrections du modèle dans la même section, ouverte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { indexer } from '../src/indexation';
import type { PluginMessage } from '../src/messages';
import { monterLePanneau, type PanneauDesConstats } from '../src/ui/analyse';
import { recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import type { Etat } from '../src/ui/etat';

const { alertModele, constatsCarteDuModele, modeleProposeApresLaCarte } = require('../galerie/etats/corrections.cjs') as {
  alertModele: { releve: Parameters<typeof indexer>[0]; sujet: { nom: string; variants: Array<{ id: string; nom: string }> } };
  constatsCarteDuModele: Constat[];
  modeleProposeApresLaCarte: Extract<PluginMessage, { type: 'modele-propose' }>;
};

const IDENTITE = { sujet: 'alert-set', generation: 1 };
const [COULEURS, TAILLES] = constatsCarteDuModele;

interface Banc {
  panneau: PanneauDesConstats;
  etat: Etat;
  racine: ElementDeTest;
  /** Les variants envoyés à `servirDeModele`, dans l'ordre. */
  modeles: string[];
  selections: Array<readonly string[]>;
  actualiser(): void;
}

function monter(constats: readonly Constat[] = constatsCarteDuModele, surcharge: Partial<AnalyseRecue> = {}, lecture: unknown = alertModele): Banc {
  const modeles: string[] = [];
  const selections: Array<readonly string[]> = [];
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: alertModele.sujet.variants, lecture: null, sansTokens: false,
    progression: null, perimee: false, cause: null, ecriture: null, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = {
    composant: { lecture, index: indexer(alertModele.releve) }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' },
  } as unknown as Etat;
  const app = {
    etat, servirDeModele: (variant: string) => modeles.push(variant), selectionner: (layers: readonly string[]) => selections.push(layers),
    appliquer() {}, ignorerLaProposition() {}, repondre() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {}, annulerLaReponse() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return { panneau, etat, racine: comme(panneau.element), modeles, selections, actualiser: () => panneau.mettreAJour() };
}

const section = (banc: Banc, id: string): ElementDeTest => comme(banc.racine.querySelectorAll('.section-element').find((candidate) => candidate.dataset.element === id));
const carteDe = (banc: Banc, id: string): ElementDeTest => comme(section(banc, id).querySelector('.carte-constat'));
const proposer = (carte: ElementDeTest): ElementDeTest => comme(carte.querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent === 'Proposer les liaisons'));
/** Les lignes de l'encart, sans la ligne des titres : le layer et son champ, puis le token dans le modèle. */
const lignesDeLEncart = (carte: ElementDeTest): string[][] => carte.querySelectorAll('.carte-constat-ligne').filter((ligne) => !ligne.classes.has('carte-constat-titres'))
  .map((ligne) => [comme(ligne.querySelector('.carte-constat-avant')).textContent, comme(ligne.querySelector('.carte-constat-apres')).textContent]);
const ouverte = (banc: Banc, id: string): string | null => comme(section(banc, id).querySelector('.bande-element')).getAttribute('aria-expanded');

test('la carte C81 des couleurs est dans Couleurs, celle des tailles dans Tailles et forme, chacune avec sa phrase', () => {
  const banc = monter();
  assert.equal(comme(carteDe(banc, 'couleurs').querySelector('.carte-constat-phrase')).textContent, '3 layers ont une couleur en dur dans 10 variantes.');
  assert.equal(comme(carteDe(banc, 'tailles').querySelector('.carte-constat-phrase')).textContent, '1 layer a une taille en dur dans 10 variantes.');
  assert.equal(banc.racine.querySelectorAll('.carte-constat').length, 2);
});

test('la phrase se met au pluriel avec le nombre de layers et de variants', () => {
  const unique: Constat = { ...COULEURS, faits: { ...COULEURS.faits, layers: 1, variants: 1 } };
  const phrase = comme(carteDe(monter([unique]), 'couleurs').querySelector('.carte-constat-phrase')).textContent;
  assert.equal(phrase, '1 layer a une couleur en dur dans Alertinfostandard.');
});

test('la carte est À corriger, toujours dépliée : ni chevron ni bouton de repli dans sa tête', () => {
  const carte = carteDe(monter(), 'couleurs');
  assert.ok(carte.classes.has('ton-corriger'));
  assert.equal(comme(carte.querySelector('.carte-constat-tete .gravite')).textContent.trim(), 'À corriger');
  assert.equal(carte.querySelector('.carte-constat-tete button'), null);
  assert.equal(carte.querySelector('.bloc-bouton'), null);
});

test('la conséquence dit « Une variante les lie déjà : » et cite la variante modèle, retrouvée par son identifiant, une seule fois', () => {
  const carte = carteDe(monter(), 'couleurs');
  const consequence = comme(carte.querySelector('.carte-constat-consequence'));
  assert.ok(consequence.textContent.startsWith('Une variante les lie déjà : '));
  const modele = comme(consequence.querySelector('.mention-sujet'));
  assert.equal(modele.getAttribute('title'), 'Severity=info, Variant=standard');
  assert.deepEqual(modele.querySelectorAll('.mention-seg').slice(1).map((puce) => puce.textContent), ['info', 'standard']);
  // Un seul layer : « le lie ».
  const seul = carteDe(monter([TAILLES]), 'tailles');
  assert.ok(comme(seul.querySelector('.carte-constat-consequence')).textContent.startsWith('Une variante le lie déjà : '));
  assert.equal(carte.querySelectorAll('.carte-constat-ou .mention-sujet').length, 0, 'la variante modèle n’est pas citée dans la ligne Où');
});

test('la ligne d’actions porte « Proposer les liaisons », le bouton bordé, puis Sélectionner ; aucune phrase d’action ne la précède', () => {
  const carte = carteDe(monter(), 'couleurs');
  const ligne = comme(carte.querySelector('.carte-constat-actions'));
  assert.equal(carte.children[carte.children.length - 1], ligne);
  assert.deepEqual(ligne.querySelectorAll('button').map((bouton) => bouton.textContent), ['Proposer les liaisons', 'Sélectionner']);
  assert.equal(carte.querySelector('.constat-statut'), null);
  assert.equal(carte.querySelector('.carte-constat-geste'), null, 'ni Ignorer, ni phrase d’action');
});

test('l’encart liste les layers et leur token dans le modèle, sans case : rien n’est encore proposé', () => {
  const banc = monter();
  const carte = carteDe(banc, 'couleurs');
  const titres = comme(carte.querySelector('.carte-constat-titres'));
  assert.deepEqual([comme(titres.querySelector('.carte-constat-avant')).textContent, comme(titres.querySelector('.carte-constat-apres')).textContent], ['Layer', 'Token dans le modèle']);
  assert.deepEqual(lignesDeLEncart(carte), [
    ['container fill', 'colors/info/standard/background'], ['icon fill', 'colors/info/standard/icon'], ['message fill', 'colors/info/standard/foreground'],
  ]);
  assert.equal(carte.querySelectorAll('input').length, 0);
});

test('la carte des tailles liste les champs de taille du layer, pas ses couleurs', () => {
  const carte = carteDe(monter(), 'tailles');
  assert.deepEqual(lignesDeLEncart(carte).map(([layer]) => layer), ['container gap', 'container padding left', 'container padding top', 'container top left radius']);
});

test('afficher la carte ne sélectionne rien ; Sélectionner envoie les layers du constat', () => {
  const banc = monter();
  assert.deepEqual(banc.selections, []);
  comme(carteDe(banc, 'couleurs').querySelectorAll('.carte-constat-actions button').find((bouton) => bouton.textContent === 'Sélectionner')).clic();
  assert.deepEqual(banc.selections, [COULEURS.layers]);
});

const lignesDesCouleurs = (constat: Constat): string[][] => lignesDeLEncart(carteDe(monter([constat]), 'couleurs'));

test('l’encart vient de faits.lignes : un modèle que la vue ne lit pas a ses lignes', () => {
  const ailleurs: Constat = {
    ...COULEURS, layers: ['alert:v:ailleurs:container'],
    faits: { ...COULEURS.faits, lignes: JSON.stringify([{ layer: 'container', champ: 'fills', token: 'alert/colors/error/outlined/background' }, { layer: 'container', champ: 'strokes', token: 'alert/colors/error/outlined/border' }]) },
  };
  assert.deepEqual(lignesDesCouleurs(ailleurs), [['container fill', 'colors/error/outlined/background'], ['container stroke', 'colors/error/outlined/border']]);
});

test('sans faits.lignes (relevé ancien), l’encart se tire du variant lu ; un modèle que la vue ne lit pas n’a pas d’encart', () => {
  const { lignes: _, ...sansLignes } = COULEURS.faits;
  assert.deepEqual(lignesDesCouleurs({ ...COULEURS, faits: sansLignes }).map(([layer]) => layer), ['container fill', 'icon fill', 'message fill']);
  const ailleurs: Constat = { ...COULEURS, layers: ['alert:v:ailleurs:container'], faits: sansLignes };
  const carte = carteDe(monter([ailleurs]), 'couleurs');
  assert.equal(carte.querySelector('.carte-constat-encart'), null);
  assert.ok(proposer(carte), 'le bouton reste');
});

test('un fait lignes illisible est ignoré', () => {
  assert.equal(carteDe(monter([{ ...COULEURS, layers: ['x'], faits: { ...COULEURS.faits, lignes: '{pas du json' } }]), 'couleurs').querySelector('.carte-constat-encart'), null);
});

test('le clic sur « Proposer les liaisons » envoie le variant des faits, un identifiant, une seule fois', () => {
  const banc = monter();
  proposer(carteDe(banc, 'couleurs')).clic();
  assert.deepEqual(banc.modeles, ['alert:0']);
  assert.equal(COULEURS.faits.modele, 'alert:0');
  const bouton = proposer(carteDe(banc, 'couleurs'));
  assert.equal(bouton.disabled, true);
  bouton.clic();
  assert.deepEqual(banc.modeles, ['alert:0']);
});

test('pendant le provisoire « Proposer les liaisons » est inactif, et une analyse périmée garde la carte, inactive', () => {
  assert.equal(proposer(carteDe(monter(constatsCarteDuModele, { statut: 'provisoire' }), 'couleurs')).disabled, true);
  assert.equal(proposer(carteDe(monter(), 'couleurs')).disabled, false);
  assert.equal(proposer(carteDe(monter(constatsCarteDuModele, { perimee: true, cause: 'document' }), 'couleurs')).disabled, true);
});

test('la réponse retire les C81 de `retires`, garde les autres constats et range les corrections dans la section ouverte', () => {
  const autre: Constat = { id: 'C32:ailleurs', code: 'C32', type: 'corriger', famille: 'tokens', variants: [], layers: [], faits: {} };
  const banc = monter([...constatsCarteDuModele, autre]);
  proposer(carteDe(banc, 'couleurs')).clic();
  recevoirUneAnalyse(banc.etat, modeleProposeApresLaCarte);
  banc.actualiser();
  const analyse = banc.etat.analyse!;
  assert.deepEqual(analyse.tous.filter((constat) => constat.code === 'C81'), []);
  assert.ok(analyse.constats.some((constat) => constat.id === 'C32:ailleurs'));
  assert.ok(modeleProposeApresLaCarte.constats.length > 0 && modeleProposeApresLaCarte.constats.every((constat) => analyse.constats.includes(constat)));
  // Le panneau n'a plus de carte de modèle : ni phrase « en dur », ni « Proposer les liaisons ».
  assert.equal(banc.racine.querySelectorAll('.carte-constat-phrase').filter((phrase) => /en dur dans/.test(phrase.textContent)).length, 0);
  assert.ok(banc.racine.querySelectorAll('.btn').every((bouton) => bouton.textContent !== 'Proposer les liaisons'));
  // Les corrections du modèle forment la carte « Copier les liaisons », dans Couleurs, avec ses cases.
  const copie = section(banc, 'couleurs').querySelectorAll('.carte-constat').find((carte) => /Copier les liaisons de/.test(carte.textContent));
  assert.ok(copie, 'la carte de corrections est dans Couleurs');
  assert.ok(comme(copie).querySelector('input.case'));
  const cases = comme(copie).querySelectorAll('input.case');
  assert.ok(cases.every((element) => !element.checked && !element.indeterminate), 'les corrections du modèle arrivent décochées');
  assert.equal(comme(banc.racine.querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  assert.equal(comme(banc.racine.querySelector('.corrections-pied .btn-primary')).disabled, true);
  assert.equal(ouverte(banc, 'couleurs'), 'true');
  assert.equal(comme(section(banc, 'tailles').querySelector('.bande-element')).classes.has('tenue'), true, 'Tailles et forme n’a plus de point : son C81 est parti');
});

test('la section reste ouverte quand sa carte de corrections porte plus de cinq constats : sept constats d’un modèle font un point', () => {
  const corrections: Constat[] = Array.from({ length: 7 }, (_, rang) => ({
    id: `C24:modele:v${rang}`, code: 'C24', type: 'corriger', famille: 'liaisons', variants: [`alert:v:${rang}`], layers: [`alert:v:${rang}:icon`],
    faits: { modele: 'Severity=info, Variant=standard', calque: 'icon', champ: 'fills' },
    correction: {
      id: `C24:modele:v${rang}`, sorte: 'liaison', cible: { layer: `alert:v:${rang}:icon`, champ: 'fills' }, avant: null,
      apres: { nom: `alert/colors/v${rang}/standard/icon` }, aRelire: { regle: 'Le variant modèle sert de modèle.', avant: null },
    },
  } as Constat));
  // Un point dans un autre élément : seule, la section s'ouvrirait d'elle-même.
  const tokens: Constat = { id: 'C32:ailleurs', code: 'C32', type: 'corriger', famille: 'tokens', variants: [], layers: [], faits: {} };
  const banc = monter([COULEURS, tokens]);
  assert.equal(ouverte(banc, 'couleurs'), 'true');
  proposer(carteDe(banc, 'couleurs')).clic();
  recevoirUneAnalyse(banc.etat, { ...modeleProposeApresLaCarte, retires: [COULEURS.id], constats: corrections });
  banc.actualiser();
  assert.equal(comme(section(banc, 'couleurs').querySelector('.nombre')).textContent, '1');
  assert.equal(ouverte(banc, 'couleurs'), 'true');
  assert.ok(section(banc, 'couleurs').querySelector('input.case'));
});

test('les couleurs et les tailles d’un même modèle font deux cartes de corrections, chacune dans la section de sa sorte', () => {
  const banc = monter();
  const liaison = (id: string, champ: string, apres: string): Constat => ({
    id, code: 'C24', type: 'corriger', famille: 'liaisons', variants: ['alert:v:x'], layers: [`${id}:layer`], faits: { modele: 'Severity=info, Variant=standard', calque: 'container', champ },
    correction: { id, sorte: 'liaison', cible: { layer: `${id}:layer`, champ }, avant: null, apres: { nom: apres }, aRelire: { regle: 'Le variant modèle sert de modèle.', avant: null } },
  } as Constat);
  recevoirUneAnalyse(banc.etat, {
    ...modeleProposeApresLaCarte, retires: constatsCarteDuModele.map((constat) => constat.id),
    constats: [liaison('C24:couleur', 'fills', 'alert/colors/x/standard/background'), liaison('C24:taille', 'paddingLeft', 'alert/sizes/padding-x')],
  });
  banc.actualiser();
  const cartes = (id: string): ElementDeTest[] => section(banc, id).querySelectorAll('.carte-constat').filter((carte) => /Copier les liaisons de/.test(carte.textContent));
  assert.equal(cartes('couleurs').length, 1);
  assert.equal(cartes('tailles').length, 1);
});

test('une réponse d’une autre identité, ou d’une analyse périmée, ne change rien', () => {
  const banc = monter();
  recevoirUneAnalyse(banc.etat, { ...modeleProposeApresLaCarte, analyse: { ...IDENTITE, generation: 9 } });
  assert.equal(banc.etat.analyse!.tous.length, 2);
  banc.etat.analyse = { ...banc.etat.analyse!, perimee: true };
  recevoirUneAnalyse(banc.etat, modeleProposeApresLaCarte);
  assert.equal(banc.etat.analyse!.tous.length, 2);
});
