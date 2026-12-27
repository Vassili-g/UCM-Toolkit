/**
 * Un doublon de nom CSS antérieur ne doit pas excuser un renommage qui crée un conflit
 * `meme-token` ou `token-et-groupe`, car celui-ci fait disparaître un token de `tokens.json`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { joinTokenPath } from '../src/format/chemins-de-tokens.js';
import { cheminsEnConflit, pairesDejaEnConflit, type InventairePublie } from '../src/nommage/chemins-publies.js';

const document = (...variables: readonly (readonly [id: string, nom: string])[]): InventairePublie => ({
  collections: [{ id: 'c', nom: 'Colors' }],
  variables: variables.map(([id, nom]) => ({ id, nom, collection: 'c' })),
});

test('témoin (cas D) : sans doublon CSS antérieur, le même chemin est refusé en meme-token', () => {
  const doc = document(['v1', 'button/bg-hover'], ['v2', 'button/pressed']);
  const causes = cheminsEnConflit(doc, new Map([['v2', 'button/bg-hover']]));
  assert.deepEqual(causes.map(({ id, motif }) => [id, motif]), [['v2', 'meme-token']]);
});

test('cas A : deux chemins distincts au même nom CSS, le renommage les rend identiques -> meme-token', () => {
  const doc = document(['v1', 'button/bg-hover'], ['v2', 'button/bg_hover']);
  // Avant : deux chemins distincts, donc deux tokens dans tokens.json.
  assert.notEqual(joinTokenPath('Colors', 'button/bg-hover'), joinTokenPath('Colors', 'button/bg_hover'));
  // Après : un seul chemin, l'Exporter n'en garde qu'un.
  assert.equal(joinTokenPath('Colors', 'button/bg-hover'), joinTokenPath('Colors', 'button/Bg-Hover'));
  const causes = cheminsEnConflit(doc, new Map([['v2', 'button/Bg-Hover']]));
  assert.deepEqual(causes.map(({ id, motif }) => [id, motif]), [['v2', 'meme-token']]);
});

test('cas A avec les paires déjà en conflit passées en paramètre : toujours meme-token', () => {
  const doc = document(['v1', 'button/bg-hover'], ['v2', 'button/bg_hover']);
  const dejaLa = pairesDejaEnConflit(doc, new Set(['v2']));
  const causes = cheminsEnConflit(doc, new Map([['v2', 'button/Bg-Hover']]), dejaLa);
  assert.deepEqual(causes.map(({ id, motif }) => [id, motif]), [['v2', 'meme-token']]);
});

test('cas E : doublon CSS antérieur, le renommage fait du token un groupe -> token-et-groupe', () => {
  const doc = document(['v1', 'a/b-c'], ['v2', 'a/b_c']);
  const causes = cheminsEnConflit(doc, new Map([['v2', 'a/b-c/d']]));
  assert.deepEqual(causes.map(({ id, motif }) => [id, motif]), [['v2', 'token-et-groupe']]);
});
