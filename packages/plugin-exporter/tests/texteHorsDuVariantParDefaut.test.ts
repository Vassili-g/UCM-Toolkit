/**
 * Un texte peut changer de cadre, de rang, ou n'exister que dans une variante : la vue exacte de cette variante le situe et porte son
 * style. Le moteur ne l'exige plus dans l'arbre du variant par défaut. La règle retirée affichait « il n'occupe pas la même place que dans
 * le variant par défaut » sur les textes `ajout`, `Gris`, `sous-titre` et `doublon` de la pièce `.Pastille` de StressTest.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import exporterLeComposant from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';

let compteur = 0;
function node(type: string, name: string, children: any[] = [], extra: any = {}): any {
  const self: any = { type, id: `${name}-${(compteur += 1)}`, name, visible: true, boundVariables: {}, children, ...extra };
  self.findAll = (predicat: (c: any) => boolean = () => true) => {
    const trouves: any[] = [];
    const parcourir = (nodes: any[]) => { for (const e of nodes) { if (predicat(e)) trouves.push(e); parcourir(e.children ?? []); } };
    parcourir(children);
    return trouves;
  };
  self.findOne = (p: (c: any) => boolean) => self.findAll(p)[0] ?? null;
  for (const e of children) e.parent = self;
  return self;
}
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const texte = (nom: string, style: string) => node('TEXT', nom, [], { characters: nom, textStyleId: style });
const cadre = (nom: string, enfants: any[]) => node('FRAME', nom, enfants, { layoutMode: 'VERTICAL' });

const STYLES: Record<string, any> = {
  S1: { type: 'TEXT', name: 'Label/Large', boundVariables: {}, fontName: { family: 'Inter', style: 'Bold' }, textCase: 'UPPER', textDecoration: 'NONE', textWrapStyle: 'AUTO', leadingTrim: 'NONE' },
  S2: { type: 'TEXT', name: 'Body/Small', boundVariables: {}, fontName: { family: 'Inter', style: 'Italic' }, textCase: 'ORIGINAL', textDecoration: 'NONE', textWrapStyle: 'AUTO', leadingTrim: 'NONE' },
};

async function exporter(defaut: any[], hover: any[]): Promise<any> {
  compteur = 0;
  oublierLIndexDuDocument();
  const racine = (nom: string, valeur: string, enfants: any[]) => node('COMPONENT', nom, enfants, {
    layoutMode: 'HORIZONTAL', variantProperties: { State: valeur }, boundVariables: { itemSpacing: alias('gap') },
  });
  const variantDefaut = racine('State=Default', 'Default', defaut);
  const set = node('COMPONENT_SET', 'Comp', [variantDefaut, racine('State=Hover', 'Hover', hover)], {
    key: 'cle-comp',
    componentPropertyDefinitions: { State: { type: 'VARIANT', variantOptions: ['Default', 'Hover'], defaultValue: 'Default' } },
    defaultVariant: variantDefaut,
  });
  const regles = node('INSTANCE', '.componentRules', [node('FRAME', 'component-name-wrap', [node('TEXT', 'component-name', [], { characters: 'Comp' })])]);
  const page = node('PAGE', 'Composants', [set, regles]);
  const collection = { id: 'collection', name: 'Tokens', defaultModeId: 'mode', modes: [{ modeId: 'mode', name: 'Défaut' }] };
  const gap = { id: 'gap', name: 'sizes/gap', variableCollectionId: 'collection', resolvedType: 'FLOAT', scopes: ['GAP'], valuesByMode: { mode: 8 } };
  const precedent = (globalThis as any).figma;
  (globalThis as any).figma = {
    currentPage: Object.assign(page, { selection: [set] }),
    root: { name: 'Design System' },
    fileKey: null,
    getStyleByIdAsync: async (id: string) => STYLES[id] ?? null,
    variables: {
      getLocalVariableCollectionsAsync: async () => [collection],
      getLocalVariablesAsync: async () => [gap],
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => collection,
    },
  };
  try {
    return JSON.parse((await exporterLeComposant()).content);
  } finally {
    (globalThis as any).figma = precedent;
  }
}

/** La typographie de la vue exacte d'une variante, par chemin de slots. */
function typographieDeLaVue(contrat: any, etat: string): Record<string, string> {
  const variante = contrat.variants.find((v: any) => Object.values(v.values ?? v.props ?? {}).some((x) => String(x).toLowerCase() === etat));
  const vue = contrat.variantViews[variante.view];
  const usages = contrat.viewTypographies[vue.typography] ?? [];
  return Object.fromEntries(usages.map((u: any) => [u.slotPath.join('/'), u.style]));
}

const aucunConstatDePlace = (contrat: any) => (contrat.meta?.diagnostics ?? [])
  .filter((d: any) => /même place|variant par défaut/.test(d.message ?? ''));

test('un texte présent seulement en Hover garde son style dans la vue de Hover, sans constat de place', async () => {
  const contrat = await exporter([texte('Titre', 'S1')], [texte('Titre', 'S1'), texte('Gris', 'S2'), texte('ajout', 'S2')]);
  assert.deepEqual(aucunConstatDePlace(contrat), []);
  assert.deepEqual(Object.values(typographieDeLaVue(contrat, 'hover')).sort(), ['body.small', 'body.small', 'label.large']);
});

test('un texte décalé de rang dans le même cadre garde son style, sans constat de place', async () => {
  const contrat = await exporter(
    [cadre('Doublons', [texte('Titre', 'S1'), texte('Sous-titre', 'S2')])],
    [cadre('Doublons', [texte('Titre', 'S1'), texte('Gris', 'S2'), texte('Sous-titre', 'S2')])],
  );
  assert.deepEqual(aucunConstatDePlace(contrat), []);
  assert.deepEqual(Object.values(typographieDeLaVue(contrat, 'hover')).sort(), ['body.small', 'body.small', 'label.large']);
});
