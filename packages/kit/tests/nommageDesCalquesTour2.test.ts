/**
 * Tour 2 des calques (P37) : les failles A-T2-1 à A-T2-4 et N-T2-3, jugées sur des composants inventés. Chaque test rejoue le scénario
 * de la preuve du chasseur sur les sources du kit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLeNommageDesCalques, lectureComplete, preparerLesTokens,
  type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 40 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const racine = (id: string): LayerLu => layer(id, null, 'Root', 'FRAME', { autoLayout: true });
const variant = (id: string, layers: LayerLu[]): VariantLu => ({ id, nom: `Size=${id}`, valeurs: { Size: id }, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[], extra: Partial<ReleveDeComposant> = {}): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: 'jeu', nom: 'Pastille' }, proprietes: [], variants,
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb', ...extra,
});
const texte = (id: string, parent: string, nom: string, reference?: string): LayerLu =>
  layer(id, parent, nom, 'TEXT', { texte: { style: null, autoRename: true, plages: [] }, ...(reference ? { references: { characters: reference } } : {}) });

// A-T2-1 : une cible @icons retirée ne décale pas la référence des cibles suivantes.

test('A-T2-1 : chaque cible de C91 porte la référence de sa ligne, même quand une cible @icons est retirée avant elle', () => {
  const v = (id: string, suffixe: string): VariantLu => variant(id, [
    racine(`${id}-r`),
    layer(`${id}-icone`, `${id}-r`, `Glyphe ${suffixe}`, 'FRAME', { references: { visible: 'Icone#1:0' } }),
    layer(`${id}-fond`, `${id}-r`, `Fond ${suffixe}`, 'FRAME', { references: { visible: 'Fond#2:0' } }),
  ]);
  const c91 = controlerLeNommageDesCalques(releve([v('a', 'gauche'), v('b', 'droite')]), { nomsDesIcones: ['Glyphe gauche'] }).find((c) => c.code === 'C91')!;
  const cibles = c91.question!.saisie!.cibles;
  assert.deepEqual(cibles.map((cible) => cible.layers), [['a-fond', 'b-fond']], 'la cible de l’icône protégée est retirée');
  assert.equal(cibles[0].reference, 'Fond#2:0');
});

// A-T2-2 : les règles @icons d'une pièce protègent les calques de la pièce.

test('A-T2-2 : un calque qu’une règle de sa pièce cite ne reçoit ni proposition ni saisie', () => {
  const piece = { id: '12:34', cle: 'piece', nom: '.Cellule', proprietes: [], variants: [{
    id: '12:35', nom: 'Default', valeurs: {}, liaisons: [], layers: [racine('12:35'), layer('12:36', '12:35', 'Frame 7', 'FRAME')],
  }] };
  const hote = releve([variant('a', [racine('a-r'), layer('a-f', 'a-r', 'Frame 12', 'FRAME')])], { wrappers: [piece] });
  const sans = controlerLeNommageDesCalques(hote, { nomsDesIcones: [] });
  assert.equal(sans.length, 2, 'témoin : sans règle de pièce, les deux propriétaires reçoivent leur constat avec saisie');
  assert.ok(sans.every((c) => c.question?.saisie !== undefined));
  const avec = controlerLeNommageDesCalques(hote, { nomsDesIcones: [], nomsDesIconesDesPieces: new Map([['12:34', ['Frame 7']]]) });
  const dePiece = avec.find((c) => c.faits.proprietaire === '.Cellule')!;
  assert.equal(dePiece.question, undefined);
  assert.equal(dePiece.faits.reglesIcones, 'Frame 7');
  assert.ok(avec.find((c) => c.faits.proprietaire === 'Pastille')!.question?.saisie, 'l’hôte garde sa saisie : la règle ne le concerne pas');
});

test('A-T2-2 : une pièce dont les règles ne sont pas lues reste protégée, et le constat le dit', () => {
  const piece = { id: '12:34', cle: 'piece', nom: '.Cellule', proprietes: [], variants: [{
    id: '12:35', nom: 'Default', valeurs: {}, liaisons: [], layers: [racine('12:35'), layer('12:36', '12:35', 'Frame 7', 'FRAME')],
  }] };
  const hote = releve([variant('a', [racine('a-r'), layer('a-f', 'a-r', 'Frame 12', 'FRAME')])], { wrappers: [piece] });
  for (const pieces of [new Map<string, 'inconnus'>([['12:34', 'inconnus']]), new Map<string, readonly string[]>()]) {
    const dePiece = controlerLeNommageDesCalques(hote, { nomsDesIcones: [], nomsDesIconesDesPieces: pieces }).find((c) => c.faits.proprietaire === '.Cellule')!;
    assert.equal(dePiece.question, undefined);
    assert.equal(dePiece.faits.reglesIconesNonLues, 'Frame 7');
  }
});

// A-T2-3 : une référence illisible ne prouve pas l'unicité.

function titreEtSousTitre(partiel: boolean): ReleveDeComposant {
  const v = (id: string, nom: string): VariantLu => variant(id, [
    racine(`${id}-r`), texte(`${id}-titre`, `${id}-r`, nom, 'Label#1:0'),
    texte(`${id}-sous-titre`, `${id}-r`, 'Sous-titre', partiel ? undefined : 'Label#1:0'),
  ]);
  return releve([v('a', 'Titre'), v('b', 'Title')], {
    proprietes: [{ nom: 'Label#1:0', type: 'TEXT', defaut: 'Exemple' }],
    lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: partiel
      ? ['a-sous-titre', 'b-sous-titre'].map((layer) => ({ layer, champ: 'componentPropertyReferences', motif: 'lecture refusée' })) : [] },
  });
}

test('A-T2-3 : témoin, deux textes pilotés par la même propriété ne donnent ni C91 ni correction exacte', () => {
  const constats = controlerLeNommageDesCalques(titreEtSousTitre(false));
  assert.ok(!constats.some((c) => c.code === 'C91'));
  assert.equal(constats.find((c) => c.code === 'C90')?.corrections, undefined);
});

test('A-T2-3 : une référence illisible ne prouve pas qu’une propriété pilote un seul calque (C91)', () => {
  assert.ok(!controlerLeNommageDesCalques(titreEtSousTitre(true)).some((c) => c.code === 'C91'));
});

test('A-T2-3 : C90 ne propose pas de nom exact quand l’unicité des textes pilotés est inconnue', () => {
  const c90 = controlerLeNommageDesCalques(titreEtSousTitre(true)).find((c) => c.code === 'C90')!;
  assert.equal(c90.corrections, undefined);
  assert.ok(c90.question?.saisie, 'la saisie reste, avec le nom suggéré');
});

test('A-T2-3 : une référence lue partout garde la correction exacte de C90 et le constat C91', () => {
  const v = (id: string, nom: string): VariantLu => variant(id, [racine(`${id}-r`), texte(`${id}-titre`, `${id}-r`, nom, 'Label#1:0')]);
  const c90 = controlerLeNommageDesCalques(releve([v('a', 'Titre'), v('b', 'Title')])).find((c) => c.code === 'C90')!;
  assert.equal(c90.corrections?.length, 1);
});

// A-T2-4 : le nom libre de l'hôte n'entre pas dans l'espace des identifiants de pièce.

test('A-T2-4 : un hôte nommé comme l’identifiant d’une pièce garde un identifiant de constat distinct', () => {
  const piece = { id: '12:34', cle: 'piece', nom: '.Cellule', proprietes: [], variants: [{
    id: '12:35', nom: 'Default', valeurs: {}, liaisons: [], layers: [racine('12:35'), layer('12:36', '12:35', 'Frame 7', 'FRAME')],
  }] };
  const hote = releve([variant('a', [racine('a-r'), layer('a-f', 'a-r', 'Frame 12', 'FRAME')])], { jeu: { cle: 'h', id: 'jeu', nom: '12:34' }, wrappers: [piece] });
  const constats = controlerLeNommageDesCalques(hote);
  assert.equal(constats.length, 2);
  assert.equal(new Set(constats.map((c) => c.id)).size, 2, `identifiants : ${constats.map((c) => c.id).join(', ')}`);
  assert.equal(constats.find((c) => c.faits.proprietaire === '12:34')!.id, 'C89:hote:12:34');
  assert.equal(constats.find((c) => c.faits.proprietaire === '.Cellule')!.id, 'C89:12:34', 'l’identifiant d’une pièce reste celui de son maître');
});

// N-T2-3 : un relevé borné ne propose aucun renommage.

function jeuALireEnPartie(): ReleveDeComposant {
  const v = (id: string): VariantLu => variant(id, [
    racine(`${id}-r`), texte(`t-${id}`, `${id}-r`, 'Envoyer', 'Libelle#1:0'),
    layer(`f-${id}`, `${id}-r`, 'Frame 12', 'FRAME', { references: { visible: 'Fond#2:0' } }),
  ]);
  const complet = releve([v('S'), v('M'), v('L')]);
  return { ...complet, variants: complet.variants.slice(0, 2), lecture: { layersLus: 6, layersNonLus: 3, variantsNonLus: ['L'], manquees: [] } };
}

test('N-T2-3 : le prédicat de lecture complète lit les variants et les calques non lus', () => {
  assert.equal(lectureComplete(releve([])), true);
  assert.equal(lectureComplete(jeuALireEnPartie()), false);
  assert.equal(lectureComplete(releve([], { lecture: { layersLus: 1, layersNonLus: 'inconnu', variantsNonLus: [], manquees: [] } })), false);
});

test('N-T2-3 : sur un relevé borné, C89, C90 et C91 gardent leur constat sans correction ni saisie', () => {
  const borne = jeuALireEnPartie();
  const constats = controlerLeNommageDesCalques(borne);
  assert.deepEqual(constats.map((c) => c.code).sort(), ['C89', 'C90']);
  for (const constat of constats) {
    assert.equal(constat.corrections, undefined, constat.code);
    assert.equal(constat.question, undefined, constat.code);
    assert.equal(constat.faits.lectureIncomplete, 1, constat.code);
  }
  const complet = controlerLeNommageDesCalques({ ...borne, lecture: { ...borne.lecture, layersNonLus: 0, variantsNonLus: [] } });
  assert.ok(complet.some((c) => c.question?.saisie || (c.corrections?.length ?? 0) > 0), 'témoin : relevé complet, les propositions reviennent');
  assert.ok(complet.every((c) => c.faits.lectureIncomplete === undefined));
});

test('N-T2-3 : C91 sur un relevé borné garde le constat sans saisie', () => {
  const v = (id: string, nom: string): VariantLu => variant(id, [racine(`${id}-r`), layer(`${id}-i`, `${id}-r`, nom, 'FRAME', { references: { visible: 'Icone#1:0' } })]);
  const complet = releve([v('a', 'Gauche'), v('b', 'Droite')]);
  assert.ok(controlerLeNommageDesCalques(complet).find((c) => c.code === 'C91')?.question?.saisie, 'témoin');
  const borne = { ...complet, lecture: { ...complet.lecture, variantsNonLus: ['c'] } };
  const c91 = controlerLeNommageDesCalques(borne).find((c) => c.code === 'C91')!;
  assert.equal(c91.question, undefined);
  assert.equal(c91.faits.lectureIncomplete, 1);
});

// N-T2-3, Préparation : la réponse de nom ne renomme rien sur un relevé borné.

function catalogueDeLaPreparation(): CatalogueDeReference {
  const noms = ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/danger/soft/${fin}`);
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: noms.map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

test('N-T2-3 : la Préparation refuse la réponse de nom d’un relevé borné au lieu de renommer une partie des variants', () => {
  const rouge = [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } }] as LayerLu['peintures'];
  const v = (palette: string): VariantLu => ({
    id: palette, nom: palette, valeurs: { Palette: palette, Style: 'soft' }, modesEffectifs: {},
    layers: [layer(`${palette}:f`, null, 'Frame 12', 'FRAME', { peintures: rouge })],
  });
  const complet: ReleveDeComposant = {
    version: 1, jeu: { cle: 'a', id: 'a', nom: 'Alert' },
    proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: ['danger', 'success', 'warning'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
    variants: [v('danger'), v('success')],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
  const reponses = { 'dossier:soft': 'surface', 'nom:Frame 12': 'badge' };
  assert.equal(preparerLesTokens(complet, catalogueDeLaPreparation(), reponses).renommages?.length, 1, 'témoin : relevé complet, un renommage');
  const borne = { ...complet, lecture: { ...complet.lecture, layersNonLus: 1, variantsNonLus: ['warning'] } };
  const plan = preparerLesTokens(borne, catalogueDeLaPreparation(), reponses);
  assert.deepEqual(plan.renommages, []);
  assert.deepEqual(plan.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'lecture-incomplete' }]);
  assert.ok(plan.questions.some(({ id }) => id === 'nom:Frame 12'), 'la question reste ouverte');
});
