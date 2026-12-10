/** Le catalogue de référence : noms d'abord, valeurs à la demande, état de chaque entrée. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { variableDuCatalogue, collectionDuCatalogue, PROFONDEUR_D_ALIAS, type CatalogueDeReference, type OpaciteDeValeur } from '@ucm-kit/core/controles';
import { avecLesFondsDElevation, catalogueDuFichier, chargerLesValeurs, clesDesFondsDElevation, fondDeLaPageFigma, lireLeCatalogueDeLibrary } from '../src/catalogue';
import { convertirCollection, convertirVariable } from '../src/lecture';
import type { ValeurSource, VariableRelevee } from '../src/modele';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const teamLibrary = (collections: { key: string; name: string; libraryName: string; variables?: { key: string; name: string; resolvedType: string }[]; leve?: boolean }[]) => ({
  async getAvailableLibraryVariableCollectionsAsync() { return collections.map(({ key, name, libraryName }) => ({ key, name, libraryName })); },
  async getVariablesInLibraryCollectionAsync(cle: string) {
    const trouvee = collections.find((c) => c.key === cle)!;
    if (trouvee.leve) throw new Error('refusée');
    return trouvee.variables ?? [];
  },
});

const figma = {
  teamLibrary: teamLibrary([
    { key: 'ct', name: 'theme', libraryName: 'Intencial', variables: [{ key: 'v-fond', name: 'surface/page', resolvedType: 'COLOR' }] },
    { key: 'cl', name: 'layout', libraryName: 'Intencial', variables: [{ key: 'v-gap', name: 'gap/m', resolvedType: 'FLOAT' }] },
    { key: 'cc', name: 'components', libraryName: 'Intencial', variables: [{ key: 'v-bouton', name: 'bouton/fond', resolvedType: 'COLOR' }] },
    { key: 'cp', name: 'primitives', libraryName: 'Intencial', variables: [{ key: 'v-prim', name: 'bleu/500', resolvedType: 'COLOR' }] },
    { key: 'cx', name: 'Cassée', libraryName: 'Intencial', leve: true },
    { key: 'ca', name: 'theme', libraryName: 'Autre', variables: [{ key: 'v-autre', name: 'x', resolvedType: 'COLOR' }] },
  ]),
};

test('les collections theme, layout et components de la library sont lues par leurs noms, sans valeur', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  assert.equal(lecture.etat, 'lu');
  if (lecture.etat !== 'lu') return;
  const { catalogue } = lecture;
  assert.deepEqual(catalogue.library, { nom: 'Intencial', cle: 'Intencial' });
  assert.deepEqual(catalogue.collections.map((c) => [c.nom, c.role, c.etat]), [['theme', 'theme', 'lue'], ['layout', 'layout', 'lue'], ['components', 'components', 'lue']]);
  assert.deepEqual(catalogue.variables.map((v) => [v.cle, v.etat]), [['v-fond', 'non-chargee'], ['v-gap', 'non-chargee'], ['v-bouton', 'non-chargee']]);
  assert.equal(variableDuCatalogue(catalogue, 'v-prim'), 'absente');
});

test('en structure libre, toutes les collections de la library sont lues, sans rôle, et le catalogue le dit', async () => {
  const f = { teamLibrary: teamLibrary([
    { key: 'cc', name: 'Couleurs', libraryName: 'Intencial', variables: [{ key: 'v-accent', name: 'carte/accent/fond', resolvedType: 'COLOR' }] },
    { key: 'cm', name: 'Mesures', libraryName: 'Intencial', variables: [{ key: 'v-rayon', name: 'carte/rayon', resolvedType: 'FLOAT' }] },
    { key: 'ca', name: 'Couleurs', libraryName: 'Autre', variables: [{ key: 'v-autre', name: 'x', resolvedType: 'COLOR' }] },
  ]) };
  const lecture = await lireLeCatalogueDeLibrary(f, 'Intencial', undefined, 'libre');
  assert.equal(lecture.etat, 'lu');
  if (lecture.etat !== 'lu') return;
  const { catalogue } = lecture;
  assert.equal(catalogue.architecture, 'libre');
  assert.deepEqual(catalogue.collections.map((c) => [c.nom, c.role, c.etat]), [['Couleurs', null, 'lue'], ['Mesures', null, 'lue']]);
  assert.deepEqual(catalogue.variables.map((v) => [v.cle, v.collection, v.etat]), [['v-accent', 'cc', 'non-chargee'], ['v-rayon', 'cm', 'non-chargee']]);
  const ucm = await lireLeCatalogueDeLibrary(f, 'Intencial');
  assert.ok(ucm.etat === 'lu' && ucm.catalogue.architecture === undefined && ucm.catalogue.collections.length === 0, 'en structure UCM, une collection au nom quelconque reste hors du catalogue');
});

test('une collection illisible d’une couche lue est inaccessible', async () => {
  const f = { teamLibrary: teamLibrary([{ key: 'ct', name: 'theme', libraryName: 'L', leve: true }, { key: 'cl', name: 'layout', libraryName: 'L', variables: [] }]) };
  const lecture = await lireLeCatalogueDeLibrary(f, 'L');
  assert.equal(lecture.etat === 'lu' && collectionDuCatalogue(lecture.catalogue, 'ct') !== 'absente' && (collectionDuCatalogue(lecture.catalogue, 'ct') as { etat: string }).etat, 'inaccessible');
});

test('une library illisible rend son motif', async () => {
  assert.deepEqual(await lireLeCatalogueDeLibrary({}, 'L'), { etat: 'illisible', motif: 'La permission teamlibrary manque : les libraries ne se lisent pas.' });
});

test('les valeurs s’importent par clé, les clés demandées seulement ; une clé refusée est inaccessible avec son motif', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  const importable = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:a': { r: 1, g: 0, b: 0, a: 1 } }), key: 'v-fond' };
  const { port, appels } = portDeTest([], [], [], [], { importables: [importable] });
  const { catalogue, motifs } = await chargerLesValeurs(port, lecture.catalogue, ['v-fond', 'v-gap']);
  const fond = variableDuCatalogue(catalogue, 'v-fond');
  assert.ok(fond !== 'absente');
  assert.equal(fond.etat, 'presente');
  assert.deepEqual(fond.scopes, ['ALL_SCOPES']);
  assert.deepEqual(fond.valeurs, { 'c1:a': { valeur: { r: 1, g: 0, b: 0, a: 1 } } });
  assert.equal((variableDuCatalogue(catalogue, 'v-gap') as { etat: string }).etat, 'inaccessible');
  assert.equal(motifs['v-gap'], 'Clé absente de la bibliothèque');
  assert.equal((variableDuCatalogue(catalogue, 'v-bouton') as { etat: string }).etat, 'non-chargee');
  assert.equal(appels.has('import:v-bouton'), false);
  assert.equal((lecture.catalogue.variables[0]).etat, 'non-chargee');
});

test('un nom absent est « absente » ; un nom se trouve sans arbre', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  assert.equal(variableDuCatalogue(lecture.catalogue, 'inconnue/jeton'), 'absente');
  assert.equal((variableDuCatalogue(lecture.catalogue, 'bouton/fond', 'cc') as { cle: string }).cle, 'v-bouton');
});

test('les variables locales forment un catalogue sans library, valeurs présentes', () => {
  const col = collectionFigma('c1', 'theme', ['a'], ['v1']);
  const v = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:a': { type: 'VARIABLE_ALIAS', id: 'VariableID:9' } }), key: 'k1' };
  const releve = { collections: [convertirCollection(col)], variables: [convertirVariable(v)!] };
  const catalogue = catalogueDuFichier(releve, 'ucm');
  assert.equal(catalogue.library, null);
  assert.equal(catalogue.collections[0].role, 'theme');
  assert.deepEqual(catalogue.variables[0].valeurs, { 'c1:a': { alias: 'VariableID:9' } });
  assert.equal(catalogue.variables[0].etat, 'presente');
  assert.equal('architecture' in catalogue, false);
});

test('en structure libre, le catalogue du fichier le dit et ses collections n’ont aucun rôle (P46, 1.1)', () => {
  const col = collectionFigma('c1', 'theme', ['a'], ['v1']);
  const v = { ...variableFigma('v1', 'c1', 'carte/fond', 'COLOR', { 'c1:a': { type: 'VARIABLE_ALIAS', id: 'VariableID:9' } }), key: 'k1' };
  const catalogue = catalogueDuFichier({ collections: [convertirCollection(col)], variables: [convertirVariable(v)!] }, 'libre');
  assert.equal(catalogue.architecture, 'libre');
  assert.equal(catalogue.collections[0].role, null);
  // Le kit compare la couleur d'un token libre dans le mode par défaut de sa collection (P46, 1.3).
  assert.equal(catalogue.collections[0].modeParDefaut, convertirCollection(col).modeParDefaut);
});

test('une couleur composée du fichier garde son opacité dans le catalogue, une couleur aliasée simple n’en a pas', () => {
  const col = collectionFigma('c1', 'theme', ['a'], ['v1', 'v2']);
  const variable = (id: string, nom: string, valeur: ValeurSource): VariableRelevee => ({
    id, nom, description: '', cle: `k-${id}`, distante: false, masqueeALaPublication: false, collection: 'c1', type: 'COLOR', portees: [], syntaxe: {}, valeurs: { 'c1:a': valeur },
  });
  const catalogue = catalogueDuFichier({
    collections: [convertirCollection(col)],
    variables: [
      variable('v1', 'surface/voile', { nature: 'alias', cible: 'VariableID:9', opacite: 0.7 }),
      variable('v2', 'surface/plein', { nature: 'alias', cible: 'VariableID:9' }),
    ],
  }, 'ucm');
  assert.deepEqual(catalogue.variables[0].valeurs, { 'c1:a': { alias: 'VariableID:9', opacite: { fraction: 0.7 } } });
  assert.deepEqual(catalogue.variables[1].valeurs, { 'c1:a': { alias: 'VariableID:9' } });
});

test('une opacité aliasée prend la clé de sa variable, pour un alias comme pour une couleur brute', () => {
  const col = collectionFigma('c1', 'theme', ['a'], ['v1', 'v2', 'v3']);
  const variable = (id: string, nom: string, type: VariableRelevee['type'], valeurs: Record<string, ValeurSource>): VariableRelevee => ({
    id, nom, description: '', cle: `k-${id}`, distante: false, masqueeALaPublication: false, collection: 'c1', type, portees: [], syntaxe: {}, valeurs,
  });
  const brute = { r: 0.1, g: 0.2, b: 0.3, a: 1 };
  const catalogue = catalogueDuFichier({
    collections: [convertirCollection(col)],
    variables: [
      variable('v1', 'surface/voile', 'COLOR', { 'c1:a': { nature: 'alias', cible: 'v3', opaciteAlias: 'v2' } }),
      variable('v2', 'opacity/voile', 'FLOAT', { 'c1:a': { nature: 'nombre', nombre: 40 } }),
      variable('v3', 'surface/base', 'COLOR', { 'c1:a': { nature: 'couleur', couleur: brute, opaciteAlias: 'v2' } }),
    ],
  }, 'ucm');
  assert.deepEqual(catalogue.variables[0].valeurs, { 'c1:a': { alias: 'k-v3', opacite: { alias: 'k-v2' } } });
  assert.deepEqual(catalogue.variables[2].valeurs, { 'c1:a': { valeur: brute, opacite: { alias: 'k-v2' } } });
});

test('fonds d’élévation : l’opacité d’une valeur de mode multiplie l’alpha du fond, aliasée ou en nombre ; une opacité illisible n’a pas d’entrée', () => {
  const catalogue = (opacite: OpaciteDeValeur): CatalogueDeReference => ({
    version: 1 as const, library: null,
    collections: [
      { cle: 'ct', nom: 'theme', role: 'theme' as const, modes: [{ id: 'a', nom: 'a' }], etat: 'lue' as const },
      { cle: 'cn', nom: 'layout', role: 'layout' as const, modes: [{ id: 'm', nom: 'm' }], etat: 'lue' as const },
    ],
    variables: [
      { cle: 'p', nom: 'elevation/page', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: { alias: 'voile', opacite } } },
      { cle: 'r', nom: 'dossier/elevation/raised', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: { valeur: { r: 0, g: 0, b: 0, a: 0.8 }, opacite: { fraction: 0.5 } } } },
      { cle: 'voile', nom: 'color/voile', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: { valeur: { r: 1, g: 1, b: 1, a: 1 } } } },
      { cle: 'alpha', nom: 'opacity/voile', collection: 'cn', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: 40 } } },
    ],
  });
  assert.deepEqual(avecLesFondsDElevation(catalogue({ fraction: 0.7 })).fondsDElevation?.a, { page: { r: 1, g: 1, b: 1, a: 0.7 }, carte: { r: 0, g: 0, b: 0, a: 0.4 } });
  assert.deepEqual(avecLesFondsDElevation(catalogue({ alias: 'alpha' })).fondsDElevation?.a?.page.a, 0.4);
  assert.equal(avecLesFondsDElevation(catalogue({ alias: 'absente' })).fondsDElevation, undefined);
});

test('library : les alias suivent la clé de leur cible, la cible est importée et les modes de la collection sont lus (Q-28)', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  const fond = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:clair': { type: 'VARIABLE_ALIAS', id: 'VariableID:v-bouton/9:9' } }), key: 'v-fond' };
  const bouton = { ...variableFigma('v2', 'c2', 'bouton/fond', 'COLOR', { 'c2:base': { r: 0, g: 0, b: 1, a: 1 } }), key: 'v-bouton' };
  const { port } = portDeTest([collectionFigma('c1', 'theme', ['clair', 'sombre'], ['v1']), collectionFigma('c2', 'components', ['base'], ['v2'])], [], [], [], { importables: [fond, bouton] });
  const { catalogue } = await chargerLesValeurs(port, lecture.catalogue, ['v-fond']);
  assert.deepEqual((variableDuCatalogue(catalogue, 'v-fond') as { valeurs: unknown }).valeurs, { 'c1:clair': { alias: 'v-bouton' } });
  assert.equal((variableDuCatalogue(catalogue, 'v-bouton') as { etat: string }).etat, 'presente');
  const theme = collectionDuCatalogue(catalogue, 'ct');
  assert.ok(theme !== 'absente');
  assert.deepEqual(theme.modes, [{ id: 'c1:clair', nom: 'clair' }, { id: 'c1:sombre', nom: 'sombre' }]);
});

test('library : une collection que le port ne lit pas garde ses modes vides, sans exception', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  const fond = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:a': { r: 1, g: 0, b: 0, a: 1 } }), key: 'v-fond' };
  const { port } = portDeTest([], [], [], [], { importables: [fond] });
  const { catalogue } = await chargerLesValeurs(port, lecture.catalogue, ['v-fond']);
  assert.deepEqual((collectionDuCatalogue(catalogue, 'ct') as { modes: unknown }).modes, []);
});

/** Un port dont la lecture par identifiant rend `parId` et dont l'import rend `importables`, avec le compte de chaque appel et le pic de lectures en vol. */
function portParIdentifiant(
  importables: Record<string, ReturnType<typeof variableFigma> & { key: string }>,
  parId: (id: string) => unknown,
  collections = [collectionFigma('c1', 'theme', ['clair', 'sombre'], ['v1'])],
) {
  const appels: string[] = [];
  let enVol = 0;
  let pic = 0;
  const base = portDeTest(collections, [], [], [], { importables: Object.values(importables) }).port;
  const port = {
    getVariableCollectionByIdAsync: (id: string) => base.getVariableCollectionByIdAsync(id),
    async getVariableByIdAsync(id: string) {
      appels.push(`id:${id}`);
      enVol += 1;
      pic = Math.max(pic, enVol);
      await new Promise((resolve) => setTimeout(resolve, 1));
      enVol -= 1;
      return parId(id) as never;
    },
    async importVariableByKeyAsync(cle: string) {
      appels.push(`import:${cle}`);
      return base.importVariableByKeyAsync(cle);
    },
  };
  return { port, appels, pic: () => pic };
}

