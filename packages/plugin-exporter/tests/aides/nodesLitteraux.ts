/**
 * Ce que les tests d'extraction posent autour de leurs nodes littéraux : une
 * liaison de variable, le résolveur de jetons qui la lit et un `findAll` fidèle.
 */

export const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;

/** Résolveur littéral : la seule chose dont l'extraction a besoin. */
export const resolverFor = (tokens: Record<string, string>) => ({
  resolve: async (candidate: VariableAlias | null | undefined) =>
    candidate ? tokens[candidate.id] ?? null : null,
});

/** `findAll` fidèle : il applique réellement le prédicat, comme l'API Figma. */
export const findAllOn = (enfants: unknown[]) => (predicat: (node: never) => boolean) =>
  enfants.filter(predicat as (node: unknown) => boolean);

/** Une instance de Button déclarée comme dépendance du contrat courant. */
export const boutonDependant = (extra: Record<string, unknown> = {}) => ({
  type: 'INSTANCE',
  id: 'btn',
  name: 'Button',
  layoutSizingHorizontal: 'HUG',
  layoutSizingVertical: 'HUG',
  boundVariables: {},
  children: [],
  findAll: findAllOn([]),
  ...extra,
});

export const dependanceDe = (composant = 'Button') =>
  new Map([['btn', { component: composant, figmaLayer: 'Button' }]]);

/** Un composant Alert en ligne, dont les enfants sont les slots donnés. */
export const alerteAvec = (...slots: unknown[]) =>
  ({
    type: 'COMPONENT',
    name: 'Alert',
    layoutMode: 'HORIZONTAL',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'CENTER',
    boundVariables: {},
    children: slots,
    findAll: findAllOn(slots),
  }) as unknown as ComponentNode;

/** La racine Root des tests de rendu, sans chaîne de parents implicite. */
export const racineAvec = (enfants: unknown[], extra: Record<string, unknown> = {}) =>
  ({
    type: 'COMPONENT',
    id: 'root',
    name: 'Root',
    layoutMode: 'HORIZONTAL',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'MIN',
    boundVariables: {},
    children: enfants,
    findAll: findAllOn(enfants),
    ...extra,
  }) as unknown as ComponentNode;

/** Le cadre Action garde sa liste de recherche explicite quand elle inclut des petits-enfants. */
export const cadreDeDependance = (
  enfants: unknown[],
  extra: Record<string, unknown> = {},
  descendants: unknown[] = enfants,
) => ({
  type: 'FRAME',
  id: 'act',
  name: 'Action',
  layoutSizingHorizontal: 'HUG',
  layoutSizingVertical: 'FILL',
  boundVariables: {},
  children: enfants,
  findAll: findAllOn(descendants),
  ...extra,
});
