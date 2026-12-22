/**
 * Une question garde sa carte de la première réponse à l'écriture (P58 9.6), et une règle dit son bloc avant d'y aller (9.7).
 * Le panneau est monté sur un DOM réduit ; l'application jouée répond comme le sandbox.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';

import { poserLeDom, comme, textes, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { monterLePanneau } from '../src/ui/analyse';
import { noterLEnvoi, recevoirUneAnalyse, type AnalyseRecue } from '../src/ui/composant/analyse';
import type { ElementChoisi } from '../src/ui/etat';

/** C105 : « modifiable » (rang 0) garde le contrat, « toujours la même » (rang 1) ajoute la règle. */
const GARDE = 0;
const FIXE = 1;
const IDENTITE = { sujet: 'Jauge', generation: 1 };
const VARIANTS = [{ id: 'v1', nom: 'Size=M' }, { id: 'v2', nom: 'Size=S' }];
const LECTURE = { sujet: { id: 'jauge', nom: 'Jauge', variants: VARIANTS }, calques: [{ id: 'l:icone', nom: 'icone' }], liaisons: [] };

const constat = (id: string, code: string, faits: Record<string, string | number>, reste: Partial<Constat> = {}): Constat =>
  ({ id, code, type: 'corriger', famille: 'regles', variants: ['v1', 'v2'], layers: ['l:icone'], faits, ...reste }) as Constat;

/** C105 : une propriété que la pièce `.curseur` remonte ; « modifiable » ajoute une règle dans le bloc de `.curseur`. */
const exposee = (propriete: string): Constat => constat(`C105:curseur:${propriete}`, 'C105', { proprietaireId: 'curseur', composant: '.curseur', calque: 'icone', propriete, proprieteFigma: propriete, nature: 'icone' }, {
  gardable: true,
  question: { id: `q:${propriete}`, candidats: [{ cle: 'modifiable', nom: 'L’icône doit être modifiable' }, { cle: 'fixe', nom: 'L’icône reste toujours la même' }] },
} as Partial<Constat>);
const regleDe = (question: string): Correction => ({ id: question, sorte: 'regles', cible: { layer: 'curseur' }, avant: null, apres: { nom: 'ajouter' }, aRelire: { avant: null, regle: 'règle' } });

interface Banc {
  readonly racine: ElementDeTest;
  readonly etat: { analyse: AnalyseRecue };
  readonly envois: { appliquer: Array<readonly string[]>; gardes: string[]; selections: Array<{ layers: readonly string[]; blocs?: readonly string[] }>; reponses: string[]; annulees: string[] };
  actualiser(suite?: Partial<AnalyseRecue>): void;
  recevoir(message: Parameters<typeof recevoirUneAnalyse>[1]): void;
}

function monter(constats: readonly Constat[] = [exposee('icon')], surcharge: Partial<AnalyseRecue> = {}): Banc {
  const envois: Banc['envois'] = { appliquer: [], gardes: [], selections: [], reponses: [], annulees: [] };
  const analyse = {
    identite: IDENTITE, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants: VARIANTS, lecture: null, sansTokens: false,
    causes: [], progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false, lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0, ...surcharge,
  } as unknown as AnalyseRecue;
  const etat = { composant: { lecture: LECTURE }, analyse, architecture: null, reference: null, panneau: { ouvert: true, largeurDeLaVue: 400, element: 'tout' as ElementChoisi } };
  const recevoir = (message: Parameters<typeof recevoirUneAnalyse>[1]): void => { recevoirUneAnalyse(etat as never, message); panneau.mettreAJour(); };
  const app = {
    etat,
    appliquer: (ids: readonly string[], liaisons: number) => { envois.appliquer.push(ids); noterLEnvoi(etat as never, ids, liaisons); panneau.mettreAJour(); },
    selectionner: (layers: readonly string[], blocs?: readonly string[]) => envois.selections.push({ layers, ...(blocs === undefined ? {} : { blocs }) }),
    repondre: (question: string, reponse: string) => { envois.reponses.push(reponse); recevoir({ type: 'question-repondue', analyse: IDENTITE, question, correction: regleDe(question) }); },
    annulerLaReponse: (question: string) => { envois.annulees.push(question); recevoir({ type: 'question-repondue', analyse: IDENTITE, question, correction: null }); },
    garder: (garde: Constat) => envois.gardes.push(garde.id),
    ignorerLaProposition() {}, ignorer() {}, nePlusIgnorer() {}, ouvrirLaConfiguration() {}, rendre() {},
  };
  const panneau = monterLePanneau(app as never, { poserLaSelectionDuPlugin() {}, poserLesCorrections() {} } as never);
  panneau.mettreAJour();
  return {
    racine: comme(panneau.element), etat, envois, recevoir,
    actualiser(suite) {
      if (suite) etat.analyse = { ...etat.analyse, ...suite } as AnalyseRecue;
      panneau.mettreAJour();
    },
  };
}

