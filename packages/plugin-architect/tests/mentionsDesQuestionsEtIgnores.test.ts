/** Les questions et les ignorés citent les éléments de Pastille par les mentions du kit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import type { Mention } from '@ucm-kit/core/referentiel';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
poserLeDom();
import { avecLesMentionsDeLayers, lireLaMentionDuLayer } from '../src/mentionsDesConstats';
import { cartesDeQuestion, carteDeQuestion } from '../src/ui/questions/modele';
import { monterLesQuestions } from '../src/ui/questions';
import { monterAFaire } from '../src/ui/ignores';
import { carteDAFaire } from '../src/ui/ignores/modele';
import { poserLeTexteEnrichi } from '../src/ui/ignores/texte';
import { TEXTES } from '../src/ui/textes';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { carteDInformation } from '../src/ui/ignores/carte';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { monterPreparation } from '../src/ui/preparation';
import { etatInitial } from '../src/ui/etat';
import type { AnalyseRecue } from '../src/ui/composant/analyse';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { monterLesCorrections } from '../src/ui/corrections';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { jeu, variants, variantsDEtiquette, NEUTRES } from './fixturesDePastille';

const contexte = { composant: 'Pastille', variants, layers: new Map([['trait-question', 'Trait'], ['libelle', 'Libelle']]) };
const brut = (code: string, faits: Constat['faits'] = {}, reste: Partial<Constat> = {}): Constat => ({
  id: `mention:${code}`, code, type: 'corriger', famille: 'liaisons', layers: ['libelle'], variants: NEUTRES.slice(0, 3), faits, ...reste,
}) as Constat;
const analyse = (constats: readonly Constat[]): AnalyseRecue => ({
  identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', constats, tous: constats, ignores: [], repondues: {}, variants,
  lecture: null, causes: [], sansTokens: false, progression: null, perimee: false, cause: null, ecriture: null, refusPendantEcriture: false,
  lot: null, appliquees: [], liaisons: null, liaisonsDemandees: false, recueA: 0,
});
const noms = (mention: Mention): string[] => mention.segments.map(({ texte }) => texte);
const question = { id: 'q', candidats: [{ nom: 'Primaire' }] };

test('C12 cite Trait avec les porteurs de la pièce et de la dépendance dans son titre', () => {
  const piece = jeu.wrappers![0];
  const trace = { ...jeu.variants[0].layers[1], id: 'trait-question', nom: 'Trait', type: 'VECTOR', parent: 'picto2' };
  const releve = { ...jeu, wrappers: [{ ...piece, variants: [{ ...piece.variants[0], dansInstances: [trace] }] }] };
  const [c] = avecLesMentionsDeLayers(releve, [brut('C12', { propriete: 'Teinte', avant: 'Primary' }, { layers: [trace.id], question })]);
  const carte = carteDeQuestion(c, contexte)!;
  const mention = carte.titre.find((m): m is { mention: Mention } => typeof m !== 'string' && 'mention' in m)?.mention;
  assert.ok(mention);
  assert.deepEqual(noms(mention), ['.enveloppePastille', 'Pictogramme', 'Trait']);
  assert.match(carte.titreEnTexte, /Trait/);
  assert.doesNotMatch(carte.titreEnTexte, /[«»]/);
});

test('nommerLeLayer pose le nom du layer en mention', () => {
  const c = brut('C89', {}, { question: { id: 'nom', candidats: [], saisie: { cibles: [{ type: 'TEXT', layers: ['libelle'], variants: [], noms: ['Libelle'], presents: [] }] } } as Constat['question'] });
  const carte = cartesDeQuestion(c, contexte)[0];
  assert.ok(carte.titre.some((m) => typeof m !== 'string' && 'mention' in m && m.mention.sorte === 'layer'));
});

test('une question sur trois variantes pose la valeur commune puis le compte et sa liste', () => {
  const c = brut('C25', { calque: 'Libelle' }, { question: { id: 'lier', candidats: [{ nom: 'Pastille/Color/foreground' }] } });
  const carte = carteDeQuestion(c, contexte)!;
  const lieu = carte.lieu.find((m): m is { mention: Mention } => typeof m !== 'string' && 'mention' in m);
  assert.equal(lieu?.mention.sorte, 'variantes');
  assert.equal(noms(lieu!.mention).at(-1), '3 variantes');
  assert.ok(noms(lieu!.mention).includes('Neutre'));
  const questions = monterLesQuestions({ repondre() {}, annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, redessiner() {} });
  questions.poser(analyse([c]));
  const dom = comme(questions.cartes([{ carte, cartes: [carte] }])[0]);
  const bouton = comme(dom.querySelector('button.mention-sujet'));
  const liste = comme(dom.querySelector('.mention-liste'));
  assert.equal(liste.hidden, true);
  bouton.clic();
  assert.equal(liste.hidden, false);
});

test('une carte ignorée qui cite un layer pose une mention sans guillemets', () => {
  const c = brut('C25', { calque: 'Libelle', champ: 'fills' });
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyse([c]), contexte });
  const dom = comme(aFaire.ignores([c])[1]);
  assert.ok(dom.querySelector('.mention-layer'));
  assert.doesNotMatch(dom.textContent, /[«»]/);
});

test('C81 pose la variante modèle en mention de variante', () => {
  const c = brut('C81', { modele: variants[0].id, layers: 1, variants: 3 });
  const carte = carteDAFaire(c, contexte);
  assert.ok(carte.lieu.some((m) => typeof m !== 'string' && 'mention' in m && m.mention.sorte === 'variante'));
  assert.ok(carte.quoi.some((m) => 'mention' in m && m.mention.sorte === 'variantes'));
});

test('Type=Default dans un texte d’Etiquette garde le nom de propriété en mention', () => {
  const parent = document.createElement('span');
  poserLeTexteEnrichi(parent, 'Type=Default', { composant: 'Etiquette', variants: variantsDEtiquette });
  const dom = comme(parent);
  assert.equal(dom.querySelector('.mention-sujet .mention-seg')?.textContent, 'Etiquette');
  assert.match(dom.textContent, /Type=Default/);
  const c = brut('C25', { calque: 'Libelle', autresEcarts: 'Type=Default' }, { variants: [], question: { id: 'etiquette', candidats: [{ nom: 'Etiquette/Color/foreground' }] } });
  const carte = carteDeQuestion(c, { ...contexte, composant: 'Etiquette', variants: variantsDEtiquette })!;
  const questions = monterLesQuestions({ repondre() {}, annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, redessiner() {} });
  questions.poser({ ...analyse([c]), variants: variantsDEtiquette });
  const meta = comme(questions.cartes([{ carte, cartes: [carte] }])[0]).querySelectorAll('.carte-constat-consequence .mention-sujet').at(-1)!;
  assert.match(meta.textContent, /EtiquetteType=Default/);
});

test('les fonctions de texte qui comptent les variantes écrivent 2 variantes', () => {
  const t = TEXTES;
  for (const phrase of [t.questionsDuComposant.nVariants(2), t.questionsDuComposant.repondrePourLes(2),
    t.correctionsDuComposant.variantsDuLayer(2), t.correctionsDuComposant.copieMeta(2, 1, 0), t.variants.nombre(2),
    t.panneau.resume(2, ''), t.panneau.avantAnalyse(2, 'Pastille'), t.aFaireDuComposant.modeleEnDur(1, 'couleurs', 2),
    t.aFaireDuComposant.layerSousPlusieursNoms('Libelle', [{ nom: 'Trait', variants: 2 }]),
    t.panneauDesConstats.progression(2, 4), t.panneauDesConstats.aucunTitre('Pastille', 2),
    t.panneauDesConstats.partielleCauses.variants(2, 4),
  ]) assert.match(phrase, /2 variantes\b/);
});

test('le sandbox range la mention des layers pour C25 hors des quatre codes du lot 3', () => {
  const c = brut('C25', { calque: 'Libelle' });
  const [enrichi] = avecLesMentionsDeLayers(jeu, [c]);
  assert.deepEqual(noms(lireLaMentionDuLayer(enrichi.faits)!), ['Libelle']);
  assert.equal(lireLaMentionDuLayer(c.faits), null);
});

test('une limite de contraste cite la variante et les layers dans les Informations', () => {
  const c = brut('C49', { variante: variants[0].nom, cibles: 1, calques: 'Trait', cause: 'fond-externe-absent' }, { type: 'info' });
  const ligne = ligneDInformation(c, contexte);
  const dom = comme(creerCarteDeConstat(carteDInformation(ligne, contexte, { selectionnes: [], inactif: false }), {}, TEXTES.carteDeConstat));
  assert.ok(dom.querySelector('.carte-constat-phrase .mention-sujet'));
  assert.ok(dom.querySelector('.carte-constat-phrase .mention-layer'));
});

test('une question de Préparation cite la paire de variante dans son titre', () => {
  const etat = etatInitial();
  etat.analyse = analyse([]);
  etat.composant.lecture = { sujet: { nom: 'Pastille' } } as never;
  const preparation = monterPreparation(etat);
  preparation.recevoir({ type: 'plan-de-preparation', analyse: etat.analyse.identite, refus: null, apercus: {}, mesures: {}, plan: {
    composant: 'Pastille', variables: [], questions: [{ id: 'teinte', indice: 'Teinte=Primaire : choisir une couleur', candidats: [{ nom: 'primary' }] }],
  } } as never);
  assert.ok(comme(preparation.element).querySelector('h3 .mention-sujet'));
});

test('la réponse de nommage cite les deux noms de layer en mentions', () => {
  const c = brut('C89', {}, { question: { id: 'nom', candidats: [], saisie: { cibles: [{ type: 'TEXT', layers: ['libelle'], variants: [], noms: ['Libelle'], presents: [] }] } } as Constat['question'] });
  const carte = cartesDeQuestion(c, contexte)[0];
  const morceaux = carte.reponseEnMorceaux!({ avant: 'Libelle', apres: { nom: 'Texte' } } as never);
  assert.equal(morceaux.filter((m) => typeof m !== 'string' && 'mention' in m && m.mention.sorte === 'layer').length, 2);
});

test('le diff de renommage cite les deux noms de layer en mentions', () => {
  const c = brut('C89', { calque: 'Libelle' }, { correction: {
    id: 'nom:libelle', sorte: 'nom-de-calque', cible: { layers: ['libelle'] }, avant: 'Libelle', apres: { nom: 'Texte' },
    aRelire: { regle: '', avant: 'Libelle' },
  } });
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: { sujet: 'Pastille', generation: 1 } });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: { sujet: 'Pastille', generation: 1 }, statut: 'complete', constats: [c], lecture: null, variants, sansTokens: false });
  const contexteDeCorrections = { ...contexte, library: null, constats: [c] };
  const cartes = cartesDeCorrections([c], contexteDeCorrections);
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, ignorer() {}, ignorerLesConstats() {}, auChangement() {} });
  corrections.poser({ analyse: etat.analyse!, contexte: contexteDeCorrections, cartes });
  corrections.commencer();
  assert.equal(comme(corrections.cartes(cartes)[0]).querySelectorAll('.carte-constat-encart .mention-layer').length, 2);
});

test('la carte sans tokens cite les variantes connues dans sa préparation', () => {
  const aFaire = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  aFaire.poser({ analyse: analyse([]), contexte });
  assert.ok(comme(aFaire.carteSansTokens()).querySelector('.carte-constat-ou .mention-sujet'));
});
