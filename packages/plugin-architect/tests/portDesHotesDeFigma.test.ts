/** Le port réel de la recherche d'hôtes : il lit `getInstancesAsync`, `parent`, `getMainComponentAsync` et `skipInvisibleInstanceChildren` de Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { hotesDeLaPiece, identifiantDeLaSource, portDesHotesDeFigma, type NoeudHote } from '../src/sandbox/hotesDeLaPiece';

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

test('P41 (F-T2-3) : identifiantDeLaSource rend l’identifiant du calque dans le maître', () => {
  assert.equal(identifiantDeLaSource('I12:3;4:5', '12:3'), '4:5');
  assert.equal(identifiantDeLaSource('IX;Y;Z', 'X'), 'IY;Z', 'un calque imbriqué : le reste porte un point-virgule, la source est celle de l’instance Y');
  assert.equal(identifiantDeLaSource('IA;B;C', 'IA;B'), 'C', 'une instance elle-même imbriquée');
  assert.equal(identifiantDeLaSource('IA;B;C;D', 'IA;B'), 'IC;D');
  assert.equal(identifiantDeLaSource('9:9', 'X'), null, 'un calque ajouté dans l’instance n’a aucune source');
});

test('P41 (F-T2-3) : une pièce que le maître pose dans une instance imbriquée reste rattachée à ce maître ; un échange passe à l’ancêtre suivant', async () => {
  for (const [echange, attendu] of [[false, ['Cadre']], [true, []]] as const) {
    const page: FauxFigma = { id: 'page', name: 'Page', type: 'PAGE', parent: null };
    const piece: FauxFigma = { id: 'piece', name: '.Cellule', type: 'COMPONENT', parent: page };
    const autre: FauxFigma = { id: 'autre', name: 'Etoile', type: 'COMPONENT', parent: page };
    const cadre: FauxFigma = { id: 'cadre', name: 'Cadre', type: 'COMPONENT', parent: page };
    const copie: FauxFigma = { id: 'IY;Z', name: 'Cellule', type: 'INSTANCE', parent: cadre, getMainComponentAsync: async () => (echange ? autre : piece) };
    const x: FauxFigma = { id: 'X', name: 'Cadre', type: 'INSTANCE', parent: { id: 'cadre-page', name: 'Doc', type: 'FRAME', parent: page }, getMainComponentAsync: async () => cadre };
    const posee: FauxFigma = { id: 'IX;Y;Z', name: 'Cellule', type: 'INSTANCE', parent: x, getMainComponentAsync: async () => piece };
    piece.getInstancesAsync = async () => [posee];
    const figma = { skipInvisibleInstanceChildren: false, getNodeByIdAsync: async (id: string) => (id === 'IY;Z' ? copie : null) } as never;
    const r = await hotesDeLaPiece(piece, portDesHotesDeFigma(figma, { leve: false }));
    assert.deepEqual(r.hotes.map(({ nom }) => nom), attendu, echange ? 'échange : surcharge de l’instance posée sur une page' : 'la définition de Cadre pose la pièce');
  }
});
