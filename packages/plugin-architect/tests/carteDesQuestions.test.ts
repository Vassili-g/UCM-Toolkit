/** P43, phase A : les questions à choix, de la carte commune à la liaison écrite. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLaPropagation, type CatalogueDeReference, type Constat, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { objetsRepetes, erreursDeCarte } from '@ucm-kit/core/referentiel';
import * as questions from '../src/ui/questions';
import { monterLesCorrections } from '../src/ui/corrections';
import { carteDeReponse } from '../src/ui/corrections/modele';
import { carteDeQuestion, cartesDeQuestion, regrouperLesCartes, type ContexteDeQuestions } from '../src/ui/questions/modele';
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
  faits: { calque: 'container', champ: 'fills', valeur: '#fdecec' },
  question: { id: 'a5', candidats: [{ cle: 'outlined', nom: 'pastille/color/error/outlined/background' }, { cle: 'standard', nom: 'pastille/color/error/background' }] },
};
const groupeDe = (constat = A5, ctx = contexte) => regrouperLesCartes([carteDeQuestion(constat, ctx)!], {})[0];
const convertir = (constat = A5, plusTard = false) => questions.carteDeQuestionCommune(groupeDe(constat), contexte, { selectionnes: [], inactif: false, plusTard });

test('répondue, la carte garde ses radios et reçoit l’encart de sa correction, Appliquer et Annuler la réponse', () => {
  poserLeDom();
  const annulations: string[] = [];
  const reponse = { id: 'a5', sorte: 'liaison' as const, cible: { layer: 'L1', champ: 'fills' }, avant: null, apres: { nom: 'pastille/color/error/background' }, aRelire: { regle: 'Choix du designer.', avant: null } };
  const analyse = { identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', perimee: false, ecriture: null, constats: [A5], variants: contexte.variants, repondues: { a5: reponse } } as never;
  const contexteDeCartes = { ...contexte, library: null, constats: [A5] };
  const effet = carteDeReponse('a5', [{ ...A5, correction: reponse }], contexteDeCartes);
  const corrections = monterLesCorrections({ appliquer() {}, selectionner() {}, montrerLesRegles() {}, ignorer() {}, ignorerLesConstats() {}, auChangement() {} });
  corrections.poser({ analyse, contexte: contexteDeCartes, cartes: [effet] });
  corrections.commencer();
  const vue = questions.monterLesQuestions({ repondre() {}, annuler: (id) => annulations.push(id), selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: (carte, composer) => corrections.reponse(carte, composer), redessiner() {} });
  vue.poser(analyse);
  const elements = vue.cartes([{ ...groupeDe(), effet }]).map(comme);
  assert.equal(elements.length, 1);
  assert.equal(elements[0].classes.has('carte-constat'), true);
  assert.equal(elements[0].querySelectorAll('.carte-constat-reponse input').length, 2);
  assert.deepEqual(elements[0].querySelectorAll('input.case').map((c) => c.checked), [true]);
  assert.ok(elements[0].querySelectorAll('button').some((b) => b.textContent === 'Appliquer'));
  const annuler = elements[0].querySelectorAll('button').find((b) => b.textContent === 'Annuler la réponse')!;
  annuler.clic();
  assert.deepEqual(annulations, ['a5']);
});

test('chaque carte d’un renommage cite la variante et le layer de sa cible (audit architect-ui-analyse-panneaux-005)', () => {
  poserLeDom();
  const deux: ContexteDeQuestions = { ...contexte, variants: [{ id: 'v1', nom: 'State=default' }, { id: 'v2', nom: 'State=hover' }], layers: new Map([['L1', 'Frame 12'], ['L2', 'Group 2']]) };
  const cible = (rang: number, nom: string) => ({ type: 'FRAME', layers: [`L${rang}`], variants: [`v${rang}`], noms: [nom], presents: [] });
  const constat: Constat = { ...A5, id: 'nom:deux', code: 'C89', faits: {}, variants: ['v1', 'v2'], layers: ['L1', 'L2'], question: { id: 'nom:deux', candidats: [], saisie: { cibles: [cible(1, 'Frame 12'), cible(2, 'Group 2')] } } };
  const cartes = cartesDeQuestion(constat, deux).map((carte) => JSON.stringify(questions.carteDeQuestionCommune(regrouperLesCartes([carte], {})[0], deux, { selectionnes: [], inactif: false, plusTard: false })));
  assert.equal(cartes.length, 2);
  assert.match(cartes[0], /default/); assert.match(cartes[0], /Frame 12/); assert.doesNotMatch(cartes[0], /hover|Group 2/);
  assert.match(cartes[1], /hover/); assert.match(cartes[1], /Group 2/); assert.doesNotMatch(cartes[1], /default|Frame 12/);
});

for (const code of ['C89', 'C90', 'C91'] as const) test(`${code} conserve sa saisie sur la carte commune après redessin et refus`, () => {
  poserLeDom();
  const constat: Constat = { ...A5, id: `nom:${code}`, code, faits: {}, question: { id: `nom:${code}`, candidats: [], saisie: { cibles: [{ type: 'FRAME', layers: ['L1'], variants: ['v1'], noms: ['Frame 3'], presents: [], propose: 'contour' }] } } };
  const cartes = cartesDeQuestion(constat, contexte);
  const groupes = regrouperLesCartes(cartes, {});
  const demandes: string[] = [];
  const vue = questions.monterLesQuestions({ repondre: (_, nom) => demandes.push(nom), annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: () => document.createElement('div'), redessiner() {} });
  const analyse = { identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', perimee: false, repondues: {}, variants: contexte.variants };
  vue.poser(analyse as never);
  const premiere = comme(vue.cartes(groupes)[0]);
  assert.equal(premiere.classes.has('carte-constat'), true);
  const champ = premiere.querySelector('input')! as ReturnType<typeof comme> & { value: string };
  assert.ok(champ.getAttribute('aria-label'));
  assert.equal(premiere.querySelector('.btn-secondary')!.disabled, true);
  champ.value = '  contour  ';
  champ.dispatchEvent(new Event('input'));
  const redessinee = comme(vue.cartes(groupes)[0]);
  assert.equal((redessinee.querySelector('input')! as typeof champ).value, '  contour  ');
  vue.poser({ ...analyse, refus: { [cartes[0].id]: 'nom-par-defaut' } } as never);
  const refusee = comme(vue.cartes(groupes)[0]);
  assert.equal((refusee.querySelector('input')! as typeof champ).value, '  contour  ');
  assert.match(refusee.textContent, /Ce nom est celui que Figma donne par défaut/);
  refusee.querySelector('input')!.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter' }));
  assert.deepEqual(demandes, ['  contour  ']);
});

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
  assert.deepEqual(carte.encart.reponses.map(({ meta }) => meta), [undefined, undefined]);
  assert.equal(carte.encart.propose, 'outlined');
});

test('répondre ne change pas la ligne Où : l’encart ne répète pas la variante qu’elle cite, et garde sa colonne s’il en dit une autre', () => {
  const avantLaReponse = convertir();
  const variante = avantLaReponse.ou[0];
  const repondre = (mention: typeof variante) => questions.carteDeQuestionCommune(groupeDe(), contexte, { selectionnes: [], inactif: false, plusTard: false, tiree: {
    carte: { id: 'r', tete: { gabarit: 'correction' }, ou: [], encart: { forme: 'valeurs', titreQui: 'Variante', titreAvant: 'Aujourd’hui', titreApres: 'Après', lignes: [{ id: 'a', qui: [{ mention }], avant: [], apres: [] }] } },
  } as never });
  const meme = repondre(variante);
  assert.deepEqual(meme.ou, avantLaReponse.ou);
  assert.equal(meme.encart?.forme === 'choix' && meme.encart.effet?.titreQui, undefined);
  assert.equal(meme.encart?.forme === 'choix' && meme.encart.effet?.lignes[0].qui, undefined);
  assert.deepEqual(objetsRepetes(meme), []);
  const autre = repondre({ sorte: 'variante', segments: [{ texte: 'Severity=success' }] } as never);
  assert.deepEqual(autre.ou, avantLaReponse.ou);
  assert.equal(autre.encart?.forme === 'choix' && autre.encart.effet?.titreQui, 'Variante');
});

test('A6 : le token proche porte sa valeur et son écart, avec la conséquence', () => {
  const proche: Constat = { ...A5, id: 'a6', code: 'C29', famille: 'tailles', faits: { champ: 'cornerRadius', valeur: 13, proche: 1 }, question: { id: 'a6', candidats: [{ cle: 'r14', nom: 'jauge/size/radius', valeur: 14 }] } };
  const carte = questions.carteDeQuestionCommune(groupeDe(proche, { ...contexte, composant: 'Jauge' }), { ...contexte, composant: 'Jauge' }, { selectionnes: [], inactif: false, plusTard: false });
  assert.equal(carte.encart?.forme, 'choix');
  if (carte.encart?.forme !== 'choix') return;
  assert.equal(carte.encart.reponses[0].meta, '14 px, +1 px');
  assert.equal(carte.encart.propose, 'r14');
  assert.match(JSON.stringify(carte.consequence), /Cette liaison changera le rendu du layer\./);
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
  const vue = questions.monterLesQuestions({ repondre: (question, reponse) => demandes.push({ question, reponse }), annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: () => document.createElement('div'), redessiner() {} });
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

/** architect-gestes-sandbox-020 : la réponse à C24 ne prend pas une liaison de surcharge, posée sur un enfant, pour la liaison du champ. */
test('C24 : une liaison de surcharge sur fills[0] d’un enfant ne devient pas la liaison actuelle de l’instance', async () => {
  reinitialiserLAnalyse();
  const peinture = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } };
  const modele = {
    id: 'm', nom: 'Severity=info, Variant=standard', valeurs: { Severity: 'info', Variant: 'standard' }, modesEffectifs: {},
    layers: [{
      id: 'm-1', nom: 'box', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 1, hauteur: 1 },
      peintures: [peinture], valeursEnDur: [],
      liaisons: [{ champ: 'fills', indice: 0, porteur: 'm-1', variable: { id: 'V:info', cle: 'info', nom: 'alert/colors/info/standard/background', collection: 'c', distante: false } }],
    }],
  };
  const vise = {
    id: 'v', nom: 'Severity=error, Variant=outlined', valeurs: { Severity: 'error', Variant: 'outlined' }, modesEffectifs: {},
    layers: [{
      id: 'v-1', nom: 'box', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 1, hauteur: 1 },
      peintures: [peinture], valeursEnDur: [],
      liaisons: [{
        champ: 'fills', indice: 0, porteur: 'v-1', provenance: 'instance',
        surcharge: { id: 'v-1;child', nom: 'child', type: 'RECTANGLE' },
        variable: { id: 'V:child', cle: 'child-token', nom: 'child/color/background', collection: 'c', distante: false },
      }],
    }],
  };
  const releve = {
    version: 1, jeu: { cle: 'Alert', id: 'jeu', nom: 'Alert' }, espaceDeCouleur: 'srgb',
    proprietes: [{ nom: 'Severity', type: 'VARIANT', valeurs: ['info', 'error'], defaut: 'info' }, { nom: 'Variant', type: 'VARIANT', valeurs: ['standard', 'outlined'], defaut: 'standard' }],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [modele, vise],
  } as unknown as ReleveDeComposant;
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' }],
    variables: [
      { cle: 'info', nom: 'alert/colors/info/standard/background', collection: 'components', type: 'COLOR', etat: 'presente' },
      { cle: 'a', nom: 'alert/colors/error/outlined/background', collection: 'components', type: 'COLOR', etat: 'presente' },
      { cle: 'b', nom: 'alert/colors/error/outlined/background', collection: 'components', type: 'COLOR', etat: 'presente' },
    ],
  };
  // La question vient du kit lui-même : propagation.ts:181 ignore la liaison de surcharge et juge fills[0] de v-1 en dur.
  const id = 'C24:modele:v:v-1:fills:0';
  const constats: Constat[] = proposerLaPropagation(releve, catalogue, 'm');
  const question = constats.find((entree) => entree.id === id);
  assert.ok(question?.question, 'le kit pose la question de propagation');
  assert.equal(question.correction, undefined);
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const analyse = commencerUneAnalyse('Alert', ['jeu'], contexte);
  retenirLesCorrections(analyse, [question], releve);

  await traiter({ type: 'repondre', analyse, question: id, reponse: 'a' }, contexte);
  const reponse = envoyes.at(-1) as Extract<PluginMessage, { type: 'question-repondue' }>;
  assert.ok(reponse.correction, 'la réponse tire une correction');
  assert.equal(reponse.correction.cible.layer, 'v-1');
  assert.equal(reponse.correction.cible.variable, undefined, 'la cible ne doit pas porter la variable de l’enfant');
  assert.equal(reponse.correction.avant, null, 'avant ne doit pas nommer la variable de l’enfant');
  assert.equal(reponse.correction.aRelire.avant, null);
});
