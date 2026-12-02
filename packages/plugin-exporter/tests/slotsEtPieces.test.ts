/**
 * Le contenu d'un `SLOT` et les pièces (P22, case 5.2d, forme §2.9 et §2.11). Le `SLOT` d'un hôte garde son contenu par défaut, et la
 * pièce qu'il contient reçoit son renvoi. Un `SLOT` que l'hôte remplit dans une occurrence de pièce reçoit une perte, portée par le
 * renvoi de l'occurrence, et le contrat publié la range dans `meta.diagnostics`.
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChildStructure } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import type { RenvoiDePiece } from 'ucm-plugin-socle/src/composant/contract/renvoisDesPieces';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, instancier, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, structureDuContrat, renvoisDe } from './aides/documentDuBanc';

/** Le chemin de chaque slot `piece` d'une structure, dans l'ordre de l'arbre. */
function cheminsDePieces(enfants: readonly ChildStructure[] = [], parent: readonly string[] = []): string[][] {
  return enfants.flatMap((slot) => {
    const chemin = [...parent, slot.slot];
    return [...(slot.piece === undefined ? [] : [chemin]), ...cheminsDePieces(slot.children, chemin)];
  });
}

/** Une pièce posée dans le contenu par défaut du `SLOT` de l'hôte, à côté de la première. */
function avecUneSecondePiece(doc: DocumentGenere): DocumentGenere {
  instancier(doc, { id: 'pose-seconde', parent: 'contenu', maitre: 'cellule-0', name: '.Cellule' });
  return doc;
}

/** Un contenu d'origine dans le `SLOT` du maître de la pièce, recopié dans l'occurrence de `v-bis` comme Figma le fait. */
function avecUnContenuParDefaut(doc: DocumentGenere): DocumentGenere {
  poserUnCalque(doc, 'ajout', { id: 'defaut', type: 'RECTANGLE', name: 'Contenu d’origine' });
  poserUnCalque(doc, idDeCopie('pose-bis', 'ajout'), { id: idDeCopie('pose-bis', 'defaut'), type: 'RECTANGLE', name: 'Contenu d’origine' });
  poserUnCalque(doc, idDeCopie('pose', 'ajout'), { id: idDeCopie('pose', 'defaut'), type: 'RECTANGLE', name: 'Contenu d’origine' }, 0);
  return doc;
}

const perteDe = (renvoi: RenvoiDePiece) => renvoi.pertes.map(({ piece, slot, slotPath, nodeId }) => ({ piece, slot, slotPath, nodeId }));

