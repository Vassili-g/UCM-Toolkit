/**
 * P46, lot 5.4 : dans un fichier hors UCM, le mode Tokens rend avec C95 et C96 les genres de C63 qui jugent un fait physique de la
 * library (alias vers une variable absente, library inactive ou cible inaccessible, valeur absente dans un mode), sans règle de couche UCM.
 * Variables, collections et styles inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, StyleLocalLu, VariableDuCatalogue } from '@ucm-kit/core/controles';

import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import { oublierLAcquisition } from '../src/sandbox/acquisition';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import { annulees } from '../src/sandbox/arbre';
import type { Contexte } from '../src/sandbox/contexte';
import { ACCES_DE_FIGMA, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { estUnConstatDeStyle } from '../src/ui/structure/stylesEnDur';
import { lireLesCategories } from '../src/ui/tokens/categories';
import { ongletsTokensAccessibles } from '../src/ui/tokens/stylesLibres';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

type Structure = Extract<PluginMessage, { type: 'structure' }>;

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const couleur = { r: 0.2, g: 0.4, b: 0.6, a: 1 };
const GENRES = ['alias-supprime', 'library-inactive', 'cible-inaccessible', 'sans-valeur-en-mode'];
const genreDe = (constat: Constat) => String(constat.faits.genre);
const lesC63 = (message: Structure) => message.constats.filter(({ code }) => code === 'C63');

beforeEach(() => {
  reinitialiserLAnalyse();
  oublierLAcquisition();
  oublierLaLectureGardee();
  annulees.clear();
});

/** Un fichier sans déclaration UCM : le sandbox lit le catalogue du fichier par ses lectures, sans Worker. */
function lireHorsUcm(port: ReturnType<typeof portDeTest>['port']): Promise<Structure> {
  const envoyes: PluginMessage[] = [];
  const figma = {
    root: { name: 'Fichier', documentColorProfile: 'SRGB', getSharedPluginData: () => '', getSharedPluginDataKeys: () => [] },
    variables: port,
  } as unknown as PluginAPI;
  const contexte: Contexte = { figma, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  return traiterAvec(ACCES_DE_FIGMA)({ type: 'lire-structure', demande: 1 }, contexte).then(() => envoyes.filter((message): message is Structure => message.type === 'structure').at(-1)!);
}

// ---------- Le fichier lu dans Figma ----------

test('un alias vers une variable locale supprimée donne un constat à vérifier, sans correction ni réponse cochée', async () => {
  const supprimee = variableFigma('supprimee', 'c1', 'Teintes/Ciel', 'COLOR', { 'c1:Clair': couleur });
  const { port } = portDeTest(
    [collectionFigma('c1', 'Couleurs', ['Clair'], ['lien'])],
    [variableFigma('lien', 'c1', 'Fonds/Accent', 'COLOR', { 'c1:Clair': alias('supprimee') })],
    [supprimee],
  );
  const message = await lireHorsUcm(port);
  const c63 = lesC63(message);
  assert.deepEqual(c63.map((constat) => [genreDe(constat), constat.faits.variable, constat.faits.mode, constat.type]), [['alias-supprime', 'Fonds/Accent', 'Clair', 'verifier']]);
  assert.equal(c63[0].correction, undefined);
  assert.equal(c63[0].question, undefined);
  assert.deepEqual(message.corrections, []);
  assert.equal(message.echec, undefined);
});

test('une cible dont la lecture est refusée ou introuvable n’est jamais un alias vers une variable supprimée', async () => {
  for (const issue of ['introuvable', 'refusee'] as const) {
    const { port } = portDeTest(
      [collectionFigma('c1', 'Couleurs', ['Clair'], ['lien'])],
      [variableFigma('lien', 'c1', 'Fonds/Accent', 'COLOR', { 'c1:Clair': alias('VariableID:ailleurs/1:1') })],
      [],
      [],
      issue === 'refusee' ? { refusees: new Set(['VariableID:ailleurs/1:1']) } : {},
    );
    const message = await lireHorsUcm(port);
    assert.deepEqual(lesC63(message).filter((constat) => genreDe(constat) === 'alias-supprime'), [], issue);
  }
});

test('une variable sans valeur pour un mode de sa collection donne un constat sans correction ; une variable non lue n’en donne aucun', async () => {
  const { port } = portDeTest(
    [collectionFigma('m1', 'Mesures', ['Bureau', 'Mobile'], ['large', 'refusee'])],
    [
      variableFigma('large', 'm1', 'Espaces/Large', 'FLOAT', { 'm1:Bureau': 40 }),
      variableFigma('refusee', 'm1', 'Espaces/Moyen', 'FLOAT', { 'm1:Bureau': 24 }),
    ],
    [],
    [],
    { refusees: new Set(['refusee']) },
  );
  const message = await lireHorsUcm(port);
  const c63 = lesC63(message);
  assert.deepEqual(c63.map((constat) => [genreDe(constat), constat.faits.variable, constat.faits.mode]), [['sans-valeur-en-mode', 'Espaces/Large', 'Mobile']]);
  assert.equal(c63[0].correction, undefined);
  assert.equal(c63[0].question, undefined);
});

test('une couleur directe, des scopes larges, deux crans de même valeur et une taille qui change selon le mode ne donnent aucun C63', async () => {
  const { port } = portDeTest(
    [collectionFigma('m1', 'Mesures', ['Bureau', 'Mobile'], ['couleur', 'un', 'deux', 'taille'])],
    [
      variableFigma('couleur', 'm1', 'Boutons/Couleur/Fond', 'COLOR', { 'm1:Bureau': couleur, 'm1:Mobile': couleur }),
      variableFigma('un', 'm1', 'Espaces/1', 'FLOAT', { 'm1:Bureau': 8, 'm1:Mobile': 8 }),
      variableFigma('deux', 'm1', 'Espaces/2', 'FLOAT', { 'm1:Bureau': 8, 'm1:Mobile': 8 }),
      variableFigma('taille', 'm1', 'Tailles/Grande', 'FLOAT', { 'm1:Bureau': 40, 'm1:Mobile': 24 }),
    ],
  );
  assert.deepEqual(lesC63(await lireHorsUcm(port)), []);
});

// ---------- Les accès : catalogue du fichier, styles et message ----------

const modes = [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }];
const collection = (cle: string, etat: 'lue' | 'inaccessible' = 'lue') => ({ cle, nom: cle, role: null, modes, etat });
const variable = (cle: string, nom: string, collectionCle: string, valeurs?: VariableDuCatalogue['valeurs'], etat: VariableDuCatalogue['etat'] = 'presente'): VariableDuCatalogue =>
  ({ cle, nom, collection: collectionCle, type: 'FLOAT', etat, ...(valeurs ? { valeurs } : {}) });
