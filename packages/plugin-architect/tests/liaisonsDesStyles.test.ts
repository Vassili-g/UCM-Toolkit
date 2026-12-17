/** Les liaisons des styles se lisent sur un faux Figma, sans garder ses objets ni partager les caches entre lectures. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLesStylesLocaux, type PortDesStyles, type StyleDeTexteFigma } from '../src/lectureDesStyles';
import type { CollectionFigma, VariableFigma } from '../src/lecture';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const variable = (id = 'V:1'): VariableFigma => ({
  id, key: `cle-${id}`, name: 'typography/label/large/fontSize', variableCollectionId: 'C:1', resolvedType: 'FLOAT', remote: true,
  description: '', hiddenFromPublishing: false, scopes: [], codeSyntax: {}, valuesByMode: {},
});
const collection: CollectionFigma = {
  id: 'C:1', key: 'typography-cle', name: 'typography', remote: true, hiddenFromPublishing: false,
  modes: [], defaultModeId: 'm', variableIds: ['V:1', 'V:2'],
};
const texte = (id = 'S:1'): StyleDeTexteFigma => ({ id, name: 'Label/Grand', fontSize: 24, boundVariables: { fontSize: alias('V:1') } });
const attendue = (id = 'V:1') => ({ id, cle: `cle-${id}`, nom: 'typography/label/large/fontSize', collection: 'typography', type: 'FLOAT', distante: true });
const port = (styles: readonly StyleDeTexteFigma[] = [texte()]): PortDesStyles => ({
  getLocalTextStylesAsync: async () => styles,
  variables: { getVariableByIdAsync: async (id) => variable(id), getVariableCollectionByIdAsync: async () => collection },
});

test('un champ de texte garde la variable distante et le nom de sa collection', async () => {
  const [style] = await lireLesStylesLocaux(port());
  assert.equal(style.sorte, 'texte');
  if (style.sorte !== 'texte') return;
  assert.deepEqual(style.liees, ['fontSize']);
  assert.deepEqual(style.liaisons, [{ champ: 'fontSize', variable: attendue() }]);
});

test('les styles partagent les caches de variables et de collections pendant une seule lecture', async () => {
  const appels: string[] = [];
  const source = port([texte(), texte('S:2'), { ...texte('S:3'), boundVariables: { fontSize: alias('V:2') } }]);
  source.variables = {
    async getVariableByIdAsync(id) { appels.push(id); return variable(id); },
    async getVariableCollectionByIdAsync(id) { appels.push(id); return collection; },
  };
  const styles = await lireLesStylesLocaux(source);
  assert.deepEqual(appels.sort(), ['C:1', 'V:1', 'V:2']);
  assert.equal(styles.length, 3);
  await lireLesStylesLocaux(source);
  assert.deepEqual(appels.sort(), ['C:1', 'C:1', 'V:1', 'V:1', 'V:2', 'V:2']);
});

for (const leve of [false, true]) {
  test(`une variable ${leve ? 'qui lève' : 'absente'} garde les autres champs et se lit une fois`, async () => {
    let appels = 0;
    const source = port([{ ...texte(), boundVariables: { fontSize: alias('absente'), lineHeight: alias('V:1'), letterSpacing: alias('absente') } }]);
    source.variables!.getVariableByIdAsync = async (id) => {
      if (id !== 'absente') return variable(id);
      appels++;
      if (leve) throw new Error('inaccessible');
      return null;
    };
    const [style] = await lireLesStylesLocaux(source);
    assert.equal(style.sorte, 'texte');
    if (style.sorte !== 'texte') return;
    assert.equal(style.taille, 24);
    assert.deepEqual(style.liees, ['fontSize', 'lineHeight', 'letterSpacing']);
    assert.deepEqual(style.liaisons, [
      { champ: 'fontSize', variable: null }, { champ: 'lineHeight', variable: attendue() }, { champ: 'letterSpacing', variable: null },
    ]);
    assert.equal(appels, 1);
  });

  test(`une collection ${leve ? 'qui lève' : 'absente'} donne une liaison illisible et se lit une fois`, async () => {
    let appels = 0;
    const source = port([{ ...texte(), boundVariables: { fontSize: alias('V:1'), lineHeight: alias('V:2') } }]);
    source.variables!.getVariableCollectionByIdAsync = async () => {
      appels++;
      if (leve) throw new Error('inaccessible');
      return null;
    };
    const [style] = await lireLesStylesLocaux(source);
    if (style.sorte !== 'texte') assert.fail('style de texte absent');
    assert.deepEqual(style.liaisons, [{ champ: 'fontSize', variable: null }, { champ: 'lineHeight', variable: null }]);
    assert.equal(appels, 1);
  });
}

test('un effet garde la variable de couleur et partage le cache du texte', async () => {
  const source = port();
  let appels = 0;
  source.variables!.getVariableByIdAsync = async (id) => { appels++; return { ...variable(id), resolvedType: 'COLOR', remote: false }; };
  source.getLocalEffectStylesAsync = async () => [{ id: 'S:ombre', name: 'Ombre', effects: [{ type: 'DROP_SHADOW', boundVariables: { color: alias('V:1') } }] }];
  const styles = await lireLesStylesLocaux(source);
  const ombre = styles[1];
  if (ombre.sorte !== 'ombre') assert.fail('style d’ombre absent');
  assert.deepEqual(ombre.effets[0].liaisons, [{ champ: 'color', variable: { ...attendue(), type: 'COLOR', distante: false } }]);
  assert.equal(appels, 1);
});

test('sans port de variables la forme des styles reste identique', async () => {
  const source: PortDesStyles = {
    getLocalTextStylesAsync: async () => [texte()],
    getLocalEffectStylesAsync: async () => [{ id: 'S:ombre', name: 'Ombre', effects: [{ type: 'DROP_SHADOW', radius: 8, boundVariables: { radius: alias('V:1') } }] }],
  };
  assert.deepEqual(await lireLesStylesLocaux(source), [
    { sorte: 'texte', id: 'S:1', nom: 'Label/Grand', taille: 24, liees: ['fontSize'] },
    { sorte: 'ombre', id: 'S:ombre', nom: 'Ombre', effets: [{ type: 'DROP_SHADOW', flou: 8, liees: ['radius'] }] },
  ]);
});

test('les types hors des quatre types de liaison donnent une liaison illisible', async () => {
  for (const resolvedType of ['EASING', 'TIMING']) {
    const source = port();
    source.variables!.getVariableByIdAsync = async () => ({ ...variable(), resolvedType });
    const [style] = await lireLesStylesLocaux(source);
    if (style.sorte !== 'texte') assert.fail('style de texte absent');
    assert.deepEqual(style.liaisons, [{ champ: 'fontSize', variable: null }]);
  }
});
