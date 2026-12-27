/**
 * P46, lot 5.3 : C31, C83, C89, C90 et C91 en structure libre, sur des composants inventés. Le catalogue `architecture: 'libre'` règle
 * les producteurs ; la structure UCM garde ses résultats sur les mêmes données.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSTATS_DE_LA_STRUCTURE_LIBRE, controlerLeNommageDesCalques, controlerOublis, phraseDeConstat,
  type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariantLu, type WrapperLu,
} from '../src/controles/index.js';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 40 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const racine = (id: string): LayerLu => layer(id, null, 'Racine', 'FRAME', { autoLayout: true });
const variant = (id: string, layers: LayerLu[], valeurs: Record<string, string> = { Taille: id }): VariantLu =>
  ({ id, nom: Object.entries(valeurs).map(([k, v]) => `${k}=${v}`).join(', '), valeurs, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[], extra: Partial<ReleveDeComposant> = {}): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: 'jeu', nom: 'Badge' }, proprietes: [], variants,
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb', ...extra,
});
const texte = (id: string, nom: string, reference?: string, over: Partial<LayerLu> = {}): LayerLu =>
  layer(id, 'r', nom, 'TEXT', { texte: { style: null, autoRename: true, plages: [] }, ...(reference ? { references: { characters: reference } } : {}), ...over });

const NOM = 'badge/color/badge/info/background';
const catalogue = (libre: boolean): CatalogueDeReference => ({
  version: 1, library: null, ...(libre ? { architecture: 'libre' as const } : {}),
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'light', nom: 'Light' }], etat: 'lue' }],
  variables: [{ cle: 'k0', nom: NOM, collection: 'components', type: 'COLOR', etat: 'presente' }],
});

test('la structure libre garde C31, C83, C89, C90 et C91 dans la liste du catalogue', () => {
  for (const code of ['C30', 'C31', 'C35', 'C83', 'C89', 'C90', 'C91']) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code as never), code);
});

// C31
const contexteDePhrase = { composant: 'Badge', variants: [], layers: new Map(), citer: (mention: unknown) => JSON.stringify(mention) } as unknown as Parameters<typeof phraseDeConstat>[1];
const axe = (nom: string, valeurs: string[]): ReleveDeComposant['proprietes'][number] => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0] });
function matriceIncomplete(): ReleveDeComposant {
  return releve([
    variant('v1', [racine('r1')], { Ton: 'Clair', Taille: 'Petite' }), variant('v2', [racine('r2')], { Ton: 'Clair', Taille: 'Grande' }),
    variant('v3', [racine('r3')], { Ton: 'Sombre', Taille: 'Petite' }),
  ], { proprietes: [axe('Ton', ['Clair', 'Sombre']), axe('Taille', ['Petite', 'Grande'])] });
}

test('C31 : en structure libre, la combinaison absente donne un constat sans correction, dont la carte ne propose pas Ignorer', () => {
  const [constat, ...autres] = controlerOublis(matriceIncomplete(), catalogue(true)).filter(({ code }) => code === 'C31');
  assert.deepEqual(autres, []);
  assert.equal(constat.id, 'C31:Ton=Sombre,Taille=Grande');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.corrections, undefined);
  const phrase = phraseDeConstat(constat, contexteDePhrase);
  assert.ok(phrase, 'la phrase se rend');
  assert.doesNotMatch(JSON.stringify(phrase!.geste), /ignorez/i);
});

test('C31 : en structure UCM, les mêmes données gardent le constat, son geste et ses faits d’aujourd’hui', () => {
  const [constat] = controlerOublis(matriceIncomplete(), catalogue(false)).filter(({ code }) => code === 'C31');
  assert.deepEqual(constat.faits, { Ton: 'Sombre', Taille: 'Grande' });
  const phrase = phraseDeConstat(constat, contexteDePhrase);
  assert.match(JSON.stringify(phrase!.geste), /ignorez/i);
});

// C83
const wrapperNonExpose = (axes: string[]): WrapperLu => ({
  id: 'jeu-piece', cle: 'cle-piece', nom: '.Pastille interne',
  proprietes: axes.map((nom) => ({ nom, type: 'VARIANT' as const, valeurs: ['A', 'B'], defaut: 'A' })),
  variants: [{ id: 'w1', nom: 'w1', valeurs: {}, liaisons: [] }], expose: false,
});
const hoteAvecPiece = (axesDeLHote: string[], axesDeLaPiece: string[]): ReleveDeComposant => releve(
  ['a', 'b'].map((id) => variant(id, [racine(`${id}-r`), layer(`${id}-piece`, `${id}-r`, 'interne', 'INSTANCE', { instanceDe: { cle: 'cle-piece', nom: '.Pastille interne', distante: false, pilotee: null } })])),
  { proprietes: axesDeLHote.map((nom) => axe(nom, ['A'])), wrappers: [wrapperNonExpose(axesDeLaPiece)] },
);

test('C83 : en structure libre, un axe de la pièce dont le nom manque à l’hôte donne un constat, même hors des axes que UCM reconnaît', () => {
  const [constat] = controlerOublis(hoteAvecPiece(['Ton'], ['Teinte']), catalogue(true)).filter(({ code }) => code === 'C83');
  assert.deepEqual(constat.faits, { wrapper: '.Pastille interne', proprietes: 'Teinte', nombreDeProprietes: 1, composant: 'Badge' });
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.layers, ['a-piece', 'b-piece']);
});

test('C83 : en structure libre, un axe que l’hôte porte sous le même nom ne donne rien', () => {
  assert.deepEqual(controlerOublis(hoteAvecPiece(['Teinte'], ['Teinte']), catalogue(true)).filter(({ code }) => code === 'C83'), []);
});

test('C83 : en structure UCM, un axe sans rôle reconnu ne donne toujours rien', () => {
  assert.deepEqual(controlerOublis(hoteAvecPiece(['Ton'], ['Teinte']), catalogue(false)).filter(({ code }) => code === 'C83'), []);
});

// C89
const avecUnLien = (): ReleveDeComposant => releve([variant('a', [
  racine('r'), layer('f', 'r', 'Frame 12', 'FRAME', { liaisons: [{ champ: 'fills', indice: 0, porteur: 'x', variable: { id: 'k0', cle: 'k0', nom: NOM, collection: 'components', distante: false } }] }),
])]);

test('C89 : en structure libre, aucun nom ne se déduit d’un token, la saisie reste sans candidat ; en structure UCM la correction exacte reste', () => {
  const [libre] = controlerLeNommageDesCalques(avecUnLien(), { catalogue: catalogue(true) }).filter(({ code }) => code === 'C89');
  assert.equal(libre.corrections, undefined);
  assert.equal(libre.question?.saisie?.cibles[0].propose, undefined);
  const [ucm] = controlerLeNommageDesCalques(avecUnLien(), { catalogue: catalogue(false) }).filter(({ code }) => code === 'C89');
  assert.deepEqual(ucm.corrections?.map(({ apres }) => apres.nom), ['badge']);
});

test('C89 : sans catalogue, comme l’analyse en structure libre, la saisie reste sans candidat', () => {
  const [constat] = controlerLeNommageDesCalques(avecUnLien()).filter(({ code }) => code === 'C89');
  assert.equal(constat.corrections, undefined);
  assert.ok(constat.question?.saisie);
});

// C90
const c90 = (r: ReleveDeComposant) => controlerLeNommageDesCalques(r, { catalogue: catalogue(true) }).filter(({ code }) => code === 'C90');

test('C90 : une référence complète, un texte piloté, aucun frère homonyme : correction exacte au nom de la propriété sans suffixe', () => {
  const [constat] = c90(releve([variant('a', [racine('r'), texte('t', 'Nouveau', 'Badge#1:0')]), variant('b', [racine('r2'), texte('t2', 'Autre', 'Badge#1:0', { parent: 'r2' })])]));
  assert.equal(constat.question, undefined);
  assert.deepEqual(constat.corrections?.map(({ sorte, apres, cible }) => [sorte, apres.nom, cible.layers]), [['nom-de-calque', 'Badge', ['t', 't2']]]);
});

test('C90 : deux textes pilotés par la même propriété dans un variant, ou un frère déjà nommé ainsi, donnent une question sans correction', () => {
  const deux = releve([variant('a', [racine('r'), texte('t1', 'Un', 'Badge#1:0'), texte('t2', 'Deux', 'Badge#1:0')])]);
  const [pluriel] = c90(deux);
  assert.equal(pluriel.corrections, undefined);
  assert.ok(pluriel.question?.saisie);
  const frere = releve([variant('a', [racine('r'), texte('t1', 'Nouveau', 'Badge#1:0'), layer('f', 'r', 'Badge', 'FRAME')])]);
  const [homonyme] = c90(frere);
  assert.equal(homonyme.corrections, undefined);
  assert.ok(homonyme.question?.saisie);
});

test('C90 : un relevé partiel interdit la correction', () => {
  const partiel = releve([variant('a', [racine('r'), texte('t1', 'Nouveau', 'Badge#1:0')])], { lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: ['b'], manquees: [] } });
  const [constat] = c90(partiel);
  assert.equal(constat.corrections, undefined);
  assert.equal(constat.question, undefined);
  assert.equal(constat.faits.lectureIncomplete, 1);
});

// C91
test('C91 : une propriété qui pilote Libellé dans un variant et Texte dans un autre donne une question sans candidat', () => {
  const vs = [variant('a', [racine('r'), texte('t1', 'Libellé', 'Titre#3:4')]), variant('b', [racine('r2'), texte('t2', 'Texte', 'Titre#3:4', { parent: 'r2' })])];
  const [constat] = controlerLeNommageDesCalques(releve(vs), { catalogue: catalogue(true) }).filter(({ code }) => code === 'C91');
  assert.equal(constat.corrections, undefined);
  assert.deepEqual(constat.question?.saisie?.cibles.map(({ propose }) => propose), [undefined]);
  assert.deepEqual(constat.question?.candidats, []);
});
