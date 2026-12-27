/** « Passer au format du plugin » : une palette reprise devient une palette du plugin, définitivement ([VAR-13]). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fnv1a, jsonCanonique, lireHexa, octetsUtf8, recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { ajouter, nouvellePalette, remplacerPalette, reprendreDuFichier } from '../src/edition';
import { convertirLaReprise, ecrireLesVariables, reprendreLaPalette, type FigmaDesVariablesEcrites } from '../src/ecriture/variables';
import { lireLesVariablesDuFichier, lireLeSuiviRange } from '../src/lectureDesVariables';
import { annonceDeLaConversion } from '../src/variables/conversion';
import { palettesDuFichier } from '../src/variables/detection';
import { tokensDeLaPalette, variablesDesPalettesSupprimees } from '../src/variables/gestion';
import { planDesVariables } from '../src/variables/plan';
import { texteDuSuivi, variablesSuivies } from '../src/variables/suivi';
import { FauxFigma, type FausseCollection } from './figmaDeTest';

const VIDE = recetteParDefaut();
const TAILWIND = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const SLATE = ['#F8FAFC', '#F1F5F9', '#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#475569', '#334155', '#1E293B', '#0F172A', '#020617'];

const api = (figma: FauxFigma) => figma as unknown as FigmaDesVariablesEcrites;
const empreinte = (recette: Recette): string | null => (recette === VIDE ? null : fnv1a(octetsUtf8(jsonCanonique(recette))));
const composantes = (hexa: string) => {
  const [r, g, b] = lireHexa(hexa)!;
  return { r: r / 255, g: g / 255, b: b / 255, a: 1 };
};

/** Un fichier qui porte `slate` dans une collection à un mode ; la destination désigne cette collection, ou une collection à créer. */
function fichierAvecSlate(destinationDansLaCollection: boolean): { figma: FauxFigma; collection: FausseCollection } {
  const figma = new FauxFigma();
  const collection = figma.variables.createVariableCollection('Primitives');
  TAILWIND.forEach((nuance, rang) => {
    figma.variables.createVariable(`slate/${nuance}`, collection, 'COLOR').setValueForMode(collection.defaultModeId, composantes(SLATE[rang]));
  });
  const suivi = lireLeSuiviRange(figma.root);
  const destination = { collection: destinationDansLaCollection ? { id: collection.id } : { nom: 'primitives' }, groupe: '', themes: 'chemin' as const };
  figma.root.setSharedPluginData('ucm_palettes', 'variables', texteDuSuivi({ ...suivi, destination, confirmee: true }));
  figma.journal.length = 0;
  return { figma, collection };
}

/** Reprend `slate` en mode `recalculees`, puis écrit ses tokens une fois. */
async function reprendreEtEcrire(figma: FauxFigma): Promise<{ recette: Recette; palette: Palette }> {
  const lu = await lireLesVariablesDuFichier(api(figma));
  const [source] = palettesDuFichier(lu.variables, lu.collections, variablesSuivies(lu.suivi, new Set()));
  const palette = reprendreDuFichier(VIDE, 'p-000000a1', source, 'recalculees')!;
  const recette = ajouter(VIDE, palette);
  assert.equal((await reprendreLaPalette(api(figma), { recette, empreinteLue: empreinte(VIDE), palette: palette.id, source: { collection: source.collection, chemin: source.chemin } })).issue, 'reprise');
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
  await ecrireLesVariables(api(figma), { palettes: [palette.id], empreinteLue: empreinte(recette), remettre: [] });
  return { recette, palette };
}

test('[VAR-13] une reprise dans la collection de la destination passe au format du plugin : ses variables gardent leur identifiant et prennent le nom du plugin', async () => {
  const { figma } = fichierAvecSlate(true);
  const { recette, palette } = await reprendreEtEcrire(figma);
  const ids = new Set(Object.values(lireLeSuiviRange(figma.root).palettes[palette.id].variables).map((variable) => variable.id));
  figma.journal.length = 0;

  const issue = await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) });
  assert.equal(issue.issue, 'convertie');
  assert.ok(issue.issue === 'convertie' && issue.enPlace);
  assert.equal(figma.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  const suivie = lireLeSuiviRange(figma.root).palettes[palette.id];
  assert.equal(suivie.liaison, 'destination');
  assert.deepEqual(new Set(Object.values(suivie.variables).map((variable) => variable.id)), ids);

  // Au format du plugin : la fiche ne parle plus de reprise, et la mise à jour ne crée ni ne renomme rien.
  const lu = await lireLesVariablesDuFichier(api(figma));
  assert.equal(tokensDeLaPalette(recette, palette, lu).reprise, false);
  const ecrites = await ecrireLesVariables(api(figma), { palettes: [palette.id], empreinteLue: empreinte(recette), remettre: [] });
  assert.ok(ecrites.issue === 'ecrites' && ecrites.palettes[0].issue === 'ecrite' && ecrites.palettes[0].creees === 0);
  const noms = new Set(planDesVariables(recette, palette, lu.suivi.destination).map((entree) => entree.nom));
  for (const id of ids) assert.ok(noms.has(figma.locales.get(id)!.name), figma.locales.get(id)!.name);
  assert.equal(tokensDeLaPalette(recette, palette, await lireLesVariablesDuFichier(api(figma))).etat, 'a-jour');
});