const fondFigma = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:clair': { r: 1, g: 0, b: 0, a: 1 } }), key: 'v-fond' };

async function catalogueDeLaLibrary() {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  return lecture.catalogue;
}

test('une clé dont l’identifiant se lit ne s’importe pas, et l’entrée est celle de l’import', async () => {
  const catalogue = await catalogueDeLaLibrary();
  const parImport = await chargerLesValeurs(portParIdentifiant({ 'v-fond': fondFigma }, () => null).port, catalogue, ['v-fond']);
  const compte: Record<string, number> = {};
  const lecture = portParIdentifiant({ 'v-fond': fondFigma }, (id) => (id === 'v1' ? fondFigma : null));
  const parId = await chargerLesValeurs(lecture.port, catalogue, ['v-fond'], new Map([['v-fond', 'v1']]), (nom, n) => { compte[nom] = (compte[nom] ?? 0) + n; });
  assert.deepEqual(lecture.appels, ['id:v1']);
  assert.deepEqual(compte, { parIdentifiant: 1, imports: 0 });
  assert.deepEqual(parId, parImport);
});

test('un identifiant dont la lecture rend une autre clé, null ou une erreur retombe sur l’import, au même résultat', async () => {
  const catalogue = await catalogueDeLaLibrary();
  const attendu = await chargerLesValeurs(portParIdentifiant({ 'v-fond': fondFigma }, () => null).port, catalogue, ['v-fond']);
  const autreCle = { ...fondFigma, key: 'autre-cle' };
  const lectures: [string, (id: string) => unknown][] = [
    ['une autre clé', () => autreCle],
    ['null', () => null],
    ['une erreur', () => { throw new Error('refusée'); }],
    ['un type inconnu', () => ({ ...fondFigma, resolvedType: 'INCONNU' })],
  ];
  for (const [nom, lire] of lectures) {
    const { port, appels } = portParIdentifiant({ 'v-fond': fondFigma }, lire);
    const rendu = await chargerLesValeurs(port, catalogue, ['v-fond'], new Map([['v-fond', 'v1']]));
    assert.deepEqual(appels, ['id:v1', 'import:v-fond'], nom);
    assert.deepEqual(rendu, attendu, nom);
  }
  const refusee = portParIdentifiant({}, () => autreCle);
  const { motifs } = await chargerLesValeurs(refusee.port, catalogue, ['v-fond'], new Map([['v-fond', 'v1']]));
  assert.equal(motifs['v-fond'], 'Clé absente de la bibliothèque', 'le motif est celui de l’import');
});

