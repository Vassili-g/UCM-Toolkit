/**
 * P55, lot 4.1 : la réponse à la question d'un mot inconnu (C32) devient la correction `mot-de-variante`, Appliquer range le mot dans le
 * choix du composant (`mots`, `decoratifs`) sans toucher à ses unités ni à ses autres mots, et le catalogue suivant porte ce choix dans les
 * deux structures. Le kit pose le constat ; ces tests le fabriquent à la forme de l'interface du plan.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { segmentDeValeurLibre } from '../../kit/src/controles/nommage';
import type { CatalogueDeReference, Constat, Correction, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { lireLesChoixDesComposants, rangerLeChoixDuComposant } from '../src/ecriture/configuration';
import { ecrireLesMotsDeVariantes, type ApiDeMotsDeVariantes } from '../src/ecriture/mots-de-variantes';
import { SORTES_ECRITES } from '../src/messages/corrections';
import type { PluginMessage } from '../src/messages';
import { catalogueDeFigma, commencerUneAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { resumeDuLot } from '../src/sandbox/corrections';
import { traiter } from '../src/sandbox/questions';
import { carteDeCorrection } from '../src/ui/corrections/carte';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';
import * as questions from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes, type ContexteDeQuestions } from '../src/ui/questions/modele';
import { atelierDEcriture, portDeTest } from './figmaDeTest';

const TOKEN = 'StressTest/Info/Cellule/Color/Unselected/background';
const FAUX = '.Cellule/Selected\u0000false';
const VRAI = '.Cellule/Selected\u0000true';
const TAILLE = 'Size\u0000M';

const constat = (mot = 'Unselected', candidats: Constat['question'] = undefined): Constat => ({
  id: `C32:mot-inconnu:${mot.toLowerCase()}`, code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [],
  faits: { motif: 'mot-inconnu', mot, token: TOKEN, tokens: 1 },
  question: candidats ?? {
    id: `C32:mot-inconnu:${mot.toLowerCase()}`,
    candidats: [{ nom: 'Selected = false', cle: FAUX }, { nom: 'Selected = true', cle: VRAI }, { nom: 'Size = M', cle: TAILLE }, { nom: 'Aucune valeur', cle: '' }],
  },
});

const releve = (id = 'stress-set'): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'stress-cle', id, nom: 'StressTest' }, proprietes: [], variants: [],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

beforeEach(() => reinitialiserLAnalyse());

async function repondre(reponse: string, options: { constat?: Constat; releve?: ReleveDeComposant; perimee?: boolean } = {}) {
  const lu = options.releve ?? releve();
  const c = options.constat ?? constat();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  const analyse = commencerUneAnalyse('StressTest', ['stress-set'], contexte);
  retenirLesCorrections(analyse, [c], lu);
  const demande = options.perimee === true ? { ...analyse, generation: analyse.generation + 1 } : analyse;
  await traiter({ type: 'repondre', analyse: demande, question: c.id, reponse }, contexte);
  return { correction: correctionsDeLAnalyse(analyse)?.get(c.id) ?? null, envoyes };
}

test('une réponse « Selected = false » donne la correction mot-de-variante du jeu', async () => {
  const { correction } = await repondre(FAUX);
  assert.deepEqual(correction, {
    id: 'C32:mot-inconnu:unselected', sorte: 'mot-de-variante', cible: { layer: 'stress-set', champ: 'mots' }, avant: 'Unselected',
    apres: { nom: 'Selected = false', cle: FAUX }, aRelire: { regle: 'Le designer a dit ce que ce mot du nom désigne.', avant: 'Unselected' },
  });
});

const ronde = (): Constat => ({
  id: 'C22:mot:Forme:Ronde', code: 'C22', type: 'corriger', famille: 'liaisons',
  variants: ['bleu', 'vert'], layers: ['fond-bleu', 'fond-vert'],
  faits: { motif: 'mot-de-variante', axe: 'Forme', valeur: 'Ronde', mot: 'bombee' },
  question: { id: 'C22:mot:Forme:Ronde', candidats: [
    { cle: 'Forme\u0000Ronde', nom: 'Forme = Ronde prend le mot bombee', recommande: true }, { cle: '', nom: 'Aucun' },
  ] },
});

test('C22 regroupé : Retenir donne une correction qui range le mot de Ronde', async () => {
  const { correction } = await repondre('Forme\u0000Ronde', { constat: ronde(), releve: releve('jeu') });
  assert.equal(correction?.sorte, 'mot-de-variante');
  assert.equal(correction?.avant, 'bombee');
  const a = atelier();
  assert.ok(correction);
  assert.deepEqual((await ecrireLesMotsDeVariantes([correction], a.mots)).ecrites, [ronde().id]);
  assert.deepEqual(a.choix()[0].mots, { Forme: { Ronde: 'bombee' } });
});

test('C22 regroupé : Aucun ne transforme pas le mot en mot décoratif', async () => {
  assert.equal((await repondre('', { constat: ronde() })).correction, null);
});

test('C22 regroupé : la carte montre deux choix et coche le mot recommandé', () => {
  const carte = carteQ(ronde());
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.actions?.[0].libelle, 'Retenir');
  assert.equal(carte.encart?.forme, 'choix');
  if (carte.encart?.forme !== 'choix') return;
  assert.equal(carte.encart.propose, 'Forme\u0000Ronde');
  assert.deepEqual(carte.encart.reponses.map((r) => textes(r.texte)), ['Forme = Ronde prend le mot bombee', 'Aucun']);
});

test('« Aucune valeur » (clé vide) donne la même sorte, avec une clé vide', async () => {
  const { correction } = await repondre('');
  assert.equal(correction?.sorte, 'mot-de-variante');
  assert.deepEqual(correction?.apres, { nom: 'Aucune valeur', cle: '' });
});

test('un candidat hors liste, un jeu inconnu du relevé ou une analyse périmée ne tirent aucune correction', async () => {
  assert.equal((await repondre('.Cellule/Selected\u0000maybe')).correction, null);
  assert.equal((await repondre(FAUX, { releve: releve('') })).correction, null);
  const jeuDifferent = constat('Unselected');
  jeuDifferent.faits.jeu = 'Autre';
  assert.equal((await repondre(FAUX, { constat: jeuDifferent })).correction, null);
  const perimee = await repondre(FAUX, { perimee: true });
  assert.equal(perimee.correction, null);
  assert.deepEqual(perimee.envoyes, []);
});

// ---------- Appliquer : le choix du composant ----------

const correctionDe = (id: string, cle: string, mot = 'Unselected', nom = 'Selected = false'): Correction => ({
  id, sorte: 'mot-de-variante', cible: { layer: 'jeu', champ: 'mots' }, avant: mot, apres: { nom, cle }, aRelire: { regle: 'r', avant: mot },
});

function atelier(declaration?: string) {
  const a = atelierDEcriture(declaration === undefined ? {} : { declaration });
  const jeu = a.jeuDeVariants('jeu', ['Size=M']);
  jeu.key = 'stress-cle';
  jeu.name = 'StressTest';
  return { ...a, mots: a.api as unknown as ApiDeMotsDeVariantes, lot: a.api as unknown as ApiDeLiaisons, choix: () => lireLesChoixDesComposants(a.api as never) };
}

test('Appliquer range le mot pour la valeur, et garde les unités et les autres mots', async () => {
  const a = atelier();
  rangerLeChoixDuComposant(a.api as never, 'stress-cle', { nom: 'StressTest', unites: ['components'], mots: { Size: { M: 'Medium' } }, decoratifs: ['Info'] });
  const rendu = await ecrireLesMotsDeVariantes([correctionDe('m1', FAUX)], a.mots);
  assert.deepEqual(rendu, { ecrites: ['m1'], sautees: [] });
  assert.deepEqual(a.choix(), [{
    cle: 'stress-cle', nom: 'StressTest', unites: ['components'], mots: { '.Cellule/Selected': { false: 'Unselected' }, Size: { M: 'Medium' } }, decoratifs: ['Info'],
  }]);
});

test('une propriété de l’hôte (clé sans pièce) se range sous son nom', async () => {
  const a = atelier();
  await ecrireLesMotsDeVariantes([correctionDe('m1', TAILLE, 'Medium', 'Size = M')], a.mots);
  assert.deepEqual(a.choix()[0].mots, { Size: { M: 'Medium' } });
});

test('« Aucune valeur » ajoute le mot aux mots décoratifs, une seule fois', async () => {
  const a = atelier();
  await ecrireLesMotsDeVariantes([correctionDe('m1', '', 'Info', 'Aucune valeur')], a.mots);
  await ecrireLesMotsDeVariantes([correctionDe('m2', '', 'Info', 'Aucune valeur'), correctionDe('m3', '', 'Base', 'Aucune valeur')], a.mots);
  assert.deepEqual(a.choix()[0].decoratifs, ['Base', 'Info']);
  assert.equal(a.choix()[0].mots, undefined);
});

test('un mot rangé pour une valeur sort des mots décoratifs', async () => {
  const a = atelier();
  rangerLeChoixDuComposant(a.api as never, 'stress-cle', { nom: 'StressTest', unites: [], decoratifs: ['Unselected', 'Info'] });
  await ecrireLesMotsDeVariantes([correctionDe('m1', FAUX)], a.mots);
  assert.deepEqual(a.choix()[0].decoratifs, ['Info']);
});

test('un rangement sans mots décoratifs (ranger-collections, ranger-mot) les garde ; une liste vide les efface', () => {
  const a = atelier();
  const base = { nom: 'StressTest', unites: ['components'], decoratifs: ['Info'] };
  rangerLeChoixDuComposant(a.api as never, 'stress-cle', base);
  rangerLeChoixDuComposant(a.api as never, 'stress-cle', { nom: 'StressTest', unites: ['layout'], mots: { Size: { M: 'Medium' } } });
  assert.deepEqual(a.choix()[0].decoratifs, ['Info']);
  rangerLeChoixDuComposant(a.api as never, 'stress-cle', { ...base, decoratifs: [] });
  assert.equal(a.choix()[0].decoratifs, undefined);
});

test('un jeu retiré, absent de la clé ou une clé illisible sautent la correction : objet-change', async () => {
  const a = atelier();
  const rendu = await ecrireLesMotsDeVariantes([
    { ...correctionDe('m1', FAUX), cible: { layer: 'absent', champ: 'mots' } }, correctionDe('m2', 'Selected'), correctionDe('m3', '\u0000false'),
  ], a.mots);
  assert.deepEqual(rendu, { ecrites: [], sautees: ['m1', 'm2', 'm3'].map((id) => ({ id, motif: 'objet-change' })) });
  assert.deepEqual(a.choix(), []);
});

test('le lot écrit le mot avec un seul point d’annulation, et la sorte est écrite', async () => {
  const a = atelier();
  const rendu = await ecrireLeLot([correctionDe('m1', FAUX)], {}, a.lot);
  assert.deepEqual(rendu.ecrites, ['m1']);
  assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  assert.ok(SORTES_ECRITES.includes('mot-de-variante'));
});

// ---------- Deux réponses pour la même valeur (audit architect-ecriture-025) ----------

const reponseDeTag = (mot: string, valeur = 'Filled'): Correction => ({
  id: `C32:mot-inconnu:${mot}`, sorte: 'mot-de-variante', cible: { layer: 'tag', champ: 'mots' }, avant: mot,
  apres: { nom: `Variant = ${valeur}`, cle: `Variant\u0000${valeur}` }, aRelire: { regle: 'Le designer a choisi la valeur.', avant: mot },
});

function atelierDeTag() {
  const a = atelierDEcriture();
  const jeu = a.jeuDeVariants('tag', ['Variant=Filled', 'Variant=Outlined']);
  jeu.key = 'tag-cle';
  jeu.name = 'Tag';
  return { ...a, mots: a.api as unknown as ApiDeMotsDeVariantes, choix: () => lireLesChoixDesComposants(a.api as never) };
}

test('deux réponses qui désignent la même valeur restent rangées et reconnues, dans l’ordre des réponses', async () => {
  const a = atelierDeTag();
  assert.deepEqual(await ecrireLesMotsDeVariantes([reponseDeTag('Solid')], a.mots), { ecrites: ['C32:mot-inconnu:Solid'], sautees: [] });
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: 'Solid' } });
  const rendu = await ecrireLesMotsDeVariantes([reponseDeTag('Plain')], a.mots);
  assert.deepEqual(rendu.ecrites, ['C32:mot-inconnu:Plain']);
  const mots = a.choix()[0].mots;
  assert.deepEqual(mots, { Variant: { Filled: ['Solid', 'Plain'] } });
  for (const mot of ['Filled', 'Solid', 'Plain']) assert.equal(segmentDeValeurLibre(mot, 'Variant', 'Filled', mots), true);
  assert.equal(segmentDeValeurLibre('Plain', 'Variant', 'Outlined', mots), false);
});

test('la même réponse rangée deux fois ne double pas le mot, et une autre valeur garde ses mots', async () => {
  const a = atelierDeTag();
  await ecrireLesMotsDeVariantes([reponseDeTag('Solid'), reponseDeTag('Solid'), reponseDeTag('Line', 'Outlined'), reponseDeTag('Plain')], a.mots);
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: ['Solid', 'Plain'], Outlined: 'Line' } });
});

test('une réponse « Aucune valeur » ne change pas les mots des valeurs', async () => {
  const a = atelierDeTag();
  await ecrireLesMotsDeVariantes([reponseDeTag('Solid'), reponseDeTag('Plain')], a.mots);
  await ecrireLesMotsDeVariantes([{ ...reponseDeTag('Info'), apres: { nom: 'Aucune valeur', cle: '' } }], a.mots);
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: ['Solid', 'Plain'] } });
  assert.deepEqual(a.choix()[0].decoratifs, ['Info']);
});

test('un choix ancien à un mot est lu tel quel ; une liste se lit dans son ordre et se range en chaîne quand il reste un mot', () => {
  const a = atelierDeTag();
  rangerLeChoixDuComposant(a.api as never, 'tag-cle', { nom: 'Tag', unites: [], mots: { Variant: { Filled: 'Solid', Outlined: null } } });
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: 'Solid', Outlined: null } });
  rangerLeChoixDuComposant(a.api as never, 'tag-cle', { nom: 'Tag', unites: [], mots: { Variant: { Filled: ['Solid', 'Plain'], Outlined: ['Line', 'Line'] } } });
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: ['Solid', 'Plain'], Outlined: 'Line' } });
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsParComposant, JSON.stringify([
    { cle: 'tag-cle', nom: 'Tag', unites: [], mots: { Variant: { Filled: ['Plain', 'Solid'], Outlined: ['Line', 3], Ghost: [] } } },
  ]));
  assert.deepEqual(a.choix()[0].mots, { Variant: { Filled: ['Plain', 'Solid'] } });
});

// ---------- Le catalogue suivant ----------

function contexteDuFichier(declaration: string, choix: unknown): Contexte {
  const { port } = portDeTest([], []);
  const root = {
    getSharedPluginData: (espace: string, cle: string) => espace !== ESPACE_ARCHITECT ? ''
      : cle === CLE_ARCHITECTURE_DU_FICHIER ? declaration : cle === CLES_D_ARCHITECT.collectionsParComposant ? JSON.stringify(choix) : '',
  };
  return { figma: { root, variables: port } as never } as unknown as Contexte;
}

for (const [structure, declaration] of [['UCM', texteDeLArchitectureDuFichier(true)], ['libre', texteDeLArchitectureDuFichier(false)]] as const) {
  test(`le catalogue porte motsDesVariants et motsDecoratifs du choix du composant en structure ${structure}`, async () => {
    const choix = [{ cle: 'stress-cle', nom: 'StressTest', unites: [], mots: { '.Cellule/Selected': { false: 'Unselected' } }, decoratifs: ['Info'] }];
    const catalogue: CatalogueDeReference = await catalogueDeFigma(releve(), { leve: false }, contexteDuFichier(declaration, choix));
    assert.deepEqual(catalogue.motsDesVariants, { '.Cellule/Selected': { false: 'Unselected' } });
    assert.deepEqual(catalogue.motsDecoratifs, ['Info']);
  });
}

test('sans choix rangé, le catalogue ne porte ni mots ni mots décoratifs', async () => {
  const catalogue = await catalogueDeFigma(releve(), { leve: false }, contexteDuFichier(texteDeLArchitectureDuFichier(true), []));
  assert.equal('motsDesVariants' in catalogue, false);
  assert.equal('motsDecoratifs' in catalogue, false);
});

// ---------- La carte de question et la carte de correction ----------

const CONTEXTE_Q: ContexteDeQuestions = { composant: 'StressTest', variants: [{ id: 'v1', nom: 'Size=M' }], layers: new Map() };
const carteQ = (c: Constat, options: { choisie?: string } = {}) => {
  const groupe = regrouperLesCartes([carteDeQuestion(c, CONTEXTE_Q)!], {})[0];
  return questions.carteDeQuestionCommune(groupe, CONTEXTE_Q, { selectionnes: [], inactif: false, plusTard: false, ...options });
};
const textes = (morceaux: readonly unknown[]): string => (morceaux as { texte?: string; emphase?: string; mention?: { segments: { texte: string }[] } }[])
  .map((m) => m.texte ?? m.emphase ?? m.mention?.segments.map((s) => s.texte).join(' ') ?? '').join('');

test('la carte d’un mot inconnu : ni Retenir ni réponse cochée, valeurs avec leur composant, puis « Aucune valeur »', () => {
  const carte = carteQ(constat());
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual((carte.actions ?? []).map(({ id, libelle }) => [id, libelle]), [['plus-tard', 'Plus tard'], ['ne-plus-proposer', 'Ne plus proposer'], ['ignorer', 'Ignorer']]);
  // Le composant que la dernière valeur cite déjà quitte la ligne Où : un objet paraît une fois par carte.
  assert.deepEqual(carte.ou, []);
  const sansHote = constat('Unselected', { id: 'C32:mot-inconnu:unselected', candidats: [{ nom: 'Selected = false', cle: FAUX }, { nom: 'Aucune valeur', cle: '' }] });
  assert.deepEqual(carteQ(sansHote).ou.map(({ sorte }) => sorte), ['composant']);
  const encart = carte.encart;
  assert.equal(encart?.forme, 'choix');
  if (encart?.forme !== 'choix') return;
  assert.equal(encart.propose, undefined);
  assert.equal(encart.titre, 'Désigne');
  assert.equal(encart.actuel?.titre, 'Token');
  assert.deepEqual(encart.reponses.map((r) => textes(r.texte)), ['.Cellule Selected = false', '.Cellule Selected = true', 'StressTest Size = M', 'Aucune valeur, un mot de description qu’Architect ne vérifie pas']);
  const mention = (encart.actuel?.valeur[0] as unknown as { mention: { segments: { parties?: { texte: string; marque?: string }[] }[] } }).mention;
  assert.deepEqual(mention.segments[0].parties?.filter((p) => p.marque !== undefined), [{ texte: 'Unselected', marque: 'retenu' }]);
});

test('sans candidat recommandé, aucun bouton Retenir ; le candidat recommandé est coché d’avance et Retenir reste actif', () => {
  assert.equal(carteQ(constat(), { choisie: VRAI }).actions?.some(({ id }) => id === 'lier'), false);
  const recommande = constat('Selected');
  recommande.question!.candidats[1] = { ...recommande.question!.candidats[1], recommande: true };
  const carte = carteQ(recommande);
  assert.equal(carte.encart?.forme === 'choix' ? carte.encart.propose : null, VRAI);
  assert.equal(carte.actions?.[0].inactive, false);
});

test('la correction d’un mot dit « Le mot … désignera … de … » et montre le token puis la valeur', () => {
  const correction = correctionDe('C32:mot-inconnu:unselected', FAUX);
  const contexte: ContexteDeCartes = { composant: 'StressTest', variants: CONTEXTE_Q.variants, layers: new Map(), library: null, constats: [] };
  const [cartes] = [cartesDeCorrections([{ ...constat(), question: undefined, correction }], contexte)];
  assert.equal(cartes.length, 1);
  const prete = carteDeCorrection(cartes[0], contexte, { cochees: new Set([correction.id]), selectionnes: [], inactif: false });
  assert.deepEqual(erreursDeCarte(prete.carte), []);
  assert.equal(textes(prete.carte.quoi ?? []), 'Le mot Unselected désignera Selected = false de .Cellule');
  const ligne = prete.carte.encart?.forme === 'valeurs' ? prete.carte.encart.lignes[0] : null;
  assert.equal(textes(ligne?.apres ?? []), '.Cellule Selected = false');
  const avant = (ligne?.avant[0] as unknown as { mention: { segments: { parties?: { texte: string; marque?: string }[] }[] } }).mention;
  assert.deepEqual(avant.segments[0].parties?.filter((p) => p.marque !== undefined), [{ texte: 'Unselected', marque: 'retenu' }]);
  assert.deepEqual((prete.carte.actions ?? []).map(({ id }) => id), ['appliquer', 'ne-plus-proposer']);
  assert.equal(textes(prete.carte.consequence ?? []), 'Architect retient ce choix pour StressTest et ne pose plus la question.');
});

test('sans candidat recommandé, cocher la réponse l’envoie et redessine la carte, sans bouton Retenir', () => {
  const envoyes: string[][] = [];
  let redessins = 0;
  const vue = questions.monterLesQuestions({ repondre: (q, r) => envoyes.push([q, r]), annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: () => document.createElement('div'), redessiner: () => { redessins += 1; } });
  vue.poser({ identite: { sujet: 'StressTest', generation: 1 }, statut: 'complete', perimee: false, variants: CONTEXTE_Q.variants, repondues: {} } as never);
  const groupe = regrouperLesCartes([carteDeQuestion(constat(), CONTEXTE_Q)!], {});
  const premiere = comme(vue.cartes(groupe)[0]);
  assert.equal(premiere.querySelectorAll('button').some((b) => b.textContent === 'Retenir'), false);
  const radios = premiere.querySelectorAll('input');
  radios[1].checked = true;
  radios[1].dispatchEvent(new Event('change'));
  assert.deepEqual(envoyes, [['C32:mot-inconnu:unselected', VRAI]]);
  assert.equal(redessins, 1);
});

test('la correction « Aucune valeur » dit « Le mot … restera un mot de description », et Appliquer compte le mot retenu', () => {
  const correction = correctionDe('C32:mot-inconnu:unselected', '', 'Unselected', 'Aucune valeur');
  const contexte: ContexteDeCartes = { composant: 'StressTest', variants: CONTEXTE_Q.variants, layers: new Map(), library: null, constats: [] };
  const [cartes] = [cartesDeCorrections([{ ...constat(), question: undefined, correction }], contexte)];
  const prete = carteDeCorrection(cartes[0], contexte, { cochees: new Set([correction.id]), selectionnes: [], inactif: false });
  assert.equal(textes(prete.carte.quoi ?? []), 'Le mot Unselected restera un mot de description qu’Architect ne vérifie pas');
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 0, 0, 2), '2 mots de nom retenus');
});

for (const [type, parent, attendu] of [['COMPONENT_SET', 'page', true], ['COMPONENT', 'page', true], ['COMPONENT', 'jeu', false]] as const) {
  test(`architect-ecriture-024 : « Aucune valeur » range le mot pour un ${type} ${parent === 'jeu' ? 'variant d’un jeu (sauté)' : 'hors de tout jeu'}`, async () => {
    const atelier = atelierDEcriture();
    const jeu = atelier.layer('jeu-d', 'COMPONENT_SET', { key: 'jeu-cle', name: 'Jeu' });
    atelier.layer('divider', type, { key: 'divider-cle', name: 'Divider' }, parent === 'jeu' ? jeu : undefined);
    const api = atelier.api as unknown as ApiDeMotsDeVariantes;
    const correction: Correction = {
      id: 'C32:mot-inconnu:main', sorte: 'mot-de-variante', cible: { layer: 'divider', champ: 'mots' }, avant: 'Main',
      apres: { nom: 'Aucune valeur', cle: '' }, aRelire: { regle: 'Le designer déclare Main décoratif.', avant: 'Main' },
    };
    const resultat = await ecrireLesMotsDeVariantes([correction], api);
    assert.deepEqual(resultat, attendu ? { ecrites: [correction.id], sautees: [] } : { ecrites: [], sautees: [{ id: correction.id, motif: 'objet-change' }] });
    assert.deepEqual(lireLesChoixDesComposants(api).filter(({ cle }) => cle === 'divider-cle').length, attendu ? 1 : 0);
  });
}