const catalogue = (variables: VariableDuCatalogue[], collections = [collection('mesures')], library: CatalogueDeReference['library'] = null): CatalogueDeReference =>
  ({ version: 1, library, architecture: 'libre', collections, variables });
const egale = (cle: string, nom: string, valeur: number) => variable(cle, nom, 'mesures', { bu: { valeur }, mo: { valeur } });

const titre: StyleLocalLu = {
  sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 }, liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'],
};

const acces = (plus: Partial<Acces>): Acces => accesDeStructure({ horsUcm: () => true, ...plus });

async function lire(a: Acces): Promise<Structure> {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  await traiterAvec(a)({ type: 'lire-structure', demande: 1 }, contexte);
  return envoyes.at(-1) as Structure;
}

const variablesDuFichier = [
  egale('a', 'texte/a', 27),
  variable('lien', 'fonds/accent', 'mesures', { bu: { alias: 'disparue' }, mo: { alias: 'a' } }),
  variable('seule', 'espaces/large', 'mesures', { bu: { valeur: 4 } }),
];

test('le message porte les C63 avec C95, et le catalogue du fichier se lit une fois pour les deux', async () => {
  let lus = 0;
  const message = await lire(acces({
    styles: async () => [titre],
    catalogueLibre: async () => { lus += 1; return catalogue(variablesDuFichier); },
  }));
  assert.equal(lus, 1);
  const genres = lesC63(message).map(genreDe);
  assert.deepEqual(genres, ['alias-supprime', 'sans-valeur-en-mode']);
  assert.equal(message.constats.filter(estUnConstatDeStyle).length, 1);
  assert.equal(message.constats.filter((constat) => constat.code === 'C95').length, 1);
  assert.deepEqual(message.corrections, []);
  assert.equal(message.echec, undefined);
});

