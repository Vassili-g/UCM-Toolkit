/**
 * C95 : un style local dont un champ est en dur rend un constat avec les variables de même valeur, leur collection et leurs modes. Les
 * noms de styles, de collections et de variables sont inventés pour ces cas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAMPS_DES_STYLES, champsEnDurDuStyle } from '../src/referentiel/architecture.js';
import { controlerLesStyles, styleADesChampsEnDur, type CatalogueDeReference, type StyleDeTexteLu, type StyleDOmbreLu, type VariableDuCatalogue } from '../src/controles/index.js';

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const variable = (cle: string, nom: string, valeurs: Valeurs, over: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue =>
  ({ cle, nom, collection: 'mesures', type: 'FLOAT', etat: 'presente', valeurs, ...over });
const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [
    { cle: 'mesures', nom: 'Mesures', role: null, modes: [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }], etat: 'lue' },
    { cle: 'teintes', nom: 'Teintes', role: null, modes: [{ id: 'cl', nom: 'Clair' }], etat: 'lue' },
  ],
  variables,
});

const titre = (over: Partial<StyleDeTexteLu> = {}): StyleDeTexteLu => ({
  sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 },
  liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'], ...over,
});
const ombre = (over: Partial<StyleDOmbreLu['effets'][number]> = {}): StyleDOmbreLu => ({
  sorte: 'ombre', id: 'S:2', nom: 'Mobile/Ombre/Douce',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 0.14, g: 0.21, b: 0.29, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'], ...over }],
});

test('un style de texte à taille en dur rend son constat avec les variables de même valeur, toutes données', () => {
  const cat = catalogue([
    variable('a', 'texte/a', { bu: { valeur: 27 }, mo: { valeur: 20 } }),
    variable('b', 'texte/b', { bu: { valeur: 27 }, mo: { valeur: 27 } }),
    variable('c', 'texte/c', { bu: { valeur: 27 }, mo: { valeur: 3 } }),
    variable('d', 'texte/d', { bu: { valeur: 27 }, mo: { valeur: 3 } }),
    variable('e', 'texte/e', { bu: { valeur: 28 }, mo: { valeur: 3 } }),
  ]);
  const [constat, ...autres] = controlerLesStyles({ styles: [titre()], catalogue: cat, architecture: 'libre' });
  assert.equal(autres.length, 0);
  assert.equal(constat.code, 'C95');
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.champsDeStyle?.map(({ cle }) => cle), ['taille']);
  assert.deepEqual(constat.champsDeStyle?.[0].candidats.map(({ cle }) => cle), ['a', 'b', 'c', 'd']);
});

test('un champ sans variable de même valeur garde une liste vide', () => {
  const cat = catalogue([variable('a', 'texte/a', { bu: { valeur: 12 }, mo: { valeur: 12 } })]);
  const [constat] = controlerLesStyles({ styles: [titre()], catalogue: cat, architecture: 'ucm' });
  assert.deepEqual(constat.champsDeStyle?.[0].candidats, []);
});

test('un espacement des lettres en pourcentage garde son pourcentage et cherche sur sa mesure en pixels', () => {
  const style = titre({ taille: 20, espacement: { unite: 'PERCENT', valeur: 5 }, liees: ['fontFamily', 'fontStyle', 'lineHeight', 'fontSize'] });
  const cat = catalogue([variable('un', 'lettres/un', { bu: { valeur: 1 }, mo: { valeur: 1 } }), variable('cinq', 'lettres/cinq', { bu: { valeur: 5 }, mo: { valeur: 5 } })]);
  const [constat] = controlerLesStyles({ styles: [style], catalogue: cat, architecture: 'ucm' });
  const champ = constat.champsDeStyle?.[0];
  assert.equal(champ?.cle, 'espacement');
  assert.deepEqual(champ?.valeur, { nombre: 5, unite: '%' });
  assert.equal(champ?.mesure, 1);
  assert.deepEqual(champ?.candidats.map(({ cle, valeur }) => [cle, valeur]), [['un', { nombre: 1, unite: 'px' }]]);
});

test('une ombre dont seule la couleur est en dur rend ce seul champ, couleur résolue par alias', () => {
  const cat = catalogue([
    { cle: 'encre', nom: 'ombre/douce', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: { cl: { valeur: { r: 0.14, g: 0.21, b: 0.29, a: 1 } } } },
    { cle: 'alias', nom: 'ombre/alias', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: { cl: { alias: 'encre' } } },
    { cle: 'autre', nom: 'ombre/autre', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: { cl: { valeur: { r: 1, g: 0, b: 0, a: 1 } } } },
  ]);
  const [constat] = controlerLesStyles({ styles: [ombre()], catalogue: cat, architecture: 'ucm' });
  assert.deepEqual(constat.champsDeStyle?.map(({ cle }) => cle), ['couleur']);
  assert.deepEqual(constat.champsDeStyle?.[0].candidats.map(({ cle }) => cle), ['encre', 'alias']);
  assert.deepEqual(constat.champsDeStyle?.[0].valeur, { couleur: '#24364A' });
});

test('chaque candidat porte sa collection et les modes où la valeur est égale, jamais ceux du dossier du style', () => {
  const cat = catalogue([variable('a', 'texte/a', { bu: { valeur: 27 }, mo: { valeur: 20 } }), variable('b', 'texte/b', { bu: { valeur: 27 }, mo: { valeur: 27 } })]);
  const [constat] = controlerLesStyles({ styles: [titre({ nom: 'Mobile/Titre/Grand' })], catalogue: cat, architecture: 'libre' });
  const [a, b] = constat.champsDeStyle![0].candidats;
  assert.equal(a.collection, 'Mesures');
  assert.deepEqual(a.modes, [{ id: 'bu', nom: 'Bureau' }]);
  assert.deepEqual(b.modes, [{ id: 'bu', nom: 'Bureau' }, { id: 'mo', nom: 'Mobile' }]);
});

test('le constat dit l’architecture du fichier : la carte en tire le refus de publication', () => {
  const cat = catalogue([]);
  assert.equal(controlerLesStyles({ styles: [titre()], catalogue: cat, architecture: 'ucm' })[0].faits.architecture, 'ucm');
  assert.equal(controlerLesStyles({ styles: [titre()], catalogue: cat, architecture: 'libre' })[0].faits.architecture, 'libre');
});

test('un style entièrement lié ne rend aucun constat', () => {
  const lie = titre({ liees: ['fontFamily', 'fontStyle', 'fontSize', 'lineHeight', 'letterSpacing'] });
  assert.equal(styleADesChampsEnDur(lie), false);
  assert.deepEqual(controlerLesStyles({ styles: [lie, { ...ombre(), effets: [] }], catalogue: catalogue([]), architecture: 'ucm' }), []);
});

test('un interligne Auto, un flou de calque et des paragraphes nuls ne sont pas des champs en dur', () => {
  const texte = titre({ interligne: { unite: 'AUTO' }, espacementDesParagraphes: 0, retraitDesParagraphes: 0, liees: ['fontFamily', 'fontStyle', 'fontSize', 'letterSpacing'] });
  const flou: StyleDOmbreLu = { sorte: 'ombre', id: 'S:3', nom: 'Flou', effets: [{ type: 'LAYER_BLUR', flou: 4, liees: [] }] };
  assert.deepEqual(controlerLesStyles({ styles: [texte, flou], catalogue: null, architecture: 'ucm' }), []);
});

test('sans catalogue, chaque champ en dur reste sans candidat', () => {
  const [constat] = controlerLesStyles({ styles: [titre()], catalogue: null, architecture: 'libre' });
  assert.deepEqual(constat.champsDeStyle?.[0].candidats, []);
});

test('champsEnDurDuStyle : la valeur zéro ou l’interligne Auto d’un champ de texte n’est jamais en dur, sa valeur non nulle l’est', () => {
  for (const { champ, regle } of CHAMPS_DES_STYLES.texte) {
    if (regle === 'texte') continue;
    const zero = regle === 'mesure' ? { unit: 'PERCENT', value: 0 } : 0;
    const nonNul = regle === 'mesure' ? { unit: 'PERCENT', value: 2 } : 8;
    assert.deepEqual(champsEnDurDuStyle('texte', { [champ]: zero }, []), [], `${champ} à zéro`);
    assert.deepEqual(champsEnDurDuStyle('texte', { [champ]: nonNul }, []).map(definition => definition.champ), [champ], `${champ} non nul`);
  }
  assert.deepEqual(champsEnDurDuStyle('texte', { lineHeight: { unit: 'AUTO' } }, []), []);
});

const cles = (constat: { champsDeStyle?: readonly { candidats: readonly { cle: string }[] }[] } | undefined, rang = 0): string[] | undefined =>
  constat?.champsDeStyle?.[rang].candidats.map(({ cle }) => cle);

test('les candidats se classent par scope : le scope du champ, puis tous les scopes, puis les autres, sans en retirer', () => {
  const valeurs = { bu: { valeur: 32 }, mo: { valeur: 32 } };
  const cat = catalogue([
    variable('ecart', 'rouge/un', valeurs, { scopes: ['GAP'] }),
    variable('sans', 'rouge/deux', valeurs, { scopes: [] }),
    variable('tout', 'rouge/trois', valeurs, { scopes: ['ALL_SCOPES'] }),
    variable('inconnu', 'rouge/quatre', valeurs),
    variable('taille', 'rouge/cinq', valeurs, { scopes: ['FONT_SIZE', 'GAP'] }),
  ]);
  const [constat] = controlerLesStyles({ styles: [titre({ taille: 32 })], catalogue: cat, architecture: 'libre' });
  assert.deepEqual(cles(constat), ['taille', 'tout', 'inconnu', 'ecart', 'sans']);
});

test('un interligne en pixels place d\'abord la variable au scope LINE_HEIGHT', () => {
  const valeurs = { bu: { valeur: 39 }, mo: { valeur: 39 } };
  const cat = catalogue([
    variable('a', 'bleu/a', valeurs, { scopes: ['FONT_SIZE'] }),
    variable('b', 'bleu/b', valeurs, { scopes: ['LINE_HEIGHT'] }),
  ]);
  const [constat] = controlerLesStyles({ styles: [titre({ taille: 27, liees: ['fontFamily', 'fontStyle', 'fontSize', 'letterSpacing'] })], catalogue: cat, architecture: 'libre' });
  const rang = constat.champsDeStyle!.findIndex(({ cle }) => cle === 'interligne');
  assert.deepEqual(cles(constat, rang), ['b', 'a']);
});

test('un champ d\'effet se classe par EFFECT_FLOAT, la couleur d\'une ombre par EFFECT_COLOR', () => {
  const flou = { bu: { valeur: 8 }, mo: { valeur: 8 } };
  const encre = { cl: { valeur: { r: 0.14, g: 0.21, b: 0.29, a: 1 } } };
  const cat = catalogue([
    variable('f1', 'gris/f1', flou, { scopes: ['GAP'] }),
    variable('f2', 'gris/f2', flou, { scopes: ['EFFECT_FLOAT'] }),
    { cle: 'c1', nom: 'gris/c1', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: encre, scopes: ['TEXT_FILL'] },
    { cle: 'c2', nom: 'gris/c2', collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs: encre, scopes: ['EFFECT_COLOR'] },
  ]);
  const [constat] = controlerLesStyles({ styles: [ombre({ liees: [] })], catalogue: cat, architecture: 'libre' });
  const par = Object.fromEntries(constat.champsDeStyle!.map(({ cle, candidats }) => [cle, candidats.map(({ cle: id }) => id)]));
  assert.deepEqual(par.flou, ['f2', 'f1']);
  assert.deepEqual(par.couleur, ['c2', 'c1']);
});

// P58 4.5 : en structure libre, un champ sans aucune variable de même valeur n'est pas une erreur à corriger.
const encre = { cl: { valeur: { r: 0.14, g: 0.21, b: 0.29, a: 1 } } };
const couleurDe = (cle: string, valeurs: Valeurs): VariableDuCatalogue => ({ cle, nom: `ombre/${cle}`, collection: 'teintes', type: 'COLOR', etat: 'presente', valeurs });
const typeDuC95 = (styles: Parameters<typeof controlerLesStyles>[0]['styles'], variables: VariableDuCatalogue[], architecture: 'ucm' | 'libre', cat = catalogue(variables)): string | undefined =>
  controlerLesStyles({ styles, catalogue: cat, architecture }).find(({ code }) => code === 'C95')?.type;
const flou8 = variable('f', 'ombre/flou', { bu: { valeur: 8 }, mo: { valeur: 8 } });

test('en structure libre, une couleur d\'ombre sans variable de même valeur rend un C95 à vérifier', () => {
  assert.equal(typeDuC95([ombre({ liees: ['offsetX', 'offsetY', 'radius', 'spread'] })], [flou8], 'libre'), 'verifier');
});

test('en structure libre, une ombre dont chaque champ a une variable de même valeur reste à corriger', () => {
  const liees = ['offsetX', 'offsetY', 'spread'];
  assert.equal(typeDuC95([ombre({ liees })], [flou8, couleurDe('c', encre)], 'libre'), 'corriger');
});

test('en structure libre, un espacement des lettres à -2 % sans variable d\'espacement rend un C95 à vérifier', () => {
  const style = titre({ taille: 20, espacement: { unite: 'PERCENT', valeur: -2 }, liees: ['fontFamily', 'fontStyle', 'lineHeight', 'fontSize'] });
  assert.equal(typeDuC95([style], [variable('un', 'e/un', { bu: { valeur: 1 }, mo: { valeur: 1 } })], 'libre'), 'verifier');
});

test('en structure UCM, un champ sans variable de même valeur reste à corriger', () => {
  assert.equal(typeDuC95([ombre({ liees: ['offsetX', 'offsetY', 'radius', 'spread'] })], [flou8], 'ucm'), 'corriger');
});

test('en structure libre, une lecture refusée du catalogue ne prouve pas qu\'une variable manque : le C95 reste à corriger', () => {
  assert.equal(typeDuC95([ombre()], [], 'libre', null as unknown as CatalogueDeReference), 'corriger');
});
