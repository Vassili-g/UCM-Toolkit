/** Une référence en hexa court s'ancre sur la nuance qui porte ses octets. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { ancrageDe, classerRecette, jsonCanonique, validerRecette, type Palette } from '../src/index';
import { copie, paletteTailwind, recetteAvec } from './fabrique';

function figeeCourte(): Palette {
  const { parts: _parts, ...sansParts } = paletteTailwind('p-00000002', '#f00');
  return {
    ...sansParts,
    crans: [100, 200],
    figees: { soft: { light: ['#FFFFFF', '#888888'] }, vivid: { light: ['#FFFFFF', '#FF0000'] } },
  } as Palette;
}

test('la recette est valide', () => {
  const recette = copie(recetteAvec(figeeCourte()));
  const resultat = validerRecette(copie(recette));
  assert.ok('recette' in resultat, JSON.stringify(resultat));
});

test('#f00 et #FF0000 sont la même couleur : l’ancrage désigne Vivid au 200', () => {
  const recette = copie(recetteAvec(figeeCourte()));
  const classement = classerRecette(jsonCanonique(recette));
  assert.ok('recette' in classement && classement.recette, JSON.stringify(classement).slice(0, 400));
  const lue = (classement as { recette: typeof recette }).recette;
  const palette = lue.palettes[0];
  assert.equal(palette.reference.toUpperCase(), '#F00', 'la référence reste courte après classement');
  assert.deepEqual(ancrageDe(lue, palette), { profil: 'vivid', rangs: { light: 1, dark: 1 }, crans: { light: 200, dark: 200 } });
});
