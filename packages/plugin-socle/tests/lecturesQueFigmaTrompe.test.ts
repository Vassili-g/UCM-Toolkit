/**
 * P59, étape 2 : trois cas où Figma dessine autre chose que ce que le contrat publie, mesurés dans Figma. Une ombre qu'un cadre
 * sans fill ne porte pas (F16), un spread que le cadre ne montre pas (F9), un Hug sans contenu qui garde sa taille (F17), et une instance
 * dont le composant principal est supprimé (F20).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { estSupprime } from '../src/composant/contract/composedComponents';
import { cotesHugSansContenu } from '../src/composant/contract/flexLayout';
import { ombreNonDessinee } from '../src/composant/contract/ombresNonDessinees';

const noeud = (champs: Record<string, unknown>): SceneNode => ({ type: 'FRAME', id: '1:1', name: 'Card', visible: true, ...champs }) as unknown as SceneNode;
const BLANC = { type: 'SOLID', color: { r: 1, g: 1, b: 1 } };
const ombre = (champs: Record<string, unknown> = {}) => ({ type: 'DROP_SHADOW', visible: true, spread: 0, ...champs });
const cadre = (champs: Record<string, unknown> = {}) => noeud({ width: 100, height: 100, cornerRadius: 0, clipsContent: true, fills: [BLANC], strokes: [], effects: [ombre()], children: [], ...champs });
const enfant = (champs: Record<string, unknown> = {}) => noeud({ type: 'RECTANGLE', id: '1:2', width: 40, height: 40, cornerRadius: 0, fills: [BLANC], strokes: [], ...champs });

test('un cadre avec un fill dessine son ombre portée et son ombre intérieure', () => {
  assert.equal(ombreNonDessinee(cadre()), null);
  assert.equal(ombreNonDessinee(cadre({ effects: [ombre({ type: 'INNER_SHADOW' })] })), null);
});

test('un cadre sans fill et sans enfant visible ne dessine aucune ombre', () => {
  for (const fills of [[], [{ ...BLANC, visible: false }], [{ ...BLANC, opacity: 0 }]]) {
    assert.equal(ombreNonDessinee(cadre({ fills })), 'absente');
    assert.equal(ombreNonDessinee(cadre({ fills, effects: [ombre({ type: 'INNER_SHADOW' })], children: [enfant({ visible: false })] })), 'absente');
  }
});

test('un cadre sans fill dessine l’ombre autour de ses enfants', () => {
  assert.equal(ombreNonDessinee(cadre({ fills: [], children: [enfant()] })), 'autour-des-enfants');
  // Un enfant qui a la boîte et le rayon du cadre donne la même ombre ; un rayon différent ne la donne pas.
  assert.equal(ombreNonDessinee(cadre({ fills: [], children: [enfant({ width: 100, height: 100 })] })), null);
  assert.equal(ombreNonDessinee(cadre({ fills: [], children: [enfant({ width: 100, height: 100, cornerRadius: 4 })] })), 'autour-des-enfants');
});

test('le spread manque seulement à une ombre portée sur un cadre avec fill qui ne rogne pas', () => {
  const avecSpread = (champs: Record<string, unknown>) => ombreNonDessinee(cadre({ effects: [ombre({ spread: 10 })], ...champs }));
  assert.equal(avecSpread({ clipsContent: false }), 'sans-spread');
  assert.equal(avecSpread({}), null);
  assert.equal(avecSpread({ clipsContent: false, type: 'RECTANGLE' }), null);
  assert.equal(ombreNonDessinee(cadre({ clipsContent: false })), null);
  assert.equal(ombreNonDessinee(cadre({ clipsContent: false, effects: [ombre({ spread: 10, visible: false })] })), null);
});

test('un stroke sans fill, un fill illisible ou un calque sans ombre reste muet', () => {
  assert.equal(ombreNonDessinee(cadre({ fills: [], strokes: [BLANC] })), null);
  assert.equal(ombreNonDessinee(cadre({ fills: Symbol('mixed') })), null);
  assert.equal(ombreNonDessinee(cadre({ fills: [], effects: [{ type: 'LAYER_BLUR', visible: true }] })), null);
});

const enHug = (champs: Record<string, unknown> = {}) => noeud({
  layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', width: 76, height: 46,
  paddingLeft: 8, paddingRight: 8, paddingTop: 8, paddingBottom: 8, children: [], ...champs,
});

test('un Hug sans enfant qui le remplisse garde sa taille d’avant sur ses deux côtés', () => {
  for (const children of [[], [enfant({ visible: false })], [enfant({ layoutPositioning: 'ABSOLUTE' })]]) {
    assert.deepEqual(cotesHugSansContenu(enHug({ children })), ['width', 'height']);
  }
});

test('un Hug rempli, un côté Fixed, une taille égale au padding ou une mesure absente ne se signalent pas', () => {
  assert.deepEqual(cotesHugSansContenu(enHug({ children: [enfant()] })), []);
  assert.deepEqual(cotesHugSansContenu(enHug({ layoutSizingHorizontal: 'FIXED' })), ['height']);
  assert.deepEqual(cotesHugSansContenu(enHug({ width: 16, height: 16 })), []);
  assert.deepEqual(cotesHugSansContenu(enHug({ height: 16, minWidth: 76 })), []);
  assert.deepEqual(cotesHugSansContenu(enHug({ width: 20, height: 20, strokesIncludedInLayout: true, strokeLeftWeight: 2, strokeRightWeight: 2, strokeTopWeight: 2, strokeBottomWeight: 2 })), []);
  assert.deepEqual(cotesHugSansContenu(enHug({ paddingLeft: undefined, paddingTop: undefined })), []);
  assert.deepEqual(cotesHugSansContenu(enHug({ layoutMode: 'NONE' })), []);
});

test('un composant local sans page au-dessus de lui est supprimé', () => {
  const page = { type: 'PAGE', parent: { type: 'DOCUMENT', parent: null } };
  const composant = (parent: unknown, remote: unknown = false) => noeud({ type: 'COMPONENT', remote, parent }) as unknown as ComponentNode;
  assert.equal(estSupprime(composant(null)), true);
  assert.equal(estSupprime(composant({ type: 'COMPONENT_SET', parent: null })), true);
  assert.equal(estSupprime(composant(page)), false);
  assert.equal(estSupprime(composant({ type: 'COMPONENT_SET', parent: { type: 'SECTION', parent: page } })), false);
  // Une library ne montre pas ses pages, et un parent que Figma n'expose pas ne prouve rien.
  assert.equal(estSupprime(composant(null, true)), false);
  assert.equal(estSupprime(composant(undefined)), false);
  assert.equal(estSupprime(noeud({ type: 'COMPONENT', parent: null }) as unknown as ComponentNode), false);
});
