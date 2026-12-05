/**
 * P41, passe de vérification (E-1, E-3, E-4, E-5) : les verdicts D2 et les gardes de couleur d'une pièce, de bout en bout.
 *
 * E-1 : un verdict `reelle` laisse C66 juger la liaison que l'hôte affiche.
 * E-3 : une peinture libre que chaque occurrence repeint ne reçoit ni C87 ni C25 ; celle que l'occurrence laisse visible reçoit C87 `en-dur` et pas C25.
 * E-4 : dans l'analyse de l'hôte, C87 `en-dur` remplace le point C30 du moteur sur la copie du calque.
 * E-5 : une icône que chaque occurrence repeint ne rend pas C66 de couleur sur la pièce seule (cas de départ de P41).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLaTypographie, verdictDeLaCouleur,
  type CatalogueDeReference, type Constat, type ContexteDHote, type CouleurDePieceJugee, type LayerLu, type ReleveDeComposant,
} from '@ucm-kit/core/controles';

import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import { surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { sansLesCouleursJugeesParLHote } from '../src/couleursDesPieces';
import { sansLesDoublonsDuMoteur } from '../src/constatsDuMoteur';
import { analyserDocument } from './generateur/analyserDocument';

type C = { code: string; layers: string[]; faits: Record<string, unknown> };

// E-1
const FOND = 'pastille/color/primary/default/background';
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: [FOND, 'pastille/color/primary/default/foreground'].map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente' as const })),
};
const contexte: ContexteDHote = {
  statut: 'unique', hote: { id: 'pastille', nom: 'Pastille' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
};
const icone: LayerLu = {
  id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 1, b: 1, a: 1 } }], valeursEnDur: [],
  liaisons: [{ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: FOND, cle: FOND, nom: FOND, collection: 'components', distante: false } }],
  instanceDe: { cle: 'lib', nom: 'Icon', distante: true, pilotee: null },
};
const releve = (nom: string): ReleveDeComposant => ({
  version: 1, jeu: { cle: `cle-${nom}`, id: `id-${nom}`, nom },
  proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Primary'], defaut: 'Primary' }],
  variants: [{ id: 'v1', nom: 'Variant=Primary', valeurs: { Variant: 'Primary' }, modesEffectifs: {}, layers: [
    { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 24 }, peintures: [], liaisons: [], valeursEnDur: [] },
    icone,
  ] }],
  lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const horsPremierPlan = (constats: readonly { code: string; faits: Record<string, unknown> }[]) => constats.filter(({ code, faits }) => code === 'C66' && faits.motif === 'couleur-hors-premier-plan');

test('E-1 : un verdict réel garde C66 hors premier plan sur la pièce seule ; un verdict d’aperçu le retire', () => {
  assert.equal(horsPremierPlan(controlerLaTypographie(releve('Pastille'), catalogue)).length, 1, 'témoin : l’hôte reçoit C66');
  const piece = releve('.enveloppePastille');
  const duKit = controlerLaTypographie(piece, catalogue, contexte);
  assert.equal(horsPremierPlan(duKit).length, 1, 'le kit le rend avec le contexte d’hôte');
  const token = `components.${FOND.replace(/\//g, '.')}`;
  const reelle = verdictDeLaCouleur({ token, hote: 'Pastille', dossier: 'components', emplacement: 'x', affichantes: [] });
  assert.equal(reelle, 'reelle');
  const jugees = (verdict: CouleurDePieceJugee['verdict']): CouleurDePieceJugee[] => [{ variant: 'v1', noeuds: ['icone'], champ: 'fills', token, verdict, indice: 0 }];
  assert.equal(horsPremierPlan(sansLesCouleursJugeesParLHote(duKit, jugees(reelle), piece)).length, 1, 'verdict réel : C66 reste');
  assert.equal(horsPremierPlan(sansLesCouleursJugeesParLHote(duKit, jugees('apercu'), piece)).length, 0, 'verdict d’aperçu : C66 se retire');
});

// E-3, E-4
const GRIS = { type: 'SOLID', visible: true, opacity: 1, color: { r: 0.5, g: 0.5, b: 0.5 } };
const separees = () => {
  const doc = dessinerLaboratoire('apercu-poses-separees');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  return enDur(doc, 'fills', [GRIS], ['halo-1']);
};

const apercuRepeint = () => {
  const doc = dessinerLaboratoire('apercus-remplaces');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  enDur(doc, 'fills', [GRIS], ['halo-0', 'halo-1', 'halo-2']);
  repeindre(doc, 'pose', 'fills', [{ ...GRIS, color: { r: 0.1, g: 0.5, b: 0.5 } }]);
  repeindre(doc, 'pose-bis', 'fills', [{ ...GRIS, color: { r: 0.2, g: 0.5, b: 0.5 } }], 'halo-1');
  return doc;
};

test('E-3 : un gris en dur repeint par chaque occurrence ne rend aucun constat de couleur sur la pièce seule', async () => {
  const hote = (await analyserDocument(apercuRepeint())).constats as C[];
  assert.deepEqual(hote.filter((c) => c.code === 'C87' || c.code === 'C25').map((c) => c.layers), [], 'témoin : l’hôte le juge aperçu');
  const doc = apercuRepeint(); doc.selection = ['cellule'];
  const piece = (await analyserDocument(doc, { hotes: true })).constats as C[];
  assert.equal(piece.filter((c) => c.code === 'C87').length, 0);
  assert.deepEqual(piece.filter((c) => c.code === 'C25').map((c) => c.layers), [], 'C25 sur un aperçu que l’hôte repeint partout');
});

test('E-3 : un gris en dur laissé visible reçoit un seul constat sur la pièce seule, C87 en-dur', async () => {
  const doc = separees(); doc.selection = ['cellule'];
  const constats = (await analyserDocument(doc, { hotes: true })).constats as C[];
  const c87 = constats.filter((c) => c.code === 'C87' && c.layers.includes('halo-1'));
  assert.equal(c87.length, 1);
  assert.equal(c87[0].faits.origine, 'en-dur');
  assert.deepEqual(constats.filter((c) => c.code === 'C25' && c.layers.includes('halo-1') && c.faits.champ === 'fills' && c.faits.indice === 0).map((c) => c.layers), []);
});

test('E-4 : la peinture libre laissée visible a un seul constat dans l’hôte', async () => {
  const constats = (await analyserDocument(separees())).constats as C[];
  assert.equal(constats.filter((c) => c.code === 'C87' && c.layers.includes('halo-1')).length, 1, 'C87 en-dur présent');
  const c30 = constats.filter((c) => c.code === 'C30' && c.layers.some((l) => l.endsWith(';halo-1')) && /fill/.test(String(c.faits.titre)));
  assert.deepEqual(c30.map((c) => [c.faits.titre, c.layers]), [], 'C30 double C87 en-dur');
});

const constat = (code: 'C30' | 'C87', layers: string[], faits: Record<string, string>): Constat => ({ id: `${code}:${layers.join(',')}:${String(faits.champ ?? faits.titre)}`, code, type: 'corriger', famille: 'liaisons', variants: [], layers, faits });
const c30 = (layer: string, champ = 'fill'): Constat => constat('C30', [layer], { titre: `Layer « Halo » : son ${champ} n’est relié à aucune variable Figma.` });
const c87 = (layer: string, champ: string, origine: string): Constat => constat('C87', [layer], { champ, origine });

test('E-4 : C30 cède à C87 en-dur seulement pour la copie du même calque, au même champ', () => {
  const gardes = (constats: Constat[]) => sansLesDoublonsDuMoteur(constats).filter(({ code }) => code === 'C30').map(({ layers }) => layers[0]);
  const enDurSurLeMaitre = c87('halo-1', 'fills', 'en-dur');
  assert.deepEqual(gardes([enDurSurLeMaitre, c30('Ipose-bis;halo-1')]), [], 'la copie dans l’occurrence cède');
  assert.deepEqual(gardes([enDurSurLeMaitre, c30('Ipose;Ibis;halo-1')]), [], 'une copie plus profonde cède aussi');
  assert.deepEqual(gardes([enDurSurLeMaitre, c30('Ipose-bis;halo-2')]), ['Ipose-bis;halo-2'], 'une copie d’un autre calque reste');
  assert.deepEqual(gardes([enDurSurLeMaitre, c30('Ipose-bis;halo-1', 'stroke')]), ['Ipose-bis;halo-1'], 'un autre champ reste');
  assert.deepEqual(gardes([c87('halo-1', 'fills', 'autre-composant'), c30('Ipose-bis;halo-1')]), ['Ipose-bis;halo-1'], 'seul C87 en-dur remplace');
  assert.deepEqual(gardes([c30('Ipose-bis;halo-1')]), ['Ipose-bis;halo-1'], 'sans C87, le point reste');
});

// E-5
const iconesRepeintes = () => {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Signe/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  const propre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias('signe-icon') } };
  for (const n of doc.noeuds) if (/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) { n.props.fills = [structuredClone(propre)]; n.props.boundVariables = {}; }
  for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose')]);
  return doc;
};
const c66DeCouleur = (constats: readonly C[], calque: string) => constats.filter((c) => c.code === 'C66' && String(c.faits.motif).startsWith('couleur') && c.layers.includes(calque));

test('E-5 : une icône que chaque occurrence repeint ne rend pas C66 de couleur sur la pièce seule, et une icône non repeinte le garde', async () => {
  const doc = iconesRepeintes(); doc.selection = ['cellule-0'];
  const messages: any[] = [];
  const constats = (await analyserDocument(doc, { hotes: true, messages })).constats as C[];
  assert.equal(messages.find((m) => m.type === 'analyse')?.hotes?.statut, 'unique', 'hôte établi');
  assert.deepEqual(c66DeCouleur(constats, 'icone-gauche').map((c) => c.faits.variable), [], 'repeinte par chaque occurrence');

  const intacte = dessinerLaboratoire('icones-bouton');
  for (const v of intacte.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  intacte.selection = ['cellule-0'];
  const sansRepeint = (await analyserDocument(intacte, { hotes: true })).constats as C[];
  assert.deepEqual(c66DeCouleur(sansRepeint, 'icone-gauche').map((c) => c.layers), [['icone-gauche']], 'aucune occurrence ne la repeint : C66 reste');
});
