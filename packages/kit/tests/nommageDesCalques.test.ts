/** C89 : un calque propre qui garde le nom par défaut de Figma, jugé sur des composants inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { citeParUneRegleDIcone } from '../src/referentiel/layers';
import { controlerLeNommageDesCalques, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariantLu, type WrapperLu } from '../src/controles/index';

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
  assert.equal(constats[0].faits.calque1, 'Frame 12');
  assert.equal(constats[0].faits.type1, 'FRAME');
  assert.equal(constats[0].faits.calque2, 'Rectangle 3');
  assert.equal(constats[0].faits.type2, 'RECTANGLE');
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

test('C89 : un tracé sous un cadre masqué ne fait pas du variant un dessin ; le tracé masqué de la racine garde son constat', () => {
  const [constat, ...autres] = c89(releve([variant('a', [
    layer('r', null, 'Root', 'COMPONENT', { autoLayout: false }),
    layer('c', 'r', 'Contenu', 'FRAME', { visible: false, autoLayout: true }),
    layer('v2', 'r', 'Vector 2', 'VECTOR', { visible: false }),
    layer('g', 'c', 'Glyphe', 'VECTOR'),
  ])]));
  assert.equal(autres.length, 0);
  assert.deepEqual(constat?.layers, ['v2']);
});

const texte = (id: string, nom: string, over: Partial<LayerLu> = {}, autoRename: boolean | 'non lu' = true): LayerLu =>
  layer(id, 'r', nom, 'TEXT', { texte: { style: null, plages: [], ...(autoRename === 'non lu' ? {} : { autoRename }) }, ...over });
const c90 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C90');
const c91 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C91');
const c91Avec = (r: ReleveDeComposant, options: Parameters<typeof controlerLeNommageDesCalques>[1]) => controlerLeNommageDesCalques(r, options).filter((c) => c.code === 'C91');

test('C90 : un texte à autoRename vrai piloté par une propriété donne un constat verifier avec sa référence', () => {
  const v = variant('a', [racine(), texte('t', 'Label', { references: { characters: 'Label#1:2' } })]);
  const constats = c90(releve([v]));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].type, 'verifier');
  assert.equal(constats[0].famille, 'export');
  assert.equal(constats[0].faits.texte1, 'Label');
  assert.equal(constats[0].faits.reference1, 'Label#1:2');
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
  assert.equal(constats[0].faits.noms1, 2);
  assert.deepEqual([constats[0].faits['nom1-1'], constats[0].faits['variants1-1'], constats[0].faits['nom1-2'], constats[0].faits['variants1-2']], ['Title', 'Size=a', 'Titre', 'Size=b']);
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
  assert.deepEqual([constats[0].faits['nom1-1'], constats[0].faits['nom1-2']], ['Leading', 'Start']);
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

// Régressions de la passe de vérification du paquet A (tour 1) ; noms inventés.

test('A-1 : C89 et C90 ne proposent pas le même nom exact à deux frères d un variant', () => {
  const NOM = 'x-button/color/badge/info/background';
  const catalogue: CatalogueDeReference = {
    version: 1, library: null, collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'light', nom: 'Light' }], etat: 'lue' }],
    variables: [{ cle: 'k0', nom: NOM, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const }],
  };
  const lien = { champ: 'fills', indice: 0, porteur: 'x', variable: { id: 'k0', cle: 'k0', nom: NOM, collection: 'components', distante: false } };
  const v = variant('a', [
    racine(), layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien] }),
    texte('t', 'Nouveau', { references: { characters: 'Badge#1:0' } }),
  ]);
  const constats = controlerLeNommageDesCalques(releve([v]), { catalogue }).filter((c) => c.code === 'C89' || c.code === 'C90');
  assert.deepEqual(constats.map((c) => c.code), ['C89', 'C90']);
  assert.deepEqual(constats.flatMap((c) => c.corrections ?? []), [], 'le nom que deux frères recevraient ne devient une correction dans aucun constat');
  assert.deepEqual(constats.map((c) => c.question?.saisie?.cibles.map(({ layers }) => layers)), [[['f']], [['t']]]);
});

test('A-1 : un nom reçu par un seul des deux constats reste une correction exacte', () => {
  const v = variant('a', [racine(), layer('f', 'r', 'Frame 12', 'FRAME', { references: { visible: 'Show#1:1' } }), texte('t', 'Nouveau', { references: { characters: 'Badge#1:0' } })]);
  const constats = controlerLeNommageDesCalques(releve([v]));
  assert.deepEqual(constats.find((c) => c.code === 'C90')?.corrections?.map(({ apres }) => apres.nom), ['Badge']);
});

test('A-2 : règles inconnues, aucun calque qu une règle peut viser ne reçoit de proposition ni de saisie, et le constat le dit', () => {
  const v = variant('a', [racine(), layer('f', 'r', 'Frame 7', 'FRAME'), layer('t', 'r', '', 'TEXT')]);
  const [inconnues] = controlerLeNommageDesCalques(releve([v]), { nomsDesIcones: 'inconnus' }).filter((c) => c.code === 'C89');
  assert.deepEqual(inconnues.question?.saisie?.cibles.map(({ layers }) => layers), [['t']], 'le texte, que aucune règle ne cite, reçoit la saisie');
  assert.equal(inconnues.corrections, undefined);
  assert.equal(inconnues.faits.reglesIconesNonLues, 'Frame 7');
  assert.equal(inconnues.faits.reglesIcones, undefined);
  const [aucune] = controlerLeNommageDesCalques(releve([v]), { nomsDesIcones: [] }).filter((c) => c.code === 'C89');
  assert.deepEqual(aucune.question?.saisie?.cibles.map(({ layers }) => layers), [['f'], ['t']], 'aucune règle : la frame et le texte reçoivent la saisie');
  assert.equal(aucune.faits.reglesIconesNonLues, undefined);
});

test('A-3 : une cible de C91 qu une règle @icons cite ne reçoit pas de saisie, et le constat le dit', () => {
  const ref = { references: { visible: 'Afficher#3:0' } };
  const vs = [variant('a', [racine(), layer('ga', 'r', 'Glyphe gauche', 'FRAME', ref)]), variant('b', [racine(), layer('gb', 'r', 'Glyphe droite', 'FRAME', ref)])];
  const [cite] = c91Avec(releve(vs), { nomsDesIcones: ['Glyphe gauche'] });
  assert.equal(cite.question, undefined);
  assert.equal(cite.faits.reglesIcones, 'Glyphe gauche');
  const [libre] = c91Avec(releve(vs), { nomsDesIcones: ['Autre'] });
  assert.deepEqual(libre.question?.saisie?.cibles.map(({ layers }) => layers), [['ga', 'gb']]);
  assert.equal(libre.faits.reglesIcones, undefined);
  const [inconnues] = c91Avec(releve(vs), { nomsDesIcones: 'inconnus' });
  assert.equal(inconnues.question, undefined);
  assert.equal(inconnues.faits.reglesIconesNonLues, 'Glyphe gauche, Glyphe droite');
});

test('A-3 : citeParUneRegleDIcone exclut le texte et les composants, et suit le nom exact', () => {
  const noms = new Set(['Frame 7']);
  assert.equal(citeParUneRegleDIcone({ nom: 'Frame 7', type: 'FRAME' }, noms), true);
  assert.equal(citeParUneRegleDIcone({ nom: 'frame 7', type: 'FRAME' }, noms), false);
  for (const type of ['TEXT', 'COMPONENT', 'COMPONENT_SET']) assert.equal(citeParUneRegleDIcone({ nom: 'Frame 7', type }, noms), false, type);
  assert.equal(citeParUneRegleDIcone({ nom: 'Autre', type: 'FRAME' }, 'inconnus'), true);
  assert.equal(citeParUneRegleDIcone({ nom: 'Autre', type: 'TEXT' }, 'inconnus'), false);
});

test('A-5 : un rectangle masqué sous la racine d un composant d icône est jugé, ses tracés non', () => {
  const v = variant('a', [
    layer('r', null, 'Etoile', 'COMPONENT', { autoLayout: false }), layer('v', 'r', 'Vector', 'VECTOR'),
    layer('rect', 'r', 'Rectangle 4', 'RECTANGLE', { visible: false }), layer('v2', 'r', 'Vector 2', 'VECTOR'),
  ]);
  const constats = c89(releve([v]));
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].layers, ['rect']);
});

test('A-8 : deux pièces distinctes de même nom rendent deux C89 d identifiants différents', () => {
  const piece = (id: string, nomDuCadre: string): WrapperLu => ({ id, cle: `cle-${id}`, nom: '.Puce', proprietes: [], variants: [{ id: `${id}-v`, nom: 'Default', valeurs: {}, liaisons: [], layers: [racine(`${id}-r`), layer(`${id}-cadre`, `${id}-r`, nomDuCadre, 'FRAME')] }] });
  const constats = c89(releve([variant('a', [racine()])], [piece('p1', 'Frame 3'), piece('p2', 'Frame 8')]));
  assert.equal(constats.length, 2);
  assert.equal(new Set(constats.map((c) => c.id)).size, 2);
  assert.deepEqual(constats.map((c) => c.question?.id), constats.map((c) => c.id), 'la clé de la question suit l identifiant du constat');
});

test('A-8 : l identifiant des constats de l hôte reste C89:<nom du composant>', () => {
  assert.equal(c89(releve([variant('a', [racine(), layer('f', 'r', 'Frame 12', 'FRAME')])]))[0].id, 'C89:x-button');
});

test('A-9 : un nom ou une propriété qui finit par une parenthèse se lit tel quel dans les faits', () => {
  const v = variant('a', [racine(), texte('t', 'Libellé (court)', { references: { characters: 'Libellé (court)#4:0' } })]);
  const [constat] = c90(releve([v]));
  assert.equal(constat.faits.texte1, 'Libellé (court)');
  assert.equal(constat.faits.reference1, 'Libellé (court)#4:0');
});
