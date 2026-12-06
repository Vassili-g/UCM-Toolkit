/** Les échanges et les contenus de slot gardent leur propriétaire sous plusieurs instances. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { hotesDeLaPiece, portDesHotesDeFigma } from '../src/sandbox/hotesDeLaPiece';

async function cas(imbrique: boolean, slot = false, poseeDansCoquille = false) {
  const index = new Map<string, any>();
  const n = (id: string, type: string, name: string, parent: any = null, principal?: any) => {
    const node: any = { id, type, name, parent, children: [] };
    if (parent) parent.children.push(node);
    if (principal) node.getMainComponentAsync = async () => principal;
    index.set(id, node);
    return node;
  };
  const page = n('1:1', 'PAGE', 'Page');
  const piece = n('2:1', 'COMPONENT', '.Pastille', page);
  const etoile = n('3:1', 'COMPONENT', 'Etoile', page);
  const cadre = n('4:1', 'COMPONENT', 'Cadre', page);
  if (!slot) n('4:2', 'INSTANCE', 'Emplacement', cadre, etoile);
  else n('4:3', 'SLOT', 'Ajout', cadre);
  const groupe = n('6:1', 'COMPONENT', 'Groupe', page);
  let cadrePose: any;
  if (imbrique) {
    const coquille = n('5:1', 'COMPONENT', 'Coquille', page);
    const cadreSource = n('5:2', 'INSTANCE', 'Cadre', coquille, cadre);
    if (!slot) n('I5:2;4:2', 'INSTANCE', 'Emplacement', cadreSource, poseeDansCoquille ? piece : etoile);
    else n('I5:2;4:3', 'SLOT', 'Ajout', cadreSource);
    const coquillePosee = n('6:2', 'INSTANCE', 'Coquille', groupe, coquille);
    cadrePose = n('I6:2;5:2', 'INSTANCE', 'Cadre', coquillePosee, cadre);
  } else cadrePose = n('6:2', 'INSTANCE', 'Cadre', groupe, cadre);
  const prefixe = cadrePose.id.startsWith('I') ? cadrePose.id : `I${cadrePose.id}`;
  const parent = slot ? n(`${prefixe};4:3`, 'SLOT', 'Ajout', cadrePose) : cadrePose;
  const pose = n(slot ? '9:9' : `${prefixe};4:2`, 'INSTANCE', '.Pastille', parent, piece);
  piece.getInstancesAsync = async () => [pose];
  const resultat = await hotesDeLaPiece(piece, portDesHotesDeFigma({ skipInvisibleInstanceChildren: false, getNodeByIdAsync: async (id: string) => index.get(id) ?? null } as any, { leve: false }));

  return resultat.hotes.map(h => h.nom);
}
test('témoin : un échange directement sous Cadre appartient à Groupe', async () => {
  assert.deepEqual(await cas(false), ['Groupe']);
});
test('R3-5 : un échange sous deux instances appartient au composant qui porte la surcharge', async () => {
  assert.deepEqual(await cas(true), ['Groupe'], 'Coquille ne pose que Etoile dans sa définition');
});
test('R3-5 : un contenu de slot sous deux instances garde aussi son vrai propriétaire', async () => {
  assert.deepEqual(await cas(true, true), ['Groupe'], 'Coquille ne fournit aucun contenu au slot dans sa définition');
});

test('un contenu ajouté au slot sous un seul ancêtre appartient à Groupe', async () => { assert.deepEqual(await cas(false, true), ['Groupe']); });

test('un échange défini dans Coquille reste attribué à Coquille sous Groupe', async () => {
  assert.deepEqual(await cas(true, false, true), ['Coquille']);
});

