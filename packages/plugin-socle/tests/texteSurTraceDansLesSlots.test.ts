/**
 * Constat contrat-structure-slots-003 : un texte sur tracé (TEXT_PATH) est-il publié comme un texte dans structure.children ?
 * Témoin : le même arbre avec un TEXT donne le slot « label », sans optional ni figmaLayer.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractLayout } from '../src/composant/contract/extractLayout';

const findAllOn = (enfants: unknown[]) => (predicat: (node: never) => boolean) =>
  enfants.filter(predicat as (node: unknown) => boolean);
const resolver = { resolve: async () => null };

function arbreDansUnCadre(typeDuTexte: string) {
  const courbe = { type: typeDuTexte, id: 'courbe', name: 'Courbe', boundVariables: {}, characters: 'bonjour', visible: true };
  const titre = { type: 'FRAME', id: 'titre', name: 'Titre', boundVariables: {}, visible: true, children: [courbe], findAll: findAllOn([courbe]) };
  (courbe as { parent?: unknown }).parent = titre;
  const racine = {
    type: 'COMPONENT', id: 'root', name: 'Card', layoutMode: 'VERTICAL', boundVariables: {}, visible: true,
    children: [titre], findAll: findAllOn([titre, courbe]),
  } as unknown as ComponentNode;
  (titre as { parent?: unknown }).parent = racine;
  return racine;
}

function arbreDirect(typeDuTexte: string) {
  const courbe = { type: typeDuTexte, id: 'courbe', name: 'Courbe', boundVariables: {}, characters: 'bonjour', visible: true };
  const racine = {
    type: 'COMPONENT', id: 'root', name: 'Card', layoutMode: 'VERTICAL', boundVariables: {}, visible: true,
    children: [courbe], findAll: findAllOn([courbe]),
  } as unknown as ComponentNode;
  (courbe as { parent?: unknown }).parent = racine;
  return racine;
}

type Entree = { slot: string; optional?: boolean; figmaLayer?: string };
const resume = (e: Entree | undefined) => e && ({ slot: e.slot, optional: e.optional, figmaLayer: e.figmaLayer });

// Un slot renommé garde le nom de son calque dans `figmaLayer` (extractLayout.ts:538) : le témoin TEXT le porte aussi.
test('témoin TEXT, enfant direct : slot label, non optional', async () => {
  const layout = await extractLayout(arbreDirect('TEXT') as unknown as SceneNode, resolver, []);
  assert.deepEqual(resume(layout.children[0] as Entree), { slot: 'label', optional: undefined, figmaLayer: 'Courbe' });
});

test('TEXT_PATH, enfant direct : publié exactement comme un TEXT (slot label, non optional)', async () => {
  const layout = await extractLayout(arbreDirect('TEXT_PATH') as unknown as SceneNode, resolver, []);
  assert.deepEqual(resume(layout.children[0] as Entree), { slot: 'label', optional: undefined, figmaLayer: 'Courbe' });
});

test('témoin TEXT dans un cadre : le texte publié n’est pas optional', async () => {
  const layout = await extractLayout(arbreDansUnCadre('TEXT') as unknown as SceneNode, resolver, []);
  assert.equal(layout.children[0].children?.[0]?.optional, undefined);
});

test('TEXT_PATH dans un cadre : le texte publié n’est pas optional, et le cadre a le même slot qu’avec un TEXT', async () => {
  const avecTrace = await extractLayout(arbreDansUnCadre('TEXT_PATH') as unknown as SceneNode, resolver, []);
  const avecTexte = await extractLayout(arbreDansUnCadre('TEXT') as unknown as SceneNode, resolver, []);
  assert.equal(avecTrace.children[0].children?.[0]?.optional, undefined);
  assert.equal(avecTrace.children[0].slot, avecTexte.children[0].slot);
});
