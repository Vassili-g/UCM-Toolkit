import assert from 'node:assert/strict';
import test from 'node:test';
import { nomFigmaDuVariant } from '@ucm-kit/core/lecteurs';
import {
  buildFigmaVariantLabels,
  constatDesCombinaisonsManquantes,
  findMissingVariantCombinations,
  releverLesFaitsDUnImbrique,
  getVariantValues,
  groupComponentsByVariant,
} from 'ucm-plugin-socle/src/composant/contract/componentTree';
import { getAllNodes } from 'ucm-plugin-socle/src/composant/contract/exportableNodes';
import { sorteDeLImbrique } from '@ucm-kit/core/referentiel';
import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';

function fakeComponent(name: string, variantProperties?: Record<string, string>): ComponentNode {
  return { name, variantProperties } as unknown as ComponentNode;
}

test('getVariantValues parse le nom du variant (clé=valeur, virgules)', () => {
  assert.deepEqual(getVariantValues(fakeComponent('Color=Primary, Variant=Contained, State=Default')), {
    color: 'primary',
    variant: 'contained',
    state: 'default',
  });
});

test('getVariantValues privilégie variantProperties sur le nom parsé', () => {
  const component = fakeComponent('Color=Primary', { Color: 'Secondary', State: 'Hover' });
  assert.deepEqual(getVariantValues(component), { color: 'secondary', state: 'hover' });
});

test('getVariantValues normalise clés et valeurs (espaces, casse)', () => {
  assert.deepEqual(getVariantValues(fakeComponent('Icon Left=True')), { iconLeft: 'true' });
});

test('un axe nommé __proto__ reste une coordonnée propre du variant', () => {
  const component = {
    name: '__proto__=Visible',
    variantProperties: { __proto__: 'Visible' },
  } as unknown as ComponentNode;

  const values = getVariantValues(component);

  assert.equal(Object.prototype.hasOwnProperty.call(values, '__proto__'), true);
  assert.equal(values.__proto__, 'visible');
});

test('groupComponentsByVariant utilise la même clé sémantique que props', () => {
  const definitions = {
    'Construction Type': {
      type: 'VARIANT',
      defaultValue: 'Small',
      variantOptions: ['Small', 'Medium', 'Large'],
    },
  } as unknown as ComponentPropertyDefinitions;
  const componentSet = {
    componentPropertyDefinitions: definitions,
    children: [
      { type: 'COMPONENT', name: 'Construction Type=Small' },
      { type: 'COMPONENT', name: 'Construction Type=Medium' },
      { type: 'COMPONENT', name: 'Construction Type=Large' },
    ],
  } as unknown as ComponentSetNode;
  const model = extractContractPropertyModel(definitions);

  const { matrix } = groupComponentsByVariant(
    componentSet,
    model.publicVariantKeyByRawKey,
  );

  assert.deepEqual(Object.keys(model.props), ['size']);
  assert.deepEqual(matrix.axes, ['size']);
  assert.deepEqual(matrix.variants.map((variant) => variant.values), [
    { size: 'small' },
    { size: 'medium' },
    { size: 'large' },
  ]);
});

test('une combinaison de variantes absente est relevée sans inventer la case', () => {
  const componentSet = {
    name: 'Button',
    componentPropertyDefinitions: {
      Color: {
        type: 'VARIANT',
        defaultValue: 'Blue',
        variantOptions: ['Blue', 'Red'],
      },
      Size: {
        type: 'VARIANT',
        defaultValue: 'Small',
        variantOptions: ['Small', 'Large'],
      },
    },
    children: [
      { type: 'COMPONENT', name: 'Color=Blue, Size=Small' },
      { type: 'COMPONENT', name: 'Color=Blue, Size=Large' },
      { type: 'COMPONENT', name: 'Color=Red, Size=Small' },
    ],
  } as unknown as ComponentSetNode;

  const summary = findMissingVariantCombinations(componentSet);
  assert.deepEqual(summary, {
    axes: [
      { name: 'Color', values: ['Blue', 'Red'] },
      { name: 'Size', values: ['Small', 'Large'] },
    ],
    expected: 4,
    found: 3,
    missing: 1,
    presentExamples: [
      'Color=Blue, Size=Small',
      'Color=Blue, Size=Large',
      'Color=Red, Size=Small',
    ],
    examples: ['Color=Red, Size=Large'],
  });

});

