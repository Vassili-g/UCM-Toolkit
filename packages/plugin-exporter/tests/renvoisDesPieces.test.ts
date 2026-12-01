/**
 * Les renvois des occurrences de pièce (P22, case 5.2b, forme §2.4) : chaque slot `piece` de l'arbre 15.0 reçoit un renvoi complet, qui
 * cite par `nodeId` la variante que l'instance montre. Les renvois restent internes (`pourLaPublication.renvoisDesPieces`) tant que
 * le contrat publié garde la 14.0 ; la vue, les clés de couleur et l'assemblage de `pieces` viennent avec le lot 5.3.
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChildStructure } from '@ucm-kit/core/format';
import type { RenvoiDePiece } from 'ucm-plugin-socle/src/composant/contract/renvoisDesPieces';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { analyserLeDocument, composantDuBanc, masqueeEnDur, masqueeParUneProp, sousUnCadre } from './aides/documentDuBanc';

type Analyse = Awaited<ReturnType<typeof analyserLeDocument>>;
type Interne = Analyse['interne'];

/** Un renvoi sans la matière de sa vue : ce que le lot fixe est l'adresse, l'identité et la variante citée. */
function resume(renvoi: RenvoiDePiece): unknown {
  return {
    slotPath: renvoi.slotPath, nodeId: renvoi.nodeId, piece: renvoi.piece, variant: renvoi.variant,
    ...(renvoi.pieces.length > 0 ? { pieces: renvoi.pieces.map(resume) } : {}),
  };
}

/** Les renvois du variant de ce nodeId. Un propriétaire qui ne pose aucune pièce n'a aucune entrée. */
function renvoisDe(interne: Interne, nodeId: string): RenvoiDePiece[] {
  const { matrix, renvoisDesPieces } = interne.pourLaPublication;
  const entree = matrix.variants.find(({ component }) => component.id === nodeId);
  assert.ok(entree, `variant ${nodeId}`);
  return renvoisDesPieces.get(entree.component) ?? [];
}

/** L'analyse d'une pièce, par l'identifiant de son component set. */
function piece(analyse: Analyse, id: string): Interne {
  const trouvee = analyse.interne.pourLaPublication.pieces.get(id);
  assert.ok(trouvee, `analyse de la pièce ${id}`);
  return trouvee;
}

/** Les slots `piece` d'une structure 15.0, avec leur chemin, dans l'ordre de l'arbre. */
function slotsPiece(enfants: readonly ChildStructure[] = [], parent: string[] = []): Array<{ chemin: string[]; slot: ChildStructure }> {
  return enfants.flatMap((slot) => {
    const chemin = [...parent, slot.slot];
    return [...(slot.piece === undefined ? [] : [{ chemin, slot }]), ...slotsPiece(slot.children, chemin)];
  });
}

function structure15(interne: Interne, nodeId: string): ChildStructure[] {
  const { matrix, extracted } = interne.pourLaPublication;
  const entree = matrix.variants.find(({ component }) => component.id === nodeId)!;
  return extracted.structuresEn15.get(entree.component)?.children ?? [];
}

/** Toutes les variantes citées, imbriquées comprises. */
function citees(renvois: readonly RenvoiDePiece[]): string[] {
  return renvois.flatMap((renvoi) => [renvoi.variant, ...citees(renvoi.pieces)]);
}

