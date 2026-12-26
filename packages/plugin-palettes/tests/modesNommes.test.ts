/** La reprise, la détection et l'écriture désignent les modes Light et Dark par une seule règle. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fnv1a, jsonCanonique, octetsUtf8, recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { ajouter, nouvellePalette } from '../src/edition';
import { ecrireLesVariables, type FigmaDesVariablesEcrites } from '../src/ecriture/variables';
import { lireLeSuiviRange } from '../src/lectureDesVariables';
import type { Destination } from '../src/variables/destination';
import { modeNomme } from '../src/variables/releve';
import { modesDeLaReprise } from '../src/variables/reprise';
import { texteDuSuivi } from '../src/variables/suivi';
import { FauxFigma } from './figmaDeTest';

const VIDE = recetteParDefaut();
const GRIS: Palette = { ...nouvellePalette(VIDE, 'p-0000000b', '#6B7280', 1)!, nom: 'Gris' };
const RECETTE: Recette = [GRIS].reduce(ajouter, VIDE);
const empreinte = (recette: Recette): string => fnv1a(octetsUtf8(jsonCanonique(recette)));

const MODES = [{ id: 'm:1', nom: 'Light mode' }, { id: 'm:2', nom: 'Dark mode' }];

test('la reprise et l’écriture désignent les mêmes modes Light et Dark', () => {
  const reprise = modesDeLaReprise(MODES);
  assert.equal(reprise.light?.id, 'm:1');
  assert.equal(reprise.dark?.id, 'm:2');
  assert.equal(modeNomme(MODES, 'light'), reprise.light?.id, 'l’écriture ne reconnaît pas « Light mode » que la reprise reconnaît');
  assert.equal(modeNomme(MODES, 'dark'), reprise.dark?.id, 'l’écriture ne reconnaît pas « Dark mode » que la reprise reconnaît');
});

test('une palette écrite dans une collection aux modes « Light mode » / « Dark mode » n’y ajoute pas de modes en double', async () => {
  const figma = new FauxFigma();
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(RECETTE));
  const collection = figma.variables.createVariableCollection('Primitives');
  figma.variables.createVariable('spacing/4', collection, 'COLOR');
  collection.renameMode(collection.defaultModeId, 'Light mode');
  collection.addMode('Dark mode');
  const destination: Destination = { collection: { id: collection.id }, groupe: '', themes: 'modes' };
  figma.root.setSharedPluginData('ucm_palettes', 'variables', texteDuSuivi({ ...lireLeSuiviRange(figma.root), destination, confirmee: true }));
  const resultat = await ecrireLesVariables(figma as unknown as FigmaDesVariablesEcrites, { palettes: [GRIS.id], empreinteLue: empreinte(RECETTE), remettre: [] });
  assert.equal(resultat.issue, 'ecrites');
  assert.deepEqual(collection.modes.map((mode) => mode.name), ['Light mode', 'Dark mode']);
});

test('« Highlight » ne désigne pas le thème Light, « lightmode » si', () => {
  assert.equal(modeNomme([{ id: 'a', nom: 'Highlight' }, { id: 'b', nom: 'lightmode' }], 'light'), 'b');
  assert.equal(modeNomme([{ id: 'a', nom: 'Light to dark' }], 'light'), undefined);
});
