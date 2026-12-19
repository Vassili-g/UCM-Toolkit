/**
 * P58, lot 3.3 : les sorties d'une carte `alias-attendu`. Une correction exacte vers une variable de même valeur arrive cochée, car le rendu ne
 * change pas ; une carte sans correction ni question offre « Garder tel quel », qui range le constat dans la liste d'Ignorer avec la marque
 * « gardé » et le rend sous « Gardés tels quels ». Collections, variables et couleurs inventées.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';

import { lireLesIgnores } from '../src/ecriture/ignores';
import type { PluginMessage } from '../src/messages';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma } from '../src/sandbox/ignores';
import { rangementDeFigma as rangementDeStructure, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { ACTIONS_DE_STRUCTURE, carteDeConstatDeStructure } from '../src/ui/structure/carte';
import { monterAFaire } from '../src/ui/structure/aFaire';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { GROUPES, lireLesConstats, lireLesCorrections, type Noms } from '../src/ui/structure/lecture';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import { ACCES_DE_FIGMA } from '../src/sandbox/structure';
import { atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { figmaLibre } from './outils/configurationDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

poserLeDom();

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const ROSE = { r: 0.9, g: 0.3, b: 0.5, a: 1 };
const regle: RegleDAlias = { source: 'Mode', cible: 'Couleurs', type: 'COLOR' };
const NOMS: Noms = { nom: () => null, cle: () => null };
const modes = [{ id: 'clair', nom: 'clair' }, { id: 'sombre', nom: 'sombre' }];
const collection = (cle: string, lesModes = [{ id: 'm', nom: 'Valeur' }]) => ({ cle, nom: cle, role: null, modes: lesModes, etat: 'lue' as const });
const variable = (cle: string, nom: string, collectionCle: string, valeurs: VariableDuCatalogue['valeurs']): VariableDuCatalogue => ({ cle, nom, collection: collectionCle, type: 'COLOR', etat: 'presente', valeurs });

/** `lien/visite` a une seule variable de même valeur dans Couleurs (une correction) ; `fond/libre` n'en a aucune (ni correction ni question). */
const catalogue = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Couleurs'), collection('Mode', modes)],
  variables: [
    variable('b500', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }), variable('g100', 'gris/100', 'Couleurs', { m: { valeur: GRIS } }),
    variable('visite', 'lien/visite', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
    variable('libre', 'fond/libre', 'Mode', { clair: { valeur: ROSE }, sombre: { valeur: ROSE } }),
  ],
});

/** Deux variables de Couleurs ont la valeur de `fond/accent` : la carte pose une question. */
const catalogueAvecQuestion = (): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre', collections: [collection('Couleurs'), collection('Mode', modes)],
  variables: [
    variable('azur', 'azur/500', 'Couleurs', { m: { valeur: BLEU } }), variable('bleu', 'bleu/500', 'Couleurs', { m: { valeur: BLEU } }),
    variable('accent', 'fond/accent', 'Mode', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
  ],
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;
const attendus = (constats: readonly Constat[]): Constat[] => constats.filter(({ faits }) => faits.genre === 'alias-attendu');
const deLaVariable = (constats: readonly Constat[], nom: string): Constat => attendus(constats).find(({ faits }) => faits.variable === nom)!;

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

/** La structure lue sur des accès doublés ; `figma` donne le document dont le sandbox relit les marques « gardé ». */
async function lire(plus: Partial<Acces>, figma: unknown = {}, base = catalogue) {
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: figma as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => base(), reglesDAlias: () => [regle], ...plus });
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const derniere = (): Structure => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  return { messages, derniere, premiere: derniere(), traiter: async (demande: Parameters<typeof traiter>[0]) => { await traiter(demande, contexte); return derniere(); } };
}

/** Le document d'un fichier que `rangementDeStructure` accepte d'écrire, et les accès qui relisent ses clés d'Ignorer. */
function documentEtAcces() {
  const a = atelierDEcriture();
  const api = a.api as never;
  return { a, api, acces: { rangement: () => rangementDeStructure(api), reglages: async () => ({ ecriture: null, cles: lireLesIgnores(api) }) } satisfies Partial<Acces> };
}

function hotesDesCorrections() {
  const hote = () => document.createElement('div');
  return { manquantes: hote(), crans: hote(), modes: hote(), scopes: hote(), rangement: hote(), alias: hote(), textes: hote(), ombres: hote() };
}

// ---------- Une correction exacte arrive cochée ----------