const cartes = (banc: Banc): ElementDeTest[] => banc.racine.querySelectorAll('.carte-constat');
const carte = (banc: Banc): ElementDeTest => { const [seule, ...autres] = cartes(banc); assert.equal(autres.length, 0, 'une seule carte'); return seule; };
const radios = (element: ElementDeTest): ElementDeTest[] => element.querySelectorAll('.carte-constat-reponse input');
const cases = (element: ElementDeTest): ElementDeTest[] => element.querySelectorAll('input.case');
const boutons = (element: ElementDeTest): string[] => textes(element.querySelectorAll('.carte-constat-actions button')).filter((texte) => texte !== '' && texte !== '⋯');
const bouton = (element: ElementDeTest, texte: string): ElementDeTest => element.querySelectorAll('button').find((candidat) => candidat.textContent === texte) as ElementDeTest;
const points = (banc: Banc): string | undefined => banc.racine.querySelector('.puce-element')?.querySelector('.nombre')?.textContent;
const actif = (): ElementDeTest => (globalThis as unknown as { document: { activeElement: ElementDeTest } }).document.activeElement;
function cocher(banc: Banc, rang: number): void {
  const radio = radios(carte(banc))[rang];
  radio.focus();
  radio.checked = true;
  radio.dispatchEvent(new Event('change'));
}

test('une question C105 sans réponse n’a ni radio coché, ni bouton Retenir, ni bouton principal', () => {
  const banc = monter();
  assert.deepEqual(radios(carte(banc)).map((radio) => radio.checked), [false, false]);
  assert.equal(boutons(carte(banc)).some((texte) => texte === 'Retenir'), false);
  assert.equal(carte(banc).querySelectorAll('.carte-constat-actions .btn-secondary').filter((b) => b.dataset.action !== undefined).length, 0);
  assert.equal(points(banc), '1');
});

test('cocher un radio répond : la même carte reçoit l’encart coché et Appliquer, sans seconde carte ni point de plus', () => {
  const banc = monter();
  cocher(banc, FIXE);
  assert.deepEqual(banc.envois.reponses, ['fixe']);
  const repondue = carte(banc);
  assert.equal(repondue.dataset.reponse, 'q:icon');
  assert.deepEqual(radios(repondue).map((radio) => radio.checked), [false, true]);
  assert.deepEqual(cases(repondue).map((c) => c.checked), [true]);
  assert.deepEqual(boutons(repondue).slice(0, 3), ['Appliquer', 'Sélectionner', 'Montrer le bloc de règles']);
  assert.ok(boutons(repondue).includes('Annuler la réponse'));
  assert.equal(boutons(repondue).includes('Plus tard'), false);
  assert.match(repondue.textContent, /La règle ira dans le bloc de règles de .*curseur/);
  assert.equal(points(banc), '1');
  assert.equal(actif(), radios(repondue)[FIXE], 'le focus reste sur le radio coché');
  assert.equal(comme(banc.racine.querySelector('.corrections-resume')).textContent, '1 correction cochée, 1 règle');
  assert.doesNotMatch(repondue.textContent, /Dites si/, 'la question ne redemande pas une réponse donnée');
  assert.equal(banc.racine.querySelector('.section-actions'), null, 'répondre n’ajoute aucune ligne au-dessus de la carte');
});

