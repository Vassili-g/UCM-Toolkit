/**
 * Tests de l'axe de tailles.
 *
 * L'enjeu est la détection de l'axe : elle repose sur les valeurs de l'axe, jamais sur son nom, et c'est exactement l'heuristique
 * que l'étape 5 des validations du MVP (Alert, Checkbox, TextField) va mettre à l'épreuve. Le contrat 15.0 ne publie plus
 * `structure.sizes` (§2.6) : les dimensions de chaque taille se lisent dans la vue exacte de ses variantes.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alias, resolverFor, findAllOn } from './aides/nodesLitteraux';
import { extractStructure } from 'ucm-plugin-socle/src/composant/contract/extractStructure';
import { findSizeRepresentatives } from 'ucm-plugin-socle/src/composant/contract/extractSizes';

/** Un variant de taille : son axe et ses dimensions géométriques liées. */
function variantDeTaille(axe: string, valeur: string, suffixe: string) {
  const texte = { type: 'TEXT', name: 'Suivant', boundVariables: {} };
  return {
    type: 'COMPONENT',
    name: `${axe}=${valeur}`,
    variantProperties: { [axe]: valeur },
    layoutMode: 'HORIZONTAL',
    boundVariables: {
      itemSpacing: alias(`gap-${suffixe}`),
      paddingLeft: alias(`px-${suffixe}`),
      paddingRight: alias(`px-${suffixe}`),
      paddingTop: alias(`py-${suffixe}`),
      paddingBottom: alias(`py-${suffixe}`),
      cornerRadius: alias(`r-${suffixe}`),
    },
    children: [texte],
    findAll: findAllOn([texte]),
  };
}

const AXE = 'Button-Construc-Type';

const TOKENS = {
  'gap-big': 'components.button.sizes.big.gap',
  'px-big': 'components.button.sizes.big.padding-x',
  'py-big': 'components.button.sizes.big.padding-y',
  'r-big': 'components.button.sizes.big.border-radius',
  'gap-small': 'components.button.sizes.small.gap',
  'px-small': 'components.button.sizes.small.padding-x',
  'py-small': 'components.button.sizes.small.padding-y',
  'r-small': 'components.button.sizes.small.border-radius',
};

test('findSizeRepresentatives couvre chaque valeur de l’axe de tailles', () => {
  const componentSet = {
    componentPropertyDefinitions: {
      [AXE]: { type: 'VARIANT', variantOptions: ['Big', 'Small'], defaultValue: 'Big' },
    },
    children: [variantDeTaille(AXE, 'Big', 'big'), variantDeTaille(AXE, 'Small', 'small')],
  } as unknown as ComponentSetNode;

  assert.deepEqual([...(findSizeRepresentatives(componentSet)?.keys() ?? [])], ['big', 'small']);
});

test('findSizeRepresentatives rend null quand aucun axe n’est un axe de tailles', () => {
  const componentSet = {
    componentPropertyDefinitions: {
      Color: { type: 'VARIANT', variantOptions: ['Primary', 'Secondary'], defaultValue: 'Primary' },
    },
    children: [
      { type: 'COMPONENT', name: 'Color=Primary', variantProperties: { Color: 'Primary' }, boundVariables: {}, children: [], findAll: findAllOn([]) },
    ],
  } as unknown as ComponentSetNode;

  assert.equal(findSizeRepresentatives(componentSet), null);
});

test('findSizeRepresentatives ne garde qu’un représentant par taille, le premier rencontré', () => {
  const premierBig = variantDeTaille(AXE, 'Big', 'big');
  const secondBig = { ...variantDeTaille(AXE, 'Big', 'small'), name: `${AXE}=Big, State=Hover` };
  const componentSet = {
    componentPropertyDefinitions: {
      [AXE]: { type: 'VARIANT', variantOptions: ['Big', 'Small'], defaultValue: 'Big' },
    },
    children: [premierBig, secondBig, variantDeTaille(AXE, 'Small', 'small')],
  } as unknown as ComponentSetNode;

  const representants = findSizeRepresentatives(componentSet);
  assert.deepEqual([...(representants?.keys() ?? [])], ['big', 'small']);
  assert.equal(representants?.get('big'), premierBig);
});

test('findSizeRepresentatives détecte l’axe par ses valeurs, quel que soit son nom', () => {
  // Le nom de l'axe est ici franchement accidentel : seule la nature des
  // valeurs (xs/sm/lg) doit le désigner comme axe de tailles.
  const axe = 'Truc-Machin';
  const componentSet = {
    componentPropertyDefinitions: {
      [axe]: { type: 'VARIANT', variantOptions: ['xs', 'sm', 'lg'], defaultValue: 'sm' },
    },
    children: ['xs', 'sm', 'lg'].map((valeur) => variantDeTaille(axe, valeur, valeur)),
  } as unknown as ComponentSetNode;

  assert.deepEqual([...(findSizeRepresentatives(componentSet)?.keys() ?? [])], ['xs', 'sm', 'lg']);
});