test('la correction exacte d’un alias attendu arrive cochée, et Appliquer l’écrit sans clic du designer', async () => {
  const ecrites: string[][] = [];
  const { premiere, traiter } = await lire({ ecrire: async (corrections) => { ecrites.push(corrections.map(({ id }) => id)); return { ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }; } });
  const lues = lireLesCorrections(premiere.corrections, NOMS, premiere.constats);
  const [carte] = lues.modes.filter((candidate) => candidate.aliasAttendu);
  assert.equal(carte.cocheeParDefaut, true);
  const rendu = monterLesCorrections({ element: document.createElement('div'), hotes: hotesDesCorrections(), auChangement() {}, aliasARegrouper: true });
  rendu.poser(lues);
  const ids = premiere.corrections.map(({ id }) => id);
  assert.equal(ids.length, 2);
  assert.deepEqual(rendu.idsCoches(), ids, 'une ligne par mode, toutes cochées');
  await traiter({ type: 'appliquer-structure', demande: 2, ids: rendu.idsCoches() });
  assert.deepEqual(ecrites, [ids]);
});

test('une correction née de la réponse à la question arrive cochée, comme celle d’une variable unique', async () => {
  const { premiere, traiter } = await lire({}, {}, catalogueAvecQuestion);
  const [constat] = attendus(premiere.constats);
  assert.equal(constat.question?.candidats.length, 2);
  const apres = await traiter({ type: 'repondre-au-lien', demande: 2, constat: constat.id, choix: 'bleu' });
  assert.equal(attendus(apres.constats)[0].corrections?.length, 2);
  const lues = lireLesCorrections(apres.corrections, NOMS, apres.constats);
  const rendu = monterLesCorrections({ element: document.createElement('div'), hotes: hotesDesCorrections(), auChangement() {}, aliasARegrouper: true });
  rendu.poser(lues);
  assert.deepEqual(rendu.idsCoches(), apres.corrections.map(({ id }) => id));
});

// ---------- Garder tel quel ----------

test('une carte sans correction ni question offre « Garder tel quel » en action principale, avec la phrase du geste', async () => {
  const { premiere } = await lire({});
  const constat = deLaVariable(premiere.constats, 'fond/libre');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
  const [lue] = lireLesConstats([constat], NOMS);
  const carte = carteDeConstatDeStructure(lue, { inactif: false, question: false, horsUcm: true });
  const garder = carte.actions!.find(({ id }) => id === ACTIONS_DE_STRUCTURE.garderUnEcart)!;
  assert.equal(garder.libelle, 'Garder tel quel');
  assert.equal(garder.principale, true);
  assert.equal(garder.nomAccessible, 'Garder tel quel : fond/libre');
  assert.deepEqual(carte.actions!.filter(({ principale }) => principale === true).map(({ id }) => id), [ACTIONS_DE_STRUCTURE.garderUnEcart], 'une seule action principale');
  assert.match(lue.statut ?? '', /^Remplacez la valeur par un alias de Couleurs dans chacun de ces deux modes ou cliquez sur « Garder tel quel » si cette valeur est voulue$/);
});

test('une carte qui pose une question n’a pas « Garder tel quel »', async () => {
  const { premiere } = await lire({}, {}, catalogueAvecQuestion);
  const [lue] = lireLesConstats(attendus(premiere.constats), NOMS);
  const carte = carteDeConstatDeStructure(lue, { inactif: false, question: true, horsUcm: true });
  assert.equal(carte.actions!.some(({ id }) => id === ACTIONS_DE_STRUCTURE.garderUnEcart), false);
  assert.equal((lue.statut ?? '').includes('Garder tel quel'), false);
});

test('Garder tel quel range le constat dans la liste d’Ignorer avec la marque « gardé », le rend sous les gardés, et Ne plus garder le rend', async () => {
  const { a, api, acces } = documentEtAcces();
  const { premiere, traiter } = await lire(acces, a.api);
  const constat = deLaVariable(premiere.constats, 'fond/libre');
  const gardee = await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: constat.id });
  assert.equal(gardee.demande, 2);
  assert.deepEqual(lireLesIgnores(api), [constat.id], 'la liste d’Ignorer, sans autre stockage');
  assert.deepEqual(lireLesGardes(api), [constat.id]);
  assert.equal(gardee.constats.some(({ id }) => id === constat.id), false);
  assert.deepEqual(gardee.ignores.gardes?.map(({ id }) => id), [constat.id]);
  assert.deepEqual(gardee.ignores.constats, [], 'le constat gardé n’est pas rangé avec les ignorés');
  assert.equal(attendus(gardee.constats).some(({ faits }) => faits.variable === 'lien/visite'), true, 'les autres cartes restent à faire');
  const rendue = await traiter({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: constat.id });
  assert.equal(rendue.demande, 3);
  assert.deepEqual(lireLesIgnores(api), []);
  assert.deepEqual(lireLesGardes(api), []);
  assert.equal(rendue.constats.some(({ id }) => id === constat.id), true);
  assert.equal(rendue.ignores.gardes, undefined);
});

