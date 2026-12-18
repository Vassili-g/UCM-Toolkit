/**
 * « Garder » (C87, C88, C92 à couleur liée) : l'écriture range l'identifiant dans la liste d'Ignorer avec une note « gardé » sans texte ;
 * « Ne plus garder » la retire ; un document écrit avant la marque se relit ; un constat gardé ne retient plus le sceau ; la carte porte le
 * geste en principal et Ignorer sous « ⋯ » ; l'intertitre « Gardés tels quels » sépare les gardés des ignorés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { constatsDesCouleursDInstance, type CatalogueDeReference, type Constat, type PeintureLue, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { lireLesGardes, lireLesJustificationsDesIgnores, lireLesNotesDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import { lireLeSceau } from '@ucm-kit/core/protocoles';

import { ignorerUnConstat, lireLesIgnores, nePlusIgnorer, separerLesIgnores, type PortDIgnores } from '../src/ecriture/ignores';
import type { PluginMessage } from '../src/messages';
import { analyseCourante, commencerUneAnalyse, constatDeLAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma, traiterAvec } from '../src/sandbox/ignores';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { actionGarder, carteDeConstat, carteGardee, libelleDeGarde } from '../src/ui/ignores/carte';
import { cartesDAFaire } from '../src/ui/ignores/modele';
import { monterAFaire } from '../src/ui/ignores';
import { monterLesQuestions, carteDeQuestionCommune } from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes } from '../src/ui/questions/modele';
import { carteDeCorrection } from '../src/ui/corrections/carte';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { TEXTES } from '../src/ui/textes';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { analyserEtPoser } from './aides/analyserEtPoser';
import { analyserDocument } from './generateur/analyserDocument';
import { atelierDEcriture } from './figmaDeTest';
import { fichierDeTest } from './outils/sceauDeTest';

const T = TEXTES.aFaireDuComposant;

const c92: Constat = {
  id: 'C92:v0:icone:trace:fills:0', code: 'C92', type: 'corriger', famille: 'liaisons', variants: ['v0'], layers: ['icone'], gardable: true,
  faits: { hote: 'Pastille', variante: 'Default', instance: 'Icon', composant: 'Icon', calque: 'Vector', surcharge: 'trace', champ: 'fills', indice: 0, origine: 'autre-composant', token: 'components.icon.color.icon' },
};
const c88: Constat = { ...c92, id: 'C88:v0:icone:trace:fills:0', code: 'C88', faits: { ...c92.faits, token: 'components.autre.color.fond' } };
const c87: Constat = { id: 'C87:v:fond:fills:0', code: 'C87', type: 'corriger', famille: 'liaisons', variants: [], layers: ['fond'], gardable: true, faits: { piece: '.Volet', hote: 'Pastille', variante: '.Volet', calque: 'Fond', champ: 'fills', indice: 0, token: 'primitives.gris.300', origine: 'sans-token' } };
const c88EnDur: Constat = { ...c88, id: 'C88:v0:icone:trace:fills:1', gardable: undefined, faits: { ...c88.faits, token: undefined as never, origine: 'en-dur' } };
const contexteDeCartes = { composant: 'Pastille', variants: [{ id: 'v0', nom: 'State=Default' }], layers: new Map<string, string>() };

beforeEach(() => reinitialiserLAnalyse());

// ---------- l'écriture ----------

test('Garder range l’identifiant dans la liste d’Ignorer avec une note « gardé », sans justification', () => {
  const a = atelierDEcriture();
  const resultat = ignorerUnConstat(a.api as never, c92, 'garde');
  assert.equal(resultat.ecrit, true);
  assert.deepEqual(lireLesIgnores(a.api as never), [c92.id], 'une seule liste : celle d’Ignorer');
  assert.deepEqual(lireLesGardes(a.api as never), [c92.id]);
  assert.deepEqual(lireLesJustificationsDesIgnores(a.api as never), {}, 'aucun texte de justification');
  const note = JSON.parse(a.donnees.get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.justificationsDesIgnores}`) ?? '{}')[c92.id];
  assert.equal(note.garde, true);
  assert.ok(Number.isFinite(Date.parse(note.date)));
  assert.deepEqual(separerLesIgnores([c92], lireLesIgnores(a.api as never)).ignores, [c92.id], 'un constat gardé compte comme ignoré');
});

test('Garder refuse un constat qui n’est pas gardable (couleur en dur), une limite, et un fichier hors UCM', () => {
  const a = atelierDEcriture();
  const refus = ignorerUnConstat(a.api as never, c88EnDur, 'garde');
  assert.deepEqual([refus.ecrit, refus.ecrit ? null : refus.motif], [false, 'non-gardable']);
  assert.equal(ignorerUnConstat(a.api as never, { ...c92, limite: true }, 'garde').ecrit, false);
  assert.deepEqual(a.journal, []);
  const libre = atelierDEcriture({ declaration: '' });
  assert.equal(ignorerUnConstat(libre.api as never, c92, 'garde').ecrit, false);
  assert.deepEqual(libre.journal, []);
});

test('Ne plus garder retire l’identifiant et sa note', () => {
  const a = atelierDEcriture();
  ignorerUnConstat(a.api as never, c92, 'garde');
  assert.equal(nePlusIgnorer(a.api as never, c92.id).ecrit, true);
  assert.deepEqual(lireLesIgnores(a.api as never), []);
  assert.deepEqual(lireLesGardes(a.api as never), []);
  assert.deepEqual(lireLesNotesDesIgnores(a.api as never), {});
});

test('Garder et Ignorer cohabitent : chaque écriture garde les notes de l’autre', () => {
  const a = atelierDEcriture();
  const ignore: Constat = { ...c87, id: 'C87:v:autre:fills:0', gardable: undefined };
  ignorerUnConstat(a.api as never, ignore, 'constat', 'Raison.');
  ignorerUnConstat(a.api as never, c92, 'garde');
  assert.deepEqual(lireLesIgnores(a.api as never), [ignore.id, c92.id]);
  assert.deepEqual(lireLesGardes(a.api as never), [c92.id]);
  assert.equal(lireLesJustificationsDesIgnores(a.api as never)[ignore.id]?.texte, 'Raison.');
  nePlusIgnorer(a.api as never, ignore.id);
  assert.deepEqual(lireLesGardes(a.api as never), [c92.id], 'rétablir un ignoré garde la marque du gardé');
  ignorerUnConstat(a.api as never, c88, 'garde');
  assert.deepEqual(lireLesGardes(a.api as never), [c92.id, c88.id]);
});

test('un document écrit avant la marque se relit : ni erreur ni gardé, et Garder s’y ajoute', () => {
  const a = atelierDEcriture();
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, JSON.stringify(['C22:a', c92.id]));
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores, JSON.stringify({ 'C22:a': { texte: 'Raison.', date: '2026-01-01T00:00:00.000Z' } }));
  assert.deepEqual(lireLesGardes(a.api as never), [], 'sans marque, rien n’est gardé');
  assert.deepEqual(lireLesIgnores(a.api as never), ['C22:a', c92.id]);
  assert.equal(ignorerUnConstat(a.api as never, c92, 'garde').ecrit, true);
  assert.deepEqual(lireLesGardes(a.api as never), [c92.id]);
  assert.equal(lireLesJustificationsDesIgnores(a.api as never)['C22:a']?.texte, 'Raison.');
});

test('une marque mal formée ou sans identifiant rangé est écartée à la relecture', () => {
  const a = atelierDEcriture();
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, JSON.stringify(['C1']));
  a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores, JSON.stringify({
    C1: { garde: true, date: '2026-01-01T00:00:00.000Z' }, C2: { garde: true, date: '2026-01-01T00:00:00.000Z' }, C3: { garde: 'oui', date: '2026-01-01T00:00:00.000Z' }, C4: { garde: true, date: 'hier' },
  }));
  assert.deepEqual(lireLesGardes(a.api as never), ['C1'], 'C2 n’est pas dans la liste d’Ignorer');
  assert.deepEqual(Object.keys(lireLesNotesDesIgnores(a.api as never)), ['C1', 'C2']);
});

// ---------- le sandbox et le sceau ----------

function banc() {
  const a = atelierDEcriture();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: a.api as never, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const traiter = traiterAvec(() => rangementDeFigma(a.api as unknown as PortDIgnores));
  const analyse = commencerUneAnalyse('Pastille', ['jeu'], contexte);
  const avecCorrection: Constat = { ...c92, correction: { id: c92.id, sorte: 'liaison', cible: { layer: 'trace', champ: 'fills', indice: 0 }, avant: 'components.icon.color.icon', apres: { cle: 'k', nom: 'components.pastille.color.icon' }, aRelire: { regle: 'r', avant: 'x' } } };
  retenirLesCorrections(analyse, [avecCorrection, c88EnDur]);
  return { a, envoyes, contexte, traiter, analyse };
}

test('le sandbox range un constat gardé, retire sa correction du lot et envoie la liste des gardés', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: c92.id, portee: 'garde' }, b.contexte);
  assert.deepEqual(lireLesGardes(b.a.api as never), [c92.id]);
  assert.deepEqual(b.envoyes, [{ type: 'ignores', analyse: b.analyse, constats: [c92.id], gardes: [c92.id] }]);
  assert.equal(correctionsDeLAnalyse(b.analyse)?.has(c92.id), false, 'la correction quitte le lot Appliquer');
  await b.traiter({ type: 'ne-plus-ignorer', analyse: b.analyse, constat: c92.id }, b.contexte);
  assert.equal(correctionsDeLAnalyse(b.analyse)?.has(c92.id), true, 'Ne plus garder la remet');
  assert.deepEqual(b.envoyes.at(-1), { type: 'ignores', analyse: b.analyse, constats: [] });
});

test('le sandbox refuse de garder une couleur en dur : rien n’est écrit', async () => {
  const b = banc();
  await b.traiter({ type: 'ignorer', analyse: b.analyse, constat: c88EnDur.id, portee: 'garde' }, b.contexte);
  assert.deepEqual(b.a.journal, []);
  assert.deepEqual(lireLesGardes(b.a.api as never), []);
});

test('un constat gardé ne retient plus le sceau : garder le dernier constat ouvert le pose', async () => {
  const constats = (await analyserDocument(baliseAction(), { declaration: texteDeLArchitectureDuFichier(true) })).constats;
  const dernier = constats.find((constat) => !constat.limite && constat.type === 'corriger');
  assert.ok(dernier, 'BaliseAction rend un constat à corriger');
  const avant = constats.map(({ id }) => id).filter((id) => id !== dernier.id);
  const fichier = fichierDeTest({ ignores: avant });
  const { sceaux } = await analyserEtPoser(fichier, { ignores: avant });
  assert.equal(sceaux[0].raison, 'constats-ouverts');
  assert.equal(fichier.sceau(), '');
  // BaliseAction n'a pas de couleur liée à garder : on marque le constat retenu par l'analyse comme le kit marque C87, C88 et C92.
  Object.assign(constatDeLAnalyse(analyseCourante()!, dernier.id)!, { gardable: true });
  const envoyes: any[] = [];
  const contexte: Contexte = { figma: fichier.api as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  const traiter = traiterAvec(() => rangementDeFigma(fichier.api), fichier.rangement);
  await traiter({ type: 'ignorer', analyse: analyseCourante()!, constat: dernier.id, portee: 'garde' }, contexte);
  const lu = lireLeSceau(fichier.sceau());
  assert.equal(lu.etat, 'courant');
  if (lu.etat !== 'courant') return;
  assert.deepEqual(lu.sceau.ignores, [...avant, dernier.id].sort(), 'le sceau fige le gardé comme un ignoré');
  assert.deepEqual(envoyes.map(({ type, etat }) => [type, etat]), [['ignores', undefined], ['sceau', 'pose']]);
  assert.deepEqual(envoyes[0].gardes, [dernier.id]);
});

// ---------- l'interface ----------

test('À faire : Garder est le bouton principal, avant Sélectionner, et Ignorer passe sous « ⋯ »', () => {
  const [carte] = cartesDAFaire([c92], contexteDeCartes).map((faire) => carteDeConstat(faire, contexteDeCartes, { selectionnes: [], inactif: false }));
  assert.deepEqual((carte.actions ?? []).map(({ id, principale, rare }) => [id, principale === true, rare === true]), [['garder', true, false], ['selectionner', false, false], ['ignorer', false, true]]);
  assert.equal(carte.actions?.[0].libelle, "Garder la couleur d'Icon");
});

test('une couleur en dur, une limite et la structure libre gardent Sélectionner principal et Ignorer visible', () => {
  const ids = (constat: Constat, options = {}) => (carteDeConstat(cartesDAFaire([constat], contexteDeCartes)[0], contexteDeCartes, { selectionnes: [], inactif: false, ...options }).actions ?? []).map(({ id, principale, rare }) => [id, principale === true, rare === true]);
  assert.deepEqual(ids(c88EnDur), [['selectionner', true, false], ['ignorer', false, false]]);
  assert.deepEqual(ids(c92, { sansIgnorer: true }), [['selectionner', true, false]]);
  assert.deepEqual(ids({ ...c92, limite: true }), [['selectionner', true, false]]);
});

test('les libellés suivent le code et le composant posé', () => {
  assert.equal(libelleDeGarde(c92), "Garder la couleur d'Icon");
  assert.equal(libelleDeGarde({ ...c92, faits: { ...c92.faits, composant: 'Pastille', icone: 'Glyph' } }), 'Garder la couleur de Glyph');
  assert.equal(libelleDeGarde({ ...c92, faits: { ...c92.faits, composant: 'Avatar' } }), 'Garder la couleur de Avatar');
  assert.equal(libelleDeGarde(c88), 'Garder cette couleur');
  assert.equal(libelleDeGarde(c87), 'Garder la couleur du composant interne');
});

test('le clic sur Garder envoie la demande sur chaque constat du groupe, Ignorer reste sous « ⋯ »', () => {
  poserLeDom();
  const gardes: string[] = [];
  const ignores: string[] = [];
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer: (constat) => ignores.push(constat.id), garder: (constat) => gardes.push(constat.id), nePlusIgnorer() {}, redessiner() {} });
  panneau.poser({ analyse: { identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', perimee: false, ecriture: null } as never, contexte: contexteDeCartes });
  const autre: Constat = { ...c92, id: 'C92:v1:icone:trace:fills:0', variants: ['v1'] };
  const carte = comme(panneau.cartes(cartesDAFaire([c92, autre], { ...contexteDeCartes, variants: [{ id: 'v0', nom: 'State=Default' }, { id: 'v1', nom: 'State=Hover' }] }))[0]);
  const boutons = carte.querySelectorAll('button');
  const garder = boutons.find((bouton) => bouton.textContent === "Garder la couleur d'Icon")!;
  assert.ok(garder, 'le geste est sur la carte');
  assert.equal(carte.querySelector('.carte-constat-actions')!.querySelectorAll('button')[0].textContent, "Garder la couleur d'Icon", 'il est le premier bouton');
  assert.equal(carte.querySelectorAll('.carte-constat-menu button').map((bouton) => bouton.textContent).join(), T.ignorer, 'Ignorer est sous « ⋯ »');
  garder.clic();
  assert.deepEqual(gardes, [c92.id, autre.id]);
  assert.deepEqual(ignores, []);
});

test('l’analyse retient les gardés du sandbox, et la section « Gardés tels quels » les sépare des ignorés', () => {
  poserLeDom();
  const etat = etatInitial();
  const identite = { sujet: 'Pastille', generation: 1 };
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: identite, statut: 'complete', constats: [c92, c88], variants: [], lecture: null, sansTokens: false } as never);
  recevoirUneAnalyse(etat, { type: 'ignores', analyse: identite, constats: [c92.id, c88.id], gardes: [c92.id], justifications: { [c88.id]: { texte: 'Raison.', date: '2026-01-01T00:00:00.000Z' } } });
  assert.deepEqual(etat.analyse?.gardes, [c92.id]);
  const demandes: string[] = [];
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer: (constat) => demandes.push(constat.id), redessiner() {} });
  panneau.poser({ analyse: etat.analyse!, contexte: contexteDeCartes });
  const elements = panneau.ignores([c92, c88]);
  const textes = elements.map((element) => element.textContent ?? '');
  const rangDesIgnores = textes.findIndex((texte) => texte === T.ignores);
  const rangDesGardes = textes.findIndex((texte) => texte === T.gardes);
  assert.ok(rangDesIgnores >= 0 && rangDesGardes > rangDesIgnores, 'Ignorés, puis « Gardés tels quels »');
  const [, ...sections] = elements;
  assert.ok(sections.some((element) => element.textContent?.includes('Raison.')), 'la justification de l’ignoré est montrée');
  const gardee = comme(elements[rangDesGardes + 1]);
  assert.equal(gardee.querySelector('.carte-constat-tete')?.textContent, 'Gardé tel quel', 'la tête du gardé dit « Gardé tel quel », sans « À corriger »');
  assert.ok(gardee.classes.has('ton-tenu'), 'le gardé a le liseré vert d’une carte appliquée');
  assert.equal(gardee.textContent?.includes('Raison.'), false);
  gardee.querySelectorAll('button').find((bouton) => bouton.textContent === T.nePlusGarder)!.clic();
  assert.deepEqual(demandes, [c92.id]);
  assert.equal(carteGardee(cartesDAFaire([c92], contexteDeCartes)[0], contexteDeCartes, { selectionnes: [], inactif: false }).actions?.[0].libelle, 'Ne plus garder');
});

test('sans gardés, la section ignorée reste seule', () => {
  poserLeDom();
  const panneau = monterAFaire({ selectionner() {}, proposer() {}, ignorer() {}, nePlusIgnorer() {}, redessiner() {} });
  panneau.poser({ analyse: { identite: { sujet: 'Pastille', generation: 1 }, statut: 'complete', perimee: false, ecriture: null } as never, contexte: contexteDeCartes });
  assert.deepEqual(panneau.ignores([c88]).filter((element) => element.textContent === T.gardes), []);
  assert.deepEqual(panneau.ignores([c88]).map((element) => element.textContent).slice(0, 1), [T.ignores]);
});

test('une question ou une correction C92 porte aussi Garder, à côté de Sélectionner, sans second bouton principal', () => {
  const question: Constat = { ...c92, question: { id: c92.id, candidats: [{ cle: 'a', nom: 'components.pastille.color.icon' }, { cle: 'b', nom: 'components.pastille.color.foreground' }] } };
  const contexte = { composant: 'Pastille', variants: contexteDeCartes.variants, layers: new Map([['icone', 'Icon']]) };
  const groupe = regrouperLesCartes([carteDeQuestion(question, contexte)!], {})[0];
  const carteQuestion = carteDeQuestionCommune(groupe, contexte, { selectionnes: [], inactif: false, plusTard: false });
  assert.deepEqual((carteQuestion.actions ?? []).filter(({ rare }) => rare !== true).map(({ id, principale }) => [id, principale === true]), [['lier', true], ['selectionner', false], ['garder', false], ['plus-tard', false]]);
  const correction: Constat = { ...c92, correction: { id: c92.id, sorte: 'liaison', cible: { layer: 'trace', champ: 'fills', indice: 0 }, avant: 'components.icon.color.icon', apres: { cle: 'k', nom: 'components.pastille.color.icon' }, aRelire: { regle: 'r', avant: 'x' } } };
  const contexteCorrections = { ...contexte, library: null, constats: [correction] };
  const carteCorrection = carteDeCorrection(cartesDeCorrections([correction], contexteCorrections)[0], contexteCorrections, { cochees: new Set(), selectionnes: [], inactif: false }).carte;
  assert.deepEqual((carteCorrection.actions ?? []).filter(({ rare }) => rare !== true).map(({ id, principale }) => [id, principale === true]), [['appliquer', true], ['selectionner', false], ['garder', false]]);
  assert.equal(carteCorrection.actions?.find(({ id }) => id === 'garder')?.libelle, "Garder la couleur d'Icon");
});

/** 5.15-F2 : hors UCM, la réponse « Sa couleur » remplace Garder ; un C92 jugé sur « Couleur de … » n'offre pas le geste, carte ou correction. */
function constatDIconeSurLaReponse(libre: boolean): Constat {
  const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
  const lien = { champ: 'fills' as const, indice: 0, porteur: 'i', variable: { id: 'icone/neutre', cle: 'icone/neutre', nom: 'icone/neutre', collection: 'tokens', distante: false } };
  const base = { visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, liaisons: [], valeursEnDur: [], peintures: [] };
  const releve = {
    version: 1, jeu: { cle: 'bouton', id: 'j', nom: 'Bouton' }, espaceDeCouleur: 'srgb', proprietes: [],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{
      id: 'v0', nom: 'Default', valeurs: {}, modesEffectifs: {},
      layers: [{
        ...base, id: 'icone', nom: 'icone-gauche', type: 'INSTANCE', parent: null, sorte: 'dependance', instanceDe: { cle: 'f', nom: 'Icone/fleche', distante: false, pilotee: null },
        peinturesDInstance: [{ calque: { id: 'trace', nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0, posee: { peinture: gris, liaison: lien }, attendue: { peinture: gris, liaison: lien }, inchangee: true }],
      }],
    }],
  } as unknown as ReleveDeComposant;
  const catalogue: CatalogueDeReference = {
    version: 1, library: null, ...(libre ? { architecture: 'libre' as const, fonctionDuComposant: { couleursDesPieces: { 'icone-gauche': 'composant' as const } } } : {}),
    collections: [{ cle: 'tokens', nom: 'tokens', role: 'components', modes: [{ id: 'm', nom: 'Valeur' }], etat: 'lue' }],
    variables: [{ cle: 'icone/neutre', nom: 'icone/neutre', collection: 'tokens', type: 'COLOR', etat: 'presente' }, { cle: 'bouton/texte', nom: 'bouton/texte', collection: 'tokens', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } } } }],
  };
  const [constat] = constatsDesCouleursDInstance(releve, libre ? undefined : 'tokens', undefined, catalogue);
  return constat;
}

