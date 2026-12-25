/**
 * P41, lot 3.4 (suite) : le fond que l'hôte pose autour d'une occurrence entre dans le contraste de la pièce. Quand le fond interne de
 * la pièce est transparent, les couches prouvées de la variante de l'hôte qui porte l'instance le complètent ; une lecture refusée,
 * bornée ou absente laisse `fond-externe-absent`, jamais un fond deviné.
 *
 * Les dessins sont ceux des laboratoires du socle (hôte `Lanternon`, pièce `.Cellule`). Le fond de chaque variante de la pièce et de ses
 * occurrences est retiré ; l'hôte pose un fond libre derrière chaque occurrence, #004D99 dans `v` et blanc dans `v-bis`.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { LayerLu, ReleveDeComposant, VariantLu } from '@ucm-kit/core/controles';
import type { ChangementRecu, NoeudDEvenement } from 'ucm-plugin-socle/src/composant/analyse/couverture';

import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { fondsDesOccurrences } from '../src/contrasteDeLaPiece';
import { etatDeLEntree, surChangementDuDocument } from '../src/sandbox/analyse';
import { analyserDocument } from './generateur/analyserDocument';

type ConstatDeTest = { code: string; id: string; type: string; variants: string[]; faits: Record<string, string | number> };

const solide = (v: number) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: v, g: v, b: v } });
const BLEU = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0.3, b: 0.6 } };
const HALOS = ['halo-0', 'halo-1', 'halo-2'];

/** Une pièce au Halo gris libre, sans fond : ni le maître ni les occurrences ne peignent la racine. L'hôte pose le bleu sous la première occurrence, le blanc sous la seconde. */
function pieceTransparente(): DocumentGenere {
  const doc = dessinerLaboratoire('apercus-remplaces');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.selection = ['cellule'];
  enDur(doc, 'strokes', [solide(0.7)], HALOS);
  for (const id of ['cellule-0', 'cellule-1', 'cellule-2', 'pose', 'pose-bis']) {
    for (const noeud of doc.noeuds.filter((n) => n.id === id || n.id.endsWith(`;${id}`))) { noeud.props.fills = []; noeud.props.boundVariables = {}; }
  }
  doc.noeuds.find((n) => n.id === 'v')!.props.fills = [structuredClone(BLEU)];
  doc.noeuds.find((n) => n.id === 'v-bis')!.props.fills = [solide(1)];
  return doc;
}

const mesures = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.filter(({ code, id }) => (code === 'C49' || code === 'C50') && !id.includes(':couverture:') && !id.endsWith(':borne'));
const couverture = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.filter(({ id }) => id.includes(':couverture:'));
const causes = (constats: readonly ConstatDeTest[]): string[] => couverture(constats).map(({ faits }) => String(faits.cause)).sort();

/** `pose` repeint le Halo en #1A1A1A, `pose-bis` en noir : le premier échoue sur le bleu de l'hôte (2,08), le second passe sur le blanc. */
function repeints(doc: DocumentGenere, bis = 0): void {
  repeindre(doc, 'pose', 'strokes', [solide(0.1)]);
  repeindre(doc, 'pose-bis', 'strokes', [solide(bis)], 'halo-1');
}

// --- Par l'analyse d'Architect ---------------------------------------------------------------------------------------------------------

test('P41 3.4 (1) : une pièce au fond transparent se mesure contre le fond que l’hôte pose sous l’occurrence', async () => {
  const doc = pieceTransparente();
  repeints(doc);
  const resultat = await analyserDocument(doc, { hotes: true });
  assert.equal(resultat.statut, 'complete');
  const constats = resultat.constats as ConstatDeTest[];
  const [constat, ...autres] = mesures(constats);
  assert.equal(autres.length, 0, 'seule l’occurrence sur le bleu échoue');
  assert.equal(constat.id, 'C50:Halo:stroke');
  assert.equal(constat.faits.occurrence, 'pose');
  assert.equal(constat.faits.premierPlan, '#1A1A1A');
  assert.equal(constat.faits.fond, '#004D99', 'le fond de l’hôte sous l’occurrence, non la page ni la carte du thème');
  assert.equal(constat.faits.rapport, 2.08);
  assert.deepEqual(causes(constats), [], 'les deux occurrences ont un fond prouvé : rien ne reste indéterminé');
});

test('P41 3.4 (2) : le relevé de l’hôte refusé laisse fond-externe-absent, sans fond deviné', async () => {
  const doc = pieceTransparente();
  repeints(doc);
  const resultat = await analyserDocument(doc, { hotes: true, refuserLeReleveDe: 'jeu' });
  assert.equal(resultat.statut, 'complete');
  const constats = resultat.constats as ConstatDeTest[];
  assert.deepEqual(mesures(constats), []);
  assert.deepEqual(causes(constats), ['fond-externe-absent', 'fond-externe-absent', 'fond-externe-absent']);
});

