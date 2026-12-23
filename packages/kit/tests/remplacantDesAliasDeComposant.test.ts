import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clesDesVariablesDeLayoutDesAliasDeComposant, controlerCouches, controlerLesAliasDesComposants, remplacantDeLAlias,
  type CatalogueDeReference, type Constat, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const MODE = 'clair';

/** Une variable par collection : `Gap/…` de `components`, `Dimension/…` de `primitives`, `Sizing/…`, `Radius/…` et `Stroke/…` de `layout`. */
const variable = (cle: string, nom: string, collection: string, valeurs?: Valeurs, over: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle, nom, collection, type: 'FLOAT', etat: 'presente', ...(valeurs ? { valeurs } : {}), ...over });
const primitive = (cle: string, nom: string, px: number | undefined) => variable(cle, nom, 'primitives', px === undefined ? undefined : { [MODE]: { valeur: px } });
const layout = (cle: string, nom: string, vise: string) => variable(cle, nom, 'layout', { [MODE]: { alias: vise } });
const token = (nom: string, vise: string, over: Partial<VariableDuCatalogue> = {}) => variable(`t:${nom}`, nom, 'components', { [MODE]: { alias: vise } }, over);

function catalogue(variables: VariableDuCatalogue[], over: Partial<CatalogueDeReference> = {}): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['components', 'primitives', 'layout'] as const).map((role) => ({
      cle: role, nom: role, role, modes: [{ id: MODE, nom: 'Light' }], etat: 'lue' as const,
    })),
    variables, ...over,
  };
}

/** Quatre pixels dans Sizing et Radius, vingt dans Sizing seul, deux pixels dans Stroke. */
const reference = (): VariableDuCatalogue[] => [
  primitive('p4', 'Dimension/4', 4), primitive('p20', 'Dimension/20', 20), primitive('p2', 'Dimension/2', 2),
  layout('s4', 'Sizing/1', 'p4'), layout('s20', 'Sizing/5', 'p20'), layout('r4', 'Radius/sm', 'p4'), layout('k2', 'Stroke/thin', 'p2'),
];

const remplacant = (cat: CatalogueDeReference, nom: string) => {
  const jeton = cat.variables.find((entree) => entree.nom === nom)!;
  const cible = cat.variables.find((entree) => entree.cle === (jeton.valeurs![MODE] as { alias: string }).alias)!;
  return remplacantDeLAlias(cat, jeton, cible)?.nom;
};

test('gap et padding visent le token de Sizing de même valeur, quel que soit le suffixe du dernier segment', () => {
  const cat = catalogue([...reference(),
    token('Info/Base/Size/gap', 'p20'), token('Info/Base/Size/gap-rows', 'p20'), token('Tag/Size/padding-x-tag', 'p20'), token('Tag/Size/padding', 'p4')]);
  assert.equal(remplacant(cat, 'Info/Base/Size/gap'), 'Sizing/5');
  assert.equal(remplacant(cat, 'Info/Base/Size/gap-rows'), 'Sizing/5');
  assert.equal(remplacant(cat, 'Tag/Size/padding-x-tag'), 'Sizing/5');
  assert.equal(remplacant(cat, 'Tag/Size/padding'), 'Sizing/1', 'Radius vaut aussi 4 px, mais la famille de padding est Sizing');
});

test('radius vise Radius et border vise Stroke, même quand Sizing porte la même valeur', () => {
  const cat = catalogue([...reference(), token('Tag/Size/radius', 'p4'), token('Tag/Size/border', 'p2'), token('Tag/Size/stroke-weight', 'p2'), token('Tag/Size/border-width', 'p2')]);
  assert.equal(remplacant(cat, 'Tag/Size/radius'), 'Radius/sm');
  assert.equal(remplacant(cat, 'Tag/Size/border'), 'Stroke/thin');
  assert.equal(remplacant(cat, 'Tag/Size/stroke-weight'), 'Stroke/thin');
  assert.equal(remplacant(cat, 'Tag/Size/border-width'), 'Stroke/thin');
});

test('height et width visent le cran de Sizing de même valeur ; toute autre propriété n’a aucun remplaçant', () => {
  const cat = catalogue([...reference(), token('Tag/Size/height', 'p20'), token('Tag/Size/width', 'p20'), token('Tag/Size/icon-size', 'p20'), token('Tag/Size/Inconnu', 'p20')]);
  assert.equal(remplacant(cat, 'Tag/Size/height'), 'Sizing/5');
  assert.equal(remplacant(cat, 'Tag/Size/width'), 'Sizing/5');
  for (const nom of ['Tag/Size/icon-size', 'Tag/Size/Inconnu']) assert.equal(remplacant(cat, nom), undefined, nom);
});

