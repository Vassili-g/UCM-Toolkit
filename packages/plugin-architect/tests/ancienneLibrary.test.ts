/**
 * C86 : un layer lié à une variable distante d'une library qui n'est plus activée. Le relevé donne la clé de la collection de la
 * variable, le catalogue de l'analyse porte les libraries activées, le kit propose la correction exacte, et l'écriture de liaisons
 * l'applique : import par clé, même champ, un seul point d'annulation.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLaStructure, type CatalogueDeReference, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { collectionFigma, portDeTest, variableFigma, atelierDeCalques, atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

import { lireLeReleve } from '../src/releveDuComposant';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { catalogueDeFigma } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const ANCIEN_NOM = 'Boite/Info/Base/Colors/Background';
const NOUVEAU_NOM = 'Boite/Info/Base/Color/background';
const COLLECTION_ANCIENNE = 'VariableCollectionId:cle-ancienne/1:2';

/** Un variant dont un rectangle lie une variable d'une collection distante, et un autre une variable locale. */
async function releveAvecUneVariableDistante(): Promise<ReleveDeComposant> {
  const a = atelierDeCalques();
  const distante = variableFigma('VariableID:cle-ancienne-fond/1:3', COLLECTION_ANCIENNE, ANCIEN_NOM, 'COLOR', {}, true);
  const locale = variableFigma('locale', 'c', 'Boite/Locale', 'COLOR', { 'c:M': { r: 1, g: 0, b: 0, a: 1 } });
  const { port } = portDeTest([collectionFigma('c', 'Components', ['M'], ['locale'])], [locale], [distante], [collectionFigma(COLLECTION_ANCIENNE, 'Components', ['M'], [], true)]);
  const fond = a.calque('fond', 'RECTANGLE', { name: 'fond', fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(distante.id) } }] });
  const propre = a.calque('propre', 'RECTANGLE', { name: 'propre', fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias('locale') } }] });
  const variant = a.calque('variant', 'COMPONENT', { name: 'Size=M', variantProperties: { Size: 'M' } }, [fond, propre]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', {
    name: 'Boite', key: 'cle-boite', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'M', variantOptions: ['M'] } },
  }, [variant]);
  const issue = await lireLeReleve(a.port(port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('relevé illisible');
  return issue.releve;
}

test('le relevé garde la clé de collection d’une variable distante, et rien pour une variable locale', async () => {
  const releve = await releveAvecUneVariableDistante();
  const [liaisonDistante] = releve.variants[0].layers.find((layer) => layer.id === 'fond')!.liaisons;
  assert.equal(liaisonDistante.variable.distante, true);
  assert.equal(liaisonDistante.variable.collectionCle, 'cle-ancienne');
  const [liaisonLocale] = releve.variants[0].layers.find((layer) => layer.id === 'propre')!.liaisons;
  assert.equal('collectionCle' in liaisonLocale.variable, false);
});

/** Une library active dont la collection `Components` porte la variable au nom presque identique. */
function contexteDeLibrary(avecLaVariable = true): Contexte {
  const bibliotheque = [{ key: 'cle-neuve', name: 'Components', libraryName: 'Library Neuve', variables: avecLaVariable ? [{ key: 'k-neuve', name: NOUVEAU_NOM, resolvedType: 'COLOR' }] : [] }];
  const teamLibrary = {
    async getAvailableLibraryVariableCollectionsAsync() { return bibliotheque.map(({ key, name, libraryName }) => ({ key, name, libraryName })); },
    async getVariablesInLibraryCollectionAsync(cle: string) { return bibliotheque.find((collection) => collection.key === cle)!.variables; },
  };
  const { port } = portDeTest([], []);
  return { figma: { teamLibrary, root: { getSharedPluginData: (_espace: string, cle: string) => cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '' }, variables: port } as never } as unknown as Contexte;
}

test('le catalogue de l’analyse porte les libraries activées, et la chaîne rend la correction exacte', async () => {
  const releve = await releveAvecUneVariableDistante();
  const catalogue = await catalogueDeFigma(releve, { leve: false }, contexteDeLibrary());
  assert.equal(catalogue.architecture, undefined, 'la normalisation de ces noms appartient à la structure UCM');
  assert.deepEqual(catalogue.librariesActives, {
    collections: [{ cle: 'cle-neuve', nom: 'Components', library: 'Library Neuve', lue: true }],
    variables: [{ cle: 'k-neuve', nom: NOUVEAU_NOM, type: 'COLOR', collection: 'cle-neuve' }],
  });
  const c86 = controlerLaStructure(releve, catalogue).filter((constat) => constat.code === 'C86');
  assert.equal(c86.length, 1);
  assert.deepEqual(c86[0].layers, ['fond']);
  assert.equal(c86[0].correction?.apres.cle, 'k-neuve');
  assert.equal(c86[0].correction?.avant, ANCIEN_NOM);
});

test('sans permission sur les libraries, le catalogue n’a pas d’inventaire et le contrôle se tait', async () => {
  const releve = await releveAvecUneVariableDistante();
  const { port } = portDeTest([], []);
  const contexte = { figma: { root: { getSharedPluginData: () => '' }, variables: port } as never } as unknown as Contexte;
  const catalogue: CatalogueDeReference = await catalogueDeFigma(releve, { leve: false }, contexte);
  assert.equal(catalogue.librariesActives, undefined);
  assert.deepEqual(controlerLaStructure(releve, catalogue).filter((constat) => constat.code === 'C86'), []);
});

test('une library active sans la variable : le constat reste, sans correction', async () => {
  const releve = await releveAvecUneVariableDistante();
  const catalogue = await catalogueDeFigma(releve, { leve: false }, contexteDeLibrary(false));
  const [constat] = controlerLaStructure(releve, catalogue).filter((c) => c.code === 'C86');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.library, 'Library Neuve');
});

