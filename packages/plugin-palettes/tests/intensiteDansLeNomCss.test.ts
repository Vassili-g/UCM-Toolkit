/** Deux palettes écrites ne doivent pas donner la même variable CSS. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { joinTokenPath, tokenCssVariable } from '@ucm-kit/core/format';
import { fnv1a, jsonCanonique, octetsUtf8, recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { ajouter, nouvellePalette } from '../src/edition';
import { ecrireLesVariables, type FigmaDesVariablesEcrites } from '../src/ecriture/variables';
import { FauxFigma } from './figmaDeTest';

const VIDE = recetteParDefaut();
const api = (figma: FauxFigma) => figma as unknown as FigmaDesVariablesEcrites;
const empreinte = (recette: Recette): string => fnv1a(octetsUtf8(jsonCanonique(recette)));

test('« Gris » à deux intensités et « Gris Soft » ne publient pas deux variables au même nom CSS', async () => {
  const GRIS: Palette = { ...nouvellePalette(VIDE, 'p-000000a1', '#6B7280', 2)!, nom: 'Gris' };
  const SOFT: Palette = { ...nouvellePalette(VIDE, 'p-000000b2', '#6B7280', 1)!, nom: 'Gris Soft' };
  const recette = [GRIS, SOFT].reduce(ajouter, VIDE);
  const figma = new FauxFigma();
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
  const resultat = await ecrireLesVariables(api(figma), { palettes: [GRIS.id, SOFT.id], empreinteLue: empreinte(recette), remettre: [] });
  assert.equal(resultat.issue, 'ecrites');

  const noms = [...figma.locales.values()].map((variable) => `${variable.collection.name}/${variable.name}`);
  const parCss = new Map<string, string[]>();
  for (const nom of noms) {
    const [collection, ...reste] = nom.split('/');
    const css = tokenCssVariable(joinTokenPath(collection, reste.join('/')));
    parCss.set(css, [...(parCss.get(css) ?? []), nom]);
  }
  const doublons = [...parCss.values()].filter((porteurs) => porteurs.length > 1);
  assert.deepEqual(doublons, [], `${doublons.length} noms CSS portés par deux variables, ex. ${JSON.stringify(doublons[0])} ; issues ${JSON.stringify(resultat)}`);
});
