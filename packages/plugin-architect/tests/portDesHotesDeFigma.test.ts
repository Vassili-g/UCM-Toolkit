/** Le port réel de la recherche d'hôtes : il lit `getInstancesAsync`, `parent`, `getMainComponentAsync` et `skipInvisibleInstanceChildren` de Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { hotesDeLaPiece, portDesHotesDeFigma, type NoeudHote } from '../src/sandbox/hotesDeLaPiece';

interface FauxFigma extends NoeudHote {
  parent: FauxFigma | null;
  children?: FauxFigma[];
  getInstancesAsync?: () => Promise<FauxFigma[]>;
  getMainComponentAsync?: () => Promise<FauxFigma | null>;
}

function decor() {
  const page: FauxFigma = { id: 'page', name: 'Page', type: 'PAGE', parent: null, children: [] };
  const piece: FauxFigma = { id: 'piece', name: '.Cellule', type: 'COMPONENT', parent: page };
  const hote: FauxFigma = { id: 'hote', name: 'Lanternon', type: 'COMPONENT', parent: page };
  const instance: FauxFigma = { id: 'instance', name: '.Cellule', type: 'INSTANCE', parent: hote };
  piece.getInstancesAsync = async () => [instance];
  instance.getMainComponentAsync = async () => piece;
  return { piece, hote, instance };
}

test('P41 3.2 : le port de Figma lit les instances, les parents et le jeton d’annulation', async () => {
  const { piece } = decor();
  const jeton = { leve: false };
  const trouves = await hotesDeLaPiece(piece, portDesHotesDeFigma({ skipInvisibleInstanceChildren: false }, jeton));
  assert.equal(trouves.statut, 'unique');
  assert.deepEqual(trouves.hotes.map(({ nom }) => nom), ['Lanternon']);
  assert.equal(trouves.instancesMasqueesIgnorees, false);
  jeton.leve = true;
  assert.equal((await hotesDeLaPiece(piece, portDesHotesDeFigma({ skipInvisibleInstanceChildren: false }, jeton))).raison, 'annulation');
});

test('P41 3.2 : le port annonce `skipInvisibleInstanceChildren`, et un nœud sans `getInstancesAsync` donne « incomplet »', async () => {
  const { piece } = decor();
  assert.equal((await hotesDeLaPiece(piece, portDesHotesDeFigma({ skipInvisibleInstanceChildren: true }, { leve: false }))).instancesMasqueesIgnorees, true);
  delete piece.getInstancesAsync;
  const trouves = await hotesDeLaPiece(piece, portDesHotesDeFigma({ skipInvisibleInstanceChildren: false }, { leve: false }));
  assert.equal(trouves.statut, 'incomplet');
  assert.equal(trouves.raison, 'lecture');
});
