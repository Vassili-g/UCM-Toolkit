/** L'écriture des palettes dans les variables du fichier, contre un double de Figma ([VAR-07] à [VAR-11], [VAR-16]). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fnv1a, jsonCanonique, octetsUtf8, recetteParDefaut, type Palette, type Recette } from 'ucm-couleur';

import { ajouter, changerReference, nouvellePalette, remplacerPalette, supprimer } from '../src/edition';
import { ecrireLesVariables, rangerLaDestination, retirerLesVariables, type FigmaDesVariablesEcrites, type IssueDeLaPalette } from '../src/ecriture/variables';
import { lireLesVariablesDuFichier, lireLeSuiviRange } from '../src/lectureDesVariables';
import type { Destination } from '../src/variables/destination';
import { etatDesTokens } from '../src/variables/etat';
import { simulationDeLaDestination,tokensDeLaPalette, variablesDesPalettesSupprimees } from '../src/variables/gestion';
import { planDesVariables } from '../src/variables/plan';
import { texteDuSuivi } from '../src/variables/suivi';
import { creerFileDuDocument } from '../src/fileDuDocument';
import { FauxFigma, type FausseCollection } from './figmaDeTest';

const VIDE = recetteParDefaut();
const BLEU: Palette = { ...nouvellePalette(VIDE, 'p-0000000a', '#1E6FD9', 2)!, nom: 'Bleu' };
const GRIS: Palette = { ...nouvellePalette(VIDE, 'p-0000000b', '#6B7280', 1)!, nom: 'Gris' };
const RECETTE: Recette = [BLEU, GRIS].reduce(ajouter, VIDE);

const api = (figma: FauxFigma) => figma as unknown as FigmaDesVariablesEcrites;
const empreinte = (recette: Recette): string => fnv1a(octetsUtf8(jsonCanonique(recette)));

/** Un fichier qui porte la recette rangée, journal vidé. */
function fichier(recette: Recette = RECETTE): FauxFigma {
  const figma = new FauxFigma();
  ranger(figma, recette);
  figma.journal.length = 0;
  return figma;
}

function ranger(figma: FauxFigma, recette: Recette): void {
  figma.root.setSharedPluginData('ucm_palettes', 'recette', jsonCanonique(recette));
}

function poserLaDestination(figma: FauxFigma, destination: Destination): void {
  figma.root.setSharedPluginData('ucm_palettes', 'variables', texteDuSuivi({ ...lireLeSuiviRange(figma.root), destination, confirmee: true }));
}

async function ecrire(figma: FauxFigma, palettes: readonly Palette[], recette: Recette = RECETTE, remettre: readonly Palette[] = []): Promise<readonly IssueDeLaPalette[]> {
  const resultat = await ecrireLesVariables(api(figma), { palettes: palettes.map(({ id }) => id), empreinteLue: empreinte(recette), remettre: remettre.map(({ id }) => id) });
  assert.equal(resultat.issue, 'ecrites');
  return resultat.issue === 'ecrites' ? resultat.palettes : [];
}

const commits = (figma: FauxFigma): number => figma.journal.filter((ligne) => ligne === 'commitUndo').length;

test('[VAR-16] la destination attend une écriture retardée et conserve son suivi', async () => {
  const figma = fichier();
  const file = creerFileDuDocument();
  let liberer!: () => void;
  const attente = new Promise<void>((resolve) => { liberer = resolve; });
  const lire = figma.variables.getLocalVariablesAsync;
  figma.variables.getLocalVariablesAsync = async (type) => { await attente; return lire(type); };
  const ecriture = file(() => ecrire(figma, [GRIS]));
  const destination = file(() => rangerLaDestination(api(figma), { collection: { nom: 'Autre' }, groupe: 'nouveau', themes: 'modes' }));
  await Promise.resolve();
  assert.equal(lireLeSuiviRange(figma.root).destination.groupe, 'color');
  liberer();
  await ecriture;
  assert.equal((await destination).issue, 'rangee');
  const suivi = lireLeSuiviRange(figma.root);
  assert.equal(suivi.destination.groupe, 'nouveau');
  assert.equal(Object.keys(suivi.palettes[GRIS.id].variables).length, 22);
});

test('[VAR-07] un refus de lecture ou de création rend une issue et la file poursuit les gestes suivants', async () => {
  const figma = fichier();
  const file = creerFileDuDocument();
  const lire = figma.variables.getLocalVariablesAsync;
  figma.variables.getLocalVariablesAsync = async () => { throw new Error('lecture refusée'); };
  assert.deepEqual(await file(() => ecrireLesVariables(api(figma), { palettes: [GRIS.id], empreinteLue: empreinte(RECETTE), remettre: [] })), { issue: 'interrompue', message: 'lecture refusée' });
  figma.variables.getLocalVariablesAsync = lire;
  figma.variables.createVariableCollection = () => { throw new Error('création refusée'); };
  assert.deepEqual(await file(() => ecrire(figma, [GRIS])), [{ palette: GRIS.id, issue: 'interrompue', message: 'création refusée' }]);
  assert.equal((await file(() => rangerLaDestination(api(figma), { collection: { nom: 'Autre' }, groupe: '', themes: 'chemin' }))).issue, 'rangee');
});

test('[VAR-11] un retrait partiel conserve les variables restantes et se reprend sans retoucher les autres palettes', async () => {
  const figma = fichier();
  await ecrire(figma, [GRIS, BLEU]);
  ranger(figma, supprimer(RECETTE, GRIS.id));
  const variable = figma.variable('color/Gris/light/100');
  const retirer = variable.remove.bind(variable);
  variable.remove = () => { throw new Error('retrait refusé'); };
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: GRIS.id }), { issue: 'interrompue', retirees: 1, message: 'retrait refusé' });
  assert.equal(Object.keys(lireLeSuiviRange(figma.root).palettes[GRIS.id].variables).length, 21);
  variable.remove = retirer;
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: GRIS.id }), { issue: 'retirees', retirees: 21 });
  assert.equal(figma.locales.size, 44);
});

