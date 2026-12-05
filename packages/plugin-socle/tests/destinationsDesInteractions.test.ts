/**
 * R-1 : une interaction `CHANGE_TO` dont la destination n'est plus un calque vivant ne perd rien, qu'elle soit introuvable ou rendue
 * `removed`. Une destination vivante hors du jeu garde la perte, et le point la nomme avec ce que Figma en rend.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { destinationsDisparues, donnees3dEtTemporellesNonPortees, unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { phraseDe } from '../src/composant/contract/localisation';

const vers = (destinationId: string) => ({ type: 'NODE', destinationId, navigation: 'CHANGE_TO', transition: null });
const reaction = (...actions: unknown[]) => ({ actions, trigger: { type: 'ON_PRESS' } });

function variantAvec(...reactions: unknown[]): SceneNode {
  const jeu: Record<string, unknown> = { type: 'COMPONENT_SET', id: 'jeu', children: [] as unknown[] };
  const variant = { type: 'COMPONENT', id: 'v-hover', name: 'State=Hover', parent: jeu, reactions };
  (jeu.children as unknown[]).push(variant, { type: 'COMPONENT', id: 'v-autre', parent: jeu });
  return variant as unknown as SceneNode;
}

const poserFigma = (lire: (id: string) => Promise<unknown>) => { (globalThis as { figma?: unknown }).figma = { getNodeByIdAsync: lire }; };
const perte = async (node: SceneNode) => donnees3dEtTemporellesNonPortees(node, await destinationsDisparues(node)).filter((p) => p.propriete === 'reactions');

test('Figma rend null : la destination ne mène nulle part, aucune perte', async () => {
  poserFigma(async () => null);
  assert.deepEqual(await perte(variantAvec(reaction(vers('3:231')))), []);
});

test('Figma rend un nœud removed : la destination ne mène nulle part, aucune perte', async () => {
  poserFigma(async (id) => ({ id, removed: true, type: 'COMPONENT', name: 'Pressed' }));
  assert.deepEqual(await perte(variantAvec(reaction(vers('3:231')))), []);
});

test('une destination vivante hors du jeu garde la perte, nommée, avec ce que Figma en rend', async () => {
  poserFigma(async (id) => ({ id, removed: false, type: 'FRAME', name: 'Écran 2', parent: { name: 'Page 1' } }));
  const node = variantAvec(reaction(vers('3:231')));
  const [point] = unsupportedPropertyWarnings(node, true, await destinationsDisparues(node));
  assert.ok(point, 'la perte reste');
  assert.match(phraseDe(point), /vers le layer « Écran 2 »/);
  assert.deepEqual(point.destinations, [{ id: '3:231', rendu: 'presente', type: 'FRAME', nom: 'Écran 2', parent: 'Page 1' }]);
});

test('une destination disparue et une destination vivante : la perte reste, les deux sont dans les faits, une seule est nommée', async () => {
  poserFigma(async (id) => id === 'mort' ? { id, removed: true, type: 'FRAME', name: 'Mort' } : { id, removed: false, type: 'FRAME', name: 'Vivant' });
  const node = variantAvec(reaction(vers('mort'), vers('vivant')));
  const [point] = unsupportedPropertyWarnings(node, true, await destinationsDisparues(node));
  assert.ok(point);
  assert.match(phraseDe(point), /vers le layer « Vivant »/);
  assert.doesNotMatch(phraseDe(point), /Mort/);
  assert.deepEqual(point.destinations?.map((d) => [d.id, d.rendu]), [['mort', 'supprimee'], ['vivant', 'presente']]);
});

test('une recherche refusée garde la perte, avec la lecture « illisible » dans les faits', async () => {
  poserFigma(async () => { throw new Error('refusée'); });
  const node = variantAvec(reaction(vers('3:231')));
  const [point] = unsupportedPropertyWarnings(node, true, await destinationsDisparues(node));
  assert.ok(point);
  assert.deepEqual(point.destinations, [{ id: '3:231', rendu: 'illisible' }]);
});
