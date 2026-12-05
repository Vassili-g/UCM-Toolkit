/**
 * D-T2-4 : Figma lève à la lecture du `type` ou du `name` d'un nœud supprimé. La destination `removed` ne mène nulle part quelle que
 * soit la lisibilité de ses détails : `removed` se lit avant eux, et le détail d'une destination vivante ne décide jamais de son existence.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { destinationsDisparues, donnees3dEtTemporellesNonPortees } from '../src/composant/contract/unsupportedProperties';

async function pertes(destination: unknown) {
  (globalThis as { figma?: unknown }).figma = { getNodeByIdAsync: async () => destination };
  const jeu = { id: 'jeu-aigrette', type: 'COMPONENT_SET', children: [] as unknown[] };
  const variant = { id: 'v-aigrette', name: 'State=Hover', type: 'COMPONENT', parent: jeu, reactions: [{ trigger: { type: 'ON_PRESS' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', destinationId: 'v-disparu', transition: null }] }] };
  jeu.children.push(variant);
  const node = variant as unknown as SceneNode;
  const lectures = await destinationsDisparues(node);
  return { lectures, pertes: donnees3dEtTemporellesNonPortees(node, lectures).filter((p) => p.propriete === 'reactions') };
}

const leve = (message: string) => (): never => { throw new Error(message); };

test('D-T2-4 : une destination removed dont type et name lèvent ne donne aucune perte', async () => {
  const destination = { id: 'v-disparu', removed: true, get type(): string { return leve('Node is removed')(); }, get name(): string { return leve('Node is removed')(); }, get parent(): unknown { return leve('Node is removed')(); } };
  const { lectures, pertes: retenues } = await pertes(destination);
  assert.equal(lectures.get('v-disparu')?.rendu, 'supprimee');
  assert.deepEqual(retenues, []);
});

test('une destination vivante dont le nom ne se lit pas reste présente et garde la perte', async () => {
  const destination = { id: 'v-disparu', removed: false, type: 'FRAME', get name(): string { return leve('illisible')(); }, get parent(): unknown { return leve('illisible')(); } };
  const { lectures, pertes: retenues } = await pertes(destination);
  assert.deepEqual(lectures.get('v-disparu'), { id: 'v-disparu', rendu: 'presente', type: 'FRAME' });
  assert.equal(retenues.length, 1);
});

test('une destination dont `removed` ne se lit pas reste illisible et garde la perte', async () => {
  const destination = { id: 'v-disparu', get removed(): boolean { return leve('illisible')(); } };
  const { lectures, pertes: retenues } = await pertes(destination);
  assert.equal(lectures.get('v-disparu')?.rendu, 'illisible');
  assert.equal(retenues.length, 1);
});
