/**
 * P58, lot 4.5 (écran) : un C95 « à vérifier » (structure libre, au moins un champ sans variable de même valeur) offre « Garder tel quel ».
 * Le geste suit celui d'`alias-attendu` (3.3) : le sandbox range l'identifiant du constat dans la liste d'Ignorer avec la marque « gardé »,
 * la carte passe sous « Gardés tels quels », et « Ne plus garder » la retire. Un C95 « à corriger » ne change pas. Styles et variables inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, StyleLocalLu, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { ACTION_DU_C30_LIBRE } from '../src/constatsDuMoteur';
import { lireLesIgnores } from '../src/ecriture/ignores';
import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { ACTIONS_DE_STRUCTURE } from '../src/ui/structure/carte';
import { monterAFaire } from '../src/ui/structure/aFaire';
import { GROUPES, type Noms } from '../src/ui/structure/lecture';
import { carteDeStyle, estUnConstatDeStyle, lireLesStylesGardes, monterLesStylesEnDur } from '../src/ui/structure/stylesEnDur';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { TEXTES } from '../src/ui/textes';
import { atelierDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

poserLeDom();

const NOMS: Noms = { nom: () => null, cle: () => null };

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const variable = (cle: string, nom: string, valeurs: Valeurs): VariableDuCatalogue => ({ cle, nom, collection: 'mesures', type: 'FLOAT', etat: 'presente', valeurs });
const egale = (cle: string, nom: string, valeur: number): VariableDuCatalogue => variable(cle, nom, { bu: { valeur }, mo: { valeur } });
const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'mesures', nom: 'Mesures', role: null, modes: [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }], etat: 'lue' }],
  variables,
});
/** Aucune variable n'a la valeur d'un champ en dur : le C95 est à vérifier. */
const sansCandidat = (): CatalogueDeReference => catalogue([egale('a', 'texte/a', 12)]);
/** Une variable a la valeur de chaque champ en dur : le C95 reste à corriger. */
const avecCandidat = (): CatalogueDeReference => catalogue([egale('a', 'texte/a', 27)]);

/** Un style de texte dont seule la taille est en dur (27 px). */
const texte = (over: Partial<Extract<StyleLocalLu, { sorte: 'texte' }>> = {}): StyleLocalLu => ({
  sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 },
  liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'], ...over,
});
/** Un style de texte dont seul l'espacement des lettres est en dur. */
const lettres = (): StyleLocalLu => texte({ id: 'S:3', nom: 'Bureau/Titre/Serre', liees: ['fontFamily', 'fontStyle', 'lineHeight', 'fontSize'] });
/** Une ombre dont seule la couleur est en dur. */
const ombre = (): StyleLocalLu => ({
  sorte: 'ombre', id: 'S:2', nom: 'Mobile/Ombre/Douce',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 0.14, g: 0.21, b: 0.29, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }],
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;
const stylesDe = (constats: readonly Constat[]): Constat[] => constats.filter(estUnConstatDeStyle);

beforeEach(() => { reinitialiserLAnalyse(); oublierLaLectureGardee(); });

/** La structure lue d'un fichier libre sur des accès doublés, dont le document écrit (`a.api`) : le sandbox relit ses clés d'Ignorer. */
async function lire(styles: StyleLocalLu[], base: () => CatalogueDeReference) {
  const a = atelierDEcriture();
  const api = a.api as never;
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: a.api as unknown as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const acces: Acces = accesDeStructure({
    horsUcm: () => true,
    styles: async () => styles,
    catalogueLibre: async () => base(),
    rangement: () => rangementDeFigma(api),
    reglages: async () => ({ ecriture: null, cles: lireLesIgnores(api) }),
  });
  const traiter = traiterAvec(acces);
  const derniere = (): Structure => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  return { api, derniere, premiere: derniere(), traiter: async (demande: Parameters<typeof traiter>[0]) => { await traiter(demande, contexte); return derniere(); } };
}

// ---------- Le sandbox ----------

