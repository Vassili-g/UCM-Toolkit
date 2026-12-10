/** Le catalogue réel charge les valeurs que C20 et la question C86 doivent comparer avant de calculer leurs propositions. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, controlerLaStructure, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { catalogueDeFigma } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { racineEnUcm } from './outils/declarationDuFichier';

const ROUGE = { r: 1, g: 0, b: 0, a: 1 };

function releve(champ: string, cle: string, nom: string): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'boite', id: 'jeu', nom: 'Boite' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'v1', nom: 'Boite', valeurs: {}, modesEffectifs: {}, layers: [{
      id: 'layer', nom: 'ou', type: 'FRAME', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, valeursEnDur: [],
      peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE }],
      liaisons: [{ champ, ...(champ === 'fills' ? { indice: 0 } : {}), porteur: 'layer', variable: { id: `VariableID:${cle}/1:1`, cle, nom, collection: 'Components', collectionCle: 'ancienne', distante: true } }],
    }] }],
  };
}

test('catalogueDeFigma charge Sizing avant C20 pour le gap lié à une primitive distante', async () => {
  const r = releve('itemSpacing', 'gap', 'Boite/Size/gap');
  const primitive = { ...variableFigma('VariableID:p8/1:1', 'pri', 'Dimension/8', 'FLOAT', { 'pri:Valeur': 8 }, true), key: 'p8' };
  const gap = { ...variableFigma('VariableID:gap/1:1', 'comp', 'Boite/Size/gap', 'FLOAT', { 'comp:Valeur': { type: 'VARIABLE_ALIAS', id: primitive.id } }, true), key: 'gap' };
  const taille = { ...variableFigma('VariableID:s2/1:1', 'lay', 'Sizing/2', 'FLOAT', { 'lay:Valeur': { type: 'VARIABLE_ALIAS', id: primitive.id } }, true), key: 's2' };
  const rayon = { ...variableFigma('VariableID:r2/1:1', 'lay', 'Radius/2', 'FLOAT', { 'lay:Valeur': 8 }, true), key: 'r2' };
  const { port } = portDeTest([], [], [gap, primitive], [
    collectionFigma('comp', 'components', ['Valeur'], [], true), collectionFigma('lay', 'layout', ['Valeur'], [], true), collectionFigma('pri', 'primitives', ['Valeur'], [], true),
  ], { importables: [gap, taille, rayon, primitive] });
  const collections = [
    { key: 'cc', name: 'components', libraryName: 'Atlas', variables: [{ key: 'gap', name: gap.name, resolvedType: 'FLOAT' }] },
    { key: 'cl', name: 'layout', libraryName: 'Atlas', variables: [taille, rayon].map((v) => ({ key: v.key, name: v.name, resolvedType: 'FLOAT' })) },
  ];
  const teamLibrary = {
    getAvailableLibraryVariableCollectionsAsync: async () => collections,
    getVariablesInLibraryCollectionAsync: async (cle: string) => collections.find((c) => c.key === cle)!.variables,
  };
  const catalogue = await catalogueDeFigma(r, { leve: false }, { figma: { root: racineEnUcm, teamLibrary, variables: port } } as unknown as Contexte);
  assert.equal(catalogue.variables.find((v) => v.cle === 's2')?.etat, 'presente');
  assert.equal(catalogue.variables.find((v) => v.cle === 'r2')?.etat, 'non-chargee');
  const [constat] = controlerCouches(r, catalogue).filter((c) => c.code === 'C20');
  assert.equal(constat?.faits.remplacant, 'Sizing/2');
  assert.equal(constat?.faits.distant, 1);
});

test('catalogueDeFigma charge le candidat inutilisé avant la question C86', async () => {
  const r = releve('fills', 'old', 'Boite/Info/Color/text-efface');
  const nouvelle = { ...variableFigma('VariableID:neuve/1:1', 'comp', 'Boite/Info/Color/text', 'COLOR', { 'comp:Valeur': ROUGE }, true), key: 'neuve' };
  const { port } = portDeTest([], [], [], [collectionFigma('comp', 'components', ['Valeur'], [], true)], { importables: [nouvelle] });
  const teamLibrary = {
    getAvailableLibraryVariableCollectionsAsync: async () => [{ key: 'cc', name: 'components', libraryName: 'Atlas' }],
    getVariablesInLibraryCollectionAsync: async () => [{ key: nouvelle.key, name: nouvelle.name, resolvedType: 'COLOR' }],
  };
  const catalogue = await catalogueDeFigma(r, { leve: false }, { figma: { root: racineEnUcm, teamLibrary, variables: port } } as unknown as Contexte);
  assert.equal(catalogue.variables.find((v) => v.cle === nouvelle.key)?.etat, 'presente');
  const [constat] = controlerLaStructure(r, catalogue).filter((c) => c.code === 'C86');
  assert.equal(constat?.correction, undefined);
  assert.deepEqual(constat?.question?.candidats, [{ cle: nouvelle.key, nom: nouvelle.name }]);
});