test('la cible d’un alias du catalogue se lit par son identifiant, sans import', async () => {
  const catalogue = await catalogueDeLaLibrary();
  const fond = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', { 'c1:clair': { type: 'VARIABLE_ALIAS', id: 'VariableID:v-bouton/9:9' } }), key: 'v-fond' };
  const bouton = { ...variableFigma('v2', 'c2', 'bouton/fond', 'COLOR', { 'c2:base': { r: 0, g: 0, b: 1, a: 1 } }), key: 'v-bouton' };
  const importables = { 'v-fond': fond, 'v-bouton': bouton };
  const attendu = await chargerLesValeurs(portParIdentifiant(importables, () => null).port, catalogue, ['v-fond']);
  const lecture = portParIdentifiant(importables, (id) => ({ v1: fond, 'VariableID:v-bouton/9:9': bouton })[id] ?? null);
  const rendu = await chargerLesValeurs(lecture.port, catalogue, ['v-fond'], new Map([['v-fond', 'v1']]));
  assert.deepEqual(lecture.appels, ['id:v1', 'id:VariableID:v-bouton/9:9']);
  assert.deepEqual(rendu, attendu);
});

test('sans table d’identifiants, la lecture par identifiant n’est jamais tentée pour le catalogue', async () => {
  const catalogue = await catalogueDeLaLibrary();
  const lecture = portParIdentifiant({ 'v-fond': fondFigma }, () => fondFigma);
  await chargerLesValeurs(lecture.port, catalogue, ['v-fond']);
  assert.deepEqual(lecture.appels, ['import:v-fond']);
});