test('P41 3.4 (3) : deux occurrences sur deux fonds d’hôte donnent deux mesures, la pire se rend', async () => {
  const doc = pieceTransparente();
  repeints(doc, 0.95);
  const resultat = await analyserDocument(doc, { hotes: true });
  const [constat, ...autres] = mesures(resultat.constats as ConstatDeTest[]);
  assert.equal(autres.length, 0, 'un constat par calque et par usage');
  assert.equal(constat.faits.occurrence, 'pose-bis', '#F2F2F2 sur le blanc (1,1) est pire que #1A1A1A sur le bleu (2,08)');
  assert.equal(constat.faits.fond, '#FFFFFF');
  assert.equal(constat.faits.premierPlan, '#F2F2F2');
  const sombre = pieceTransparente();
  repeints(sombre);
  assert.equal(mesures((await analyserDocument(sombre, { hotes: true })).constats as ConstatDeTest[])[0].faits.fond, '#004D99', 'le fond bleu se mesure aussi : chaque occurrence a le sien');
});

test('P41 3.4 (4) : un fond modifié dans l’hôte périme l’analyse de la pièce et sa mesure change à l’analyse suivante', async () => {
  const doc = pieceTransparente();
  repeints(doc);
  await analyserDocument(doc, { hotes: true });
  assert.equal(etatDeLEntree('cle-cellule').etat, 'utilisable');
  const perimes: any[] = [];
  const contexte: any = { figma: {}, envoyer: (m: any) => { if (m.type === 'perime') perimes.push(m); }, surveillerLeDocument: () => [] };
  const parents: string[] = [];
  for (let parent = doc.noeuds.find((n) => n.id === 'v')?.parent; parent; parent = doc.noeuds.find((n) => n.id === parent)?.parent) parents.push(parent);
  const chaine = parents.reduceRight<NoeudDEvenement | null>((parent, courant) => ({ id: courant, parent }), null);
  const changement: ChangementRecu = { type: 'PROPERTY_CHANGE', id: 'v', properties: ['fills'], node: { id: 'v', parent: chaine } };
  surChangementDuDocument([changement], contexte);
  assert.equal(perimes.length, 1, 'l’interface apprend que l’analyse est périmée');
  const etat = etatDeLEntree('cle-cellule');
  assert.ok(etat.etat === 'invalide' && etat.raisons.includes('sujet-touche'));

  // L'hôte pose maintenant du blanc sous la première occurrence : #1A1A1A y passe, plus aucune mesure n'échoue.
  doc.noeuds.find((n) => n.id === 'v')!.props.fills = [solide(1)];
  assert.deepEqual(mesures((await analyserDocument(doc, { hotes: true })).constats as ConstatDeTest[]), []);
});

test('P41 3.4 (5) : un repeint d’opacité seule est vu, et mesuré avec cette opacité', async () => {
  // Le Halo du maître est lié à la variable grise (0,5). L'hôte pose du noir sous les deux occurrences ; `pose` garde la variable et n'en change que l'opacité.
  const liee = (opacity: number) => ({ type: 'SOLID', visible: true, opacity, blendMode: 'NORMAL', boundVariables: { color: alias('gris') } });
  const analyser = async (opacite: number): Promise<ConstatDeTest[]> => {
    const doc = pieceTransparente();
    enDur(doc, 'strokes', [liee(1)], HALOS);
    for (const id of ['v', 'v-bis']) doc.noeuds.find((n) => n.id === id)!.props.fills = [solide(0)];
    repeindre(doc, 'pose', 'strokes', [liee(opacite)]);
    repeindre(doc, 'pose-bis', 'strokes', [liee(1)], 'halo-1');
    return mesures((await analyserDocument(doc, { hotes: true })).constats as ConstatDeTest[]);
  };
  assert.deepEqual(await analyser(1), [], 'la variable à pleine opacité repeint la même couleur : #808080 sur noir passe');
  const [constat] = await analyser(0.4);
  assert.ok(constat, 'à 40 % d’opacité, la même variable ne passe plus');
  assert.equal(constat.faits.occurrence, 'pose');
  assert.equal(constat.faits.premierPlan, '#333333');
  assert.equal(constat.faits.fond, '#000000');
});

// --- La lecture du fond, sans Figma ----------------------------------------------------------------------------------------------------

const calque = (id: string, parent: string | null, type = 'FRAME'): LayerLu => ({
  id, nom: id, type, parent, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [],
});
const variantDeLHote = (id: string, instance: string): VariantLu => ({ id, nom: `État=${id}`, valeurs: { État: id }, layers: [calque(`racine-${id}`, null), calque(instance, `racine-${id}`, 'INSTANCE')], modesEffectifs: { theme: 'Dark' } });
const releveDeLHote = (variants: VariantLu[], lecture: Partial<ReleveDeComposant['lecture']> = {}): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'cle-hote', id: 'hote', nom: 'Groupe' }, proprietes: [], variants,
  lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [], ...lecture }, espaceDeCouleur: 'srgb',
});

