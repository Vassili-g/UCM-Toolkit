/** Le retrait doit porter sur les variables que la carte annonce. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fnv1a, jsonCanonique, octetsUtf8, recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { ajouter, basculerNuance, nouvellePalette, passerEnLibre } from '../src/edition';
import { ecrireLesVariables, retirerLesVariables, type FigmaDesVariablesEcrites } from '../src/ecriture/variables';
import { lireLesVariablesDuFichier } from '../src/lectureDesVariables';
import { tokensDeLaPalette, variablesDesPalettesSupprimees } from '../src/variables/gestion';
import { FauxFigma } from './figmaDeTest';

const VIDE = recetteParDefaut();
const api = (figma: FauxFigma) => figma as unknown as FigmaDesVariablesEcrites;
const empreinte = (recette: Recette): string => fnv1a(octetsUtf8(jsonCanonique(recette)));
const ranger = (figma: FauxFigma, recette: Recette) => figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));

test('le retrait ne touche que les variables annoncées par la carte de la palette supprimée', async () => {
  const ANCIENNE: Palette = { ...nouvellePalette(VIDE, 'p-0000000a', '#6B7280', 1)!, nom: 'Gris' };
  const avant = ajouter(VIDE, ANCIENNE);
  const figma = new FauxFigma();
  ranger(figma, avant);
  const ecrite = await ecrireLesVariables(api(figma), { palettes: [ANCIENNE.id], empreinteLue: empreinte(avant), remettre: [] });
  assert.equal(ecrite.issue, 'ecrites');
  assert.equal(figma.locales.size, 22);

  // Gris supprimée, puis recréée sous un autre identifiant, en palette libre sans 950.
  let NEUVE: Palette = passerEnLibre(VIDE, { ...ANCIENNE, id: 'p-0000000b' });
  assert.ok(NEUVE.crans?.includes(950), `crans: ${JSON.stringify(NEUVE.crans)}`);
  NEUVE = basculerNuance(NEUVE, 950);
  assert.ok(!NEUVE.crans!.includes(950));
  const apres = ajouter(VIDE, NEUVE);
  ranger(figma, apres);

  const lu = await lireLesVariablesDuFichier(api(figma));
  const fiche = tokensDeLaPalette(apres, NEUVE, lu);
  const repris = fiche.existantes.length;
  assert.ok(repris > 0, `la palette neuve reprend des variables : ${fiche.etat}`);
  const [carte] = variablesDesPalettesSupprimees(apres, lu);
  assert.ok(carte, 'la carte de la palette supprimée paraît');
  assert.equal(carte.palette, ANCIENNE.id);
  const annoncees = carte.variables;

  const retrait = await retirerLesVariables(api(figma), { palette: ANCIENNE.id });
  assert.deepEqual(retrait, { issue: 'retirees', retirees: annoncees }, `carte: ${annoncees} annoncées, palette neuve: ${repris} reprises`);
  assert.equal(figma.locales.size, 22 - annoncees, 'les variables que la palette neuve reprend restent dans le fichier');
});
