/** Une liaison de visibilité intérieure laisse son enveloppe dans le flux. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { vueExacteDuVariant } from '@ucm-kit/core/lecteurs';
import { analyserLeDessin } from './generateur/analyse';
import { tirerSpec } from './generateur/generateur';
import { genererComposantAPieces } from './generateur/pieces';
import { calqueDe, poserUnePropriete } from './generateur/capacites';
import { renduAttendu } from './generateur/verite';

test('icon=false masque son dessin sans masquer Enveloppe 1 (graine 3763716008)', async () => {
  const spec = tirerSpec(3763716008, 79);
  if (!spec.anatomie.includes('piece-interne')) spec.anatomie.push('piece-interne');
  const doc = genererComposantAPieces(3763716008, spec);
  const dessin = doc.noeuds.find(n => n.props.componentPropertyReferences?.visible === 'Icon#2:0')!;
  assert.ok(dessin);
  assert.equal(doc.noeuds.find(n => n.id === dessin.parent)?.name, 'Enveloppe 1');
  const { contrat } = await analyserLeDessin(doc);
  const arbre = (vueExacteDuVariant(contrat, contrat.variants[0]) as any).structure;
  const enveloppe = arbre.children.find((n: any) => n.figmaLayer === 'Enveloppe 1');
  assert.ok(enveloppe);
  assert.equal(enveloppe.visibilityProp, undefined);
  assert.equal(enveloppe.children[0].visibilityProp, 'icon');
});

test('le modèle garde l’enfant masqué et l’ordre de son enveloppe (graine 4194336890)', () => {
  const doc = genererComposantAPieces(4194336890, tirerSpec(4194336890, 874));
  const variant = calqueDe(doc, 'v');
  variant.props.componentProperties ??= {};
  variant.props.componentProperties['Icon#2:0'] = { type: 'BOOLEAN', value: true };
  poserUnePropriete(doc, 'v', 'Icon#2:0', false);
  const rendu = renduAttendu(doc, { variant: 'v' });
  assert.deepEqual(rendu.calques['Mode local#0'].enfants, ['chevron-down#0']);
  assert.deepEqual(rendu.calques['Mode local#0 › chevron-down#0'], { visible: false });
});
