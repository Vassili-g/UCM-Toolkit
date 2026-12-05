/** C89 : un calque propre qui garde le nom par défaut de Figma, jugé sur des composants inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLeNommageDesCalques, type LayerLu, type ReleveDeComposant, type VariantLu, type WrapperLu } from '../src/controles/index';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const racine = (id = 'r') => layer(id, null, 'Root', 'FRAME', { autoLayout: true });
const variant = (id: string, layers: LayerLu[], extra: Partial<VariantLu> = {}): VariantLu =>
  ({ id, nom: `Size=${id}`, valeurs: { Size: id }, layers, modesEffectifs: {}, ...extra });
const releve = (variants: VariantLu[], wrappers: ReleveDeComposant['wrappers'] = []): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'x-button' }, proprietes: [], variants, wrappers,
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const c89 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C89');

test('C89 : une frame et un rectangle profonds donnent un seul constat qui les liste', () => {
  const v = variant('a', [racine(), layer('f', 'r', 'Frame 12', 'FRAME'), layer('g', 'f', 'Content', 'FRAME'), layer('x', 'g', 'Rectangle 3', 'RECTANGLE')]);
  const constats = c89(releve([v]));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].type, 'corriger');
  assert.equal(constats[0].famille, 'export');
  assert.deepEqual(constats[0].layers.sort(), ['f', 'x']);
  assert.deepEqual(constats[0].variants, ['a']);
  assert.equal(constats[0].faits.calque1, 'Frame 12 (FRAME)');
  assert.equal(constats[0].faits.calque2, 'Rectangle 3 (RECTANGLE)');
});

test('C89 : un calque masqué compte', () => {
  const v = variant('a', [racine(), layer('f', 'r', 'Frame 1', 'FRAME', { visible: false })]);
  assert.equal(c89(releve([v])).length, 1);
});

test('C89 : tracés d un dessin, vecteur seul d une icône, frame Text, instance et dépendance restent silencieux', () => {
  const dessin = variant('a', [
    racine(), layer('g', 'r', 'Chevron', 'GROUP'), layer('v1', 'g', 'Vector', 'VECTOR'), layer('v2', 'g', 'Vector 2', 'VECTOR'),
    layer('t', 'r', 'Text', 'FRAME'), layer('i', 'r', 'Frame 3', 'INSTANCE'),
  ], { dansInstances: [layer('d', 'i', 'Frame 9', 'FRAME'), layer('d2', 'd', 'Rectangle 9', 'RECTANGLE')] });
  assert.equal(c89(releve([dessin])).length, 0);
  const icone = variant('b', [racine(), layer('v', 'r', 'Vector', 'VECTOR')]);
  assert.equal(c89(releve([icone])).length, 0);
});

test('C89 : un calque sous une instance ne compte pas, l instance seule est jugée', () => {
  const v = variant('a', [racine(), layer('i', 'r', 'Icon', 'INSTANCE'), layer('s', 'i', 'Frame 5', 'FRAME')]);
  assert.equal(c89(releve([v])).length, 0);
});

test('C89 : le maître d une pièce posé deux fois donne un seul constat à son nom', () => {
  const piece: WrapperLu = { id: 'p', cle: 'cp', nom: 'Spinner', proprietes: [], variants: [{ id: 'pv', nom: 'pv', valeurs: {}, liaisons: [], layers: [racine('pr'), layer('q', 'pr', 'Group 2', 'GROUP'), layer('q2', 'q', 'Frame 4', 'FRAME')] }] };
  const constats = c89(releve([variant('a', [racine()])], [piece, piece]));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.proprietaire, 'Spinner');
});

test('C89 : le même nom par défaut dans trois variants donne une ligne avec ses trois variants', () => {
  const vs = ['a', 'b', 'c'].map((id) => variant(id, [racine(), layer(`f${id}`, 'r', 'Frame 1', 'FRAME')]));
  const constats = c89(releve(vs));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.calques, 1);
  assert.equal(constats[0].faits.variants1, 'Size=a, Size=b, Size=c');
  assert.deepEqual(constats[0].variants, ['a', 'b', 'c']);
});

test('C89 : un composant sans nom par défaut ne rend aucun constat', () => {
  const v = variant('a', [racine(), layer('f', 'r', 'Content', 'FRAME'), layer('t', 'f', 'Label', 'TEXT')]);
  assert.equal(c89(releve([v])).length, 0);
});

test('C89 : le contenu par défaut d un SLOT de l hôte compte, le contenu posé dans le SLOT d une pièce sort avec l instance', () => {
  const v = variant('a', [
    racine(), layer('s', 'r', 'Actions', 'SLOT'), layer('sf', 's', 'Frame 7', 'FRAME'),
    layer('pi', 'r', '.Panel', 'INSTANCE'), layer('ps', 'pi', 'Body', 'SLOT'), layer('pc', 'ps', 'Frame 8', 'FRAME'),
  ]);
  const constats = c89(releve([v]));
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].layers, ['sf']);
});

const texte = (id: string, nom: string, over: Partial<LayerLu> = {}, autoRename: boolean | 'non lu' = true): LayerLu =>
  layer(id, 'r', nom, 'TEXT', { texte: { style: null, plages: [], ...(autoRename === 'non lu' ? {} : { autoRename }) }, ...over });
const c90 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C90');
const c91 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C91');

test('C90 : un texte à autoRename vrai piloté par une propriété donne un constat verifier avec sa référence', () => {
  const v = variant('a', [racine(), texte('t', 'Label', { references: { characters: 'Label#1:2' } })]);
  const constats = c90(releve([v]));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].type, 'verifier');
  assert.equal(constats[0].famille, 'export');
  assert.equal(constats[0].faits.texte1, 'Label (Label#1:2)');
  assert.equal(constats[0].faits.variants1, 'Size=a');
  assert.deepEqual(constats[0].layers, ['t']);
});

test('C90 : sans références.characters, ou sans autoRename relevé, ou à autoRename faux, le texte reste silencieux', () => {
  assert.equal(c90(releve([variant('a', [racine(), texte('t', 'Label')])])).length, 0);
  assert.equal(c90(releve([variant('a', [racine(), texte('t', 'Label', { references: { characters: 'Label#1:2' } }, 'non lu')])])).length, 0);
  assert.equal(c90(releve([variant('a', [racine(), texte('t', 'Label', { references: { characters: 'Label#1:2' } }, false)])])).length, 0);
});

test('C91 : une propriété qui pilote Title et Titre dans deux variants donne un constat avec les noms', () => {
  const vs = [variant('a', [racine(), texte('t1', 'Title', { references: { characters: 'Title#3:4' } })]), variant('b', [racine(), texte('t2', 'Titre', { references: { characters: 'Title#3:4' } })])];
  const constats = c91(releve(vs));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].type, 'verifier');
  assert.equal(constats[0].faits.reference1, 'Title#3:4');
  assert.equal(constats[0].faits.noms1, 'Title (Size=a) ; Titre (Size=b)');
  assert.deepEqual(constats[0].variants, ['a', 'b']);
  assert.deepEqual(constats[0].layers.sort(), ['t1', 't2']);
});

test('C91 : deux textes intervertis, chacun gardant son nom et sa propre propriété, restent silencieux', () => {
  const vs = [
    variant('a', [racine(), texte('t1', 'Title', { references: { characters: 'Title#3:4' } }), texte('s1', 'Subtitle', { references: { characters: 'Sub#5:6' } })]),
    variant('b', [racine(), texte('s2', 'Subtitle', { references: { characters: 'Sub#5:6' } }), texte('t2', 'Title', { references: { characters: 'Title#3:4' } })]),
  ];
  assert.equal(c91(releve(vs)).length, 0);
});

test('C91 : une instance d icône dont le composant change selon le variant reste silencieuse', () => {
  const inst = (id: string, nom: string) => layer(id, 'r', nom, 'INSTANCE', { references: { mainComponent: 'Icon#7:8' } });
  assert.equal(c91(releve([variant('a', [racine(), inst('i1', 'Star')]), variant('b', [racine(), inst('i2', 'Heart')])])).length, 0);
});

test('C91 : les variants d une pièce ne se comparent jamais à ceux de l hôte', () => {
  const hote = variant('a', [racine(), texte('t1', 'Title', { references: { characters: 'Title#3:4' } })]);
  const piece: WrapperLu = { id: 'p', cle: 'cp', nom: 'Header', proprietes: [], variants: [{ id: 'pv', nom: 'pv', valeurs: {}, liaisons: [], layers: [racine('pr'), layer('q', 'pr', 'Titre', 'TEXT', { references: { characters: 'Title#3:4' } })] }] };
  assert.equal(c91(releve([hote], [piece])).length, 0);
});

test('C91 : une propriété qui pilote deux calques par variant reste silencieuse', () => {
  const ref = { references: { visible: 'Show#9:9' } };
  const vs = [
    variant('a', [racine(), layer('x1', 'r', 'Title', 'FRAME', ref), layer('y1', 'r', 'Subtitle', 'FRAME', ref)]),
    variant('b', [racine(), layer('x2', 'r', 'Heading', 'FRAME', ref), layer('y2', 'r', 'Caption', 'FRAME', ref)]),
  ];
  assert.equal(c91(releve(vs)).length, 0);
});

test('C91 : une propriété visible qui pilote Leading puis Start donne un constat', () => {
  const vs = [
    variant('a', [racine(), layer('x1', 'r', 'Leading', 'FRAME', { references: { visible: 'Show#9:9' } })]),
    variant('b', [racine(), layer('x2', 'r', 'Start', 'FRAME', { references: { visible: 'Show#9:9' } })]),
  ];
  const constats = c91(releve(vs));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.noms1, 'Leading (Size=a) ; Start (Size=b)');
});

test('D22 : une pièce interne analysée seule ne rend aucun C89, C90 ni C91', () => {
  const calques = [racine(), layer('f', 'r', 'Frame 12', 'FRAME'), layer('t', 'r', 'Title', 'TEXT', { references: { characters: 'Title#3:4' }, texte: { style: null, plages: [], autoRename: true } })];
  const variants = [variant('a', calques), variant('b', [racine(), layer('t2', 'r', 'Titre', 'TEXT', { references: { characters: 'Title#3:4' } })])];
  const hote = { ...releve(variants), jeu: { cle: 'k', id: '1', nom: 'x-button' } };
  assert.ok(controlerLeNommageDesCalques(hote).some((c) => c.code === 'C89'));
  for (const nom of ['.Ring', '_Ring']) {
    const piece = { ...hote, jeu: { ...hote.jeu, nom } };
    assert.deepEqual(controlerLeNommageDesCalques(piece).filter((c) => ['C89', 'C90', 'C91'].includes(c.code)), [], nom);
  }
});
