/** Une clé inconnue sous `courbes` est refusée, que la recette ait tous ses crans ou non. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classerRecette, recetteParDefaut } from '../src/recette';

test('une clé inconnue sous courbes est refusée même quand le 50 manque', () => {
  const recette = JSON.parse(JSON.stringify(recetteParDefaut()));
  assert.equal(recette.crans[0], 50);
  recette.crans.shift();
  recette.courbes.light.shift();
  recette.courbes.dark.shift();
  recette.courbes.inconnue = [0.5];
  const classement = classerRecette(JSON.stringify(recette));
  assert.equal(classement.etat, 'illisible', `état obtenu : ${classement.etat}`);
  assert.ok(
    'refus' in classement && classement.refus.some((r) => r.regle === 'cle-inconnue' && r.chemin === 'courbes.inconnue'),
    JSON.stringify(classement),
  );
});

test('témoin : sans retrait du 50, la même clé inconnue est refusée', () => {
  const recette = JSON.parse(JSON.stringify(recetteParDefaut()));
  recette.courbes.inconnue = [0.5];
  const classement = classerRecette(JSON.stringify(recette));
  assert.equal(classement.etat, 'illisible');
  assert.ok('refus' in classement && classement.refus.some((r) => r.regle === 'cle-inconnue' && r.chemin === 'courbes.inconnue'));
});
