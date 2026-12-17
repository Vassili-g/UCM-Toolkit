/**
 * Les libraries dans la liste du mode Tokens (P23, 5.9) : une carte par library, décochée à l'arrivée, avec le nom que `teamLibrary`
 * rend, un nombre de variables qui suit le choix, les conflits de publication sur la carte de chaque porteur et les cibles illisibles
 * dans leur collection et en raison du pied. Les noms de library sont inventés.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { cocherUneCollection, cocherUneLibrary, rangerLeChoix, rapprocherLeChoix } from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { lireLesVariables } from '../src/tokens/exportTokens';
import type { LectureDesVariables } from '../src/tokens/exportTokens';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import type { VueDuChoix } from '../src/tokens/vueDuChoix';
import { TEXTES } from '../src/ui/textes';
import { alias, collection, collectionDistante, rgba, variable, variableDistante } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { monter } from './aides/interfaceMontee';

const SOCLE = 'socle-key';

/**
 * `theme` cite deux variables de « Socle », lues en deux versions de même clé ; `marques` en cite une troisième. Les deux versions
 * ont le même mode, donc aucun conflit de versions.
 */
function fichier(options: { nomsDeLibrary?: Record<string, string>; renommerMarques?: string; illisible?: boolean } = {}): LectureDesVariables {
  const theme = collection('theme', 'Theme', ['Clair']);
  const marques = collection('marques', options.renommerMarques ?? 'Marques', ['Clair']);
  const versionA = collectionDistante('socle-a', 'Socle', ['Clair'], SOCLE);
  const versionB = collectionDistante('socle-b', 'Socle', ['Clair'], SOCLE);
  const a = variableDistante(versionA, 'VariableID:a/1', 'Fond/a', 'COLOR', [rgba(1, 0, 0, 1)], 'a-key');
  const b = variableDistante(versionB, 'VariableID:b/1', 'Fond/b', 'COLOR', [rgba(0, 0, 1, 1)], 'b-key');
  const c = variableDistante(versionA, 'VariableID:a/2', 'Fond/c', 'COLOR', [rgba(0, 1, 0, 1)], 'c-key');
  const variables = [
    variable(theme, 'fond', 'fond', 'COLOR', [alias(a.id)]),
    variable(theme, 'bord', 'bord', 'COLOR', [alias(b.id)]),
    variable(marques, 'marque', 'marque', 'COLOR', [alias(c.id)]),
    ...(options.illisible ? [variable(theme, 'perdue', 'perdue', 'COLOR', [alias('VariableID:disparue-key/9')])] : []),
  ];
  return lectureDuFichier(avecDesCles({ collections: [theme, marques], variables, textStyles: [] }), {
    collectionsDistantes: [versionA, versionB], variablesDistantes: [a, b, c],
    ...(options.illisible ? { variablesIllisibles: new Set(['VariableID:disparue-key/9']) } : {}),
    ...(options.nomsDeLibrary ? { nomsDeLibrary: options.nomsDeLibrary } : {}),
  });
}

const choix = (lecture: LectureDesVariables, cochees: string[] = [], exclure: (etat: EtatDuChoix) => EtatDuChoix = (etat) => etat) =>
  cochees.reduce((etat, cle) => cocherUneLibrary(etat, cle, true), exclure(rapprocherLeChoix(releverLesCollections(lecture), null)));

// ---- Le relevé et la vue du choix ----

test('5.9 deux collections de library de même clé donnent une seule library, au nom que teamLibrary rend', () => {
  const releve = releverLesCollections(fichier({ nomsDeLibrary: { [SOCLE]: 'Fondations inventées' } }));
  assert.equal(releve.libraries.length, 1);
  assert.equal(releve.libraries[0].nomDeLibrary, 'Fondations inventées');
  assert.equal(releve.libraries[0].nombreDeVariables, 3);
});