test('le parcours des imbriqués écarte les instances statiquement masquées', async () => {
  const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;
  const candidate = (
    name: string,
    visible: boolean,
    boundVariables: Record<string, VariableAlias>,
  ) => ({
    type: 'INSTANCE',
    name,
    visible,
    // Un wrapper qui porte gap et paddings est un auto-layout : sans ce mode,
    // Figma n'applique pas ces valeurs et elles ne le désignent plus.
    layoutMode: 'HORIZONTAL',
    boundVariables,
    componentProperties: {},
    findAll: () => [],
    // Un wrapper est une instance qu'on saura retrouver dans les autres
    // variants, par l'id de son maître. Sans maître lisible, aucun appariement
    // n'est possible et le score retombe à zéro : le stub doit donc en porter un.
    getMainComponentAsync: async () => ({ id: `main-${name}`, name, parent: null }),
  });
  const hidden = candidate('Ancien wrapper', false, {
    itemSpacing: alias('gap-old'),
    paddingLeft: alias('left-old'),
    paddingRight: alias('right-old'),
  });
  const visible = candidate('Wrapper actif', true, {
    itemSpacing: alias('gap'),
  });
  const root = {
    type: 'COMPONENT',
    name: 'Button',
    findAll: (predicate: (node: never) => boolean) =>
      [hidden, visible].filter(predicate as (node: unknown) => boolean),
  } as unknown as ComponentNode;
  const warnings: string[] = [];

  const nodes = getAllNodes(root, warnings);

  assert.ok(nodes.includes(visible as unknown as InstanceNode));
  assert.ok(!nodes.includes(hidden as unknown as InstanceNode));
  assert.ok(warnings.some((warning) => warning.includes('Ancien wrapper')));
});

test('des rayons liés coin par coin ne changent pas la sorte d’un détail', async () => {
  const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;
  const wrapper = {
    type: 'INSTANCE',
    name: 'Wrapper',
    visible: true,
    boundVariables: {
      topLeftRadius: alias('radius'),
      topRightRadius: alias('radius'),
      bottomLeftRadius: alias('radius'),
      bottomRightRadius: alias('radius'),
    },
    componentProperties: {},
    findAll: () => [],
    getMainComponentAsync: async () => ({ id: 'main-wrapper', name: 'Wrapper', parent: null }),
  };
  const root = {
    type: 'COMPONENT',
    name: 'Card',
    findAll: (predicate: (node: never) => boolean) =>
      [wrapper].filter(predicate as (node: unknown) => boolean),
  } as unknown as ComponentNode;

  const { faits } = await releverLesFaitsDUnImbrique(wrapper as unknown as InstanceNode, new Map());
  assert.equal(sorteDeLImbrique(faits), 'detail');
});

test('une instance dont le composant maître est illisible conserve ses faits lisibles', async () => {
  // Un wrapper n'est élu qu'une fois, sur la référence ; les autres variants
  // retrouvent ensuite leur instance du même maître, par son id. Une instance
  // orpheline n'a pas cet id : l'élire faisait décrire à la référence un arbre
  // que plus aucun autre variant ne décrivait, et la garde d'appariement, qui
  // tombe avec l'id, restait muette. Elle porte pourtant de vraies dimensions
  // liées, et c'est bien ce score qui la faisait gagner.
  const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;
  const orpheline = {
    type: 'INSTANCE',
    name: 'sizeWrapper',
    visible: true,
    layoutMode: 'HORIZONTAL',
    boundVariables: {
      itemSpacing: alias('gap'),
      paddingLeft: alias('px'),
      paddingRight: alias('px'),
    },
    componentProperties: {},
    findAll: () => [],
    getMainComponentAsync: async () => {
      throw new Error('instance orpheline');
    },
  };
  const root = {
    type: 'COMPONENT',
    name: 'Card',
    findAll: (predicate: (node: never) => boolean) =>
      [orpheline].filter(predicate as (node: unknown) => boolean),
  } as unknown as ComponentNode;

  const releve = await releverLesFaitsDUnImbrique(orpheline as unknown as InstanceNode, new Map());
  assert.equal(releve.maitre, null);
  assert.equal(releve.faits.nom, 'sizeWrapper');
});

/** Un Component Set à deux axes dont les noms et les valeurs gardent les majuscules et les espaces de Figma. */
function ensembleDeVariants(valeurs: ReadonlyArray<{ Size: string; 'Icon Left': string }>) {
  const composants = valeurs.map((variantProperties) => ({
    name: `Size=${variantProperties.Size}, Icon Left=${variantProperties['Icon Left']}`,
    variantProperties,
  }));
  const ensemble = {
    componentPropertyDefinitions: { Size: { type: 'VARIANT' }, 'Icon Left': { type: 'VARIANT' } },
  } as unknown as ComponentSetNode;
  const matrix = {
    axes: ['size', 'iconLeft'],
    variants: composants.map((component) => ({
      component: component as unknown as ComponentNode,
      values: { size: component.variantProperties.Size.toLowerCase(), iconLeft: component.variantProperties['Icon Left'].toLowerCase() },
    })),
  };
  return { ensemble, matrix, composants };
}

