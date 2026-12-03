/** Les enfants dessinés d'un groupe de transformation restent publiés, sans copie répétée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { contratDeLaPiece, vueExacteDuVariant } from '@ucm-kit/core/lecteurs';
import { analyserLeDessin } from './generateur/analyse';
import { construireStressTest } from './generateur/casStressTest';
import { doubleDuDocument } from './generateur/double';

test('TRANSFORM_GROUP porte findAll et publie son enfant Fond (StressTest 24)', async () => {
  const doc = construireStressTest(24).document;
  const groupe = doubleDuDocument(doc).calque('repetition');
  assert.equal(typeof groupe.findAll, 'function');
  assert.deepEqual(groupe.findAll().map((n: any) => n.name), ['Fond']);
  const { contrat } = await analyserLeDessin(doc);
  const piece: any = contratDeLaPiece(contrat, 'Cellule');
  const arbre = (vueExacteDuVariant(piece, piece.variants[0]) as any).structure;
  const repetition = arbre.children.find((n: any) => n.figmaLayer === 'Répétition');
  assert.deepEqual(repetition.children.map((n: any) => n.figmaLayer), ['Fond']);
});