test('[VAR-13] une reprise hors de la collection de la destination laisse ses variables en sortie ancienne', async () => {
  const { figma } = fichierAvecSlate(false);
  const { recette, palette } = await reprendreEtEcrire(figma);
  const issue = await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) });
  assert.deepEqual(issue, { issue: 'convertie', renommees: 0, enPlace: false });
  const suivi = lireLeSuiviRange(figma.root);
  assert.equal(suivi.palettes[palette.id], undefined);
  assert.equal(suivi.palettes[`ancienne:${palette.id}:1`]?.sortieAnterieureDe, palette.id);
  const lu = await lireLesVariablesDuFichier(api(figma));
  assert.equal(tokensDeLaPalette(recette, palette, lu).etat, 'jamais-ecrits');
  assert.deepEqual(variablesDesPalettesSupprimees(recette, lu).map(({ palette: id, ancienne }) => [id, ancienne]), [[`ancienne:${palette.id}:1`, true]]);
  // L'écran donne les états déjà calculés : une palette qui remplace une variable la retire des orphelines sans nouveau plan.
  const remplacante = { ...tokensDeLaPalette(recette, palette, lu), variablesExistantes: lu.variables.map(({ id }) => id) };
  assert.deepEqual(variablesDesPalettesSupprimees(recette, lu, new Map([[palette.id, remplacante]])), []);
});

test('[VAR-13] un nom du plugin déjà porté par une autre variable refuse la conversion sans rien écrire', async () => {
  const { figma, collection } = fichierAvecSlate(true);
  const { recette: reprise, palette: reprisee } = await reprendreEtEcrire(figma);
  const palette = { ...reprisee, nom: 'Ardoise' };
  const recette = remplacerPalette(reprise, palette);
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
  const [premiere] = planDesVariables(recette, palette, lireLeSuiviRange(figma.root).destination);
  figma.variables.createVariable(premiere.nom, collection, 'COLOR');
  const avant = figma.root.getSharedPluginData('ucm_palettes', 'variables');
  figma.journal.length = 0;
  assert.deepEqual(await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) }), { issue: 'nom-pris', nom: premiere.nom });
  assert.equal(figma.root.getSharedPluginData('ucm_palettes', 'variables'), avant);
  assert.ok(!figma.journal.some((ligne) => /^(renommer|commitUndo)/.test(ligne)));
});

test('[VAR-13] une palette du plugin, ou une recette lue avant un changement, ne se convertit pas', async () => {
  const { figma } = fichierAvecSlate(true);
  const { recette, palette } = await reprendreEtEcrire(figma);
  assert.deepEqual(await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: 'autre' }), { issue: 'recette-changee' });
  assert.equal((await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) })).issue, 'convertie');
  assert.deepEqual(await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) }), { issue: 'refusee' });
});

test('une conversion interrompue dont le retour arrière échoue nomme la variable restée sous le nom de la destination', async () => {
  const { figma } = fichierAvecSlate(true);
  const { recette, palette } = await reprendreEtEcrire(figma);

  // Le designer renomme ses variables dans Figma : la conversion aura toutes les variables à renommer.
  const variables = [...figma.locales.values()];
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(variables[0]), 'name')!.set!;
  const getter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(variables[0]), 'name')!.get!;
  for (const variable of variables) setter.call(variable, `ancien/${getter.call(variable)}`);
  const origines = new Map(variables.map((variable) => [variable.id, getter.call(variable) as string]));

  // Figma accepte le premier renommage, refuse le second, puis refuse de rendre son nom à la première variable.
  let phase: 'aller' | 'retour' = 'aller';
  let tentatives = 0;
  let premiere: unknown = null;
  for (const variable of variables) {
    Object.defineProperty(variable, 'name', {
      configurable: true,
      get() { return getter.call(this); },
      set(nom: string) {
        if (phase === 'aller') {
          tentatives += 1;
          if (tentatives === 2) { phase = 'retour'; throw new Error('renommage refusé'); }
          setter.call(this, nom);
          premiere = this;
          return;
        }
        if (this === premiere) throw new Error('retour refusé');
        setter.call(this, nom);
      },
    });
  }

  const issue = await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) });
  assert.equal(issue.issue, 'interrompue');
  const restee = premiere as { id: string; name: string };
  assert.ok(restee !== null, 'une variable a été renommée');
  // Les faits du scénario : la variable garde le nom de la destination, et le suivi dit toujours « reprise ».
  assert.notEqual(restee.name, origines.get(restee.id));
  assert.equal(lireLeSuiviRange(figma.root).palettes[palette.id].liaison, 'reprise');
  // L'issue nomme la variable restée renommée.
  const restes = (issue as { restes?: readonly { id: string }[] }).restes ?? [];
  assert.ok(restes.some((reste) => reste.id === restee.id), `issue sans reste : ${JSON.stringify(issue)} ; ${restee.name} garde le nom de la destination`);
});