test('les cibles hors du catalogue se lisent plusieurs à la fois, dans l’ordre des clés', async () => {
  const catalogue = await catalogueDeLaLibrary();
  const cibles = ['a', 'b', 'c', 'd'].map((n) => ({ ...variableFigma(`p-${n}`, 'c1', `bleu/${n}`, 'COLOR', { 'c1:clair': { r: 0, g: 0, b: 1, a: 1 } }), key: `k-${n}` }));
  const alias = Object.fromEntries(cibles.map((c, i) => [`c1:m${i}`, { type: 'VARIABLE_ALIAS', id: `VariableID:${c.key}/1:${i}` }]));
  const fond = { ...variableFigma('v1', 'c1', 'surface/page', 'COLOR', alias), key: 'v-fond' };
  const lecture = portParIdentifiant({ 'v-fond': fond }, (id) => cibles.find((c) => id.startsWith(`VariableID:${c.key}/`)) ?? (id === 'v1' ? fond : null));
  const { catalogue: rendu } = await chargerLesValeurs(lecture.port, catalogue, ['v-fond']);
  assert.ok(lecture.pic() > 1, 'plusieurs lectures en vol');
  assert.deepEqual(rendu.variables.slice(-4).map((v) => v.cle), ['k-a', 'k-b', 'k-c', 'k-d']);
});

