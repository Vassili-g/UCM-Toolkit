/**
 * Les deux mémoires qui ont ramené l'analyse d'un bouton libre de 3 480 à 2 034 `findAll` (P46 5.13b) : les dépendances
 * d'un slot se calculent une fois par relevé, et la mémoire de champs ne relit pas `id` pour un objet de nœud déjà vu.
 * Chacune rend le même résultat qu'avant, dans un tableau ou une valeur que l'appelant reçoit neuf.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { ComposedDependency } from '@ucm-kit/core/format';
import { composedSlotDependencies } from '../src/composant/contract/slotRelations';
import type { ComposedInstances } from '../src/composant/contract/exportableNodes';
import { creerMemoireDeChamps } from '../src/composant/analyse/inventaires';

const dependance = (cle: string) => ({ componentKey: cle } as unknown as ComposedDependency);

function slotAvecUneInstance(): { slot: SceneNode; appels: () => number } {
  let appels = 0;
  const slot = { id: '1:1', type: 'FRAME', parent: null } as unknown as SceneNode & { findAll: unknown };
  const instance = { id: '1:2', type: 'INSTANCE', parent: slot };
  (slot as { findAll: unknown }).findAll = (filtre: (n: SceneNode) => boolean) => {
    appels += 1;
    return [instance].filter((n) => filtre(n as unknown as SceneNode));
  };
  return { slot, appels: () => appels };
}

test('les dépendances d’un slot se calculent une fois par relevé, et chaque appel reçoit un tableau neuf', () => {
  const { slot, appels } = slotAvecUneInstance();
  const releve: ComposedInstances = new Map([['1:2', dependance('icone')]]);
  const premier = composedSlotDependencies(slot, releve);
  const second = composedSlotDependencies(slot, releve);
  assert.deepEqual(second, premier);
  assert.equal(premier.length, 1);
  assert.notEqual(second, premier);
  second.pop();
  assert.equal(composedSlotDependencies(slot, releve).length, 1);
  assert.equal(appels(), 1);
});

test('un autre relevé recalcule les dépendances du même slot', () => {
  const { slot, appels } = slotAvecUneInstance();
  composedSlotDependencies(slot, new Map([['1:2', dependance('icone')]]));
  const autre = composedSlotDependencies(slot, new Map([['1:2', dependance('pastille')]]));
  assert.equal((autre[0] as unknown as { componentKey: string }).componentKey, 'pastille');
  assert.equal(appels(), 2);
});

test('la mémoire de champs lit `id` une fois par objet de nœud, et deux objets du même nœud partagent ses champs', () => {
  let lecturesDId = 0;
  let lecturesDeNom = 0;
  const objet = () => ({
    get id() { lecturesDId += 1; return '1:1'; },
    get name() { lecturesDeNom += 1; return 'icon'; },
  });
  const lire = creerMemoireDeChamps();
  const premier = objet();
  for (let i = 0; i < 5; i += 1) assert.equal(lire(premier, 'name'), 'icon');
  assert.equal(lecturesDId, 1);
  assert.equal(lire(objet(), 'name'), 'icon');
  assert.equal(lecturesDId, 2);
  assert.equal(lecturesDeNom, 1);
});
