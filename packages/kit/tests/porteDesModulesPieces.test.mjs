/** Un consommateur qui ne prend du kit que la porte promise aux modules. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as modules from '@ucm-kit/core/modules';
import { contratAvecEchantillon15 } from './banc/contrats-15.mjs';

test('la porte accepte la version 15.0 d’un hôte à pièces', () => {
  const c = contratAvecEchantillon15();
  assert.equal(modules.verdictDeVersion(c.meta.contractVersion), 'ok');
});

test('la porte lit la vue d’une variante de pièce depuis les catalogues de l’hôte', () => {
  const c = contratAvecEchantillon15();
  const variante = c.pieces.Volet.variants[0];
  const vue = modules.vueExacteDuVariant(c, variante);
  assert.deepEqual(vue.structure, c.viewStructures.p);
  assert.equal(vue.structure.children[0].slot, 'texte');
});

test('les échantillons de pièce restent accessibles dans le contrat typé', () => {
  const c = contratAvecEchantillon15();
  const sample = c.samples[c.variants[0].sample];
  assert.equal(sample.pieces[0].args.contenu, 'Autre texte');
  assert.deepEqual(sample.pieces[0].text, [{ slotPath: ['texte'], value: 'Autre texte' }]);
});

test('la porte résout le chemin CSS des tokens d’une variante de pièce', () => {
  const c = contratAvecEchantillon15();
  c.pieces.Volet.variants[0].tokens = { foreground: '{components.volet.encre}' };
  const reference = c.pieces.Volet.variants[0].tokens.foreground;
  assert.equal(modules.isTokenReference(reference), true);
  const chemin = reference.slice(1, -1);
  const tokens = { components: { volet: { encre: { $type: 'color', $value: '#123456' } } } };
  assert.ok(modules.indexerTokensDtcg(tokens).has(chemin));
  assert.equal(modules.tokenCssVariable(chemin), '--components-volet-encre');
});

test('la porte donne la vue dépliée d’une occurrence sans recopier la résolution', { todo: 'Q6, résolution des pièces absente de la porte' }, () => {
  const c = contratAvecEchantillon15();
  assert.equal(typeof modules.resoudreVueDuVariant, 'function');
  const vue = modules.resoudreVueDuVariant(c, c.variants[0]);
  assert.equal(vue.pieces[0].resolution.vue.structure.children[0].slot, 'texte');
});
