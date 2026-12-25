/** Deux icônes modifiables reliées au même booléen : le message nomme l'autre icône. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeIconRules } from 'ucm-plugin-socle/src/composant/contract/mergeIconRules';
import type { ContractProp } from '@ucm-kit/core/format';

const layer = (figmaLayer: string, visibilityProps: Array<string | null>, slot: string) => ({
  figmaLayer,
  visibilityProps,
  swapProps: [null],
  maximumOccurrences: 1,
  slots: [slot],
  sizes: [null],
  variants: [{}],
  totalVariants: 1,
  variantNodeIds: [],
});

test('deux icônes modifiables sur le même booléen : le message ne cite pas une propriété Figma inexistante', () => {
  const props: Record<string, ContractProp> = { showIcons: { type: 'boolean', default: true } };
  const warnings: string[] = [];
  mergeIconRules(
    props,
    [layer('Icon Left', ['showIcons'], 'iconLeft'), layer('Icon Right', ['showIcons'], 'iconRight')] as never,
    [{ iconName: 'Icon Left', policy: 'modifiable' }, { iconName: 'Icon Right', policy: 'modifiable' }],
    warnings,
  );
  // Prémisse : la première règle a synthétisé la prop, que Figma ne déclare pas.
  assert.deepEqual(props.showIconsName, { type: 'icon', policy: 'modifiable', visibilityProp: 'showIcons' });
  const surLaSeconde = warnings.filter((w) => w.includes('Icon Right'));
  assert.equal(surLaSeconde.length, 1, 'la seconde icône est signalée');
  assert.doesNotMatch(surLaSeconde[0], /a déjà une propriété de composant de ce nom/);
  assert.doesNotMatch(surLaSeconde[0], /Renommez cette propriété de composant/);
});