test('deux candidats de même famille et de même valeur ne donnent aucun remplaçant', () => {
  const cat = catalogue([...reference(), layout('s20bis', 'Sizing/20', 'p20'), token('Tag/Size/gap', 'p20')]);
  assert.equal(remplacant(cat, 'Tag/Size/gap'), undefined);
});

test('un candidat d’une autre famille ou d’une autre valeur n’est pas retenu', () => {
  const cat = catalogue([primitive('p20', 'Dimension/20', 20), layout('r20', 'Radius/20', 'p20'), layout('s8', 'Sizing/8', 'p8'), primitive('p8', 'Dimension/8', 8), token('Tag/Size/gap', 'p20')]);
  assert.equal(remplacant(cat, 'Tag/Size/gap'), undefined);
});

test('une valeur absente, côté primitive ou côté layout, ne donne aucun remplaçant', () => {
  const sansValeurDePrimitive = catalogue([primitive('p20', 'Dimension/20', undefined), layout('s20', 'Sizing/5', 'p20'), token('Tag/Size/gap', 'p20')]);
  assert.equal(remplacant(sansValeurDePrimitive, 'Tag/Size/gap'), undefined);
  const sansValeurDeLayout = catalogue([primitive('p20', 'Dimension/20', 20), variable('s20', 'Sizing/5', 'layout', undefined, { etat: 'non-chargee' }), token('Tag/Size/gap', 'p20')]);
  assert.equal(remplacant(sansValeurDeLayout, 'Tag/Size/gap'), undefined);
});

test('seule une primitive visée par un token FLOAT de components a un remplaçant', () => {
  const cat = catalogue([...reference(), token('Tag/Size/gap', 's20'), token('Tag/Size/gap-bis', 'p20', { type: 'COLOR' })]);
  assert.equal(remplacant(cat, 'Tag/Size/gap'), undefined, 'un alias vers layout n’est pas une primitive');
  assert.equal(remplacant(cat, 'Tag/Size/gap-bis'), undefined, 'une couleur n’a pas de règle écrite');
});

test('les clés à charger sont celles des variables de layout des familles que les tokens liés demandent', () => {
  const cat = catalogue([
    variable('s1', 'Sizing/1', 'layout', undefined, { etat: 'non-chargee' }), variable('r1', 'Radius/sm', 'layout', undefined, { etat: 'non-chargee' }),
    variable('k1', 'Stroke/thin', 'layout', undefined, { etat: 'non-chargee' }), variable('t', 'Tag/Size/gap', 'components', undefined, { etat: 'non-chargee' }),
    variable('h', 'Tag/Size/height', 'components', undefined, { etat: 'non-chargee' }),
  ]);
  const releve = (cle: string) => relevePourUnToken(cle);
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(releve('t'), cat), ['s1']);
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(releve('h'), cat), ['s1'], 'un height juge sa valeur sur l’échelle de Sizing');
});

function relevePourUnToken(cle: string, champ = 'itemSpacing'): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'Tag', id: 'Tag', nom: 'Tag' }, proprietes: [],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
    variants: [{
      id: 'v', nom: 'v', valeurs: {}, modesEffectifs: {}, layers: [{
        id: 'l', nom: 'container', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
        peintures: [], valeursEnDur: [], liaisons: [{ champ, porteur: 'l', variable: { id: cle, cle, nom: cle, collection: 'components', distante: false } }],
      }],
    }],
  };
}

const c20 = (constats: readonly Constat[]) => constats.filter(({ code }) => code === 'C20');

test('la carte C20 du composant nomme le remplaçant, sans correction', () => {
  const cat = catalogue([...reference(), token('Tag/Size/gap', 'p20')]);
  const [constat] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/gap'), cat));
  assert.equal(constat.faits.remplacant, 'Sizing/5');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.library, undefined);
  assert.equal(constat.faits.distant, undefined);
});

test('la carte C20 dit que le token est distant et nomme sa library quand le catalogue la connaît', () => {
  const librariesActives = { collections: [{ cle: 'components', nom: 'components', library: 'Atlas', lue: true }], variables: [] };
  const distant = catalogue([...reference(), token('Tag/Size/gap', 'p20', { distante: true })], { librariesActives });
  const [constat] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/gap'), distant));
  assert.deepEqual([constat.faits.remplacant, constat.faits.distant, constat.faits.library], ['Sizing/5', 1, 'Atlas']);
  const [deLibrary] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/gap'), catalogue([...reference(), token('Tag/Size/gap', 'p20')], { librariesActives })));
  assert.deepEqual([deLibrary.faits.distant, deLibrary.faits.library], [1, 'Atlas'], 'la collection du token est celle d’une library activée');
  const [sansLibrary] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/gap'), catalogue([...reference(), token('Tag/Size/gap', 'p20', { distante: true })])));
  assert.deepEqual([sansLibrary.faits.distant, sansLibrary.faits.library], [1, undefined]);
});