test('une library inactive et une cible inaccessible restent sans correction, avec les cartes d’aujourd’hui', async () => {
  const cible = { ...variable('cible', 'teintes/ciel', 'lointaine'), etat: 'inaccessible' as const };
  const variables = [variable('lien', 'fonds/accent', 'mesures', { bu: { alias: 'cible' }, mo: { alias: 'cible' } }), cible];
  const collections = [collection('mesures'), collection('lointaine', 'inaccessible')];
  const avecLibrary = await lire(acces({ catalogueLibre: async () => catalogue(variables, collections, { cle: 'lib', nom: 'Ma library' }) }));
  assert.deepEqual(lesC63(avecLibrary).map(genreDe), ['library-inactive', 'library-inactive']);
  const sansLibrary = await lire(acces({ catalogueLibre: async () => catalogue(variables, collections) }));
  assert.deepEqual(lesC63(sansLibrary).map((constat) => [genreDe(constat), constat.type]), [['cible-inaccessible', 'info']]);
  for (const message of [avecLibrary, sansLibrary]) {
    assert.equal(lesC63(message).every(({ correction }) => correction === undefined), true);
    assert.deepEqual(message.corrections, []);
  }
});

test('un catalogue illisible ou refusé ne rend aucun C63, garde les constats des styles et dit son échec', async () => {
  for (const catalogueLibre of [async () => null, async () => { throw new Error('refus'); }] as Acces['catalogueLibre'][]) {
    const message = await lire(acces({ styles: async () => [titre], catalogueLibre }));
    assert.deepEqual(lesC63(message), []);
    assert.equal(message.constats.filter(estUnConstatDeStyle).length, 1);
    assert.equal(message.echec, 'lecture-levee');
  }
});

test('hors UCM, des styles entièrement liés ne rendent aucun constat quand le catalogue ne porte aucun défaut', async () => {
  const message = await lire(acces({
    styles: async () => [{ ...titre, liees: ['fontFamily', 'fontStyle', 'fontSize', 'lineHeight', 'letterSpacing'] }],
    catalogueLibre: async () => catalogue([egale('a', 'texte/a', 27)]),
  }));
  assert.deepEqual(message.constats, []);
});

test('un fichier UCM garde les constats que le contrôle du kit rendait, sans lire le catalogue libre', async () => {
  let lus = 0;
  const ucm: CatalogueDeReference = {
    version: 1, library: null, collections: [{ ...collection('mesures'), role: 'theme' }],
    variables: [variable('lien', 'primary/solid/default', 'mesures', { bu: { alias: 'disparue' } })],
  };
  const message = await lire(acces({ horsUcm: () => false, catalogue: async () => ucm, catalogueLibre: async () => { lus += 1; return null; } }));
  assert.equal(lus, 0);
  assert.deepEqual(lesC63(message).map(genreDe).filter((genre) => GENRES.includes(genre)).slice(0, 2), ['alias-supprime', 'sans-valeur-en-mode']);
});

// ---------- L'écran ----------

