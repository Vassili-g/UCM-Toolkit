/** D24 (P57 1.4) : la pose du réglage d'un défaut d'échange sur la prop, et la lecture du réglage d'une instance. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContractProp } from '@ucm-kit/core/format';
import { poserLesReglagesDesDefauts } from '../src/composant/analyse/proprietesEtEtats';
import { reglageDeLInstance } from '../src/composant/contract/extractSamples';
import { buildContractPropertySurface } from '../src/composant/contract/propertySurface';

const swap = (defaut?: string): ContractProp => ({ type: 'instance-swap', ...(defaut === undefined ? {} : { default: defaut }) });

test('le réglage se pose sur la prop d’échange dont le défaut est ce composant', () => {
  const props: Record<string, ContractProp> = { badge: swap('Icon') };
  poserLesReglagesDesDefauts(props, new Map([['badge', { composant: 'Icon', args: { glyph: 'square-dashed', size: 'extra-large' } }]]));
  assert.deepEqual((props.badge as { defaultArgs?: unknown }).defaultArgs, { glyph: 'square-dashed', size: 'extra-large' });
});

test('un réglage vide, un autre composant ou une prop qui n’est pas un échange ne posent rien', () => {
  const props: Record<string, ContractProp> = { vide: swap('Icon'), autre: swap('Autre'), sansDefaut: swap(), texte: { type: 'string', default: 'Icon' } };
  poserLesReglagesDesDefauts(props, new Map<string, { composant: string; args: Record<string, string | boolean> }>([
    ['vide', { composant: 'Icon', args: {} }],
    ['autre', { composant: 'Icon', args: { size: 'large' } }],
    ['sansDefaut', { composant: 'Icon', args: { size: 'large' } }],
    ['texte', { composant: 'Icon', args: { size: 'large' } }],
    ['absente', { composant: 'Icon', args: { size: 'large' } }],
  ]));
  for (const prop of Object.values(props)) assert.equal('defaultArgs' in prop, false);
});

test('une prop exposée (`source`) ne reçoit pas le réglage de l’hôte', () => {
  const props: Record<string, ContractProp> = { badge: { ...swap('Icon'), source: { slotPath: ['x'], prop: 'badge' } } as ContractProp };
  poserLesReglagesDesDefauts(props, new Map([['badge', { composant: 'Icon', args: { size: 'large' } }]]));
  assert.equal('defaultArgs' in props.badge, false);
});

function lire<T>(calcul: Generator<void, T>): T {
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

const DEFINITIONS_ICON = {
  Glyph: { type: 'VARIANT', defaultValue: 'star', variantOptions: ['star', 'square-dashed'] },
  Size: { type: 'VARIANT', defaultValue: 'medium', variantOptions: ['medium', 'extra-large'] },
  'Decoratif#1:2': { type: 'BOOLEAN', defaultValue: false },
} as unknown as ComponentPropertyDefinitions;

const maitreIcon = {
  id: 'icon-maitre',
  name: 'Glyph=square-dashed, Size=extra-large',
  parent: { type: 'COMPONENT_SET', id: 'icon-set', name: 'Icon', componentPropertyDefinitions: DEFINITIONS_ICON },
} as unknown as ComponentNode;

const instanceIcon = {
  id: 'i1',
  type: 'INSTANCE',
  name: 'badge',
  children: [],
  componentProperties: {
    Glyph: { type: 'VARIANT', value: 'square-dashed' },
    Size: { type: 'VARIANT', value: 'extra-large' },
    'Decoratif#1:2': { type: 'BOOLEAN', value: false },
  },
} as unknown as InstanceNode;

test('le réglage d’une instance se lit aux clés publiques de son composant, variantes et booléens compris', () => {
  const surfaces = new Map([['icon-set', buildContractPropertySurface(DEFINITIONS_ICON)]]);
  const reglage = lire(reglageDeLInstance(instanceIcon, new Map() as never, new Map([['i1', maitreIcon]]), surfaces));
  assert.deepEqual(reglage, { composant: 'Icon', args: { glyph: 'square-dashed', size: 'extra-large', decoratif: false } });
});

test('sans maître lu ou sans surface indexée, aucun réglage', () => {
  const surfaces = new Map([['icon-set', buildContractPropertySurface(DEFINITIONS_ICON)]]);
  assert.equal(lire(reglageDeLInstance(instanceIcon, new Map() as never, new Map(), surfaces)), undefined);
  assert.equal(lire(reglageDeLInstance(instanceIcon, new Map() as never, new Map([['i1', maitreIcon]]), new Map())), undefined);
});