test('Garder tel quel ne range ni une carte qui porte une correction ou une question, ni un constat inconnu', async () => {
  const { a, api, acces } = documentEtAcces();
  const { premiere, traiter } = await lire(acces, a.api);
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: deLaVariable(premiere.constats, 'lien/visite').id });
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 3, constat: 'inconnu' });
  assert.deepEqual(lireLesIgnores(api), []);
  const avecQuestion = documentEtAcces();
  const lueAvecQuestion = await lire(avecQuestion.acces, avecQuestion.a.api, catalogueAvecQuestion);
  await lueAvecQuestion.traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: attendus(lueAvecQuestion.premiere.constats)[0].id });
  assert.deepEqual(lireLesIgnores(avecQuestion.api), []);
});

test('Ne plus garder ne rétablit pas un constat ignoré avec une justification', async () => {
  const { a, api, acces } = documentEtAcces();
  const { premiere, traiter } = await lire(acces, a.api);
  const constat = deLaVariable(premiere.constats, 'fond/libre');
  rangementDeFigma(api).ignorer(constat, 'constat', 'Voulu par la marque.');
  await traiter({ type: 'lire-structure', demande: 2 });
  await traiter({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: constat.id });
  assert.deepEqual(lireLesIgnores(api), [constat.id]);
});

test('la section Gardés montre la carte gardée avec « Ne plus garder », et l’action part au sandbox', async () => {
  const { a, api, acces } = documentEtAcces();
  const { premiere, traiter } = await lire(acces, a.api);
  const constat = deLaVariable(premiere.constats, 'fond/libre');
  const gardee = await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: constat.id });
  assert.deepEqual(lireLesIgnores(api), [constat.id]);
  const demandes: string[] = [];
  const racine = document.createElement('div');
  const panneau = monterLePanneauDesTokens({ racine, nomenclature: { questions: document.createElement('div'), renommages: document.createElement('div'), remises: document.createElement('div') }, auChangement() {} });
  const hotes = Object.fromEntries(GROUPES.map((groupe) => [groupe, panneau.hote(groupe)])) as Parameters<typeof monterAFaire>[0];
  const aFaire = monterAFaire(hotes, panneau.ignores, () => {}, {
    ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {}, nePlusGarderUnEcart: (id) => demandes.push(id),
  });
  aFaire.poser([], { constats: [], roles: [], gardes: lireLesConstats(gardee.ignores.gardes ?? [], NOMS) });
  const section = comme(panneau.ignores);
  comme(section.querySelector('.bande-element')).clic();
  assert.equal(comme(section.querySelector('.carte-constat-tete')).textContent, 'Gardé tel quel');
  assert.deepEqual(section.querySelectorAll('.carte-constat button').map((bouton) => bouton.textContent), ['Ne plus garder']);
  comme(section.querySelectorAll('.carte-constat button')[0]).clic();
  assert.deepEqual(demandes, [constat.id]);
});

// ---------- Le fichier libre, de bout en bout ----------

// `ignorerUnConstat` refuse tout fichier qui ne déclare pas UCM (`non-ucm`), et les cartes `alias-attendu` n'existent qu'hors UCM : tant que
// ce refus ne s'ouvre pas à la portée `garde`, le geste n'écrit rien dans le fichier réel.
test('dans un fichier libre, Garder tel quel écrit la marque « gardé » dans le document', async () => {
  const { port } = portDeTest(
    [collectionFigma('c1', 'Couleurs', ['Valeur'], ['bleu']), collectionFigma('m1', 'Mode', ['clair', 'sombre'], ['libre'])],
    [variableFigma('bleu', 'c1', 'bleu/500', 'COLOR', { 'c1:Valeur': BLEU }), variableFigma('libre', 'm1', 'fond/libre', 'COLOR', { 'm1:clair': ROSE, 'm1:sombre': ROSE })],
  );
  const b = figmaLibre(port, new Map([[`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.reglesDAlias}`, JSON.stringify([regle])]]));
  const traiter = traiterAvec(ACCES_DE_FIGMA);
  await traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  const derniere = (): Structure => b.messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const [constat] = attendus(derniere().constats);
  assert.ok(constat);
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: constat.id }, b.contexte);
  assert.deepEqual(lireLesGardes(b.figma as unknown as never), [constat.id]);
  assert.deepEqual(derniere().ignores.gardes?.map(({ id }) => id), [constat.id]);
});
