/**
 * P36 lot 12 : un chemin de variable ou de token cité dans une phrase d'une carte prend la puce de chemin des autres chemins du même
 * écran, jamais du texte brut. Les rendus montent la carte de modes du mode Tokens, la ligne de création d'un lien, la carte À faire
 * d'un alias, les questions et leur réponse ; un scan des gabarits refuse un chemin inséré sans ses accents graves.
 */
import assert from 'node:assert/strict';
import { texteDeLaMention } from '../src/ui/mentions';
import { carteDeCorrection } from '../src/ui/corrections/carte';
import { carteDeReponse } from '../src/ui/corrections/modele';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import type { Constat, Correction } from '../src/messages/commun';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { monterAFaire } from '../src/ui/ignores';
import { monterLesQuestions } from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes, type ContexteDeQuestions } from '../src/ui/questions/modele';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesCorrections, type Noms } from '../src/ui/structure/lecture';

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };

/** Les chemins d'une carte : le `ch ch-inline` de `creerCheminEnPhrase`, et lui seul. */
const chemins = (racine: ElementDeTest): ElementDeTest[] => racine.querySelectorAll('.ch-inline').filter((element) => !element.classes.has('ch-variant'));
const texteDe = (elements: readonly ElementDeTest[]): string[] => elements.map((element) => element.textContent);

function lesCorrectionsDeModes(corrections: readonly Correction[], noms: Noms = SANS_NOMS): { readonly modes: ElementDeTest; readonly manquantes: ElementDeTest } {
  const hotes = { manquantes: document.createElement('div'), crans: document.createElement('div'), modes: document.createElement('div'), scopes: document.createElement('div') };
  const montees = monterLesCorrections({ element: document.createElement('div'), hotes, auChangement() {} });
  montees.poser(lireLesCorrections(corrections, noms, []));
  return { modes: comme(hotes.modes), manquantes: comme(hotes.manquantes) };
}

const aliasDeMode = (id: string, apres: { cle: string; nom: string }, variable: string): Correction => ({
  id, sorte: 'alias-de-mode', cible: { variable, mode: 'Mode 1' }, avant: 'layout:Sizing/1', apres,
  aRelire: { axes: { mode: 'Mode 1' }, regle: 'UCM attend cette cible.', avant: 'layout:Sizing/1' },
});

const NOMS_DES_CLES: Noms = {
  nom: (cle) => ({
    'components:StressTest/Info/Base/Size/gap': 'Components/StressTest/Info/Base/Size/gap',
    'layout:Sizing/1': 'Layout/Sizing/1',
    'layout:Sizing/5': 'Layout/Sizing/5',
  } as Readonly<Record<string, string>>)[cle] ?? null,
  cle: () => null,
};

/** Les segments d'une mention de chemin : un nom par partie, dans l'ordre. */
const parties = (racine: ElementDeTest): string[] => racine.querySelectorAll('.mention-partie').map((element) => element.textContent);

test('la carte de modes cite la variable dans Où et la cible dans la colonne Après, avec la même mention', () => {
  const { modes } = lesCorrectionsDeModes(
    [aliasDeMode('C82:lien-gap', { cle: 'layout:Sizing/5', nom: 'Sizing/5' }, 'components:StressTest/Info/Base/Size/gap')],
    NOMS_DES_CLES,
  );
  const carte = comme(modes.querySelector('.carte-constat'));
  assert.equal(comme(carte.querySelector('.carte-constat-phrase')).textContent, 'Viser une autre variable en Mode 1');
  const variable = comme(carte.querySelector('.carte-constat-ou .mention-variable'));
  const cible = comme(carte.querySelector('.carte-constat-apres .mention-variable'));
  assert.deepEqual(parties(variable), ['StressTest', 'Info', 'Base', 'Size', 'gap']);
  assert.deepEqual(parties(cible), ['Sizing', '5']);
  assert.equal(variable.className, cible.className, 'même classe');
  assert.equal(variable.tagName, cible.tagName, 'même balise');
  assert.equal(carte.textContent.includes('`'), false, 'aucun accent grave affiché');
});