test('décocher la ligne grise Appliquer ; une réponse qui remplace la coche de nouveau', () => {
  const banc = monter();
  cocher(banc, FIXE);
  cases(carte(banc))[0].clic();
  assert.equal(bouton(carte(banc), 'Appliquer').disabled, true);
  assert.equal(comme(banc.racine.querySelector('.corrections-resume')).textContent, 'Aucune correction cochée');
  banc.actualiser();
  assert.deepEqual(cases(carte(banc)).map((c) => c.checked), [false], 'un redessin garde le décochage');
  cocher(banc, GARDE);
  cocher(banc, FIXE);
  assert.deepEqual(cases(carte(banc)).map((c) => c.checked), [true]);
});

test('la réponse qui garde le contrat n’a pas d’encart : « Garder tel quel » seul range la carte', () => {
  const banc = monter();
  cocher(banc, GARDE);
  assert.deepEqual(banc.envois.reponses, []);
  assert.deepEqual(banc.envois.gardes, []);
  assert.deepEqual(radios(carte(banc)).map((radio) => radio.checked), [true, false]);
  assert.equal(carte(banc).querySelector('.carte-constat-valeurs'), null);
  assert.equal(actif(), radios(carte(banc))[GARDE]);
  bouton(carte(banc), 'Garder tel quel').clic();
  assert.deepEqual(banc.envois.gardes, ['C105:curseur:icon']);
});

test('passer de « toujours la même » à la réponse qui garde annule la réponse et propose « Garder tel quel »', () => {
  const banc = monter();
  cocher(banc, FIXE);
  cocher(banc, GARDE);
  assert.deepEqual(banc.envois.annulees, ['q:icon']);
  assert.equal(carte(banc).querySelector('.carte-constat-valeurs'), null);
  assert.ok(bouton(carte(banc), 'Garder tel quel'));
});

test('« Annuler la réponse » rend la carte sans radio coché', () => {
  const banc = monter();
  cocher(banc, FIXE);
  bouton(carte(banc), 'Annuler la réponse').clic();
  assert.deepEqual(radios(carte(banc)).map((radio) => radio.checked), [false, false]);
});

test('Appliquer envoie la correction de la carte ; écrite, la carte reste appliquée et montre le bloc', () => {
  const banc = monter();
  cocher(banc, FIXE);
  bouton(carte(banc), 'Appliquer').clic();
  assert.deepEqual(banc.envois.appliquer, [['q:icon']]);
  banc.recevoir({ type: 'corrections-appliquees', analyse: IDENTITE, ecrites: 1, sautees: [], resume: '1 règle ajoutée au bloc de règles de .curseur', blocs: ['curseur'] });
  banc.actualiser({ perimee: true, cause: 'document' });
  const ecrite = carte(banc);
  assert.ok(ecrite.classes.has('carte-constat-appliquee') || ecrite.textContent.includes('Appliqué'));
  assert.equal(cases(ecrite).length, 0);
  assert.deepEqual(radios(ecrite).map((radio) => [radio.checked, radio.disabled]), [[false, true], [true, true]]);
  assert.deepEqual(boutons(ecrite), ['Sélectionner', 'Montrer le bloc de règles']);
  bouton(ecrite, 'Montrer le bloc de règles').clic();
  const resultat = comme(banc.racine.querySelector('.resultat'));
  bouton(resultat, 'Montrer le bloc de règles').clic();
  assert.deepEqual(banc.envois.selections, [{ layers: [], blocs: ['curseur'] }, { layers: [], blocs: ['curseur'] }]);
});

test('« Appliquer tout » envoie les réponses cochées avec les corrections', () => {
  const banc = monter([exposee('icon'), exposee('size')]);
  cocher2(banc, 0);
  cocher2(banc, 1);
  comme(banc.racine.querySelector('.corrections-pied')).querySelectorAll('button').find((b) => b.textContent === 'Appliquer tout')!.clic();
  assert.deepEqual(banc.envois.appliquer, [['q:icon', 'q:size']]);
});

/** Coche « toujours la même » sur la carte de ce rang, quand le panneau en montre plusieurs. */
function cocher2(banc: Banc, rang: number): void {
  const radio = radios(cartes(banc)[rang])[FIXE];
  radio.checked = true;
  radio.dispatchEvent(new Event('change'));
}