test('5.15-F2 : un C92 hors UCM n’offre pas Garder, ni sur sa carte ni sur sa correction, quand en structure UCM il le garde', () => {
  const libre = constatDIconeSurLaReponse(true);
  const ucm = constatDIconeSurLaReponse(false);
  assert.equal(libre.code, 'C92');
  assert.equal(libre.gardable, undefined);
  assert.equal(ucm.gardable, true);
  assert.deepEqual(actionGarder([libre], 'phrase', { inactif: false }, false), []);
  assert.equal(actionGarder([ucm], 'phrase', { inactif: false }, false).length, 1);
  const contexte = { composant: 'Bouton', variants: [{ id: 'v0', nom: 'Default' }], layers: new Map([['icone', 'icone-gauche']]) };
  const avecCorrection: Constat = { ...libre, correction: libre.correction ?? { id: libre.id, sorte: 'liaison', cible: { layer: 'trace', champ: 'fills', indice: 0 }, avant: 'icone/neutre', apres: { cle: 'bouton/texte', nom: 'bouton/texte' }, aRelire: { regle: '', avant: 'icone/neutre' } } };
  const contexteCorrections = { ...contexte, library: null, constats: [avecCorrection] };
  const carte = carteDeCorrection(cartesDeCorrections([avecCorrection], contexteCorrections)[0], contexteCorrections, { cochees: new Set(), selectionnes: [], inactif: false }).carte;
  assert.equal(carte.actions?.some(({ id }) => id === 'garder'), false);
});