test('F11-D6-slot-hote : la pièce du contenu par défaut d’un SLOT de l’hôte a son slot piece et un renvoi de même chemin', async () => {
  const analyse = await analyserLeDocument(dessinerLaboratoire('slot-hote'));
  assert.equal(calqueDe(dessinerLaboratoire('slot-hote'), 'contenu').type, 'SLOT');
  const [contenu] = structureDuContrat(analyse, 'v').children ?? [];
  assert.equal(contenu.slot, 'contenu');
  assert.deepEqual(contenu.children, [{ slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' }], 'le SLOT garde son contenu, arrêté à la pièce');

  const renvois = renvoisDe(analyse.interne, 'v');
  assert.deepEqual(renvois.map(({ slotPath }) => slotPath), cheminsDePieces(structureDuContrat(analyse, 'v').children));
  assert.deepEqual(renvois.map(({ slotPath }) => slotPath), [['contenu', 'cellule']]);
  assert.deepEqual(renvois.map(({ nodeId, piece, variant }) => [nodeId, piece, variant]), [['pose', 'Cellule', 'cellule-0']]);
  assert.deepEqual(renvoisDe(analyse.interne, 'v-bis'), [], 'v-bis ne pose rien dans le SLOT');
});

test('deux pièces dans le contenu par défaut d’un SLOT de l’hôte : deux renvois, un par slot piece', async () => {
  const analyse = await analyserLeDocument(avecUneSecondePiece(dessinerLaboratoire('slot-hote')));
  const [contenu] = structureDuContrat(analyse, 'v').children ?? [];
  assert.deepEqual(contenu.children?.map(({ slot, piece }) => [slot, piece]), [['cellule', 'Cellule'], ['cellule-2', 'Cellule']]);

  const renvois = renvoisDe(analyse.interne, 'v');
  assert.deepEqual(renvois.map(({ slotPath }) => slotPath), [['contenu', 'cellule'], ['contenu', 'cellule-2']]);
  assert.deepEqual(renvois.map(({ nodeId }) => nodeId), ['pose', 'pose-seconde']);
  assert.deepEqual(renvois.map(({ slotPath }) => slotPath), cheminsDePieces(structureDuContrat(analyse, 'v').children));
});

test('le SLOT de l’hôte ne reçoit aucune perte : son contenu par défaut est décrit comme en 14.0', async () => {
  const analyse = await analyserLeDocument(avecUneSecondePiece(dessinerLaboratoire('slot-hote')));
  for (const renvoi of renvoisDe(analyse.interne, 'v')) assert.deepEqual(renvoi.pertes, []);
});

test('M-A03-slot-rempli : un SLOT de pièce que l’hôte remplit dans une occurrence reçoit une perte qui nomme la pièce, le slot et l’occurrence', async () => {
  const analyse = await analyserLeDocument(dessinerLaboratoire('slot-piece'));
  const [renvoi] = renvoisDe(analyse.interne, 'v');
  assert.equal(renvoi.nodeId, 'pose', 'la perte est celle de l’occurrence que l’hôte remplit');
  assert.deepEqual(perteDe(renvoi), [{ piece: 'Cellule', slot: 'Ajout', slotPath: ['ajout'], nodeId: idDeCopie('pose', 'ajout') }]);

  const [perte] = renvoi.pertes;
  assert.equal(perte.code, 'UCM_PORTABLE_PROJECTION_WARNING');
  assert.equal(perte.severity, 'warning');
  assert.match(perte.message, /« Ajout »/, 'le message nomme le SLOT');
  assert.match(perte.message, /« \.Cellule »/, 'et la pièce interne');
  assert.equal(perte.message.includes('{'), false, 'le message ne cite aucun chemin de contrat');
});

test('un SLOT rempli d’une pièce ou d’une dépendance reçoit la même perte', async () => {
  const doc = dessinerLaboratoire('slot-piece');
  instancier(doc, { id: 'dans-le-slot', parent: idDeCopie('pose', 'ajout'), maitre: 'cellule-0', name: '.Cellule' });
  const analyse = await analyserLeDocument(doc);
  const [renvoi] = renvoisDe(analyse.interne, 'v');
  assert.deepEqual(perteDe(renvoi), [{ piece: 'Cellule', slot: 'Ajout', slotPath: ['ajout'], nodeId: idDeCopie('pose', 'ajout') }]);
});

test('la même pièce, SLOT laissé vide par l’hôte : aucune perte', async () => {
  const analyse = await analyserLeDocument(dessinerLaboratoire('slot-piece'));
  const [vide] = renvoisDe(analyse.interne, 'v-bis');
  assert.equal(vide.nodeId, 'pose-bis');
  assert.deepEqual(vide.pertes, []);
});

test('un contenu d’origine du SLOT que l’hôte garde ne se compte pas, un contenu d’origine retiré ou ajouté se compte', async () => {
  const analyse = await analyserLeDocument(avecUnContenuParDefaut(dessinerLaboratoire('slot-piece')));
  const [rempli] = renvoisDe(analyse.interne, 'v');
  const [intact] = renvoisDe(analyse.interne, 'v-bis');
  assert.deepEqual(intact.pertes, [], 'v-bis garde le contenu d’origine tel quel');
  assert.equal(rempli.pertes.length, 1, 'v garde le contenu d’origine et ajoute le sien');

  const doc = avecUnContenuParDefaut(dessinerLaboratoire('slot-piece'));
  const fente = calqueDe(doc, idDeCopie('pose-bis', 'ajout'));
  fente.children = [];
  doc.noeuds.splice(doc.noeuds.findIndex(({ id }) => id === idDeCopie('pose-bis', 'defaut')), 1);
  const [retire] = renvoisDe((await analyserLeDocument(doc)).interne, 'v-bis');
  assert.equal(retire.pertes.length, 1, 'l’hôte a retiré le contenu d’origine : l’occurrence a un contenu qui lui est propre');
});

test('la perte d’un SLOT rempli se publie au renvoi de l’occurrence, et rend la couverture partielle', async () => {
  for (const dessin of ['slot-piece', 'slot-hote'] as const) {
    const analyse = await analyserLeDocument(dessinerLaboratoire(dessin));
    const { contrat, interne } = analyse;
    assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION, dessin);
    assert.equal(/"pertes"/.test(JSON.stringify(contrat)), false, `${dessin} : aucune clé interne de perte de renvoi`);
    const messages = [...renvoisDe(interne, 'v')].flatMap((renvoi) => renvoi.pertes.map(({ message }) => message));
    const publies = contrat.meta.diagnostics.map((d: any) => d.message);
    for (const message of messages) {
      assert.ok(publies.includes(message), `${dessin} : le contrat publié dit la perte`);
      assert.equal(interne.warnings.includes(message), false, `${dessin} : le canal 14.0 ne reçoit pas la perte`);
      assert.equal(interne.projectionWarnings.has(message), false, dessin);
    }
    // La perte se range à l'adresse du renvoi de l'occurrence, et dégrade la couverture portable ; un SLOT que l'hôte garde n'en a pas.
    const deLOccurrence = contrat.meta.diagnostics.filter((d: any) => /\.pieces\[/.test(d.contractPath ?? ''));
    assert.equal(contrat.meta.coverage.portable, 'partial', dessin);
    if (dessin === 'slot-piece') {
      assert.deepEqual(deLOccurrence.map((d: any) => [d.contractPath, d.message]), [['variants[0].pieces[0]', messages[0]]], 'la perte du SLOT rempli est au renvoi de v');
    } else {
      assert.deepEqual(deLOccurrence, [], 'le SLOT que l’hôte garde ne donne aucune perte de renvoi');
      assert.deepEqual(messages, [], dessin);
    }
  }
});

test('le contrat publié du laboratoire slot-piece porte le slot de la pièce, sans le contenu du SLOT', async () => {
  const { contrat } = await analyserLeDocument(dessinerLaboratoire('slot-piece'));
  const enfants = (variant: string) => {
    const publie = contrat.variants.find((v: any) => v.nodeId === variant);
    return contrat.viewStructures[contrat.variantViews[publie.view].structure].children;
  };
  for (const variant of ['v', 'v-bis']) {
    assert.deepEqual(enfants(variant), [{ slot: 'cellule', figmaLayer: '.Cellule', piece: 'Cellule' }], variant);
  }
});
