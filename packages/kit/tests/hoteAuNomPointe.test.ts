/**
 * Un token du composant hôte dont le nom contient un point
 * (« Card v1.2 ») doit rester un token du composant hôte, comme estDuComposant le dit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { estDuComposant, estUnTokenDuComposantHote } from '../src/controles/index.js';
import { verdictDeLaCouleur } from '../src/controles/couleursDesPieces.js';

test('référence : estDuComposant reconnaît le token de « Card v1.2 »', () => {
  assert.equal(estDuComposant('Card v1.2/color/fond', 'Card v1.2'), true);
});

test('le token publié de « Card v1.2 » est du composant hôte', () => {
  assert.equal(estUnTokenDuComposantHote('components.card-v1.2.color.fond', 'Card v1.2', 'components'), true);
});

test('le même token écrit en nom de variable est du composant hôte', () => {
  assert.equal(estUnTokenDuComposantHote('components/Card v1.2/color/fond', 'Card v1.2', 'components'), true);
});

test('verdictDeLaCouleur rend « reelle » pour une couleur tenue par l’hôte au nom pointé', () => {
  assert.equal(verdictDeLaCouleur({ token: 'components.card-v1.2.color.fond', hote: 'Card v1.2', dossier: 'components', emplacement: 'e', affichantes: [] }), 'reelle');
});