test('5.9 sans entrée teamLibrary, le relevé ne porte pas de nom de library', () => {
  assert.equal('nomDeLibrary' in releverLesCollections(fichier()).libraries[0], false);
});

test('5.9 le nombre de variables atteintes suit le choix : écarter la collection qui seule les atteint le fait baisser', () => {
  const lecture = fichier();
  const nombre = (etat: EtatDuChoix) => vueDuChoix(lecture, etat).libraries.find(({ key }) => key === SOCLE)!.nombreDeVariables;
  assert.equal(nombre(choix(lecture)), 3);
  assert.equal(nombre(choix(lecture, [], (etat) => cocherUneCollection(etat, 'theme', false))), 1);
  assert.equal(nombre(choix(lecture, [], (etat) => cocherUneCollection(cocherUneCollection(etat, 'theme', false), 'marques', false))), 0);
});

test('5.9 un conflit de préfixe entre une collection locale et une library se lit sur chacun de ses porteurs', () => {
  const lecture = fichier({ renommerMarques: 'Socle' });
  assert.deepEqual(vueDuChoix(lecture, choix(lecture)).conflits, []);
  const [conflit, ...autres] = vueDuChoix(lecture, choix(lecture, [SOCLE])).conflits;
  assert.equal(autres.length, 0);
  assert.equal(conflit.genre, 'prefixe-partage');
  assert.deepEqual(conflit.porteurs.map(({ sorte, id }) => [sorte, id]), [['collection', 'marques'], ['library', SOCLE]]);
});

test('5.9 deux versions aux modes différents donnent un conflit de la library', () => {
  const lecture = fichier();
  (lecture.collectionsDistantes[1] as { modes: unknown }).modes = [{ modeId: 'clair', name: 'Clair' }, { modeId: 'sombre', name: 'Sombre' }];
  const [conflit] = vueDuChoix(lecture, choix(lecture, [SOCLE])).conflits;
  assert.equal(conflit.genre, 'versions-de-library');
  assert.deepEqual(conflit.porteurs.map(({ sorte, id }) => [sorte, id]), [['library', SOCLE]]);
});

test('5.9 une cible de library illisible atteinte depuis une valeur exportée est un blocage, sauf si seule une collection exclue l’atteint', () => {
  const lecture = fichier({ illisible: true });
  const [blocage, ...autres] = vueDuChoix(lecture, choix(lecture)).blocages;
  assert.equal(autres.length, 0);
  assert.equal(blocage.genre, 'variable-de-library-illisible');
  assert.deepEqual(blocage.variables.map(({ nom, collectionNom }) => [nom, collectionNom]), [['perdue', 'Theme']]);
  assert.deepEqual(vueDuChoix(lecture, choix(lecture, [], (etat) => cocherUneCollection(etat, 'theme', false))).blocages, []);
});

// ---- La lecture ----

async function lireAvec(teamLibrary: unknown): Promise<LectureDesVariables> {
  const lecture = fichier();
  const precedent = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  Object.defineProperty(globalThis, 'figma', { configurable: true, value: {
    root: { documentColorProfile: 'LEGACY', name: 'Fichier inventé' },
    getLocalTextStylesAsync: async () => [],
    getLocalEffectStylesAsync: async () => [],
    getLocalPaintStylesAsync: async () => [],
    teamLibrary,
    variables: {
      getLocalVariableCollectionsAsync: async () => lecture.collections,
      getLocalVariablesAsync: async () => lecture.variables,
      getVariableByIdAsync: async (id: string) => lecture.variablesDistantes.find((entree) => entree.id === id) ?? null,
      getVariableCollectionByIdAsync: async (id: string) => lecture.collectionsDistantes.find((entree) => entree.id === id) ?? null,
    },
  } });
  try {
    return await lireLesVariables();
  } finally {
    if (precedent) Object.defineProperty(globalThis, 'figma', precedent);
    else Reflect.deleteProperty(globalThis, 'figma');
  }
}