test('Garder tel quel range un C95 à vérifier dans la liste d’Ignorer avec la marque « gardé », et le constat revient gardé à la relecture', async () => {
  const { api, premiere, traiter } = await lire([texte()], sansCandidat);
  const [c95] = stylesDe(premiere.constats);
  assert.equal(c95.type, 'verifier');
  assert.equal(c95.correction, undefined);
  assert.equal(c95.question, undefined);
  const gardee = await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: c95.id });
  assert.equal(gardee.demande, 2);
  assert.deepEqual(lireLesIgnores(api), [c95.id], 'la liste d’Ignorer, sans autre stockage');
  assert.deepEqual(lireLesGardes(api), [c95.id]);
  assert.equal(stylesDe(gardee.constats).length, 0);
  assert.deepEqual(gardee.ignores.gardes?.map(({ id }) => id), [c95.id]);
  assert.deepEqual(gardee.ignores.constats, [], 'le constat gardé n’est pas rangé avec les ignorés');
  const relue = await traiter({ type: 'lire-structure', demande: 3 });
  assert.equal(stylesDe(relue.constats).length, 0);
  assert.deepEqual(relue.ignores.gardes?.map(({ id }) => id), [c95.id]);
});

test('Ne plus garder retire la marque, et le C95 revient à vérifier', async () => {
  const { api, premiere, traiter } = await lire([texte()], sansCandidat);
  const [c95] = stylesDe(premiere.constats);
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: c95.id });
  const rendue = await traiter({ type: 'ne-plus-garder-un-ecart', demande: 3, constat: c95.id });
  assert.equal(rendue.demande, 3);
  assert.deepEqual(lireLesIgnores(api), []);
  assert.deepEqual(lireLesGardes(api), []);
  assert.equal(rendue.ignores.gardes, undefined);
  assert.deepEqual(stylesDe(rendue.constats).map(({ id, type }) => [id, type]), [[c95.id, 'verifier']]);
});

test('le geste vaut pour un espacement des lettres et une couleur d’ombre sans variable de même valeur', async () => {
  const { api, premiere, traiter } = await lire([lettres(), ombre()], sansCandidat);
  const ids = stylesDe(premiere.constats).map(({ id }) => id);
  assert.equal(ids.length, 2);
  assert.ok(stylesDe(premiere.constats).every(({ type }) => type === 'verifier'));
  for (const [rang, id] of ids.entries()) await traiter({ type: 'garder-un-ecart-de-paire', demande: rang + 2, constat: id });
  assert.deepEqual(lireLesIgnores(api).sort(), [...ids].sort());
});

test('un C95 à corriger (une variable de même valeur existe) refuse le geste', async () => {
  const { api, premiere, traiter } = await lire([texte()], avecCandidat);
  const [c95] = stylesDe(premiere.constats);
  assert.equal(c95.type, 'corriger');
  const apres = await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: c95.id });
  assert.deepEqual(lireLesIgnores(api), []);
  assert.deepEqual(stylesDe(apres.constats).map(({ id }) => id), [c95.id]);
  assert.equal(apres.ignores.gardes, undefined);
});

test('le geste ne s’ouvre pas à un constat inconnu', async () => {
  const { api, traiter } = await lire([texte()], sansCandidat);
  await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: 'C95:inconnu' });
  assert.deepEqual(lireLesIgnores(api), []);
});

// ---------- La carte ----------

test('la carte d’un C95 à vérifier offre « Garder tel quel » en action principale, avec son nom accessible, et dit que la valeur peut rester', async () => {
  const { premiere } = await lire([texte()], sansCandidat);
  const carte = carteDeStyle(stylesDe(premiere.constats)[0]);
  const garder = carte.actions!.find(({ id }) => id === ACTIONS_DE_STRUCTURE.garderUnEcart)!;
  assert.equal(garder.libelle, 'Garder tel quel');
  assert.equal(garder.principale, true);
  assert.equal(garder.nomAccessible, 'Garder tel quel : Bureau/Titre/Grand');
  assert.equal(carte.tete?.gravite, 'verifier');
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), ACTION_DU_C30_LIBRE);
});