const libraryDuThemeElevation = {
  teamLibrary: teamLibrary([
    { key: 'ct', name: 'theme', libraryName: 'Intencial', variables: [
      { key: 'k-page', name: 'elevation/page', resolvedType: 'COLOR' },
      { key: 'k-raised', name: 'elevation/raised', resolvedType: 'COLOR' },
      { key: 'k-autre', name: 'surface/default', resolvedType: 'COLOR' },
    ] },
  ]),
};

function alias(cle: string) { return { type: 'VARIABLE_ALIAS', id: `VariableID:${cle}/9:9` }; }

test('fonds d’élévation : les deux variables du thème, aliasées vers des primitives, se résolvent par mode', async () => {
  const lecture = await lireLeCatalogueDeLibrary(libraryDuThemeElevation, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  assert.deepEqual(clesDesFondsDElevation(lecture.catalogue), ['k-page', 'k-raised']);
  const page = { ...variableFigma('v1', 'c1', 'elevation/page', 'COLOR', { 'c1:clair': alias('k-blanc'), 'c1:sombre': alias('k-noir') }), key: 'k-page' };
  const carte = { ...variableFigma('v2', 'c1', 'elevation/raised', 'COLOR', { 'c1:clair': alias('k-blanc'), 'c1:sombre': alias('k-gris') }), key: 'k-raised' };
  const prim = (id: string, cle: string, couleur: { r: number; g: number; b: number; a: number }) => ({ ...variableFigma(id, 'c2', cle, 'COLOR', { 'c2:base': couleur }), key: cle });
  const { port, appels } = portDeTest(
    [collectionFigma('c1', 'theme', ['clair', 'sombre'], ['v1', 'v2']), collectionFigma('c2', 'primitives', ['base'], ['p1', 'p2', 'p3'])], [], [], [],
    { importables: [page, carte, prim('p1', 'k-blanc', { r: 1, g: 1, b: 1, a: 1 }), prim('p2', 'k-noir', { r: 0, g: 0, b: 0, a: 1 }), prim('p3', 'k-gris', { r: 0.2, g: 0.2, b: 0.2, a: 1 })] },
  );
  const { catalogue } = await chargerLesValeurs(port, lecture.catalogue, clesDesFondsDElevation(lecture.catalogue));
  assert.equal([...appels.keys()].filter((a) => a === 'import:k-page' || a === 'import:k-raised').length, 2);
  const complet = avecLesFondsDElevation(catalogue);
  assert.deepEqual(complet.fondsDElevation, {
    'c1:clair': { page: { r: 1, g: 1, b: 1, a: 1 }, carte: { r: 1, g: 1, b: 1, a: 1 } },
    'c1:sombre': { page: { r: 0, g: 0, b: 0, a: 1 }, carte: { r: 0.2, g: 0.2, b: 0.2, a: 1 } },
  });
});

test('fonds d’élévation : un mode dont une valeur ne se résout pas n’a pas d’entrée', async () => {
  const catalogue = {
    version: 1 as const, library: null,
    collections: [{ cle: 'ct', nom: 'theme', role: 'theme' as const, modes: [{ id: 'a', nom: 'a' }, { id: 'b', nom: 'b' }], etat: 'lue' as const }],
    variables: [
      { cle: 'p', nom: 'elevation/page', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: { valeur: { r: 1, g: 1, b: 1 } }, b: { alias: 'inconnue' } } },
      { cle: 'r', nom: 'dossier/elevation/raised', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: { valeur: { r: 0, g: 0, b: 0 } }, b: { valeur: { r: 0, g: 0, b: 0 } } } },
    ],
  };
  assert.deepEqual(avecLesFondsDElevation(catalogue).fondsDElevation, { a: { page: { r: 1, g: 1, b: 1, a: 1 }, carte: { r: 0, g: 0, b: 0, a: 1 } } });
});