test('5.9 la lecture relève le nom de la library que teamLibrary rend, par clé de collection', async () => {
  const lecture = await lireAvec({ getAvailableLibraryVariableCollectionsAsync: async () => [
    { key: SOCLE, name: 'Socle', libraryName: 'Fondations inventées' },
    { key: 'autre-key', name: 'Autre', libraryName: 'Ailleurs' },
  ] });
  assert.deepEqual(lecture.nomsDeLibrary, { [SOCLE]: 'Fondations inventées' });
  assert.equal(releverLesCollections(lecture).libraries[0].nomDeLibrary, 'Fondations inventées');
});

test('5.9 une erreur de teamLibrary, ou son absence, laisse la lecture aboutir sans nom', async () => {
  const refusee = await lireAvec({ getAvailableLibraryVariableCollectionsAsync: async () => { throw new Error('Permission refusée'); } });
  assert.deepEqual(refusee.nomsDeLibrary, {});
  assert.equal(refusee.variablesDistantes.length, 3);
  const absente = await lireAvec(undefined);
  assert.deepEqual(absente.nomsDeLibrary, {});
});

// ---- Le manifeste ----

test('5.9 le manifeste porte la permission teamlibrary', () => {
  const manifeste = JSON.parse(readFileSync(join(__dirname, '..', 'manifest.json'), 'utf8')) as { permissions?: string[] };
  assert.ok(manifeste.permissions?.includes('teamlibrary'));
});

// ---- La liste ----

function releveAvecLibrary(nomDeLibrary?: string): ReleveDesCollections {
  const releve = releverLesCollections(fichier(nomDeLibrary ? { nomsDeLibrary: { [SOCLE]: nomDeLibrary } } : {}));
  return releve;
}
function ouvrir(releve: ReleveDesCollections, etat = rapprocherLeChoix(releve, null)) {
  const t = monter();
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat, source: 'poste', nonLu: false });
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] });
  return t;
}
const vue = (partiel: Partial<VueDuChoix>): { type: string; vue: VueDuChoix } => ({
  type: 'vue-du-choix', vue: { libraries: [], conflits: [], blocages: [], ...partiel },
});
const cartes = (t: ReturnType<typeof ouvrir>) => [...t.vue('tokens').querySelectorAll('.carte')];
const carteLibrary = (t: ReturnType<typeof ouvrir>) => cartes(t).find((carte) => carte.querySelector('.nature'))!;

test('5.9 une seule carte « library » dans Variables, avec le nom de teamLibrary', () => {
  const t = ouvrir(releveAvecLibrary('Fondations inventées'));
  const intertitres = [...t.vue('tokens').querySelectorAll('.intertitre')].map((el) => el.textContent);
  assert.deepEqual(intertitres, ['Variables']);
  assert.equal(cartes(t).filter((carte) => carte.querySelector('.nature')).length, 1);
  const carte = carteLibrary(t);
  assert.equal(comme(carte.querySelector('.nom')).textContent, 'Fondations inventéeslibrary');
  assert.equal(comme(carte.querySelector('.nature')).textContent, 'library');
  assert.ok(comme(carte.querySelector('.meta')).textContent.startsWith('3 variables citées'));
});

test('5.9 sans entrée teamLibrary, la carte porte le nom de la collection distante', () => {
  const t = ouvrir(releveAvecLibrary());
  assert.equal(comme(carteLibrary(t).querySelector('.nom')).textContent, 'Socle' + 'library');
});

test('5.9 la library arrive décochée, et la cocher envoie le choix de cocherUneLibrary', () => {
  const releve = releveAvecLibrary();
  const t = ouvrir(releve);
  const carte = carteLibrary(t);
  assert.equal(comme(carte.querySelector('.case')).checked, false);
  assert.ok(carte.classList.contains('ecartee'));
  assert.ok(comme(carte.querySelector('.meta')).textContent.includes('non publiée'));
  const caseACocher = comme(carte.querySelector('.case'));
  caseACocher.checked = true;
  caseACocher.dispatchEvent(new Event('change'));
  assert.deepEqual(t.envois.filter((e) => e.type === 'choix').at(-1), {
    type: 'choix', choix: rangerLeChoix(cocherUneLibrary(rapprocherLeChoix(releve, null), SOCLE, true)),
  });
  const cochee = carteLibrary(t);
  assert.equal(comme(cochee.querySelector('.case')).checked, true);
  assert.equal(cochee.classList.contains('ecartee'), false);
});

