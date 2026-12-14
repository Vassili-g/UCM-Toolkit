/**
 * Deux valeurs d'un même axe que la normalisation réduit à une seule : le
 * contrat ne publie pas deux fois la valeur, et l'export porte un point
 * bloquant qui nomme la propriété et les valeurs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';
import { conteneurDeRegles, node, regle } from './aides/figmaFaux';

function monter(axe: string, valeurs: string[]) {
  const variants = valeurs.map((valeur) => node('COMPONENT', `${axe}=${valeur}`,
    [node('TEXT', 'Label', [], { characters: 'Suivant' })],
    { layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'CENTER', variantProperties: { [axe]: valeur } }));
  const set = node('COMPONENT_SET', 'Button', variants, {
    key: 'cle-button',
    componentPropertyDefinitions: { [axe]: { type: 'VARIANT', variantOptions: valeurs, defaultValue: valeurs[0] } },
    defaultVariant: variants[0],
  });
  const page = node('PAGE', 'Composants', [set, conteneurDeRegles('Button', [regle('@usage', [node('TEXT', 'content', [], { characters: 'Action' })])])]);
  const collection = { id: 'collection', name: 'Tokens', defaultModeId: 'mode', modes: [{ modeId: 'mode', name: 'Défaut' }] };
  const precedent = (globalThis as any).figma;
  (globalThis as any).figma = {
    currentPage: Object.assign(page, { selection: [set] }),
    root: { name: 'Design System' }, fileKey: null, mixed: Symbol('mixed'),
    getStyleByIdAsync: async () => null,
    variables: {
      getLocalVariableCollectionsAsync: async () => [collection],
      getLocalVariablesAsync: async () => [],
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => collection,
    },
  };
  return () => { (globalThis as any).figma = precedent; };
}

async function pointsBloquants(axe: string, valeurs: string[]) {
  const restaurer = monter(axe, valeurs);
  try {
    const analyse = await analyserLeComposant(async () => {}, {});
    assert.equal(analyse.etat, 'complete');
    assert.ok(analyse.interne);
    const points = [...analyse.interne.parties.values()].filter((point) => point.severite === 'danger');
    return { points, contrat: JSON.parse(analyse.export.content), warnings: analyse.interne.warnings };
  } finally { restaurer(); }
}

test('« Large » et « large » : un point bloquant nomme la propriété et les deux valeurs', async () => {
  const { points, contrat, warnings } = await pointsBloquants('Size', ['Large', 'large', 'Small']);
  assert.equal(points.length, 1);
  assert.deepEqual(
    { titre: points[0].titre, impact: points[0].impact, action: points[0].action, famille: points[0].famille },
    {
      titre: 'Propriété « Size » : les valeurs « Large » et « large » donnent la même valeur dans le contrat, « large ».',
      impact: 'Le développeur ne pourra pas distinguer ces variants.',
      action: 'Renommez l’une des deux valeurs dans Figma, puis réexportez.',
      famille: 'proprietes',
    },
  );
  assert.equal(warnings[0].includes('Propriété « Size »'), true, 'le point bloquant ouvre la liste');
  const valeurs = Object.values(contrat.props).flatMap((prop: any) => prop.values ?? []);
  assert.equal(new Set(valeurs).size, valeurs.length, `valeurs publiées sans doublon : ${JSON.stringify(valeurs)}`);
});

test('« Hover/Focus » et « Hover Focus » : même point, valeur normalisée citée', async () => {
  const { points } = await pointsBloquants('Variant', ['Hover/Focus', 'Hover Focus']);
  assert.equal(points.length, 1);
  assert.match(points[0].titre, /^Propriété « Variant » : les valeurs « Hover\/Focus » et « Hover Focus » donnent la même valeur dans le contrat, « [^»]+ ».$/);
});

test('trois valeurs confondues : toutes nommées, et une action pour l’ensemble', async () => {
  const { points } = await pointsBloquants('Size', ['LARGE', 'Large', 'large', 'Small']);
  assert.equal(points.length, 1);
  assert.equal(points[0].titre, 'Propriété « Size » : les valeurs « LARGE », « Large » et « large » donnent la même valeur dans le contrat, « large ».');
  assert.equal(points[0].action, 'Renommez ces valeurs pour qu’elles diffèrent dans Figma, puis réexportez.');
});

test('des valeurs qui diffèrent après normalisation ne donnent aucun point bloquant', async () => {
  const { points } = await pointsBloquants('Size', ['Large', 'Small']);
  assert.equal(points.length, 0);
});

test('le modèle de propriétés ne publie pas deux fois la même valeur', () => {
  const { props } = extractContractPropertyModel({
    Size: { type: 'VARIANT', variantOptions: ['Large', 'large', 'Small'], defaultValue: 'Large' },
  } as any, []);
  assert.deepEqual((props.size as any).values, ['large', 'small']);
});