test('fonds d’élévation : sans les variables, le catalogue est rendu tel quel', async () => {
  const lecture = await lireLeCatalogueDeLibrary(figma, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  assert.deepEqual(clesDesFondsDElevation(lecture.catalogue), []);
  assert.equal(avecLesFondsDElevation(lecture.catalogue), lecture.catalogue);
  assert.equal('fondsDElevation' in avecLesFondsDElevation(lecture.catalogue), false);
});

test('fond de la page Figma : le premier fond SOLID visible, sinon absent', () => {
  const solide = (r: number, extra: object = {}) => ({ type: 'SOLID', visible: true, color: { r, g: 0, b: 0 }, ...extra });
  assert.deepEqual(fondDeLaPageFigma({ backgrounds: [{ type: 'GRADIENT_LINEAR' }, solide(0.1, { visible: false }), solide(0.5, { opacity: 0.5 }), solide(0.9)] }), { r: 0.5, g: 0, b: 0, a: 0.5 });
  assert.equal(fondDeLaPageFigma({ backgrounds: [] }), undefined);
  assert.equal(fondDeLaPageFigma({ backgrounds: [{ type: 'IMAGE' }] }), undefined);
  assert.equal(fondDeLaPageFigma(undefined), undefined);
});

test('fonds d’élévation : les noms du thème se reconnaissent quelle que soit l’écriture', async () => {
  const lecture = await lireLeCatalogueDeLibrary({
    teamLibrary: teamLibrary([
      { key: 'ct', name: 'Theme', libraryName: 'Intencial', variables: [
        { key: 'k-page', name: 'Elevation/page', resolvedType: 'COLOR' },
        { key: 'k-raised', name: 'Elevation/Raised', resolvedType: 'COLOR' },
        { key: 'k-pages', name: 'Elevation/pages', resolvedType: 'COLOR' },
      ] },
    ]),
  }, 'Intencial');
  if (lecture.etat !== 'lu') throw new Error('lecture attendue');
  assert.deepEqual(clesDesFondsDElevation(lecture.catalogue), ['k-page', 'k-raised']);
  const couleur = (c: number) => ({ valeur: { r: c, g: c, b: c } });
  const catalogue = {
    version: 1 as const, library: null,
    collections: [{ cle: 'ct', nom: 'Theme', role: 'theme' as const, modes: [{ id: 'a', nom: 'Light' }], etat: 'lue' as const }],
    variables: [
      { cle: 'p', nom: 'Elevation/page', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: couleur(1) } },
      { cle: 'r', nom: 'Elevation/Raised', collection: 'ct', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { a: couleur(0.5) } },
    ],
  };
  assert.deepEqual(avecLesFondsDElevation(catalogue).fondsDElevation, { a: { page: { r: 1, g: 1, b: 1, a: 1 }, carte: { r: 0.5, g: 0.5, b: 0.5, a: 1 } } });
});

