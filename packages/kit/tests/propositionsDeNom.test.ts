/** Les propositions de nom de C89, C90 et C91 : le candidat exact d'une règle écrite, sinon une saisie libre, jamais une case cochée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLeNommageDesCalques, validerUnNomDeCalque,
  type CatalogueDeReference, type Constat, type LayerLu, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const racine = () => layer('r', null, 'Root', 'FRAME', { autoLayout: true });
const variant = (id: string, layers: LayerLu[]): VariantLu => ({ id, nom: `Size=${id}`, valeurs: { Size: id }, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Badge' }, proprietes: [], variants, wrappers: [],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const texte = (id: string, nom: string, characters: string, parent = 'r'): LayerLu =>
  layer(id, parent, nom, 'TEXT', { texte: { style: null, plages: [], autoRename: true }, references: { characters } });

const NOMS = ['badge/color/badge/info/background', 'badge/color/badge/info/foreground', 'badge/color/container/info/background', 'badge/color/info/background'];
const catalogue: CatalogueDeReference = {
  version: 1, library: null, collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'light', nom: 'Light' }], etat: 'lue' }],
  variables: NOMS.map((nom, i) => ({ cle: `k${i}`, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
};
const lien = (rang: number, champ = 'fills') => ({
  champ, indice: 0, porteur: 'x', variable: { id: `k${rang}`, cle: `k${rang}`, nom: NOMS[rang], collection: 'components', distante: false },
});
const c89 = (r: ReleveDeComposant, options = {}): Constat => {
  const trouves = controlerLeNommageDesCalques(r, options).filter((c) => c.code === 'C89');
  assert.equal(trouves.length, 1);
  return trouves[0];
};
const c90 = (r: ReleveDeComposant): Constat => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C90')[0];
const c91 = (r: ReleveDeComposant): Constat => controlerLeNommageDesCalques(r).filter((c) => c.code === 'C91')[0];

test('C89 : un calque lié à deux tokens d élément badge reçoit badge, sur son seul identifiant', () => {
  const f = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0), lien(1, 'strokes')] });
  const constat = c89(releve([variant('a', [racine(), f])]), { catalogue });
  assert.equal(constat.question, undefined);
  assert.equal(constat.corrections?.length, 1);
  const [correction] = constat.corrections!;
  assert.equal(correction.sorte, 'nom-de-calque');
  assert.deepEqual(correction.cible, { layer: 'f', layers: ['f'] });
  assert.equal(correction.avant, 'Frame 12');
  assert.equal(correction.apres.nom, 'badge');
});

test('C89 : un calque lié à badge et à container reçoit une question sans candidat, un calque sans token aussi', () => {
  const f = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0), lien(2, 'strokes')] });
  const g = layer('g', 'r', 'Rectangle 3', 'RECTANGLE');
  const constat = c89(releve([variant('a', [racine(), f, g])]), { catalogue });
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.candidats, []);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.layers), [['f'], ['g']]);
  assert.equal(constat.question?.saisie?.cibles[0].propose, undefined);
});

test('C89 : un token sans élément parmi les liens retire le candidat, et sans catalogue aucun segment ne se lit', () => {
  const f = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0), lien(3, 'strokes')] });
  const sansElement = c89(releve([variant('a', [racine(), f])]), { catalogue });
  assert.deepEqual(sansElement.corrections ?? [], []);
  assert.equal(sansElement.question?.saisie?.cibles.length, 1);
  const bon = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0)] });
  const agnostique = c89(releve([variant('a', [racine(), bon])]));
  assert.deepEqual(agnostique.corrections ?? [], []);
  assert.equal(agnostique.question?.saisie?.cibles.length, 1);
});

test('C89 : la proposition se calcule par cible, et ne s étend qu aux calques que la même propriété pilote avec le même candidat', () => {
  const lie = (id: string, ref: string | undefined, rang: number) => layer(id, 'r', 'Frame 1', 'FRAME', { liaisons: [lien(rang)], ...(ref ? { references: { visible: ref } } : {}) });
  const memePropriete = releve([variant('a', [racine(), lie('fa', 'Show#1:2', 0)]), variant('b', [racine(), lie('fb', 'Show#1:2', 0)])]);
  assert.deepEqual(c89(memePropriete, { catalogue }).corrections?.map((c) => c.cible.layers), [['fa', 'fb']]);
  const sansPropriete = releve([variant('a', [racine(), lie('fa', undefined, 0)]), variant('b', [racine(), lie('fb', undefined, 0)])]);
  assert.deepEqual(c89(sansPropriete, { catalogue }).corrections?.map((c) => c.cible.layers), [['fa'], ['fb']]);
  const autreCandidat = releve([variant('a', [racine(), lie('fa', 'Show#1:2', 0)]), variant('b', [racine(), lie('fb', 'Show#1:2', 2)])]);
  const constat = c89(autreCandidat, { catalogue });
  assert.deepEqual(constat.corrections?.map((c) => c.cible.layers), [['fa'], ['fb']]);
  assert.deepEqual(constat.corrections?.map((c) => c.apres.nom), ['badge', 'container']);
  assert.equal(constat.question, undefined);
  const ids = constat.corrections!.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('C89 : deux frères qui recevraient le même nom reçoivent une question qui propose ce nom', () => {
  const a = layer('fa', 'r', 'Frame 1', 'FRAME', { liaisons: [lien(0)] });
  const b = layer('fb', 'r', 'Frame 2', 'FRAME', { liaisons: [lien(1, 'strokes')] });
  const constat = c89(releve([variant('a', [racine(), a, b])]), { catalogue });
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.propose), ['badge', 'badge']);
});

test('C90 : Label#234:0 donne Label, relu sur la même référence', () => {
  const constat = c90(releve([variant('a', [racine(), texte('t', 'Text', 'Label#234:0')])]));
  assert.equal(constat.question, undefined);
  const [correction] = constat.corrections!;
  assert.equal(correction.sorte, 'nom-de-calque');
  assert.deepEqual(correction.cible, { layer: 't', layers: ['t'] });
  assert.equal(correction.apres.nom, 'Label');
  assert.equal(correction.aRelire.reference, 'Label#234:0');
});

test('C90 : le même texte dans deux variants part dans une seule correction aux deux identifiants', () => {
  const constat = c90(releve([variant('a', [racine(), texte('t1', 'Text', 'Label#234:0')]), variant('b', [racine(), texte('t2', 'Text', 'Label#234:0')])]));
  assert.deepEqual(constat.corrections?.map((c) => c.cible.layers), [['t1', 't2']]);
});

test('C90 : une propriété qui pilote deux textes donne une question qui montre les cibles, sans correction', () => {
  const v = variant('a', [racine(), texte('t1', 'Title', 'Label#1:1'), texte('t2', 'Subtitle', 'Label#1:1')]);
  const constat = c90(releve([v]));
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.layers), [['t1'], ['t2']]);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.propose), ['Label', 'Label']);
});

test('C90 : un frère déjà nommé Label donne une question, sans correction', () => {
  const v = variant('a', [racine(), texte('t', 'Text', 'Label#1:1'), layer('f', 'r', 'Label', 'FRAME')]);
  const constat = c90(releve([v]));
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.layers), [['t']]);
  assert.equal(constat.question?.saisie?.cibles[0].propose, 'Label');
});

test('un calque qu une règle @icons cite ne reçoit aucune proposition, et le constat le dit', () => {
  const f = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0)] });
  const g = layer('g', 'r', 'Rectangle 3', 'RECTANGLE');
  const constat = c89(releve([variant('a', [racine(), f, g])]), { catalogue, nomsDesIcones: ['Frame 12'] });
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.saisie?.cibles.map((c) => c.layers), [['g']]);
  assert.equal(constat.faits.reglesIcones, 'Frame 12');
  assert.deepEqual(constat.layers.sort(), ['f', 'g']);
  assert.equal(c89(releve([variant('a', [racine(), g])]), { nomsDesIcones: ['Frame 12'] }).faits.reglesIcones, undefined);
});

test('C91 ne reçoit jamais de candidat, et sa question liste les noms présents qui ne sont pas des noms par défaut', () => {
  const vs = [
    variant('a', [racine(), layer('x1', 'r', 'Title', 'FRAME', { references: { visible: 'Show#1:1' } })]),
    variant('b', [racine(), layer('x2', 'r', 'Titre', 'FRAME', { references: { visible: 'Show#1:1' } })]),
    variant('c', [racine(), layer('x3', 'r', 'Frame 4', 'FRAME', { references: { visible: 'Show#1:1' } })]),
  ];
  const constat = c91(releve(vs));
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.corrections ?? [], []);
  assert.deepEqual(constat.question?.candidats, []);
  const [cible] = constat.question!.saisie!.cibles;
  assert.deepEqual(cible.layers, ['x1', 'x2', 'x3']);
  assert.deepEqual(cible.noms, ['Title', 'Titre', 'Frame 4']);
  assert.deepEqual(cible.presents, ['Title', 'Titre']);
  assert.equal(cible.propose, undefined);
});

test('aucune proposition n arrive cochée : une correction ne porte aucune marque de choix, une question aucun candidat retenu', () => {
  const f = layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [lien(0)] });
  const v = variant('a', [racine(), f, texte('t', 'Text', 'Label#1:1'), layer('g', 'r', 'Rectangle 3', 'RECTANGLE')]);
  const constats = controlerLeNommageDesCalques(releve([v]), { catalogue });
  const corrections = constats.flatMap((c) => c.corrections ?? []);
  assert.ok(corrections.length >= 2);
  for (const correction of corrections) {
    assert.deepEqual(Object.keys(correction).sort(), ['aRelire', 'apres', 'avant', 'cible', 'id', 'sorte']);
    assert.deepEqual(Object.keys(correction.apres), ['nom']);
  }
  for (const constat of constats) assert.equal(constat.correction, undefined);
  for (const question of constats.flatMap((c) => (c.question ? [c.question] : []))) assert.deepEqual(question.candidats, []);
});

test('une saisie vide, ou qui contient une barre oblique, est refusée', () => {
  assert.deepEqual(validerUnNomDeCalque('', 'FRAME'), { valide: false, raison: 'vide' });
  assert.deepEqual(validerUnNomDeCalque('   ', 'TEXT'), { valide: false, raison: 'vide' });
  assert.deepEqual(validerUnNomDeCalque('Card/Body', 'FRAME'), { valide: false, raison: 'barre-oblique' });
});

test('une saisie qui est un nom par défaut de Figma pour le type de la cible est refusée, et une saisie valide est rognée', () => {
  assert.deepEqual(validerUnNomDeCalque(' Frame 3 ', 'FRAME'), { valide: false, raison: 'nom-par-defaut' });
  assert.deepEqual(validerUnNomDeCalque('Rectangle', 'RECTANGLE'), { valide: false, raison: 'nom-par-defaut' });
  assert.deepEqual(validerUnNomDeCalque('Frame 3', 'TEXT'), { valide: true, nom: 'Frame 3' });
  assert.deepEqual(validerUnNomDeCalque('  Badge ', 'FRAME'), { valide: true, nom: 'Badge' });
});