const ancienne: VariableDEcriture = { id: 'VariableID:cle-ancienne-fond/1:3', key: 'cle-VariableID:cle-ancienne-fond/1:3', name: ANCIEN_NOM, remote: true };
const neuve: VariableDEcriture = { id: 'VariableID:k-neuve/9:9', key: 'k-neuve', name: NOUVEAU_NOM, remote: true };

test('l’écriture importe la variable de la library active par sa clé, relie le même champ et pose un seul point d’annulation', async () => {
  const a = atelierDEcriture({ importables: [neuve], lisibles: [ancienne] });
  const api = a.api as unknown as ApiDeLiaisons;
  const frame = a.layer('1:1', 'FRAME', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }, { type: 'SOLID', color: { r: 0, g: 0, b: 1 }, boundVariables: { color: alias(ancienne.id) } }] });
  const releve = await releveAvecUneVariableDistante();
  const catalogue = await catalogueDeFigma(releve, { leve: false }, contexteDeLibrary());
  const [constat] = controlerLaStructure(releve, catalogue).filter((c) => c.code === 'C86');
  // Le layer et le champ viennent du constat ; l'atelier porte la même liaison sur son indice 1, hors de tout variant.
  const correction = { ...constat.correction!, cible: { ...constat.correction!.cible, layer: '1:1', indice: 1 }, aRelire: { ...constat.correction!.aRelire, axes: {} } };
  const rendu = await ecrireLeLot([correction], {}, api);
  assert.deepEqual(rendu, { ecrites: [constat.id], sautees: [] });
  assert.ok(a.journal.includes('import:k-neuve'));
  assert.deepEqual(a.journal.filter((ligne) => ligne.startsWith('fills:')), ['fills:1:1']);
  const fills = frame.fills as Array<Record<string, unknown>>;
  assert.deepEqual(fills[1].boundVariables, { color: alias(neuve.id) });
  assert.deepEqual(fills[0].boundVariables, {}, 'l’autre peinture ne change pas');
  assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  assert.equal(a.journal.at(-1), 'commitUndo');
});

test('l’écriture saute la liaison que le designer a déjà changée', async () => {
  const a = atelierDEcriture({ importables: [neuve], lisibles: [ancienne, { id: 'VariableID:autre/2:2', key: 'autre', name: 'Boite/Autre' }] });
  a.layer('1:1', 'FRAME', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: { color: alias('VariableID:autre/2:2') } }] });
  const correction = {
    id: 'C86:x', sorte: 'liaison' as const, cible: { layer: '1:1', champ: 'fills', indice: 0, variable: ancienne.key },
    avant: ANCIEN_NOM, apres: { cle: neuve.key, nom: neuve.name }, aRelire: { axes: {}, regle: '', avant: ANCIEN_NOM },
  };
  const rendu = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'C86:x', motif: 'fait-faux' }] });
  assert.ok(!a.journal.includes('commitUndo'));
});
