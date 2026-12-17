/**
 * Un texte posé sur un tracé (`TEXT_PATH`) peint un premier plan, comme un `TEXT`. Le rapport de StressTest du 17 décembre rendait
 * « la couleur … peint ici le rôle « background », mais le layer « Libellé » lui donne déjà le rôle « foreground » » pour le texte
 * courbe `bonjour`, lié au même token de texte que `Libellé`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { getSlotTokens } from '../src/composant/contract/extractVariantTokens';

const lien = { type: 'VARIABLE_ALIAS', id: 'texte' };
const texte = (id: string, type: string, name: string) => ({
  id, type, name, visible: true, opacity: 1, blendMode: 'PASS_THROUGH', isMask: false, rotation: 0, effects: [], strokes: [],
  fills: [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: lien } }],
  boundVariables: { fills: [lien] }, characters: 'bonjour',
});

async function avertissements(typeDuSecond: string): Promise<string[]> {
  const enfants = [texte('1:2', 'TEXT', 'Libellé'), texte('1:3', typeDuSecond, 'bonjour')];
  const racine = {
    id: '1:1', type: 'FRAME', name: 'Size=Small', visible: true, opacity: 1, blendMode: 'PASS_THROUGH', isMask: false, rotation: 0,
    fills: [], strokes: [], effects: [], boundVariables: {}, children: enfants, findAll: () => enfants,
  } as unknown as SceneNode;
  const warnings: string[] = [];
  await getSlotTokens(racine, { resolve: async () => 'components.stresstest.info.cellule.color.text' }, warnings);
  return warnings.filter((w) => w.includes('déjà le rôle'));
}

test('un texte sur un tracé et un texte liés au même token de texte ne se contredisent pas sur le rôle', async () => {
  assert.deepEqual(await avertissements('TEXT_PATH'), []);
});

test('témoin : un rectangle lié au même token de texte reçoit le conflit de rôle', async () => {
  assert.equal((await avertissements('RECTANGLE')).length, 1);
});