test('P41 3.4 : le fond d’une occurrence est la variante de l’hôte qui porte son instance, avec ses modes', () => {
  const fond = fondsDesOccurrences(releveDeLHote([variantDeLHote('a', 'i-a'), variantDeLHote('b', 'i-b')]));
  assert.equal(fond('i-b')?.instance, 'i-b');
  assert.deepEqual(fond('i-b')?.layers.map(({ id }) => id), ['racine-b', 'i-b']);
  assert.deepEqual(fond('i-b')?.modesEffectifs, { theme: 'Dark' });
  assert.equal(fond('i-imbriquee'), undefined, 'une instance qui n’est pas un calque de l’hôte (une pièce posée sous une autre) n’a pas de fond prouvé');
});

test('P41 3.4 : une lecture de l’hôte manquée, bornée ou absente ne prouve aucun fond', () => {
  const variants = [variantDeLHote('a', 'i-a'), variantDeLHote('b', 'i-b')];
  assert.ok(fondsDesOccurrences(releveDeLHote(variants, { manquees: [{ layer: 'autre', champ: 'fills', motif: 'x' }] }))('i-a'), 'une manquée hors des calques du variant ne le concerne pas');
  assert.equal(fondsDesOccurrences(releveDeLHote(variants, { manquees: [{ layer: 'racine-a', champ: 'fills', motif: 'refusée' }] }))('i-a'), undefined, 'le fond de la racine est illisible');
  assert.ok(fondsDesOccurrences(releveDeLHote(variants, { manquees: [{ layer: 'racine-a', champ: 'fills', motif: 'refusée' }] }))('i-b'), 'le variant voisin reste lu');
  assert.equal(fondsDesOccurrences(releveDeLHote(variants, { manquees: [{ champ: 'collection c', motif: 'refusée' }] }))('i-a'), undefined, 'un mode de collection illisible fausse tous les fonds');
  assert.equal(fondsDesOccurrences(releveDeLHote(variants, { layersNonLus: 12 }))('i-a'), undefined, 'budget de layers épuisé');
  assert.equal(fondsDesOccurrences(releveDeLHote(variants, { layersNonLus: 'inconnu' }))('i-a'), undefined);
  assert.equal(fondsDesOccurrences(releveDeLHote(variants, { variantsNonLus: ['b'] }))('i-b'), undefined, 'un variant non lu');
});

// --- Tour 1 de la passe de vérification, paquet F : faille F-5 --------------------------------------------------------------------------

test('P41 3.4 (F-5) : le repeint d’un tracé ne repeint pas les calques qui partagent son chemin publié', async () => {
  const doc = dessinerLaboratoire('icones-bouton');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.noeuds.find((n) => n.id === 'signe')!.name = 'Icon';
  for (const n of doc.noeuds) if (n.type === 'TEXT' && n.props.characters === 'Signe') n.props.characters = 'SansRegles';
  // Le maître et ses occurrences posent un fond blanc libre ; les tracés sont gris (0,56) dans le maître et noirs dans les occurrences.
  for (const n of doc.noeuds) {
    if (['cellule-0', 'pose', 'pose-bis'].includes(n.id)) { n.props.fills = [solide(1)]; n.props.boundVariables = {}; }
    if (n.type === 'VECTOR') { n.props.fills = [solide(n.id.startsWith('Ipose') ? 0 : 0.56)]; n.props.boundVariables = {}; }
  }
  doc.selection = ['cellule-0'];
  const piece = await analyserDocument(doc, { hotes: true });
  doc.selection = ['jeu'];
  const hote = await analyserDocument(doc, { hotes: true });
  const mesuresDe = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.filter(({ code, id }) => code === 'C49' && !id.includes(':couverture:') && !id.endsWith(':borne'));
  assert.deepEqual(mesuresDe(hote.constats as ConstatDeTest[]), [], 'depuis l’hôte, le noir sur blanc passe');
  assert.deepEqual(mesuresDe(piece.constats as ConstatDeTest[]), [], 'depuis la pièce, les mêmes occurrences passent aussi : aucun fond noir fabriqué');
});

test('une manquée sur componentPropertyDefinitions ne retire pas le fond des occurrences', () => {
  const variants = [variantDeLHote('a', 'i-a'), variantDeLHote('b', 'i-b')];
  // La manquée que proprietesDe (releveDuComposant.ts:1312) consigne quand la lecture des propriétés du composant lève.
  const releve = releveDeLHote(variants, { manquees: [{ champ: 'componentPropertyDefinitions', motif: 'Component set has existing errors' }] });
  assert.ok(fondsDesOccurrences(releve)('i-a'), 'ni un calque du variant ni une collection : le fond reste prouvé');
});
