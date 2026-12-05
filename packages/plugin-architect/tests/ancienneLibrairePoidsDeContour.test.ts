/**
 * C86 : un contour lié côté par côté à `Stroke/Outline` d'une library désactivée reçoit `stroke/outline-weight` de la library active,
 * sur chacun des quatre côtés. Le relevé ne garde `strokeWeight` que si les quatre côtés sont égaux ; l'écriture relie les quatre champs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLaStructure, type CatalogueDeReference, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { collectionFigma, portDeTest, variableFigma, atelierDeCalques, atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

import { lireLeReleve } from '../src/releveDuComposant';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const COTES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];

async function releveDePastille(champs: Record<string, unknown>): Promise<ReleveDeComposant> {
  const a = atelierDeCalques();
  const distante = variableFigma('VariableID:cle-vieux-contour/1:3', 'VariableCollectionId:cle-ancienne/1:2', 'Stroke/Outline', 'FLOAT', {}, true);
  const { port } = portDeTest([], [], [distante], [collectionFigma('VariableCollectionId:cle-ancienne/1:2', 'Layout', ['M'], [], true)]);
  const contour = a.calque('contour', 'RECTANGLE', {
    name: 'contour', strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true }], strokeWeight: 1,
    boundVariables: Object.fromEntries(COTES.map((cote) => [cote, alias(distante.id)])), ...champs,
  });
  const variant = a.calque('variant', 'COMPONENT', { name: 'Size=M', variantProperties: { Size: 'M' } }, [contour]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', {
    name: 'Pastille', key: 'cle-pastille', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'M', variantOptions: ['M'] } },
  }, [variant]);
  const issue = await lireLeReleve(a.port(port), jeu);
  if (issue.statut !== 'lu') throw new Error('relevé illisible');
  return issue.releve;
}

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'active', nom: 'Layout', role: null, modes: [{ id: 'm', nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: 'k-outline', nom: 'Stroke/outline-weight', collection: 'active', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { m: { valeur: 1 } } }],
  librariesActives: { collections: [{ cle: 'active', nom: 'Layout', library: 'Library Neuve', lue: true }], variables: [{ cle: 'k-outline', nom: 'Stroke/outline-weight', type: 'FLOAT', collection: 'active' }] },
};

const neuve: VariableDEcriture = { id: 'VariableID:k-outline/9:9', key: 'k-outline', name: 'Stroke/outline-weight', remote: true };
const ancienne: VariableDEcriture = { id: 'VariableID:cle-vieux-contour/1:3', key: 'cle-VariableID:cle-vieux-contour/1:3', name: 'Stroke/Outline', remote: true };

test('Appliquer relie les quatre côtés du contour à stroke/outline-weight', async () => {
  const releve = await releveDePastille({});
  const constats = controlerLaStructure(releve, catalogue).filter((c) => c.code === 'C86');
  assert.deepEqual(constats.map((c) => c.correction?.cible.champ), COTES);
  const a = atelierDEcriture({ importables: [neuve], lisibles: [ancienne] });
  const frame = a.layer('1:1', 'FRAME', { strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, boundVariables: Object.fromEntries(COTES.map((cote) => [cote, alias(ancienne.id)])) });
  const corrections = constats.map((c) => ({ ...c.correction!, cible: { ...c.correction!.cible, layer: '1:1' }, aRelire: { ...c.correction!.aRelire, axes: {} } }));
  const rendu = await ecrireLeLot(corrections, {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu.sautees, []);
  assert.equal(rendu.ecrites.length, 4);
  assert.deepEqual(frame.boundVariables, Object.fromEntries(COTES.map((cote) => [cote, alias(neuve.id)])));
});

test('des côtés inégaux : le relevé ne garde pas strokeWeight et C86 ne corrige pas', async () => {
  const releve = await releveDePastille({ strokeWeight: Symbol('mixed'), strokeTopWeight: 1, strokeRightWeight: 2, strokeBottomWeight: 1, strokeLeftWeight: 1 });
  assert.equal(releve.variants[0].layers.find((layer) => layer.id === 'contour')?.strokeWeight, undefined);
  const constats = controlerLaStructure(releve, catalogue).filter((c) => c.code === 'C86');
  assert.equal(constats.length, 4);
  assert.ok(constats.every((c) => c.correction === undefined));
});