test('[VAR-13] une conversion dont le suivi ne se range pas rend leur nom aux variables', async () => {
  const { figma } = fichierAvecSlate(true);
  const lu = await lireLesVariablesDuFichier(api(figma));
  const [source] = palettesDuFichier(lu.variables, lu.collections, variablesSuivies(lu.suivi, new Set()));
  const palette = reprendreDuFichier(VIDE, 'p-000000a1', source, 'recalculees')!;
  const recette = ajouter(VIDE, palette);
  const reprise = await reprendreLaPalette(api(figma), { recette, empreinteLue: null, palette: palette.id, source: { collection: source.collection, chemin: source.chemin } });
  assert.equal(reprise.issue, 'reprise');
  const noms = () => [...figma.locales.values()].map((variable) => [variable.id, variable.name]);
  const avant = noms();
  figma.journal.length = 0;
  figma.rangementsRefuses.add('ucm_palettes/variables');
  const issue = await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) });
  assert.deepEqual(issue, { issue: 'interrompue', message: 'rangement refusé : ucm_palettes/variables' });
  assert.ok(figma.journal.some((ligne) => ligne.startsWith('renommer variable')));
  assert.deepEqual(noms(), avant);
  assert.equal(lireLeSuiviRange(figma.root).palettes[palette.id].liaison, 'reprise');
  assert.equal(figma.journal.filter((ligne) => ligne === 'commitUndo').length, 0);
});

test('[VAR-13] une variable FLOAT tierce qui porte un nom de la destination refuse la conversion, et l’annonce le dit', async () => {
  const { figma, collection } = fichierAvecSlate(true);
  const { recette: reprise, palette: reprisee } = await reprendreEtEcrire(figma);
  const palette = { ...reprisee, nom: 'Ardoise' };
  const recette = remplacerPalette(reprise, palette);
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
  const plan = planDesVariables(recette, palette, lireLeSuiviRange(figma.root).destination);
  // Une variable du plan autre que la première, pour qu'un renommage précède le conflit.
  const cible = plan[1];
  const tierce = figma.variables.createVariable(cible.nom, collection, 'COLOR');
  Object.defineProperty(tierce, 'resolvedType', { value: 'FLOAT' });
  assert.equal(tierce.resolvedType, 'FLOAT');

  // L'annonce que l'écran montre.
  const lu = await lireLesVariablesDuFichier(api(figma));
  const annonce = annonceDeLaConversion(recette, palette, lu.suivi.palettes[palette.id], lu);
  const avant = figma.root.getSharedPluginData('ucm_palettes', 'variables');
  figma.journal.length = 0;
  const issue = await convertirLaReprise(api(figma), { palette: palette.id, empreinteLue: empreinte(recette) });
  const renommages = figma.journal.filter((ligne) => /^renommer/.test(ligne));

  assert.deepEqual({ annonce: annonce.occupe, issue }, { annonce: cible.nom, issue: { issue: 'nom-pris', nom: cible.nom } }, `journal : ${renommages.join(' | ')}`);
  assert.equal(figma.root.getSharedPluginData('ucm_palettes', 'variables'), avant);
  assert.deepEqual(renommages, []);
});

for (const remplacer of [false, true]) {
  test(`[VAR-13] l’écriture d’une palette refuse aussi ce nom avant de créer, remplacement confirmé ${remplacer}`, async () => {
    const { figma, collection } = fichierAvecSlate(true);
    const palette = { ...nouvellePalette(VIDE, 'p-000000a2', '#1E6FD9', 1)!, nom: 'Bleu' };
    const recette = ajouter(VIDE, palette);
    figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
    const nom = planDesVariables(recette, palette, lireLeSuiviRange(figma.root).destination)[1].nom;
    Object.defineProperty(figma.variables.createVariable(nom, collection, 'COLOR'), 'resolvedType', { value: 'FLOAT' });
    figma.journal.length = 0;
    const ecrite = await ecrireLesVariables(api(figma), { palettes: [palette.id], empreinteLue: empreinte(recette), remettre: [], ...(remplacer ? { remplacer: [palette.id] } : {}) });
    assert.deepEqual(ecrite.issue === 'ecrites' && ecrite.palettes, [{ palette: palette.id, issue: 'nom-pris', nom }]);
    assert.deepEqual(figma.journal.filter((ligne) => ligne !== 'lire variables'), []);
  });
}