test('N2. le nom Figma que le socle vérifie est celui que le kit rebâtit', () => {
  const { ensemble, matrix, composants } = ensembleDeVariants([
    { Size: 'SM', 'Icon Left': 'True' },
    { Size: 'MD', 'Icon Left': 'False' },
  ]);
  const etiquettes = buildFigmaVariantLabels(ensemble, matrix, new Map());
  assert.ok(etiquettes);
  const contrat = { figmaVariantLabels: etiquettes, structure: { variantAxes: matrix.axes } };
  matrix.variants.forEach((entree, rang) => {
    assert.equal(nomFigmaDuVariant(contrat, { values: entree.values }), composants[rang].name);
  });
});

test('N2. une étiquette vide laisse chaque variant à son nom entier, côté socle comme côté kit', () => {
  const { ensemble, matrix } = ensembleDeVariants([
    { Size: '', 'Icon Left': 'True' },
    { Size: 'MD', 'Icon Left': 'False' },
  ]);
  assert.equal(buildFigmaVariantLabels(ensemble, matrix, new Map()), null);
  const etiquettes = { axes: { size: 'Size', iconLeft: 'Icon Left' }, values: { size: { '': '', md: 'MD' }, iconLeft: { true: 'True', false: 'False' } } };
  const contrat = { figmaVariantLabels: etiquettes, structure: { variantAxes: matrix.axes } };
  assert.equal(nomFigmaDuVariant(contrat, { values: matrix.variants[0].values }), undefined);
});

function jeuAvecDesCombinaisonsAbsentes(absentes: readonly string[][]): ComponentSetNode {
  const tailles = ['Small', 'Large', 'XLarge'];
  const etats = ['false', 'true'];
  const enfants = tailles.flatMap((taille) => etats.map((etat) => `Size=${taille}, Selected=${etat}`))
    .filter((nom) => !absentes.some(([taille, etat]) => nom === `Size=${taille}, Selected=${etat}`))
    .map((nom) => ({ type: 'COMPONENT', name: nom }));
  return {
    name: '.Cellule',
    componentPropertyDefinitions: {
      Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: tailles },
      Selected: { type: 'VARIANT', defaultValue: 'false', variantOptions: etats },
    },
    children: enfants,
  } as unknown as ComponentSetNode;
}

test('le constat d’une combinaison sans variant la nomme comme Figma l’affiche', () => {
  const resume = findMissingVariantCombinations(jeuAvecDesCombinaisonsAbsentes([['Large', 'true']]))!;
  const constat = constatDesCombinaisonsManquantes(resume);

  assert.equal(constat.manque, 'une combinaison de valeurs de ses propriétés de variante n\'a pas de variant : « Size=Large, Selected=true ».');
  assert.equal(constat.action, 'Si cette combinaison doit exister, ajoutez-la dans Figma, puis réexportez.');
});

test('le constat de plusieurs combinaisons sans variant en nomme trois au plus, puis donne le reste', () => {
  const deux = constatDesCombinaisonsManquantes(findMissingVariantCombinations(
    jeuAvecDesCombinaisonsAbsentes([['Large', 'true'], ['XLarge', 'true']]),
  )!);
  assert.equal(deux.manque, '2 combinaisons de valeurs de ses propriétés de variante n\'ont pas de variant : « Size=Large, Selected=true » et « Size=XLarge, Selected=true ».');

  const quatre = constatDesCombinaisonsManquantes(findMissingVariantCombinations(
    jeuAvecDesCombinaisonsAbsentes([['Small', 'true'], ['Large', 'false'], ['Large', 'true'], ['XLarge', 'true']]),
  )!);
  assert.equal(quatre.manque, '4 combinaisons de valeurs de ses propriétés de variante n\'ont pas de variant, dont « Size=Small, Selected=true », « Size=Large, Selected=false », « Size=Large, Selected=true » et 1 autre.');
  assert.equal(quatre.action, 'Si ces combinaisons doivent exister, ajoutez-les dans Figma, puis réexportez.');

  const cinq = constatDesCombinaisonsManquantes(findMissingVariantCombinations(
    jeuAvecDesCombinaisonsAbsentes([['Small', 'true'], ['Large', 'false'], ['Large', 'true'], ['XLarge', 'false'], ['XLarge', 'true']]),
  )!);
  assert.match(cinq.manque, /^5 combinaisons .* et 2 autres\.$/);
});

test('buildFigmaVariantLabels : une valeur « Constructor » donne une table comme « Admin »', () => {
  const table = (valeurs: string[]) => {
    const variants = valeurs.map((v) => ({ component: fakeComponent(`Role=${v}`, { Role: v }), values: { role: v.toLowerCase() } }));
    const set = { componentPropertyDefinitions: { Role: { type: 'VARIANT' } } } as unknown as ComponentSetNode;
    return buildFigmaVariantLabels(set, { axes: ['role'], variants } as never, new Map());
  };
  assert.ok(table(['Admin', 'Guest']));
  const etiquettes = table(['Constructor', 'Guest']);
  assert.ok(etiquettes, 'la valeur « constructor » ne se lit pas sur le prototype de la table');
  assert.equal(etiquettes!.values.role.constructor, 'Constructor');
});
