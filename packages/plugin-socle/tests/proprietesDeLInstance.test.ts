/** Les propriétés d'une instance : déduites du composant quand il les détermine, lues sur l'instance sinon. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerMemoireDeChamps } from '../src/composant/analyse/inventaires';
import { proprietesDeLInstance } from '../src/composant/contract/proprietesDeLInstance';

const VALEURS_PREFEREES = [{ type: 'COMPONENT', key: 'lune' }, { type: 'COMPONENT', key: 'astre' }];
const AXE = { type: 'VARIANT', defaultValue: 'Petit', variantOptions: ['Petit', 'Grand'] };
const ECHANGE = { type: 'INSTANCE_SWAP', defaultValue: '1:1', preferredValues: VALEURS_PREFEREES };

/** Une instance dont chaque lecture de `componentProperties` se compte, et le maître d'un jeu qui déclare `definitions`. */
function pose(definitions: unknown, axes: Record<string, string> | null, posees: Record<string, unknown>) {
  let lectures = 0;
  const instance = { id: 'i', type: 'INSTANCE', get componentProperties() { lectures += 1; return posees; } } as unknown as InstanceNode;
  const jeu = { id: 'jeu', type: 'COMPONENT_SET', componentPropertyDefinitions: definitions };
  const maitre = { id: 'm', type: 'COMPONENT', parent: jeu, variantProperties: axes } as unknown as ComponentNode;
  return { instance, maitre, lectures: () => lectures };
}

test('des axes et un seul échange se déduisent du maître, dans l’ordre des définitions, sans lire l’instance', () => {
  const p = pose({ Taille: AXE, 'Icône#1:0': ECHANGE }, { Taille: 'Grand' }, {});
  assert.deepEqual(Object.entries(proprietesDeLInstance(p.instance, p.maitre)), [['Taille', { type: 'VARIANT', value: 'Grand' }], ['Icône#1:0', { type: 'INSTANCE_SWAP' }]]);
  assert.equal(p.lectures(), 0);
});

test('une propriété nommée __proto__ reste une propriété', () => {
  const p = pose({ ['__proto__']: AXE, 'Icône#1:0': ECHANGE }, JSON.parse('{"__proto__":"Grand"}'), {});
  assert.deepEqual(Object.keys(proprietesDeLInstance(p.instance, p.maitre)), ['__proto__', 'Icône#1:0']);
});

const POSEES = { Taille: { type: 'VARIANT', value: 'Petit' } };
for (const [cas, definitions, axes] of [
  ['un booléen', { Taille: AXE, 'Icône#1:0': ECHANGE, 'Montrer#1:1': { type: 'BOOLEAN', defaultValue: true } }, { Taille: 'Grand' }],
  ['un texte', { 'Icône#1:0': ECHANGE, 'Libellé#1:1': { type: 'TEXT', defaultValue: 'a' } }, null],
  ['un contenu de slot', { 'Icône#1:0': ECHANGE, 'Contenu#1:1': { type: 'SLOT' } }, null],
  ['deux échanges', { 'Icône#1:0': ECHANGE, 'Badge#1:1': ECHANGE }, null],
  ['aucun échange', { Taille: AXE }, { Taille: 'Grand' }],
  ['un axe absent du maître', { Taille: AXE, 'Icône#1:0': ECHANGE }, {}],
  ['une définition illisible', null, null],
] as const) {
  test(`${cas} fait lire l’instance`, () => {
    const p = pose(definitions, axes, POSEES);
    assert.deepEqual(proprietesDeLInstance(p.instance, p.maitre), POSEES);
    assert.equal(p.lectures(), 1);
  });
}

test('sans maître, l’instance se lit ; une lecture qui lève ne rend aucune propriété', () => {
  const p = pose({ 'Icône#1:0': ECHANGE }, null, POSEES);
  assert.deepEqual(proprietesDeLInstance(p.instance, undefined), POSEES);
  const orpheline = { id: 'o', get componentProperties(): never { throw new Error('orpheline'); } } as unknown as InstanceNode;
  assert.deepEqual(proprietesDeLInstance(orpheline, undefined), {});
  const jeuQuiLeve = { id: 'jeu', type: 'COMPONENT_SET', get componentPropertyDefinitions(): never { throw new Error('jeu cassé'); } };
  const maitre = { id: 'm', type: 'COMPONENT', parent: jeuQuiLeve } as unknown as ComponentNode;
  assert.deepEqual(proprietesDeLInstance(p.instance, maitre), POSEES);
});

test('la mémoire des champs garde componentProperties sans les valeurs préférées, et tout le reste', () => {
  const lire = creerMemoireDeChamps();
  const p = pose(null, null, { 'Icône#1:0': { type: 'INSTANCE_SWAP', value: '1:2', preferredValues: VALEURS_PREFEREES, boundVariables: {} }, Taille: { type: 'VARIANT', value: 'Petit' } });
  const attendu = { 'Icône#1:0': { type: 'INSTANCE_SWAP', value: '1:2', boundVariables: {} }, Taille: { type: 'VARIANT', value: 'Petit' } };
  assert.deepEqual(lire(p.instance, 'componentProperties'), attendu);
  assert.deepEqual(lire(p.instance, 'componentProperties'), attendu);
  assert.equal(p.lectures(), 1);
  const jeu = { id: 'jeu', componentPropertyDefinitions: { 'Icône#1:0': ECHANGE } };
  assert.deepEqual(lire(jeu, 'componentPropertyDefinitions'), { 'Icône#1:0': ECHANGE });
});