test('la carte C20 d’un token sans remplaçant garde les faits d’aujourd’hui', () => {
  const cat = catalogue([...reference(), token('Tag/Size/icon-size', 'p20')]);
  const [constat] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/icon-size', 'height'), cat));
  assert.deepEqual(Object.keys(constat.faits).sort(), ['admises', 'cible', 'couche', 'nature', 'token']);
});

test('la carte C20 d’un height hors de l’échelle de Sizing nomme la valeur à écrire en dur dans le token', () => {
  const cat = catalogue([...reference(), primitive('p640', 'Dimension/640', 640), token('Tag/Size/height', 'p640')]);
  const [constat] = c20(controlerCouches(relevePourUnToken('t:Tag/Size/height', 'height'), cat));
  assert.deepEqual([constat.faits.enDur, constat.faits.remplacant], [640, undefined]);
});

test('le mode Tokens corrige l’alias d’un token local par le token de layout de même valeur', () => {
  const cat = catalogue([...reference(), token('Tag/Size/gap', 'p20')]);
  const [constat, ...autres] = controlerLesAliasDesComposants(cat);
  assert.equal(autres.length, 0);
  assert.deepEqual([constat.code, constat.famille, constat.type, constat.variants, constat.layers], ['C20', 'liaisons', 'corriger', [], []]);
  assert.deepEqual(constat.faits, { genre: 'alias-de-composant', cle: 't:Tag/Size/gap', token: 'Tag/Size/gap', variable: 'Tag/Size/gap', couche: 'primitives', admises: 'theme,layout,typography', cible: 'Dimension/20', mode: 'Light', idDuMode: MODE, remplacant: 'Sizing/5', valeurAvant: 20, valeurApres: 20 });
  assert.deepEqual(constat.correction, {
    id: constat.id, sorte: 'alias-de-mode', cible: { variable: 't:Tag/Size/gap', mode: MODE }, avant: 'p20', apres: { cle: 's20', nom: 'Sizing/5' },
    aRelire: { axes: { mode: 'Light' }, regle: 'Le token de layout de même valeur, dans la famille de layout de la propriété du token.', avant: 'p20' },
  });
});

test('le mode Tokens pose un constat et une correction par mode concerné', () => {
  const cat = catalogue([...reference(), variable('t', 'Tag/Size/gap', 'components', { [MODE]: { alias: 'p20' }, sombre: { alias: 'p4' } })]);
  cat.collections[0].modes.push({ id: 'sombre', nom: 'Dark' });
  const constats = controlerLesAliasDesComposants(cat);
  assert.equal(new Set(constats.map(({ id }) => id)).size, 2);
  assert.deepEqual(constats.map(({ correction }) => [correction?.cible.mode, correction?.apres.nom]), [[MODE, 'Sizing/5'], ['sombre', 'Sizing/1']]);
});

test('le mode Tokens écrit en dur la valeur d’un height hors de l’échelle de Sizing, au lieu de l’alias vers la primitive', () => {
  const cat = catalogue([...reference(), primitive('p640', 'Dimension/640', 640), token('Tag/Size/height', 'p640')]);
  const [constat, ...autres] = controlerLesAliasDesComposants(cat);
  assert.equal(autres.length, 0);
  assert.deepEqual([constat.faits.enDur, constat.faits.valeurAvant, constat.faits.valeurApres], [640, 640, 640]);
  assert.deepEqual([constat.correction?.sorte, constat.correction?.avant, constat.correction?.apres], ['alias-de-mode', 'p640', { nom: '640 px', valeur: 640 }]);
});

test('le mode Tokens signale sans correction un token sans remplaçant', () => {
  const cat = catalogue([...reference(), token('Tag/Size/icon-size', 'p20')]);
  const [constat] = controlerLesAliasDesComposants(cat);
  assert.equal(constat.code, 'C20');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.remplacant, undefined);
});

test('le mode Tokens ne dit rien d’une variable distante, d’un alias admis, d’une couleur ni d’une propriété de texte', () => {
  const distant = catalogue([...reference(), token('Tag/Size/gap', 'p20', { distante: true })]);
  assert.deepEqual(controlerLesAliasDesComposants(distant), []);
  const deLibrary = catalogue([...reference(), token('Tag/Size/gap', 'p20')], { librariesActives: { collections: [{ cle: 'components', nom: 'components', library: 'Atlas', lue: true }], variables: [] } });
  assert.deepEqual(controlerLesAliasDesComposants(deLibrary), []);
  assert.deepEqual(controlerLesAliasDesComposants(catalogue([...reference(), token('Tag/Size/gap', 's20')])), []);
  assert.deepEqual(controlerLesAliasDesComposants(catalogue([...reference(), token('Tag/Size/gap', 'p20', { type: 'COLOR' })])), []);
  assert.deepEqual(controlerLesAliasDesComposants(catalogue([...reference(), token('Tag/Typography/font-size', 'p20')])), []);
});