test('la carte d’un C95 à corriger garde son geste et n’a aucune action', async () => {
  const { premiere } = await lire([texte()], avecCandidat);
  const carte = carteDeStyle(stylesDe(premiere.constats)[0]);
  assert.equal(carte.actions, undefined);
  assert.match(aplatirLesMorceaux(carte.geste ?? []), /^Reliez chaque champ en dur à une variable dans Figma\./);
});

test('le clic sur « Garder tel quel » envoie la demande du constat, et une lecture périmée grise le bouton', async () => {
  const { premiere } = await lire([texte()], sansCandidat);
  const [c95] = stylesDe(premiere.constats);
  const demandes: string[] = [];
  const hote = () => document.createElement('div');
  const hotes = { textes: hote(), ombres: hote() };
  const montage = monterLesStylesEnDur(hotes, () => false, { garder: (id) => demandes.push(id) });
  montage.poser([c95]);
  const bouton = comme(hotes.textes.querySelector('.carte-constat button'));
  assert.equal(bouton.textContent, 'Garder tel quel');
  bouton.clic();
  assert.deepEqual(demandes, [c95.id]);
  montage.figer(true);
  assert.equal(comme(hotes.textes.querySelector('.carte-constat button')).disabled, true);
  montage.figer(false);
  assert.equal(comme(hotes.textes.querySelector('.carte-constat button')).disabled, false);
});

test('la carte d’un C95 à corriger n’a aucun bouton dans la catégorie', async () => {
  const { premiere } = await lire([texte()], avecCandidat);
  const hote = () => document.createElement('div');
  const hotes = { textes: hote(), ombres: hote() };
  monterLesStylesEnDur(hotes, () => false, { garder() {} }).poser(stylesDe(premiere.constats));
  assert.equal(hotes.textes.querySelectorAll('.carte-constat button').length, 0);
});

// ---------- Gardés tels quels ----------

test('la carte gardée passe sous « Gardés tels quels », avec « Ne plus garder » pour seule action', async () => {
  const { premiere, traiter } = await lire([texte(), ombre()], sansCandidat);
  const [c95] = stylesDe(premiere.constats);
  const gardee = await traiter({ type: 'garder-un-ecart-de-paire', demande: 2, constat: c95.id });
  assert.deepEqual(stylesDe(gardee.constats).map(({ id }) => id), stylesDe(premiere.constats).filter(({ id }) => id !== c95.id).map(({ id }) => id), 'l’autre style reste à faire');
  const demandes: string[] = [];
  const racine = document.createElement('div');
  const panneau = monterLePanneauDesTokens({ racine, nomenclature: { questions: document.createElement('div'), renommages: document.createElement('div'), remises: document.createElement('div') }, auChangement() {} });
  const hotes = Object.fromEntries(GROUPES.map((groupe) => [groupe, panneau.hote(groupe)])) as Parameters<typeof monterAFaire>[0];
  const aFaire = monterAFaire(hotes, panneau.ignores, () => {}, {
    ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {}, nePlusGarderUnEcart: (id) => demandes.push(id),
  });
  const gardes = lireLesStylesGardes(gardee.ignores.gardes ?? []);
  assert.deepEqual(gardes.map(({ id }) => id), [c95.id]);
  aFaire.poser([], { constats: [], roles: [], gardes });
  const section = comme(panneau.ignores);
  assert.match(section.textContent ?? '', new RegExp(TEXTES.aFaireDuComposant.gardes));
  comme(section.querySelector('.bande-element')).clic();
  assert.equal(comme(section.querySelector('.carte-constat-tete')).textContent, 'Gardé tel quel');
  assert.deepEqual(section.querySelectorAll('.carte-constat button').map((bouton) => bouton.textContent), ['Ne plus garder']);
  comme(section.querySelectorAll('.carte-constat button')[0]).clic();
  assert.deepEqual(demandes, [c95.id]);
});