test('la carte de modes d’une rampe cite la variable dans Où, sans accent grave', () => {
  const { modes } = lesCorrectionsDeModes(
    [aliasDeMode('mode:rampe', { cle: 'brands:success/dark/600', nom: 'success/dark/600' }, 'theme:success/vivid/ring')],
  );
  const carte = comme(modes.querySelector('.carte-constat'));
  assert.equal(comme(carte.querySelector('.carte-constat-phrase')).textContent, 'Lier aux nuances Mode 1 de cette palette');
  assert.deepEqual(parties(comme(carte.querySelector('.carte-constat-ou .mention-variable'))), ['theme:success', 'vivid', 'ring']);
  assert.equal(carte.textContent.includes('`'), false);
});

test('la ligne d’un lien à créer écrit la cible de chaque mode, sans accent grave', () => {
  const creation = {
    id: 'C82:lien-nouveau', sorte: 'variable', cible: { variable: 'brands:primary/solid/default' }, avant: null,
    apres: { collection: 'brands', nom: 'primary/solid/default' }, aRelire: { regle: 'UCM prévoit ce lien.', avant: null },
    creation: { nom: 'primary/solid/default', collection: 'brands', alias: { 'mode-1': { cle: 'primitives:color/blue/500', nom: 'color/blue/500' } }, scopes: [] },
  } as unknown as Correction;
  const { manquantes } = lesCorrectionsDeModes([creation]);
  const arrivee = comme(manquantes.querySelectorAll('.carte-constat-apres').find((element) => element.textContent.startsWith('mode-1 :')));
  assert.equal(arrivee.textContent, 'mode-1 : color/blue/500');
  assert.equal(manquantes.textContent.includes('`'), false);
});

const contexteAFaire: ContexteDAFaire = { composant: 'Tag', variants: [{ id: 'v1', nom: 'Size=Large' }], layers: new Map([['v1', 'Size=Large']]) };
const carteC20 = (faits: Constat['faits']): Constat => ({ id: 'C20:a', code: 'C20', type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['v1'], faits });

function analyseRecue(constats: readonly Constat[]): AnalyseRecue {
  return {
    identite: { sujet: 'Tag', generation: 1 }, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: contexteAFaire.variants,
    lecture: null, causes: [], sansTokens: false, progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null,
    liaisonsDemandees: false, recueA: 0,
  };
}

test('la carte À faire d’un alias pose le token, la cible et le remplaçant, dans la phrase et dans la ligne d’alias, avec le même élément', () => {
  const constat = carteC20({ token: 'Tag/Size/gap', couche: 'primitives', nature: 'dimension', admises: 'theme,layout', cible: 'Dimension/20', remplacant: 'Sizing/5', distant: 1, library: 'Atlas' });
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyseRecue([constat]), contexte: contexteAFaire });
  const [carte] = aFaire.cartes(cartesDAFaire([constat], contexteAFaire)).map(comme);
  const phrase = comme(carte.querySelector('.carte-constat-phrase'));
  assert.deepEqual(texteDe(chemins(phrase)), ['Dimension/20']);
  assert.equal(carte.querySelectorAll('.mention-token').some((mention) => mention.textContent === 'Tag/Size/gap'), true, 'le geste cite le token à modifier');
  const ligne = comme(carte.querySelector('.carte-constat-liste-ligne'));
  assert.deepEqual(texteDe(chemins(ligne)), ['Tag/Size/gap', 'Dimension/20', 'Sizing/5']);
  assert.equal(ligne.textContent, 'Tag/Size/gap → Dimension/20, à remplacer par Sizing/5');
  const classes = new Set([...chemins(phrase), ...chemins(ligne)].map((element) => element.className));
  assert.equal(classes.size, 1, 'une seule classe pour tous les chemins de la carte');
  assert.equal(carte.textContent.includes('`'), false, 'aucun accent grave affiché');
});