test('un axe de tailles sur le set sélectionné ne publie aucun bloc `sizes`', async () => {
  // Rien n'oblige l'axe de tailles à vivre sur le wrapper : il peut rester sur le set sélectionné.
  const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;
  const node = (type: string, name: string, enfants: any[] = [], extra: any = {}): any => {
    const self: any = { type, id: name, name, visible: true, boundVariables: {}, children: enfants, ...extra };
    self.findAll = (predicat: (candidat: any) => boolean) => {
      const trouves: any[] = [];
      const parcourir = (noeuds: any[]) => {
        for (const enfant of noeuds) {
          if (predicat(enfant)) trouves.push(enfant);
          parcourir(enfant.children ?? []);
        }
      };
      parcourir(enfants);
      return trouves;
    };
    return self;
  };

  const variante = (nom: string, gapId: string) => {
    const interne = node('FRAME', 'row', [node('TEXT', 'Label')], {
      layoutMode: 'HORIZONTAL',
      boundVariables: { itemSpacing: alias(gapId) },
    });
    const instanceWrapper = node('INSTANCE', 'wrap', [interne]);
    const composant = node('COMPONENT', nom, [instanceWrapper], { layoutMode: 'HORIZONTAL' });
    composant.variantProperties = { Size: nom.split('=')[1] };
    return { composant, instanceWrapper };
  };

  const big = variante('Size=Big', 'gBig');
  const small = variante('Size=Small', 'gSmall');
  const setSelectionne = node('COMPONENT_SET', 'Button', [big.composant, small.composant], {
    componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['Big', 'Small'] } },
  });
  big.composant.parent = setSelectionne;
  small.composant.parent = setSelectionne;
  // Le set du wrapper existe, mais son seul axe n'est pas un axe de tailles.
  const setDuWrapper = node('COMPONENT_SET', 'SizeWrapper', [], {
    componentPropertyDefinitions: { Type: { type: 'VARIANT', variantOptions: ['Filled', 'Ghost'] } },
  });

  const { structure } = await extractStructure(
    {
      axes: ['size'],
      variants: [
        { values: { size: 'big' }, component: big.composant },
        { values: { size: 'small' }, component: small.composant },
      ],
    },
    [],
    { instance: big.instanceWrapper, componentSet: setDuWrapper },
    big.composant,
    resolverFor({
      gBig: 'components.button.sizes.big.gap',
      gSmall: 'components.button.sizes.small.gap',
    }),
  );

  // Aucune dimension par taille n'est relevée : ni `sizes`, ni gap de haut niveau recopié.
  assert.equal('sizes' in structure, false);
});

test('un wrapper de tailles n’ajoute aucun avertissement ni bloc `sizes` au contrat', async () => {
  // Le cas réel : l'axe de tailles vit sur le set du wrapper, qui porte des gaps liés, tandis que le calque élu du variant de
  // référence n'en a aucun. Le contrat 15.0 ne relit plus les représentants de tailles : rien n'est à signaler sur eux.
  const noeud = (type: string, nom: string, enfants: any[] = [], extra: any = {}): any => {
    const self: any = { type, id: nom, name: nom, visible: true, boundVariables: {}, children: enfants, ...extra };
    self.findAll = (predicat: (candidat: any) => boolean) => {
      const trouves: any[] = [];
      const parcourir = (noeuds: any[]) => {
        for (const enfant of noeuds) {
          if (predicat(enfant)) trouves.push(enfant);
          parcourir(enfant.children ?? []);
        }
      };
      parcourir(enfants);
      return trouves;
    };
    return self;
  };

  // Les variants du wrapper portent l'axe de tailles et des gaps liés.
  const variantDuWrapper = (valeur: string, gapId: string) =>
    noeud('COMPONENT', `Size=${valeur}`, [noeud('TEXT', 'Label')], {
      layoutMode: 'HORIZONTAL',
      variantProperties: { Size: valeur },
      boundVariables: { itemSpacing: alias(gapId) },
    });
  const setDuWrapper = noeud(
    'COMPONENT_SET',
    'SizeWrapper',
    [variantDuWrapper('Big', 'gBig'), variantDuWrapper('Small', 'gSmall')],
    { componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['Big', 'Small'] } } },
  );

  // Le composant sélectionné n'a, lui, aucune dimension liée.
  const instanceWrapper = noeud('INSTANCE', 'sizeWrapperButton', [noeud('TEXT', 'Label')], {
    layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
  });
  const composant = noeud('COMPONENT', 'Type=Filled', [instanceWrapper], {
    layoutMode: 'HORIZONTAL',
    variantProperties: { Type: 'Filled' },
  });
  const setSelectionne = noeud('COMPONENT_SET', 'Button', [composant], {
    componentPropertyDefinitions: { Type: { type: 'VARIANT', variantOptions: ['Filled'] } },
  });
  composant.parent = setSelectionne;

  const { structure, warnings } = await extractStructure(
    { axes: ['type'], variants: [{ values: { type: 'filled' }, component: composant }] },
    [],
    { instance: instanceWrapper, componentSet: setDuWrapper },
    composant,
    resolverFor({
      gBig: 'components.button.sizes.big.gap',
      gSmall: 'components.button.sizes.small.gap',
    }),
  );

  assert.equal('sizes' in structure, false);
  assert.equal(structure.gap, undefined);
  assert.deepEqual(warnings.filter((message) => /Size=(Big|Small)/.test(message)), []);
  // Le calque de référence, dont rien ne sera publié, ne dit rien.
  assert.deepEqual(warnings.filter((message) => message.includes('sizeWrapperButton')), []);
});