// Les renvois comptent comme pour les juges du kit : une chaîne de PROFONDEUR_D_ALIAS renvois se charge en entier, une de plus reste incomplète.
async function chargerUneChaine(renvois: number, boucle = false) {
  const variables = Array.from({ length: renvois + 1 }, (_, i) => ({
    ...variableFigma(`v${i}`, 'c', `couleur/${i}`, 'COLOR', {
      'c:clair': i < renvois ? { type: 'VARIABLE_ALIAS', id: `VariableID:k${i + 1}/1:1` } : boucle ? { type: 'VARIABLE_ALIAS', id: 'VariableID:k0/1:1' } : { r: 1, g: 1, b: 1, a: 1 },
    }), key: `k${i}`,
  }));
  const catalogue = {
    version: 1 as const, library: { nom: 'L', cle: 'L' },
    collections: [{ cle: 'c', nom: 'theme', role: 'theme' as const, etat: 'lue' as const, modes: [{ id: 'c:clair', nom: 'Light' }] }],
    variables: variables.map((v) => ({ cle: v.key, nom: v.name, collection: 'c', type: 'COLOR' as const, etat: 'non-chargee' as const })),
  };
  const { port } = portDeTest([collectionFigma('c', 'theme', ['clair'], variables.map((v) => v.id))], [], [], [], { importables: variables });
  const { catalogue: charge } = await chargerLesValeurs(port, catalogue, ['k0']);
  return variables.map((v) => { const lue = variableDuCatalogue(charge, v.key); return lue === 'absente' ? 'absente' : lue.etat; });
}

for (const [renvois, complete] of [[9, true], [PROFONDEUR_D_ALIAS, true], [PROFONDEUR_D_ALIAS + 1, false]] as const) {
  test(`alias : une chaîne de ${renvois} renvois ${complete ? 'se charge en entier' : 'reste incomplète'}`, async () => {
    const etats = await chargerUneChaine(renvois);
    assert.equal(etats.length, renvois + 1);
    assert.deepEqual(etats.slice(0, -1), Array(renvois).fill('presente'));
    assert.equal(etats[renvois], complete ? 'presente' : 'non-chargee');
  });
}

test('alias : un cycle se charge une fois chaque variable et s’arrête', async () => {
  assert.deepEqual(await chargerUneChaine(2, true), ['presente', 'presente', 'presente']);
});