test('5.9 le nombre de variables citées suit la vue du choix', () => {
  const t = ouvrir(releveAvecLibrary());
  t.recevoir(vue({ libraries: [{ key: SOCLE, nombreDeVariables: 1 }] }));
  assert.ok(comme(carteLibrary(t).querySelector('.meta')).textContent.startsWith('1 variable citée ·'));
  t.recevoir(vue({ libraries: [{ key: SOCLE, nombreDeVariables: 0 }] }));
  assert.ok(comme(carteLibrary(t).querySelector('.meta')).textContent.startsWith('0 variable citée ·'));
});

const puceRouge = (carte: { querySelectorAll(selecteur: string): Iterable<unknown> }) => ([...carte.querySelectorAll('.puce-constat')] as { title: string; classList: { contains(nom: string): boolean } }[]).find((puce) => puce.classList.contains('ton-bloquant'));
test('5.9 un conflit de préfixe est dit sur la carte de chaque porteur', () => {
  const t = ouvrir(releveAvecLibrary());
  t.recevoir(vue({ conflits: [{ genre: 'prefixe-partage', cibleId: 'socle', porteurs: [
    { sorte: 'collection', id: 'marques', nom: 'Socle' }, { sorte: 'library', id: SOCLE, nom: 'Socle' },
  ] }] }));
  for (const carte of [cartes(t).find((c) => c.textContent.includes('Marques'))!, carteLibrary(t)]) {
    assert.equal(puceRouge(carte)?.title, TEXTES.publication.pointsACorriger(1));
    assert.ok(carte.textContent.includes(TEXTES.constats.conflit['prefixe-partage'].quoi));
  }
  const theme = cartes(t).find((c) => c.textContent.includes('Theme'))!;
  assert.equal(puceRouge(theme), undefined);
  assert.equal(theme.textContent.includes(TEXTES.constats.conflit['prefixe-partage'].quoi), false);
});

test('5.9 un conflit de versions est dit sur la carte de la library', () => {
  const t = ouvrir(releveAvecLibrary());
  t.recevoir(vue({ conflits: [{ genre: 'versions-de-library', cibleId: SOCLE, porteurs: [{ sorte: 'library', id: SOCLE, nom: 'Socle' }] }] }));
  assert.ok(carteLibrary(t).textContent.includes(TEXTES.constats.conflit['versions-de-library'].quoi));
  assert.equal(cartes(t).filter((c) => puceRouge(c)).length, 1);
});

test('5.9 une cible illisible est un constat bloquant de sa collection et la raison du pied', () => {
  const t = ouvrir(releveAvecLibrary());
  const pied = comme(t.app.querySelector('.pied-de-publication'));
  assert.equal(comme(pied.querySelector('.btn-primary')).disabled, false);
  const lecture = fichier({ illisible: true });
  t.recevoir(vue({ blocages: vueDuChoix(lecture, choix(lecture)).blocages }));
  const alertes = comme(t.vue('tokens').querySelector('.tokens-alertes'));
  const collection = comme(cartes(t).find(carte => carte.textContent.includes('perdue')));
  assert.ok(collection.textContent.includes(TEXTES.constats.collection['variable-de-library-illisible'].quoi));
  assert.equal(alertes.textContent.includes('perdue'), false);
  assert.equal(comme(pied.querySelector('.btn-primary')).disabled, true);
  assert.deepEqual(textes(pied.querySelectorAll('.pub-notes .pub-repli')), [TEXTES.publication.raisons.libraryIllisible]);
});