test('chaque slot piece de chaque variant reçoit un renvoi de même slotPath, qui cite la variante posée par son nodeId', async () => {
  const boite = await analyserLeDocument(dessinerLaboratoire('boite'));
  assert.deepEqual(renvoisDe(boite.interne, 'v').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-0' }]);
  assert.deepEqual(renvoisDe(boite.interne, 'v-bis').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose-bis', piece: 'Cellule', variant: 'cellule-0' }]);

  // Chaque variant de l'hôte pose une variante différente : « cellule-1 » n'est posée qu'ici.
  const apercu = await analyserLeDocument(dessinerLaboratoire('apercu'));
  assert.deepEqual(renvoisDe(apercu.interne, 'v').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-1' }]);
  assert.deepEqual(renvoisDe(apercu.interne, 'v-bis').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose-bis', piece: 'Cellule', variant: 'cellule-0' }]);

  // La cardinalité vaut sous un cadre de l'hôte, et dans un SLOT.
  for (const [nom, doc] of [['cadre', sousUnCadre(dessinerLaboratoire('boite'))], ['slot', dessinerLaboratoire('slot-hote')], ['icones', dessinerLaboratoire('icones')]] as const) {
    const { interne } = await analyserLeDocument(doc);
    for (const { component } of interne.pourLaPublication.matrix.variants) {
      assert.ok(interne.pourLaPublication.renvoisDesPieces.has(component), `${nom} : ${component.id} a sa liste, même vide`);
      const attendus = slotsPiece(structure15(interne, component.id)).map(({ chemin }) => chemin);
      assert.deepEqual(renvoisDe(interne, component.id).map(({ slotPath }) => slotPath), attendus, `${nom} : ${component.id}`);
    }
  }
  const cadre = await analyserLeDocument(sousUnCadre(dessinerLaboratoire('boite')));
  assert.deepEqual(renvoisDe(cadre.interne, 'v').map(({ slotPath }) => slotPath), [['enveloppe', 'cellule']], 'le chemin du renvoi est celui de la forme 15.0, pas celui de la 14.0');
});

test('une pièce masquée par une prop de l’hôte reçoit son renvoi complet, une pièce masquée sans prop n’en reçoit pas', async () => {
  const { interne } = await analyserLeDocument(masqueeEnDur(masqueeParUneProp(dessinerLaboratoire('boite'))));
  const [renvoi] = renvoisDe(interne, 'v');
  assert.deepEqual(resume(renvoi), { slotPath: ['cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-0' });
  assert.equal(structure15(interne, 'v')[0].visibilityProp, 'voir', 'la prop de l’hôte se dit sur le slot');
  assert.ok(renvoi.feuille.paints.length > 0, 'le renvoi est complet malgré le masque : il porte les couleurs de l’occurrence');
  assert.ok(renvoi.structure.children, 'et sa vue');
  assert.deepEqual(renvoisDe(interne, 'v-bis'), [], 'un calque masqué sans prop sort de l’arbre, et son renvoi avec lui');

  const slot = await analyserLeDocument(dessinerLaboratoire('slot-hote'));
  assert.deepEqual(renvoisDe(slot.interne, 'v').map(resume), [{ slotPath: ['contenu', 'cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-0' }], 'la pièce d’un SLOT masqué par une prop garde son renvoi');
});

test('deux occurrences du même maître dans un variant reçoivent deux renvois distincts', async () => {
  const { interne } = await analyserLeDocument(dessinerLaboratoire('icones'));
  const renvois = renvoisDe(interne, 'v');
  assert.deepEqual(renvois.map(resume), [
    { slotPath: ['cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-0' },
    { slotPath: ['cellule-2'], nodeId: 'pose-seconde', piece: 'Cellule', variant: 'cellule-0' },
  ]);
  assert.notEqual(renvois[0], renvois[1]);
  assert.notEqual(renvois[0].structure, renvois[1].structure, 'chaque occurrence a sa propre vue');
  assert.deepEqual(renvoisDe(interne, 'v-bis').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose-bis', piece: 'Cellule', variant: 'cellule-0' }]);
});

test('un renvoi imbriqué se relève sur l’instance de l’occurrence, et cite la variante que le maître intermédiaire pose', async () => {
  const analyse = await analyserLeDocument(dessinerLaboratoire('pose-arrivee'));
  const nodeIdImbrique = idDeCopie('pose', 'interieur-0');
  const imbrique = { slotPath: ['perle'], nodeId: nodeIdImbrique, piece: 'Perle', variant: 'perle-0' };
  assert.deepEqual(renvoisDe(analyse.interne, 'v').map(resume), [{ slotPath: ['cellule'], nodeId: 'pose', piece: 'Cellule', variant: 'cellule-0', pieces: [imbrique] }]);
  assert.deepEqual(renvoisDe(analyse.interne, 'v-bis').map(resume), [{
    slotPath: ['cellule'], nodeId: 'pose-bis', piece: 'Cellule', variant: 'cellule-0',
    pieces: [{ ...imbrique, nodeId: idDeCopie('pose-bis', 'interieur-0') }],
  }]);

  // Le maître intermédiaire pose la même variante dans son propre variant : c'est contre elle que le renvoi imbriqué se lit.
  const cellule = piece(analyse, 'cellule');
  assert.deepEqual(renvoisDe(cellule, 'cellule-0').map(resume), [{ slotPath: ['perle'], nodeId: 'interieur-0', piece: 'Perle', variant: 'perle-0' }]);
  assert.equal(renvoisDe(analyse.interne, 'v')[0].pieces[0].variant, renvoisDe(cellule, 'cellule-0')[0].variant);
  assert.deepEqual(renvoisDe(cellule, 'cellule-1').map(resume), [{ slotPath: ['perle'], nodeId: 'interieur-1', piece: 'Perle', variant: 'perle-1' }]);

  // La vue de l'occurrence s'arrête à la pièce imbriquée, et sa feuille ne reprend pas ses couleurs.
  const [occurrence] = renvoisDe(analyse.interne, 'v');
  assert.deepEqual(slotsPiece(occurrence.structure.children).map(({ chemin }) => chemin), [['perle']]);
  assert.equal(slotsPiece(occurrence.structure.children)[0].slot.children, undefined);
});

test('une pièce imbriquée remplacée cite la variante effectivement posée, pas celle du maître intermédiaire', async () => {
  for (const [dessin, variante] of [['imbrique', 'perle-1'], ['axe-impose', 'perle-2']] as const) {
    const analyse = await analyserLeDocument(dessinerLaboratoire(dessin));
    const [occurrence] = renvoisDe(analyse.interne, 'v');
    assert.equal(occurrence.variant, 'cellule-0', dessin);
    assert.deepEqual(occurrence.pieces.map(resume), [{ slotPath: ['perle'], nodeId: idDeCopie('pose', 'interieur-0'), piece: 'Perle', variant: variante }], dessin);
    assert.equal(renvoisDe(piece(analyse, 'cellule'), 'cellule-0')[0].variant, 'perle-0', `${dessin} : le maître intermédiaire pose toujours perle-0`);
    // v-bis ne remplace rien et garde la variante du maître intermédiaire.
    assert.equal(renvoisDe(analyse.interne, 'v-bis')[0].pieces[0].variant, 'perle-0', dessin);
  }
  // La feuille de l'occurrence est la sienne : les couleurs de la pièce échangée n'y entrent pas, elles sont dans le renvoi imbriqué.
  const analyse = await analyserLeDocument(dessinerLaboratoire('imbrique'));
  const [occurrence] = renvoisDe(analyse.interne, 'v');
  const tokens = (renvoi: RenvoiDePiece) => renvoi.feuille.paints.map(({ token }) => token.split('.').pop());
  assert.deepEqual(tokens(occurrence), ['depart']);
  assert.deepEqual(tokens(occurrence.pieces[0]), ['arrivee']);
});

test('une variante que l’hôte ne pose jamais n’a aucun renvoi, et reste dans l’analyse de la pièce', async () => {
  const analyse = await analyserLeDocument(dessinerLaboratoire('pose-arrivee'));
  const posees = new Set([...citees(renvoisDe(analyse.interne, 'v')), ...citees(renvoisDe(analyse.interne, 'v-bis'))]);
  assert.deepEqual([...posees].sort(), ['cellule-0', 'perle-0']);
  const idsDe = (interne: Interne) => interne.pourLaPublication.matrix.variants.map(({ component }) => component.id);
  assert.deepEqual(idsDe(piece(analyse, 'cellule')), ['cellule-0', 'cellule-1'], 'cellule-1 reste dans l’analyse de Cellule');
  assert.deepEqual(idsDe(piece(analyse, 'perle')), ['perle-0', 'perle-1', 'perle-2'], 'perle-1 et perle-2 restent dans celle de Perle');
  // La variante non posée garde ses propres renvois : elle pose perle-1.
  assert.deepEqual(citees(renvoisDe(piece(analyse, 'cellule'), 'cellule-1')), ['perle-1']);
  assert.deepEqual(renvoisDe(piece(analyse, 'perle'), 'perle-2'), []);
});

test('un hôte sans pièce n’a aucun renvoi, et le contrat publié garde la 14.0', async () => {
  const sans = await analyserLeDocument(composantDuBanc(['texte']));
  assert.equal(sans.interne.pourLaPublication.renvoisDesPieces.size, 0);

  for (const dessin of ['boite', 'imbrique', 'icones', 'slot-hote', 'pose-arrivee'] as DessinLaboratoire[]) {
    const { contrat } = await analyserLeDocument(dessinerLaboratoire(dessin));
    assert.equal(contrat.meta.contractVersion, '14.0', dessin);
    assert.equal(contrat.pieces, undefined, dessin);
    for (const variant of contrat.variants) assert.equal('pieces' in variant, false, `${dessin} : ${variant.nodeId}`);
    assert.equal(/"piece"|"renvois?"|"feuille"/.test(JSON.stringify(contrat)), false, dessin);
  }
});
