/** Un champ de style de texte relié à une variable illisible reçoit un seul message, celui du résolveur. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { trouverDansLesDescendants } from './aides/noeudsDeParcours';
import { alias } from './aides/nodesLitteraux';
import { extractVariantTypography } from '../../plugin-socle/src/composant/contract/extractVariantTypography';
import { findLayoutNode } from '../../plugin-socle/src/composant/contract/layoutNodes';

function node(type: string, id: string, name: string, children: any[] = [], extra: object = {}) {
  const result: any = { type, id, name, children, boundVariables: {}, ...extra };
  for (const child of children) child.parent = result;
  result.findAll = (predicate: (candidate: any) => boolean) => trouverDansLesDescendants(children, predicate);
  return result;
}

test('un champ relié à une variable illisible ne reçoit que le message du résolveur', async () => {
  const component = node('COMPONENT', 'default', 'State=default', [
    node('TEXT', 'default-label', 'Label', [], { textStyleId: 'body-small' }),
  ], { layoutMode: 'HORIZONTAL' }) as ComponentNode;

  const tokens: Record<string, string> = {
    family: 'typography.family',
    weight: 'typography.weight',
    line: 'typography.line',
    spacing: 'typography.spacing',
  };
  const warnings: string[] = [];
  // Comme le vrai résolveur : une variable illisible écrit son message et rend null.
  const resolver = {
    resolve: async (candidate: VariableAlias | null | undefined, usage?: { nodeName: string; field: string }) => {
      if (!candidate) return null;
      const token = tokens[candidate.id];
      if (token) return token;
      warnings.push(`Variable introuvable sur le layer « ${usage?.nodeName} » (${usage?.field}), : le plugin ne peut pas lire la variable liée.`);
      return null;
    },
  };

  const style = {
    type: 'TEXT',
    name: 'Body/Small',
    fontName: { family: 'Inter', style: 'Regular' },
    fontSize: 14,
    fontWeight: 400,
    lineHeight: { unit: 'PIXELS', value: 20 },
    letterSpacing: { unit: 'PIXELS', value: 0 },
    boundVariables: {
      fontFamily: alias('family'),
      fontSize: alias('externe'),
      fontWeight: alias('weight'),
      lineHeight: alias('line'),
      letterSpacing: alias('spacing'),
    },
  };

  await extractVariantTypography(
    { axes: ['state'], variants: [{ values: { state: 'default' }, component }] } as any,
    new Map([[component, findLayoutNode(component)]]) as any,
    resolver as any,
    warnings,
    new Map(),
    new Set(),
    async () => style as unknown as BaseStyle,
  );

  const surFontSize = warnings.filter((message) => message.includes('font size'));
  assert.ok(surFontSize.some((message) => message.startsWith('Variable introuvable')), warnings.join('\n'));
  assert.deepEqual(
    surFontSize.filter((message) => message.includes("aucune variable Figma n'est reliée")),
    [],
    `Constats sur font size :\n${surFontSize.join('\n')}`,
  );
});