test('le geste d’une taille qui change selon le mode cite son token par une mention', () => {
  const constat: Constat = {
    id: 'C63:taille', code: 'C63', type: 'verifier', famille: 'tailles', variants: [], layers: [],
    faits: { genre: 'taille-selon-le-mode', variable: 'Tag/Sizes/Sm/Height', cle: 'k', modeClair: 'Light', valeurClair: 32, modeSombre: 'Dark', valeurSombre: 36 },
  };
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyseRecue([constat]), contexte: contexteAFaire });
  const [carte] = aFaire.cartes(cartesDAFaire([constat], contexteAFaire)).map(comme);
  const phrase = comme(carte.querySelector('.carte-constat-phrase'));
  assert.equal(phrase.textContent, 'La taille liée vaut 32 px en Light et 36 px en Dark.');
  assert.deepEqual(texteDe(chemins(phrase)), []);
  assert.equal(carte.querySelectorAll('.mention-token').some((mention) => mention.textContent === 'Sizes/Sm/Height'), true);
});

const contexteDeQuestions: ContexteDeQuestions = { composant: 'Alert', variants: [], layers: new Map([['L1', 'title']]) };
const liaison: Constat = {
  id: 'C15:title', code: 'C15', type: 'corriger', famille: 'liaisons', variants: [], layers: ['L1'], faits: { calque: 'title', champ: 'fills', token: 'Alert/Colors/Info/Hover/Title' },
  question: { id: 'q:C15:title', candidats: [{ cle: 'a', nom: 'Alert/Colors/Info/Standard/Title' }, { cle: 'b', nom: 'Alert/Colors/Info/Standard/Foreground' }, { cle: 'c', nom: 'Alert/Colors/Info/Standard/Border' }] },
};
const proche: Constat = {
  id: 'C29:fond', code: 'C29', type: 'corriger', famille: 'tailles', variants: [], layers: ['L1'], faits: { calque: 'fond', champ: 'cornerRadius', valeur: 13, proche: 1 },
  question: { id: 'q:C29:fond', candidats: [{ cle: 'r12', nom: 'Alert/Size/Radius-12', valeur: 12 }, { cle: 'r14', nom: 'Alert/Size/Radius-14', valeur: 14 }] },
};

function dessinerLesQuestions(repondues: AnalyseRecue['repondues']): ElementDeTest[] {
  const questions = monterLesQuestions({ repondre() {}, annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: () => document.createElement('div'), redessiner() {} });
  questions.poser({ ...analyseRecue([liaison, proche]), repondues });
  const cartes = [liaison, proche].map((constat) => carteDeQuestion(constat, contexteDeQuestions)!);
  return questions.cartes(regrouperLesCartes(cartes, {})).map(comme);
}

test('la carte commune cite le token lié et chaque candidat par une mention de token', () => {
  const [carte] = dessinerLesQuestions({});
  assert.deepEqual(texteDe(carte.querySelectorAll('.mention-token')), ['Alert/Colors/Info/Hover/Title', 'Alert/Colors/Info/Standard/Title', 'Alert/Colors/Info/Standard/Foreground', 'Alert/Colors/Info/Standard/Border']);
  assert.equal(carte.textContent.includes('`'), false);
});

test('le token d’un candidat proche se lit avec le même élément que le titre', () => {
  const [, carte] = dessinerLesQuestions({});
  assert.deepEqual(texteDe(carte.querySelectorAll('.carte-constat-reponse .mention-token')), ['Alert/Size/Radius-12', 'Alert/Size/Radius-14']);
});

test('la correction qu’une réponse tire écrit le token choisi avec le même élément', () => {
  const reponse: Correction = {
    id: 'q:C15:title', sorte: 'liaison', cible: { layer: 'L1', champ: 'fills' }, avant: null, apres: { cle: 'a', nom: 'Alert/Colors/Info/Standard/Title' },
    aRelire: { regle: 'Choix du designer.', avant: null },
  };
  const contexte = { ...contexteDeQuestions, library: null, constats: [liaison] };
  const effet = carteDeReponse(liaison.id, [{ ...liaison, correction: reponse }], contexte);
  const { carte } = carteDeCorrection(effet, contexte, { cochees: new Set([reponse.id]), selectionnes: [], inactif: false });
  const lignes = carte.encart?.forme === 'valeurs' ? carte.encart.lignes : [];
  assert.deepEqual(lignes.map(({ apres }) => apres.map((morceau) => ('mention' in morceau ? [morceau.mention.sorte, texteDeLaMention(morceau.mention)] : morceau))), [[['token', 'Colors/Info/Standard/Title']]]);
});

