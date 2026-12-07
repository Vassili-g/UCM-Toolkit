/** Le mode d'ouverture dépend des nœuds sélectionnés, sans remonter depuis un calque. */
import assert from 'node:assert/strict';
import test from 'node:test';

const composant = { type: 'COMPONENT' as const };
const jeu = { type: 'COMPONENT_SET' as const };
const variant = { ...composant, parent: jeu };
const calque = { type: 'FRAME' as const, parent: composant };

for (const [nom, selection, attendu] of [
  ['sélection vide', [], 'tokens'],
  ['composant', [composant], 'composant'],
  ['component set', [jeu], 'composant'],
  ['variant', [variant], 'composant'],
  ['calque dans un composant', [calque], 'tokens'],
  ['plusieurs nœuds dont un composant', [calque, composant], 'composant'],
  ['page', [{ type: 'PAGE' as const }], 'tokens'],
] as const) {
  test(`modeDOuverture, ${nom}`, async () => {
    const { modeDOuverture } = await import('../src/modeDOuverture');
    assert.equal(modeDOuverture(selection), attendu);
  });
}