test('le mode Tokens range ces constats dans Alias et Modes, avec C95 dans Textes, et chaque carte dit une phrase entière', async () => {
  const message = await lire(acces({ styles: async () => [titre], catalogueLibre: async () => catalogue(variablesDuFichier) }));
  const categories = lireLesCategories({
    nomenclature: null, constats: message.constats, corrections: message.corrections,
    noms: { nom: () => null, cle: () => null }, partielle: false, horsUcm: true,
  });
  const nombre = (id: string) => categories.find((categorie) => categorie.id === id)?.nombre;
  assert.deepEqual(categories.map(({ id }) => id), ['noms', 'alias', 'modes', 'textes', 'ombres']);
  assert.equal(nombre('alias'), 1);
  assert.equal(nombre('modes'), 1);
  assert.equal(nombre('textes'), 1);
  for (const { cartes } of categories.filter(({ id }) => id === 'alias' || id === 'modes')) {
    for (const carte of cartes) {
      assert.equal(carte.sorte, 'constat');
      if (carte.sorte !== 'constat') continue;
      const phrase = carte.constat.phrase.map((morceau) => (typeof morceau === 'string' ? morceau : JSON.stringify(morceau))).join('');
      assert.match(phrase, /^[A-ZÀ-Ý].*[.]$/u, phrase);
      assert.ok(carte.constat.statut, 'chaque carte dit où la régler');
      assert.equal(carte.constat.constat, undefined, 'aucun Ignorer');
    }
  }
});

test('les onglets du mode Tokens restent accessibles hors UCM avec ou sans constat', async () => {
  const message = await lire(acces({ catalogueLibre: async () => catalogue(variablesDuFichier) }));
  assert.deepEqual(ongletsTokensAccessibles('absente'), ['a-appliquer', 'regles']);
  assert.deepEqual(ongletsTokensAccessibles('libre'), ['a-appliquer', 'regles']);
});

test('l’état de galerie hors UCM porte les genres que la lecture produit et un C95, rangés dans Alias, Modes et Textes', () => {
  const { ETATS } = require('../galerie/etats/styles.cjs') as { ETATS: { id: string; atteinte: { message?: PluginMessage }[] }[] };
  const etat = ETATS.find(({ id }) => id === 't-genres-physiques-hors-ucm');
  assert.ok(etat);
  const message = etat.atteinte.map(({ message: m }) => m).find((m): m is Structure => m?.type === 'structure');
  assert.ok(message);
  assert.deepEqual(message.constats.filter((constat) => constat.code === 'C63').map(genreDe), ['alias-supprime', 'sans-valeur-en-mode']);
  assert.equal(message.constats.filter((constat) => constat.code === 'C95').length, 1);
  assert.deepEqual(message.corrections, []);
  const categories = lireLesCategories({ nomenclature: null, constats: message.constats, corrections: message.corrections, noms: { nom: () => null, cle: () => null }, partielle: false, horsUcm: true });
  assert.deepEqual(categories.map(({ id, nombre }) => [id, nombre]), [['noms', 0], ['alias', 1], ['modes', 1], ['textes', 1], ['ombres', 0]]);
});


test('une carte C63 libre cite son chemin sans pastille UCM et une carte UCM garde theme', async () => {
  const { carteDeConstatDeStructure } = await import('../src/ui/structure/carte');
  const { lireLesConstats } = await import('../src/ui/structure/lecture');
  const message = await lire(acces({ catalogueLibre: async () => catalogue(variablesDuFichier) }));
  const alias = lesC63(message).find((constat) => genreDe(constat) === 'alias-supprime')!;
  for (const horsUcm of [true, false]) {
    const nom = horsUcm ? 'Couleurs/fonds/accent' : 'theme/fonds/accent';
    const [constat] = lireLesConstats([alias], { nom: () => nom, cle: () => null });
    const carte = carteDeConstatDeStructure(constat, { inactif: false, question: false, horsUcm });
    const mentions = JSON.stringify(carte);
    if (horsUcm) {
      assert.ok(mentions.includes('Couleurs/fonds/accent'), mentions);
      assert.ok(!mentions.includes('"collection"') && !mentions.includes('couche-theme'), mentions);
    } else assert.ok(mentions.includes('theme') && mentions.includes('couche-theme') && mentions.includes('"collection"'), mentions);
  }
});