// ---------------------------------------------------------------------------------------------------------------------------
// Les gabarits : un paramètre qui porte un chemin s'insère entre accents graves

const PARAMETRES_DE_CHEMIN = ['token', 'cible', 'variable', 'remplacant', 'chemin'];

/** Les insertions que le scan laisse en texte simple, chacune avec sa raison. `extrait` se retrouve dans la ligne du gabarit. */
const EXCEPTIONS: ReadonlyArray<{ readonly fichier: string; readonly extrait: string; readonly raison: string }> = [
  { fichier: 'structure.ts', extrait: 'viser: (cible: string): string => `Viser ${cible}`', raison: 'libellé d’un bouton de réponse, posé par textContent' },
  { fichier: 'structure.ts', extrait: '`Lier ${champDit(champ)[0]} à ${chemin}', raison: 'libellé d’une réponse, dont `reponseDe` remplace le chemin par sa mention' },
  { fichier: 'structure.ts', extrait: 'garder: (chemin: string): string =>', raison: 'libellé d’une réponse, dont `reponseDe` remplace le chemin par sa mention' },
  { fichier: 'questions.ts', extrait: 'adopter: (cible: number', raison: 'libellé d’un bouton, et `cible` est une valeur en pixels' },
  { fichier: 'textesDesConstats.ts', extrait: 'const debut = `Le contraste du ${CHAMPS_DE_CONTRASTE', raison: '`cible` est ici un nom de layer déjà entre accents graves, pas un chemin' },
];

function insertionsSansAccentsGraves(): Array<{ readonly fichier: string; readonly ligne: string }> {
  const dossier = path.join(__dirname, '..', 'src', 'ui', 'textes');
  const trouvees: Array<{ fichier: string; ligne: string }> = [];
  // Les phrases des constats sont dans le kit : le même scan les lit là.
  const sources = [
    ...readdirSync(dossier).filter((nom) => nom.endsWith('.ts')).map((fichier) => ({ fichier, chemin: path.join(dossier, fichier) })),
    { fichier: 'textesDesConstats.ts', chemin: path.join(__dirname, '..', '..', 'kit', 'src', 'controles', 'textesDesConstats.ts') },
  ];
  for (const { fichier, chemin } of sources) {
    for (const ligne of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
      for (const insertion of ligne.matchAll(new RegExp(`\\$\\{(${PARAMETRES_DE_CHEMIN.join('|')})\\}`, 'g'))) {
        const index = insertion.index ?? 0;
        const avant = ligne.slice(Math.max(0, index - 2), index);
        const apres = ligne.slice(index + insertion[0].length, index + insertion[0].length + 2);
        // Dans le source, un accent grave du texte s'écrit « \` ».
        if (avant !== '\\`' || apres !== '\\`') trouvees.push({ fichier, ligne });
      }
    }
  }
  return trouvees;
}

test('un gabarit n’insère un chemin (token, cible, variable, remplacant, chemin) qu’entre accents graves, hors des exceptions écrites', () => {
  const sansExcuse = insertionsSansAccentsGraves().filter(({ fichier, ligne }) => !EXCEPTIONS.some((exception) => exception.fichier === fichier && ligne.includes(exception.extrait)));
  assert.deepEqual(sansExcuse.map(({ fichier, ligne }) => `${fichier} : ${ligne.trim()}`), []);
});

test('chaque exception du scan correspond à une ligne qui existe encore', () => {
  const trouvees = insertionsSansAccentsGraves();
  for (const exception of EXCEPTIONS) {
    assert.ok(trouvees.some(({ fichier, ligne }) => fichier === exception.fichier && ligne.includes(exception.extrait)), `${exception.fichier} : ${exception.extrait} (${exception.raison})`);
  }
});
