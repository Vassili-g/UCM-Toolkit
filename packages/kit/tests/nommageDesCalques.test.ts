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
