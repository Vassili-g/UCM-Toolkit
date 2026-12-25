/** Chaque layer dont le style de texte ne se publie pas a son constat, même quand le style est déjà lu pour un autre layer. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { trouverDansLesDescendants } from './aides/noeudsDeParcours';
import { resolverFor } from './aides/nodesLitteraux';
import { extractVariantTypography } from 'ucm-plugin-socle/src/composant/contract/extractVariantTypography';
import { findLayoutNode } from 'ucm-plugin-socle/src/composant/contract/layoutNodes';

function node(type: string, id: string, name: string, children: any[] = [], extra: object = {}) {
  const result: any = { type, id, name, children, boundVariables: {}, ...extra };
  for (const child of children) child.parent = result;
  result.findAll = (predicate: (candidate: any) => boolean) => trouverDansLesDescendants(children, predicate);
  return result;
}

const NOMS = ['Titre', 'Sous-titre', 'Légende'];

async function avertissements(styleId: string): Promise<string[]> {
  const textes = NOMS.map((nom, i) => node('TEXT', `t${i}`, nom, [], { textStyleId: styleId }));
  const content = node('FRAME', 'content', 'Text', textes, { layoutMode: 'VERTICAL' });
  const component = node('COMPONENT', 'c', 'Size=Big', [content], {
    layoutMode: 'HORIZONTAL',
    variantProperties: { Size: 'Big' },
  }) as ComponentNode;
  const warnings: string[] = [];
  await extractVariantTypography(
    { axes: ['size'], variants: [{ values: { size: 'big' }, component }] } as any,
    new Map([[component, findLayoutNode(component)]]),
    resolverFor({}),
    warnings,
    new Map(),
    new Set(),
    async () => null,
  );
  return warnings;
}

test('chaque layer dont le style de texte est introuvable reçoit son constat', async () => {
  const introuvables = (await avertissements('style-supprime')).filter((w) => w.includes('introuvable'));
  for (const nom of NOMS) {
    assert.ok(
      introuvables.some((w) => w.includes(`« ${nom} »`)),
      `aucun constat pour le layer ${nom} ; constats : ${JSON.stringify(introuvables)}`,
    );
  }
});

test('témoin : chaque layer sans style reçoit son constat', async () => {
  const warnings = await avertissements('');
  for (const nom of NOMS) {
    assert.ok(warnings.some((w) => w.includes('aucun style de texte unique') && w.includes(`« ${nom} »`)), nom);
  }
});