test('[VAR-02] une migration conserve son ancienne sortie et son retrait laisse la palette actuelle intacte', async () => {
  const figma = fichier();
  await ecrire(figma, [GRIS]);
  const collection = [...figma.collections.values()][0];
  await rangerLaDestination(api(figma), { collection: { id: collection.id }, groupe: 'nouveau', themes: 'modes' });
  await ecrire(figma, [GRIS]);
  const lu = await lireLesVariablesDuFichier(api(figma));
  const [ancienne] = variablesDesPalettesSupprimees(RECETTE, lu);
  assert.equal(ancienne.ancienne, true);
  assert.equal(ancienne.variables, 22);
  assert.equal(ancienne.chemin, 'color/Gris');
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: ancienne.palette }), { issue: 'retirees', retirees: 22 });
  assert.equal(figma.locales.size, 11);
  assert.equal((await etat(figma, GRIS)).etat, 'a-jour');
  assert.deepEqual(variablesDesPalettesSupprimees(RECETTE, await lireLesVariablesDuFichier(api(figma))), []);
});
const hexa = (figma: FauxFigma, nom: string, mode?: string): string => {
  const variable = figma.variable(nom);
  const valeur = variable.valuesByMode[mode ?? variable.collection.defaultModeId] as { r: number; g: number; b: number };
  return `#${[valeur.r, valeur.g, valeur.b].map((composante) => Math.round(composante * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

/** L'état des tokens d'une palette, relu dans le fichier comme l'interface le calcule. */
async function etat(figma: FauxFigma, palette: Palette, recette: Recette = RECETTE) {
  const { variables, suivi } = await lireLesVariablesDuFichier(api(figma));
  return etatDesTokens(planDesVariables(recette, palette, suivi.destination), suivi.palettes[palette.id], new Map(variables.map((variable) => [variable.id, variable])), suivi.destination);
}

test('[VAR-07] une première écriture crée la collection « primitives » et 44 variables sans portée, à leurs couleurs, sous un seul commitUndo', async () => {
  const figma = fichier();
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 44, ecrites: 44 }]);
  const [collection] = [...figma.collections.values()];
  assert.equal(collection.name, 'primitives');
  assert.equal(collection.modes.length, 1);
  const variables = figma.variablesDe(collection);
  const plan = planDesVariables(RECETTE, BLEU, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  assert.deepEqual(variables.map((variable) => variable.name), plan.map((entree) => entree.nom));
  assert.deepEqual(variables.map((variable) => hexa(figma, variable.name)), plan.map((entree) => entree.hexa));
  assert.ok(variables.every((variable) => variable.scopes.length === 0), 'une primitive ne paraît dans aucun sélecteur de calque');
  assert.equal(variables[0].getSharedPluginData('ucm_palettes', 'palette'), BLEU.id);
  assert.equal(variables[0].getSharedPluginData('ucm_palettes', 'cle'), 'soft/light/50');
  assert.equal(commits(figma), 1);

  // Le suivi désigne chaque variable par son identifiant, et la collection créée devient la destination.
  const suivi = lireLeSuiviRange(figma.root);
  assert.deepEqual(suivi.destination, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  assert.equal(suivi.confirmee, false);
  assert.deepEqual(suivi.palettes[BLEU.id].modes, { unique: collection.defaultModeId });
  assert.deepEqual(suivi.palettes[BLEU.id].variables['soft/light/50'], { id: variables[0].id, ecrite: plan[0].hexa });
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

test('[VAR-07] [VAR-09] une seconde palette rejoint la collection créée, et un seul commitUndo clôt l’écriture de deux palettes', async () => {
  const figma = fichier();
  const issues = await ecrire(figma, [GRIS, BLEU]);
  // L'écriture suit l'ordre de la recette, pas celui de la demande.
  assert.deepEqual(issues.map((issue) => [issue.palette, issue.issue]), [[BLEU.id, 'ecrite'], [GRIS.id, 'ecrite']]);
  assert.equal(figma.collections.size, 1);
  assert.equal(figma.locales.size, 44 + 22);
  assert.equal(commits(figma), 1);
  assert.equal(figma.variable('color/Gris/light/50').collection, [...figma.collections.values()][0]);
});

test('[VAR-07] une réécriture ne crée aucun doublon : à jour, elle n’écrit rien ; après un changement, elle n’écrit que les couleurs changées', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU]);
  figma.journal.length = 0;
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 0, ecrites: 0 }]);
  assert.equal(commits(figma), 0, 'rien à annuler quand rien ne change');

  const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#2563EB')!);
  ranger(figma, changee);
  const attendues = (await etat(figma, changee.palettes[0], changee)).aEcrire.length;
  assert.ok(attendues > 0 && attendues <= 44);
  assert.deepEqual(await ecrire(figma, [BLEU], changee), [{ palette: BLEU.id, issue: 'ecrite', creees: 0, ecrites: attendues }]);
  assert.equal(figma.locales.size, 44);
  assert.equal(commits(figma), 1);
  assert.equal((await etat(figma, changee.palettes[0], changee)).etat, 'a-jour');
});

test('[VAR-07] une variable suivie qui a disparu se recrée, sous son nom', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU]);
  const disparue = figma.variable('color/Bleu/vivid/dark/950');
  const idDisparu = disparue.id;
  disparue.remove();
  assert.equal((await etat(figma, BLEU)).etat, 'introuvables');
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 1, ecrites: 1 }]);
  assert.notEqual(figma.variable('color/Bleu/vivid/dark/950').id, idDisparu);
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

test('[VAR-08] un nom déjà pris par une variable que le plugin ne suit pas arrête la palette avant toute création', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Primitives');
  figma.variables.createVariable('color/Bleu/vivid/light/600', collection, 'COLOR');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  figma.journal.length = 0;
  assert.deepEqual(await ecrire(figma, [BLEU, GRIS]), [
    { palette: BLEU.id, issue: 'nom-pris', nom: 'color/Bleu/vivid/light/600' },
    { palette: GRIS.id, issue: 'ecrite', creees: 22, ecrites: 22 },
  ]);
  assert.equal(figma.locales.size, 1 + 22);
  assert.equal(lireLeSuiviRange(figma.root).palettes[BLEU.id], undefined);
});

test('[VAR-08] un nom déjà pris sous une autre casse arrête aussi la palette', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Primitives');
  figma.variables.createVariable('color/bleu/vivid/light/600', collection, 'COLOR');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  figma.journal.length = 0;
  assert.deepEqual(await ecrire(figma, [BLEU, GRIS]), [
    { palette: BLEU.id, issue: 'nom-pris', nom: 'color/Bleu/vivid/light/600' },
    { palette: GRIS.id, issue: 'ecrite', creees: 22, ecrites: 22 },
  ]);
  assert.equal(figma.locales.size, 1 + 22);
  assert.equal(lireLeSuiviRange(figma.root).palettes[BLEU.id], undefined);
});

test('[VAR-08] une palette jamais écrite dont la collection porte déjà les variables est à mettre à jour, et les remplace sur décision', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Primitives');
  const existante = figma.variables.createVariable('color/bleu/vivid/light/600', collection, 'COLOR');
  existante.scopes = ['ALL_FILLS'];
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  const avant = tokensDeLaPalette(RECETTE, BLEU, await lireLesVariablesDuFichier(api(figma)));
  assert.equal(avant.etat, 'a-mettre-a-jour');
  assert.deepEqual(avant.existantes, ['color/Bleu/vivid/light/600']);
  assert.equal(avant.aCreer.length, 43);
  figma.journal.length = 0;
  const resultat = await ecrireLesVariables(api(figma), { palettes: [BLEU.id], empreinteLue: empreinte(RECETTE), remettre: [], remplacer: [BLEU.id] });
  assert.deepEqual(resultat, { issue: 'ecrites', palettes: [{ palette: BLEU.id, issue: 'ecrite', creees: 43, ecrites: 44 }] });
  // La variable remplacée garde son identifiant et sa portée, prend le nom du plan, et entre dans le suivi.
  assert.equal(figma.variable('color/Bleu/vivid/light/600').id, existante.id);
  assert.deepEqual(existante.scopes, ['ALL_FILLS']);
  assert.equal(figma.locales.size, 44);
  assert.equal(commits(figma), 1);
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

test('[VAR-08] une variable qu’une autre palette suit n’est jamais remplacée', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Primitives');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  await ecrire(figma, [GRIS]);
  // Gris renommée sous le nom de Bleu : la variable de Gris porte un nom du plan de Bleu.
  figma.variable('color/Gris/light/600').name = 'color/Bleu/vivid/light/600';
  const lu = tokensDeLaPalette(RECETTE, BLEU, await lireLesVariablesDuFichier(api(figma)));
  assert.deepEqual(lu.existantes, []);
  const resultat = await ecrireLesVariables(api(figma), { palettes: [BLEU.id], empreinteLue: empreinte(RECETTE), remettre: [], remplacer: [BLEU.id] });
  assert.deepEqual(resultat, { issue: 'ecrites', palettes: [{ palette: BLEU.id, issue: 'nom-pris', nom: 'color/Bleu/vivid/light/600', occupant: { palette: GRIS.id, dansLeLot: false } }] });
});

test('[VAR-08] les variables d’une palette supprimée de la recette se remplacent, et quittent son suivi', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU]);
  // Bleu supprimée, puis recréée sous un autre identifiant : ses anciennes variables portent les noms de la nouvelle.
  const NOUVEAU: Palette = { ...BLEU, id: 'p-0000000c' };
  const recette = [NOUVEAU, GRIS].reduce(ajouter, VIDE);
  ranger(figma, recette);
  const lu = await lireLesVariablesDuFichier(api(figma));
  const avant = tokensDeLaPalette(recette, NOUVEAU, lu);
  assert.deepEqual([avant.etat, avant.existantes.length, avant.aCreer.length], ['a-mettre-a-jour', 44, 0]);
  // La palette recréée porte la décision : la palette supprimée ne se montre plus.
  assert.deepEqual(variablesDesPalettesSupprimees(recette, lu), []);
  const ancienne = figma.variable('color/Bleu/vivid/light/600').id;
  const resultat = await ecrireLesVariables(api(figma), { palettes: [NOUVEAU.id], empreinteLue: empreinte(recette), remettre: [], remplacer: [NOUVEAU.id] });
  assert.deepEqual(resultat, { issue: 'ecrites', palettes: [{ palette: NOUVEAU.id, issue: 'ecrite', creees: 0, ecrites: 0 }] });
  assert.equal(figma.variable('color/Bleu/vivid/light/600').id, ancienne);
  const suivi = lireLeSuiviRange(figma.root);
  assert.equal(suivi.palettes[BLEU.id], undefined);
  assert.equal(Object.keys(suivi.palettes[NOUVEAU.id].variables).length, 44);
  assert.deepEqual(variablesDesPalettesSupprimees(recette, await lireLesVariablesDuFichier(api(figma))), []);
});

test('[VAR-09] une collection locale du même nom que la destination n’est pas reprise : seul son identifiant la désigne', async () => {
  const figma = fichier();
  const homonyme = figma.variables.createVariableCollection('primitives');
  await ecrire(figma, [GRIS]);
  assert.equal(figma.collections.size, 2);
  assert.equal(homonyme.variableIds.length, 0);
});

test('[VAR-09] une collection désignée par un identifiant que le fichier ne porte plus arrête la palette', async () => {
  const figma = fichier();
  poserLaDestination(figma, { collection: { id: 'VariableCollectionId:9:9' }, groupe: 'color', themes: 'chemin' });
  figma.journal.length = 0;
  assert.deepEqual(await ecrire(figma, [GRIS]), [{ palette: GRIS.id, issue: 'collection-introuvable' }]);
  assert.equal(figma.locales.size, 0);
  assert.equal(commits(figma), 0);
});

test('[VAR-06] des couleurs changées dans Figma refusent l’écriture sans le choix du designer, et se remettent avec lui', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU, GRIS]);
  const retouchee = figma.variable('color/Bleu/soft/light/50');
  retouchee.setValueForMode(retouchee.collection.defaultModeId, { r: 1, g: 0, b: 0, a: 1 });
  figma.journal.length = 0;
  assert.equal((await etat(figma, BLEU)).etat, 'modifies');
  assert.deepEqual(await ecrire(figma, [BLEU, GRIS]), [
    { palette: BLEU.id, issue: 'modifiee', couleurs: 1 },
    { palette: GRIS.id, issue: 'ecrite', creees: 0, ecrites: 0 },
  ]);
  assert.equal(hexa(figma, 'color/Bleu/soft/light/50'), '#FF0000');
  assert.equal(commits(figma), 0);

  assert.deepEqual(await ecrire(figma, [BLEU], RECETTE, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 0, ecrites: 1 }]);
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
  assert.equal(commits(figma), 1);
});

test('[VAR-07] une erreur au milieu d’une palette retire les variables que l’écriture venait de créer pour elle ; les autres palettes continuent', async () => {
  const figma = fichier();
  figma.echouerALaValeur = 5;
  assert.deepEqual(await ecrire(figma, [BLEU, GRIS]), [
    { palette: BLEU.id, issue: 'interrompue', message: 'écriture de valeur refusée' },
    { palette: GRIS.id, issue: 'ecrite', creees: 22, ecrites: 22 },
  ]);
  assert.equal(figma.locales.size, 22);
  assert.ok([...figma.locales.values()].every((variable) => variable.name.startsWith('color/Gris/')));
  assert.equal(lireLeSuiviRange(figma.root).palettes[BLEU.id], undefined);
  assert.equal(commits(figma), 1);
  // La palette interrompue s'écrit entière au geste suivant.
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 44, ecrites: 44 }]);
});

test('[VAR-06] une variable disparue ne permet pas de remplacer une autre couleur retouchée sans confirmation', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU]);
  figma.variable('color/Bleu/soft/light/100').remove();
  const retouchee = figma.variable('color/Bleu/soft/light/50');
  retouchee.setValueForMode(retouchee.collection.defaultModeId, { r: 1, g: 0, b: 0, a: 1 });
  figma.journal.length = 0;
  assert.equal((await etat(figma, BLEU)).etat, 'introuvables');
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'modifiee', couleurs: 1 }]);
  assert.equal(hexa(figma, retouchee.name), '#FF0000');
  assert.equal(figma.locales.size, 43);
  assert.equal(commits(figma), 0);
  assert.equal((await ecrire(figma, [BLEU], RECETTE, [BLEU]))[0].issue, 'ecrite');
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

test('[VAR-07] une recette changée pendant la lecture des variables arrête l’écriture', async () => {
  const figma = fichier();
  const lire = figma.variables.getLocalVariablesAsync;
  const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#2563EB')!);
  figma.variables.getLocalVariablesAsync = async (type) => {
    const variables = await lire(type);
    ranger(figma, changee);
    return variables;
  };
  const resultat = await ecrireLesVariables(api(figma), { palettes: [BLEU.id], empreinteLue: empreinte(RECETTE), remettre: [] });
  assert.deepEqual(resultat, { issue: 'recette-changee' });
  assert.equal(figma.locales.size, 0);
});

test('[VAR-07] une erreur pendant une mise à jour garde au suivi les valeurs déjà écrites : elles ne se lisent pas comme changées dans Figma', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU]);
  const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#2563EB')!);
  ranger(figma, changee);
  figma.echouerALaValeur = 3;
  const [issue] = await ecrire(figma, [BLEU], changee);
  assert.equal(issue.issue, 'interrompue');
  const apres = await etat(figma, changee.palettes[0], changee);
  assert.equal(apres.etat, 'a-mettre-a-jour');
  assert.deepEqual(apres.modifiees, []);
});

test('[VAR-07] une couleur refusée au second mode rend l’ancienne au premier : rien ne se lit comme changé dans Figma', async () => {
  for (const restaurationRefusee of [false, true]) {
    const figma = fichier();
    const collection = figma.variables.createVariableCollection('primitives');
    collection.addMode('Mode 2');
    poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
    await ecrire(figma, [BLEU]);
    const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#22A66F')!);
    ranger(figma, changee);
    figma.echouerALaValeur = 1;
    if (restaurationRefusee) {
      // Figma refuse aussi l'écriture qui suit la première refusée, donc le retour à l'ancienne couleur.
      let refus: number | null = 1;
      let refusees = 2;
      Object.defineProperty(figma, 'echouerALaValeur', { configurable: true, get: () => refus, set: (valeur: number | null) => { refus = valeur ?? ((refusees -= 1) > 0 ? 0 : null); } });
    }
    const [issue] = await ecrire(figma, [BLEU], changee);
    assert.equal(issue.issue, 'interrompue');
    const restes = issue.issue === 'interrompue' ? issue.restes ?? [] : [];
    if (restaurationRefusee) assert.deepEqual(restes.map((reste) => [reste.reste, 'nom' in reste && reste.nom]), [['variable-changee', 'color/Bleu/soft/light/50']]);
    else {
      assert.deepEqual(restes, []);
      assert.deepEqual((await etat(figma, changee.palettes[0], changee)).modifiees, []);
    }
  }
});

test('[VAR-10] thèmes en modes : le mode d’une collection neuve se renomme Light, Dark s’ajoute, et 22 variables portent deux valeurs', async () => {
  const figma = fichier();
  poserLaDestination(figma, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'modes' });
  assert.deepEqual(await ecrire(figma, [BLEU]), [{ palette: BLEU.id, issue: 'ecrite', creees: 22, ecrites: 44 }]);
  const [collection] = [...figma.collections.values()];
  assert.deepEqual(collection.modes.map((mode) => mode.name), ['Light', 'Dark']);
  const [light, dark] = collection.modes.map((mode) => mode.modeId);
  const plan = planDesVariables(RECETTE, BLEU, { collection: { id: collection.id }, groupe: 'color', themes: 'modes' });
  for (const entree of plan) assert.equal(hexa(figma, entree.nom, entree.mode === 'light' ? light : dark), entree.hexa, entree.cle);
  assert.deepEqual(lireLeSuiviRange(figma.root).palettes[BLEU.id].modes, { light, dark });
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

test('[VAR-10] Deep supprimée puis recréée compte ses variables une fois et rétablit Light et Dark', async () => {
  const deep: Palette = { ...nouvellePalette(VIDE, 'p-0000000c', '#161046', 1)!, nom: 'Deep' };
  const recette = ajouter(VIDE, deep);
  for (const themes of ['modes', 'chemin'] as const) {
    const figma = fichier(recette);
    poserLaDestination(figma, { collection: { nom: 'primitives' }, groupe: 'color', themes });
    await ecrire(figma, [deep], recette);
    for (const variable of [...figma.locales.values()]) variable.remove();
    const lu = await lireLesVariablesDuFichier(api(figma));
    const tokens = tokensDeLaPalette(recette, deep, lu);
    const nombre = themes === 'modes' ? 11 : 22;
    assert.equal(tokens.etat, 'introuvables');
    assert.equal(tokens.introuvables.length, nombre);
    assert.equal(tokens.aCreer.length, nombre);
    assert.deepEqual(await ecrire(figma, [deep], recette), [{ palette: deep.id, issue: 'ecrite', creees: nombre, ecrites: 22 }]);
    const suivi = lireLeSuiviRange(figma.root);
    const plan = planDesVariables(recette, deep, suivi.destination);
    for (const entree of plan) {
      assert.equal(hexa(figma, entree.nom, suivi.palettes[deep.id].modes[entree.mode]), entree.hexa, entree.cle);
    }
    assert.equal((await etat(figma, deep, recette)).etat, 'a-jour');
  }
});

test('[VAR-06] changer la forme des thèmes compare les couleurs dans les modes de la dernière écriture', async () => {
  for (const themes of ['chemin', 'modes'] as const) {
    const figma = fichier();
    poserLaDestination(figma, { collection: { nom: 'primitives' }, groupe: 'color', themes });
    await ecrire(figma, [GRIS]);
    const suivi = lireLeSuiviRange(figma.root).palettes[GRIS.id];
    await rangerLaDestination(api(figma), { collection: { id: suivi.collection }, groupe: 'color', themes: themes === 'chemin' ? 'modes' : 'chemin' });
    assert.equal((await etat(figma, GRIS)).etat, 'a-mettre-a-jour');
    assert.deepEqual((await etat(figma, GRIS)).modifiees, []);
    const nom = `color/Gris/${themes === 'chemin' ? 'dark/' : ''}50`;
    const mode = suivi.modes.unique ?? suivi.modes.dark!;
    figma.variable(nom).setValueForMode(mode, { r: 1, g: 0, b: 0, a: 1 });
    assert.deepEqual(await ecrire(figma, [GRIS]), [{ palette: GRIS.id, issue: 'modifiee', couleurs: 1 }]);
    assert.equal(hexa(figma, nom, mode), '#FF0000');
    assert.equal((await ecrire(figma, [GRIS], RECETTE, [GRIS]))[0].issue, 'ecrite');
    assert.equal((await etat(figma, GRIS)).etat, 'a-jour');
  }
});

test('[VAR-10] thèmes en modes dans une collection existante : les modes nommés Light et Dark se retrouvent sans casse, et un mode qui manque s’ajoute', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Tokens');
  figma.variables.createVariable('spacing/4', collection, 'COLOR');
  collection.renameMode(collection.defaultModeId, ' light ');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: '', themes: 'modes' });
  await ecrire(figma, [GRIS]);
  assert.deepEqual(collection.modes.map((mode) => mode.name), [' light ', 'Dark']);
  assert.equal(figma.variablesDe(collection).length, 1 + 11);
});

test('[VAR-10] un mode que Figma refuse arrête la palette avec le message de Figma, sans variable créée', async () => {
  const figma = fichier();
  figma.limiteDeModes = 1;
  poserLaDestination(figma, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'modes' });
  const [issue] = await ecrire(figma, [GRIS]);
  assert.deepEqual(issue, { palette: GRIS.id, issue: 'modes-refuses', message: 'in addMode: Limited to 1 modes only' });
  assert.equal(figma.locales.size, 0);
  assert.equal(lireLeSuiviRange(figma.root).palettes[GRIS.id], undefined);
});

test('[VAR-10] un mode refusé rend le fichier tel qu’il était : ni collection laissée, ni mode renommé, ni destination changée', async () => {
  const neuf = fichier();
  neuf.limiteDeModes = 1;
  poserLaDestination(neuf, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'modes' });
  const destination = lireLeSuiviRange(neuf.root).destination;
  assert.deepEqual((await ecrire(neuf, [GRIS, BLEU])).map(({ issue }) => issue), ['modes-refuses', 'modes-refuses']);
  assert.equal(neuf.collections.size, 0);
  assert.deepEqual(lireLeSuiviRange(neuf.root).destination, destination);

  const existante = fichier();
  const collection = existante.variables.createVariableCollection('Brand');
  existante.limiteDeModes = 1;
  poserLaDestination(existante, { collection: { id: collection.id }, groupe: 'color', themes: 'modes' });
  assert.equal((await ecrire(existante, [GRIS]))[0].issue, 'modes-refuses');
  assert.deepEqual(collection.modes.map((mode) => mode.name), ['Mode 1']);

  const retenue = fichier();
  retenue.limiteDeModes = 1;
  retenue.retraitsRefuses = true;
  poserLaDestination(retenue, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'modes' });
  const [issue] = await ecrire(retenue, [GRIS]);
  assert.deepEqual(issue.issue === 'modes-refuses' && issue.restes?.map(({ reste }) => reste), ['collection-creee']);
});

test('[VAR-10] thèmes dans le chemin, collection à deux modes : la même valeur s’écrit dans tous les modes', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Brand');
  const second = collection.addMode('Marque 2');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
  await ecrire(figma, [GRIS]);
  for (const variable of figma.variablesDe(collection)) assert.deepEqual(variable.valuesByMode[second], variable.valuesByMode[collection.defaultModeId], variable.name);
  assert.equal((await etat(figma, GRIS)).etat, 'a-jour');
});

test('[VAR-06] une couleur ou un alias ajouté dans un mode secondaire se signale et ne se remplace que sur confirmation', async () => {
  for (const alias of [false, true]) {
    const figma = fichier();
    const collection = figma.variables.createVariableCollection('Brand');
    const second = collection.addMode('Marque 2');
    poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'chemin' });
    await ecrire(figma, [GRIS]);
    const variable = figma.variable('color/Gris/light/50');
    const retouche = alias ? { type: 'VARIABLE_ALIAS' as const, id: figma.variable('color/Gris/light/100').id } : { r: 1, g: 0, b: 0, a: 1 };
    variable.setValueForMode(second, retouche);
    assert.equal((await etat(figma, GRIS)).etat, 'modifies');
    const compte = tokensDeLaPalette(RECETTE, GRIS, await lireLesVariablesDuFichier(api(figma)));
    assert.equal(compte.aRemplacer, 1);
    assert.deepEqual(await ecrire(figma, [GRIS]), [{ palette: GRIS.id, issue: 'modifiee', couleurs: 1 }]);
    assert.deepEqual(variable.valuesByMode[second], retouche);
    assert.deepEqual(await ecrire(figma, [GRIS], RECETTE, [GRIS]), [{ palette: GRIS.id, issue: 'ecrite', creees: 0, ecrites: 1 }]);
    assert.deepEqual(variable.valuesByMode[second], variable.valuesByMode[collection.defaultModeId]);
    assert.equal((await etat(figma, GRIS)).etat, 'a-jour');
  }
});

test('[VAR-02] une destination changée ne déplace aucune variable : la palette s’écrit dans la nouvelle, et les anciennes variables restent', async () => {
  const figma = fichier();
  await ecrire(figma, [GRIS]);
  const anciennes = [...figma.locales.keys()];
  const [premiere] = [...figma.collections.values()];
  assert.deepEqual(await rangerLaDestination(api(figma), { collection: { id: premiere.id }, groupe: 'palettes', themes: 'chemin' }), {
    issue: 'rangee',
    destination: { collection: { id: premiere.id }, groupe: 'palettes', themes: 'chemin' },
  });
  assert.equal((await etat(figma, GRIS)).etat, 'a-mettre-a-jour');
  assert.deepEqual(await ecrire(figma, [GRIS]), [{ palette: GRIS.id, issue: 'ecrite', creees: 22, ecrites: 22 }]);
  assert.equal(figma.locales.size, 44);
  assert.ok(anciennes.every((id) => figma.locales.has(id)), 'les anciennes variables restent dans le fichier');
  assert.equal(figma.variable('palettes/Gris/light/50').collection, premiere);
  assert.ok(!anciennes.includes(lireLeSuiviRange(figma.root).palettes[GRIS.id].variables['unique/light/50'].id));
  assert.equal((await etat(figma, GRIS)).etat, 'a-jour');
});

test('[VAR-05] un groupe renommé dans Figma et dans la destination ne crée pas de seconde palette', async () => {
  const figma = fichier();
  await ecrire(figma, [GRIS]);
  const [collection] = [...figma.collections.values()];
  for (const variable of figma.variablesDe(collection)) variable.name = variable.name.replace(/^color(?=\/)/, 'Colors');
  await rangerLaDestination(api(figma), { collection: { id: collection.id }, groupe: 'Colors', themes: 'chemin' });

  const etatLu = await etat(figma, GRIS);
  assert.deepEqual([etatLu.etat, etatLu.destinationChangee], ['a-jour', false]);
  assert.deepEqual(await ecrire(figma, [GRIS]), [{ palette: GRIS.id, issue: 'ecrite', creees: 0, ecrites: 0 }]);
  assert.equal(figma.locales.size, 22);
  assert.equal(lireLeSuiviRange(figma.root).palettes[GRIS.id].groupe, 'Colors');
});

test('[VAR-07] une recette rangée depuis la lecture, une recette absente ou un suivi futur n’écrivent rien', async () => {
  const figma = fichier();
  assert.deepEqual(await ecrireLesVariables(api(figma), { palettes: [BLEU.id], empreinteLue: 'aaaaaaaa', remettre: [] }), { issue: 'recette-changee' });
  const vide = new FauxFigma();
  assert.deepEqual(await ecrireLesVariables(api(vide), { palettes: [BLEU.id], empreinteLue: null, remettre: [] }), { issue: 'sans-recette' });
  const futur = JSON.stringify({ version: 2, palettes: {} });
  figma.root.setSharedPluginData('ucm_palettes', 'variables', futur);
  assert.deepEqual(await ecrireLesVariables(api(figma), { palettes: [BLEU.id], empreinteLue: empreinte(RECETTE), remettre: [] }), { issue: 'suivi-futur' });
  assert.deepEqual(await rangerLaDestination(api(figma), { collection: { nom: 'x' }, groupe: '', themes: 'chemin' }), { issue: 'suivi-futur' });
  assert.equal(figma.root.getSharedPluginData('ucm_palettes', 'variables'), futur);
  assert.equal(figma.locales.size + figma.collections.size, 0);
  assert.equal(commits(figma), 0);
  // Une palette que la recette ne porte pas est dite absente.
  figma.root.setSharedPluginData('ucm_palettes', 'variables', '');
  assert.deepEqual(await ecrire(figma, [{ ...GRIS, id: 'p-ffffffff' }]), [{ palette: 'p-ffffffff', issue: 'absente' }]);
});

test('[VAR-16] la destination se range validée et confirmée ; une forme invalide ou une collection inconnue ne range rien', async () => {
  const figma = fichier();
  assert.deepEqual(await rangerLaDestination(api(figma), { collection: { nom: ' Tokens ' }, groupe: '/color/', themes: 'modes' }), {
    issue: 'rangee',
    destination: { collection: { nom: 'Tokens' }, groupe: 'color', themes: 'modes' },
  });
  const suivi = lireLeSuiviRange(figma.root);
  assert.equal(suivi.confirmee, true);
  assert.equal(commits(figma), 1);
  const range = figma.root.getSharedPluginData('ucm_palettes', 'variables');
  assert.deepEqual(await rangerLaDestination(api(figma), { collection: { nom: 'x' }, groupe: 'a.b', themes: 'chemin' }), { issue: 'invalide', refus: 'groupe' });
  assert.deepEqual(await rangerLaDestination(api(figma), { collection: { id: 'inconnue' }, groupe: '', themes: 'chemin' }), { issue: 'invalide', refus: 'collection' });
  assert.equal(figma.root.getSharedPluginData('ucm_palettes', 'variables'), range);
  assert.equal(commits(figma), 1);
});

test('[VAR-11] « Supprimer les variables… » retire les seules variables suivies d’une palette supprimée, sous un seul commitUndo', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU, GRIS]);
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: GRIS.id }), { issue: 'refuse' }, 'la recette porte encore la palette');
  ranger(figma, supprimer(RECETTE, GRIS.id));
  figma.journal.length = 0;
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: GRIS.id }), { issue: 'retirees', retirees: 22 });
  assert.equal(figma.locales.size, 44);
  assert.ok([...figma.locales.values()].every((variable) => variable.name.startsWith('color/Bleu/')));
  assert.equal(lireLeSuiviRange(figma.root).palettes[GRIS.id], undefined);
  assert.equal(commits(figma), 1);
  // Une palette sans suivi n'a rien à retirer, et rien ne s'écrit.
  figma.journal.length = 0;
  assert.deepEqual(await retirerLesVariables(api(figma), { palette: GRIS.id }), { issue: 'retirees', retirees: 0 });
  assert.deepEqual(figma.journal, []);
});

test('[VAR-04] la lecture relève les collections, les variables de couleur et le suivi ; un alias se lit sans couleur', async () => {
  const figma = fichier();
  await ecrire(figma, [GRIS]);
  const [collection] = [...figma.collections.values()] as FausseCollection[];
  const alias = figma.variables.createVariable('brand/primary', collection, 'COLOR');
  alias.setValueForMode(collection.defaultModeId, { type: 'VARIABLE_ALIAS', id: figma.variable('color/Gris/light/600').id });
  const lu = await lireLesVariablesDuFichier(api(figma));
  assert.deepEqual(lu.collections, [{ id: collection.id, nom: 'primitives', modes: [{ id: collection.defaultModeId, nom: 'Mode 1' }], variables: 23 }]);
  assert.equal(lu.variables.length, 23);
  assert.deepEqual(lu.variables[22], { id: alias.id, nom: 'brand/primary', collection: collection.id, valeurs: { [collection.defaultModeId]: null } });
  assert.match(lu.variables[0].valeurs[collection.defaultModeId]!, /^#[0-9A-F]{6}$/);
  assert.equal(Object.keys(lu.suivi.palettes[GRIS.id].variables).length, 22);
});

test('[MOT-26] dans un document Display P3, les composantes écrites sont en P3, et la relecture retrouve les couleurs du plan', async () => {
  const figma = fichier();
  figma.root.documentColorProfile = 'DISPLAY_P3';
  await ecrire(figma, [BLEU]);
  const reference = planDesVariables(RECETTE, BLEU, lireLeSuiviRange(figma.root).destination).find((entree) => entree.hexa === '#1E6FD9')!;
  // Lues comme du sRGB, les composantes P3 ne redonnent pas l'hexa de la référence.
  assert.notEqual(hexa(figma, reference.nom), '#1E6FD9');
  assert.equal((await etat(figma, BLEU)).etat, 'a-jour');
});

// ------------------------------------------------------------ ce que Gestion en montre

test('[UI-31] avant une première écriture, la fiche compte 44 variables à créer dans « primitives », et rien à remplacer', async () => {
  const figma = fichier();
  const lu = await lireLesVariablesDuFichier(api(figma));
  const tokens = tokensDeLaPalette(RECETTE, BLEU, lu);
  assert.equal(tokens.etat, 'jamais-ecrits');
  assert.equal(tokens.variables, 44);
  assert.equal(tokens.aCreer.length, 44);
  assert.deepEqual([tokens.aCreer[0], tokens.aCreer[43]], ['color/Bleu/soft/light/50', 'color/Bleu/vivid/dark/950']);
  assert.equal(tokens.aRemplacer, 0);
  assert.equal(tokens.collection, 'primitives');
});

test('[UI-26] le compte d’une fiche est celui que l’écriture fait : créées et remplacées, palette à jour, changée, amputée, vers une autre destination', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU, GRIS]);
  const compter = async (palette: Palette, recette: Recette = RECETTE) => {
    const tokens = tokensDeLaPalette(recette, palette, await lireLesVariablesDuFichier(api(figma)));
    return [tokens.etat, tokens.aCreer.length, tokens.aRemplacer];
  };
  assert.deepEqual(await compter(BLEU), ['a-jour', 0, 0]);

  const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#2563EB')!);
  const [, , aRemplacer] = await compter(changee.palettes[0], changee);
  ranger(figma, changee);
  assert.deepEqual(await ecrire(figma, [BLEU], changee), [{ palette: BLEU.id, issue: 'ecrite', creees: 0, ecrites: aRemplacer }]);

  figma.variable('color/Gris/light/50').remove();
  assert.deepEqual(await compter(GRIS, changee), ['introuvables', 1, 0]);

  const [collection] = [...figma.collections.values()];
  await rangerLaDestination(api(figma), { collection: { id: collection.id }, groupe: 'color', themes: 'modes' });
  // En modes, la palette crée 11 variables neuves : les anciennes restent, hors du compte.
  assert.deepEqual(await compter(GRIS, changee), ['introuvables', 11, 0]);
  figma.limiteDeModes = 4;
  assert.deepEqual(await ecrire(figma, [GRIS], changee), [{ palette: GRIS.id, issue: 'ecrite', creees: 11, ecrites: 22 }]);
});

test('[UI-26] thèmes en modes : une variable dont les deux thèmes changent compte une fois : 22 couleurs sur 22 variables, pas 44 sur 22', async () => {
  const figma = fichier();
  poserLaDestination(figma, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'modes' });
  await ecrire(figma, [BLEU]);
  const changee = remplacerPalette(RECETTE, changerReference(RECETTE, BLEU, '#D91E6F')!);
  ranger(figma, changee);
  const tokens = tokensDeLaPalette(changee, changee.palettes[0], await lireLesVariablesDuFichier(api(figma)));
  assert.ok(tokens.aRemplacer > 0);
  assert.ok(tokens.aRemplacer <= tokens.variables, `${tokens.aRemplacer} couleurs sur ${tokens.variables} variables`);
  assert.equal(tokens.aRemplacer, 22);
  assert.equal(tokens.variables, 22);
});

test('[UI-30] la simulation suit la destination : quatre groupes d’un mode dans le chemin, deux groupes de deux modes en modes', () => {
  const chemin = simulationDeLaDestination(RECETTE, { collection: { nom: 'primitives' }, groupe: 'color', themes: 'chemin' })!;
  assert.equal(chemin.modes, 1);
  assert.equal(chemin.variables, 44);
  assert.deepEqual(chemin.groupes.map((groupe) => [groupe.chemin, groupe.nuances.length]), [
    ['color/Bleu/soft/light', 11], ['color/Bleu/soft/dark', 11], ['color/Bleu/vivid/light', 11], ['color/Bleu/vivid/dark', 11],
  ]);
  assert.deepEqual([chemin.groupes[0].nuances[0], chemin.groupes[0].nuances[10]], ['50', '950']);

  const modes = simulationDeLaDestination(RECETTE, { collection: { nom: 'primitives' }, groupe: '', themes: 'modes' })!;
  assert.equal(modes.modes, 2);
  assert.equal(modes.variables, 22);
  assert.deepEqual(modes.groupes.map((groupe) => [groupe.chemin, groupe.nuances.length]), [['Bleu/soft', 11], ['Bleu/vivid', 11]]);
  assert.equal(simulationDeLaDestination(VIDE, { collection: { nom: 'primitives' }, groupe: '', themes: 'modes' }), null);
});

test('[UI-35] une palette supprimée laisse ses variables : leur nombre et leur chemin commun, tant que le fichier les porte', async () => {
  const figma = fichier();
  await ecrire(figma, [BLEU, GRIS]);
  const sansGris = supprimer(RECETTE, GRIS.id);
  assert.deepEqual(variablesDesPalettesSupprimees(RECETTE, await lireLesVariablesDuFichier(api(figma))), []);
  assert.deepEqual(variablesDesPalettesSupprimees(sansGris, await lireLesVariablesDuFichier(api(figma))), [{ palette: GRIS.id, variables: 22, chemin: 'color/Gris' }]);
  ranger(figma, sansGris);
  await retirerLesVariables(api(figma), { palette: GRIS.id });
  assert.deepEqual(variablesDesPalettesSupprimees(sansGris, await lireLesVariablesDuFichier(api(figma))), []);
});

test('[VAR-10] un mode hors de Light et Dark reçoit la couleur de Light, pas la valeur initiale de Figma', async () => {
  const figma = fichier();
  const collection = figma.variables.createVariableCollection('Tokens');
  collection.renameMode(collection.defaultModeId, 'Light');
  const dark = collection.addMode('Dark');
  const contrast = collection.addMode('Contrast');
  poserLaDestination(figma, { collection: { id: collection.id }, groupe: 'color', themes: 'modes' });
  assert.equal((await ecrire(figma, [GRIS]))[0].issue, 'ecrite');
  const creees = figma.variablesDe(collection);
  assert.equal(creees.length, 11);
  for (const { name, valuesByMode } of creees) assert.deepEqual(valuesByMode[contrast], valuesByMode[collection.defaultModeId], name);
  assert.ok(creees.some(({ valuesByMode }) => JSON.stringify(valuesByMode[dark]) !== JSON.stringify(valuesByMode[contrast])));
});

for (const geste of ['destination', 'retrait'] as const) {
  test(`[VAR-07] un suivi plus récent rangé pendant la lecture du fichier reste intact (${geste})`, async () => {
    const figma = fichier();
    await ecrire(figma, [GRIS]);
    const [collection] = [...figma.collections.values()];
    ranger(figma, supprimer(RECETTE, GRIS.id));
    figma.journal.length = 0;
    const futur = JSON.stringify({ version: 2, palettes: { 'p-future': {} } });
    const rangerLeFutur = () => figma.root.setSharedPluginData('ucm_palettes', 'variables', futur);
    const collections = figma.variables.getLocalVariableCollectionsAsync.bind(figma.variables);
    const variables = figma.variables.getLocalVariablesAsync.bind(figma.variables);
    figma.variables.getLocalVariableCollectionsAsync = async () => { rangerLeFutur(); return collections(); };
    figma.variables.getLocalVariablesAsync = async (type) => { rangerLeFutur(); return variables(type); };
    const issue = geste === 'destination'
      ? await rangerLaDestination(api(figma), { collection: { id: collection.id }, groupe: '', themes: 'chemin' })
      : await retirerLesVariables(api(figma), { palette: GRIS.id });
    assert.deepEqual(issue, { issue: 'suivi-futur' });
    assert.equal(figma.root.getSharedPluginData('ucm_palettes', 'variables'), futur);
    assert.equal(commits(figma), 0);
    assert.equal(figma.locales.size, 22);
  });
}
