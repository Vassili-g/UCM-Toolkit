/**
 * Le style de texte homonyme d'un autre et les usages qu'il laisse de côté.
 *
 * Deux styles dont les noms se normalisent en `body.small` : le second texte perd son usage par la branche de collision.
 * Attendu (FORMAT.md:556, invariants/arbre-des-slots.md:6) : chaque alignement ou troncature actif omis reçoit une perte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { trouverDansLesDescendants } from '../tests/aides/noeudsDeParcours';
import { alias, resolverFor } from '../tests/aides/nodesLitteraux';
import { extractVariantTypography } from '../../plugin-socle/src/composant/contract/extractVariantTypography';
import { findLayoutNode } from '../../plugin-socle/src/composant/contract/layoutNodes';

function node(type: string, id: string, name: string, children: any[] = [], extra: object = {}) {
  const result: any = { type, id, name, children, boundVariables: {}, ...extra };
  for (const child of children) child.parent = result;
  result.findAll = (predicate: (candidate: any) => boolean) => trouverDansLesDescendants(children, predicate);
  return result;
}

const LIBELLES = ['text align', 'vertical align', 'max lines', 'truncate text'];

async function extraire(premierStyle: string) {
  const premier = node('TEXT', 'premier', 'Premier', [], { textStyleId: 's1' });
  const second = node('TEXT', 'second', 'Second', [], {
    textStyleId: 's2',
    textAlignHorizontal: 'CENTER',
    textAlignVertical: 'BOTTOM',
    textTruncation: 'ENDING',
    maxLines: 2,
  });
  const contenu = node('FRAME', 'contenu', 'Text', [premier, second], { layoutMode: 'VERTICAL' });
  const composant = node('COMPONENT', 'v', 'State=Default', [contenu], { layoutMode: 'HORIZONTAL' }) as ComponentNode;
  const styles: Record<string, BaseStyle> = {
    s1: { type: 'TEXT', name: premierStyle, boundVariables: { fontSize: alias('t1') } } as unknown as BaseStyle,
    s2: { type: 'TEXT', name: 'Body.Small', boundVariables: { fontSize: alias('t2') } } as unknown as BaseStyle,
  };
  const warnings: string[] = [];
  const result = await extractVariantTypography(
    { axes: ['state'], variants: [{ values: { state: 'default' }, component: composant }] },
    new Map([[composant, findLayoutNode(composant)]]),
    resolverFor({ t1: 'typography.a.fontsize', t2: 'typography.b.fontsize' }),
    warnings,
    new Map(),
    new Set(),
    async (id) => styles[id] ?? null,
  );
  return { result, warnings, composant };
}

test('témoin : sans collision, le second texte publie ses quatre champs d’usage', async () => {
  const { result, composant } = await extraire('Body/Large');
  const usages = result.typographyByComponent.get(composant)!;
  assert.deepEqual(usages.find((usage) => usage.style === 'body.small'), {
    slotPath: usages[1].slotPath, style: 'body.small', textAlign: 'center', alignContent: 'end', lineClamp: 2, textOverflow: 'ellipsis',
  });
});

test('collision de noms : chaque champ d’usage actif omis du second texte reçoit une perte', async () => {
  const { result, warnings, composant } = await extraire('Body/Small');
  const usages = result.typographyByComponent.get(composant)!;
  // La collision a bien eu lieu : le second texte n'a aucun usage.
  assert.equal(usages.length, 1);
  assert.ok(warnings.some((warning) => warning.includes('même nom')));
  // Attendu : une perte par champ, comme pour un texte sans style portable.
  const duSecond = warnings.filter((warning) => warning.includes('Second'));
  for (const libelle of LIBELLES) {
    assert.ok(duSecond.some((warning) => warning.includes(libelle)), `perte absente pour « ${libelle} » ; messages du second : ${JSON.stringify(duSecond)}`);
  }
  assert.deepEqual(result.usagesNonPortes.get('second'), ['textAlignHorizontal', 'textAlignVertical', 'maxLines', 'textTruncation']);
});
