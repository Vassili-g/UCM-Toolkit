/**
 * C93 (P40, lot 3) côté Architect : le relevé lit les effets visibles et la découpe, et Appliquer retire la liaison d'un rayon ou d'une
 * épaisseur qui ne dessine rien, jusqu'à `src/ecriture/`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerCouches, type CatalogueDeReference, type Correction, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { lireLeReleve } from '../src/releveDuComposant';
import { atelierDeCalques, atelierDEcriture, portDeTest, type VariableDEcriture } from './figmaDeTest';

const MODE = 'm';
const rayon: VariableDEcriture = { id: 'V:1', key: 'k-rayon', name: 'Radius/md' };
const autre: VariableDEcriture = { id: 'V:3', key: 'k-autre', name: 'Radius/lg' };
const alias = (variable: VariableDEcriture) => ({ type: 'VARIABLE_ALIAS', id: variable.id });

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: rayon.key, nom: rayon.name, collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur: 6 } } }],
};

/** Le relevé d'une Jauge dont la racine ne dessine rien et lie son rayon à `Radius/md`. */
function releveDeLaJauge(): ReleveDeComposant {
  const racine: LayerLu = {
    id: '1:1', nom: 'Jauge', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 },
    peintures: [], effetVisible: false, decoupe: false, valeursEnDur: [],
    liaisons: [{ champ: 'cornerRadius', porteur: '1:1', variable: { id: rayon.id, cle: rayon.key, nom: rayon.name, collection: 'Layout', distante: false } }],
  };
  return {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'Jauge' }, proprietes: [],
    variants: [{ id: '1:1', nom: 'Focus=Off', valeurs: { Focus: 'Off' }, modesEffectifs: {}, layers: [racine] }],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const correctionsDeLaJauge = (): Correction[] => {
  const constats = controlerCouches(releveDeLaJauge(), catalogue).filter((constat) => constat.code === 'C93');
  assert.equal(constats.length, 1);
  return constats.flatMap((constat) => (constat.correction ? [constat.correction] : []));
};

function atelierDeLaJauge(lieeA: VariableDEcriture) {
  const a = atelierDEcriture({ lisibles: [rayon, autre] });
  // La racine est un variant du jeu : l'écriture relit ses valeurs (`Focus=Off`) comme l'analyse les a lues.
  const jeu = a.layer('1:0', 'COMPONENT_SET', {});
  const racine = a.layer('1:1', 'COMPONENT', { name: 'Focus=Off', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: alias(lieeA) } }, jeu);
  return { ...a, racine, api: a.api as unknown as ApiDeLiaisons };
}

test('(6) Appliquer sur C93 retire la liaison du rayon et le remet à 0, avec un seul point d’annulation', async () => {
  const [correction] = correctionsDeLaJauge();
  assert.equal(correction.sorte, 'delier');
  const a = atelierDeLaJauge(rayon);
  const rendu = await ecrireLeLot([correction], {}, a.api);
  assert.deepEqual(rendu, { ecrites: [correction.id], sautees: [] });
  assert.deepEqual(a.racine.boundVariables, {});
  assert.equal(a.racine.cornerRadius, 0);
  assert.deepEqual(a.journal, ['delier:1:1.cornerRadius', 'commitUndo']);
});

test('(6) une épaisseur déliée garde la valeur qu’elle avait : aucune valeur n’est écrite', async () => {
  const a = atelierDEcriture({ lisibles: [rayon] });
  const racine = a.layer('1:1', 'COMPONENT', { strokeWeight: 4, boundVariables: { strokeWeight: alias(rayon) } });
  const correction: Correction = {
    id: 'c', sorte: 'delier', cible: { layer: '1:1', champ: 'strokeWeight', variable: rayon.key }, avant: rayon.name, apres: { nom: '' },
    aRelire: { regle: 'regle', avant: rayon.name },
  };
  const rendu = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu.ecrites, ['c']);
  assert.deepEqual(racine.boundVariables, {});
  assert.equal(racine.strokeWeight, 4);
});

test('(7) une variable liée qui a changé depuis l’analyse n’est pas retirée : objet-change, rien d’écrit', async () => {
  const [correction] = correctionsDeLaJauge();
  const a = atelierDeLaJauge(autre);
  const rendu = await ecrireLeLot([correction], {}, a.api);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: correction.id, motif: 'objet-change' }] });
  assert.deepEqual(a.racine.boundVariables, { cornerRadius: alias(autre) });
  assert.equal(a.racine.cornerRadius, 6);
  assert.deepEqual(a.journal, []);
});

test('(7) un champ délié depuis l’analyse ou un layer disparu ne s’écrivent pas ; le fichier libre se délie', async () => {
  const [correction] = correctionsDeLaJauge();
  const delie = atelierDeLaJauge(rayon);
  delie.racine.boundVariables = {};
  assert.deepEqual((await ecrireLeLot([correction], {}, delie.api)).sautees, [{ id: correction.id, motif: 'objet-change' }]);
  const absent = atelierDEcriture({ lisibles: [rayon] });
  assert.deepEqual((await ecrireLeLot([correction], {}, absent.api as unknown as ApiDeLiaisons)).sautees, [{ id: correction.id, motif: 'objet-change' }]);
  const horsUcm = atelierDeLaJauge(rayon);
  const ferme = atelierDEcriture({ declaration: '', lisibles: [rayon] });
  const libre = ferme.layer('1:1', 'COMPONENT', { name: 'Focus=Off', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: alias(rayon) } }, ferme.layer('1:0', 'COMPONENT_SET', {}));
  assert.deepEqual((await ecrireLeLot([correction], {}, ferme.api as unknown as ApiDeLiaisons)).ecrites, [correction.id]);
  assert.deepEqual(libre.boundVariables, {});
  assert.equal(libre.cornerRadius, 0);
  assert.deepEqual(horsUcm.journal, []);
});

test('(8) le relevé lit l’effet visible, l’effet masqué et la découpe de chaque layer', async () => {
  const a = atelierDeCalques();
  const enfants = [
    a.calque('ombre', 'FRAME', { effects: [{ type: 'DROP_SHADOW', visible: true }], clipsContent: false }),
    a.calque('masque', 'FRAME', { effects: [{ type: 'DROP_SHADOW', visible: false }], clipsContent: true }),
    a.calque('nu', 'FRAME', { effects: [], clipsContent: false }),
    a.calque('sans-champ', 'FRAME', {}),
  ];
  const jeu = a.calque('variant', 'COMPONENT', { effects: [], clipsContent: false }, enfants);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.deepEqual(issue.releve.variants[0].layers.map((layer) => [layer.id, layer.effetVisible, layer.decoupe]), [
    ['variant', false, false], ['ombre', true, false], ['masque', false, true], ['nu', false, false], ['sans-champ', false, undefined],
  ]);
});

test('(8) un champ d’effets illisible laisse effetVisible absent et consigne la manquée', async () => {
  const a = atelierDeCalques();
  const illisible = a.calque('casse', 'FRAME', { get effects() { throw new Error('effets refusés'); }, get clipsContent() { throw new Error('découpe refusée'); } });
  const jeu = a.calque('variant', 'COMPONENT', {}, [illisible]);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const layer = issue.releve.variants[0].layers.find((l) => l.id === 'casse');
  assert.equal(layer?.effetVisible, undefined);
  assert.equal(layer?.decoupe, undefined);
  assert.ok(issue.releve.lecture.manquees.some((m) => m.layer === 'casse' && m.champ === 'clipsContent'));
  assert.ok(issue.releve.lecture.manquees.some((m) => m.layer === 'casse' && m.champ === 'effects'));
});
