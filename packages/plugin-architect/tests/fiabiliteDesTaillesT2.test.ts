/**
 * Tour 2, paquet C, lot T (tailles), côté Architect : (1) un cran de `sizing` que la lecture de Figma n'a pas rendu ne laisse pas écrire une
 * valeur en dur ; (2) la carte groupée de C32 `nom-illisible` ne donne la forme d'une taille qu'à une taille ; (4) la carte C20 d'un token
 * distant renvoie au mode Tokens seulement quand il corrigera ce token. Composants inventés (`Jauge`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerCouches, controlerLesAliasDesComposants, controlerOublis, type CatalogueDeReference, type ReleveDeComposant, type VariableDuCatalogue,
} from '@ucm-kit/core/controles';

import { catalogueParLesLectures } from '../src/sandbox/structure';
import { cartesDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { jauge } from '../../kit/tests/outils/jaugeDeTest';
import { collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { statutDe } from './outils/statutDeCarte';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const racine = { getSharedPluginData: () => '', getSharedPluginDataKeys: () => [] };

// --- C-T2-1 -------------------------------------------------------------------------------------------------------------------

function fichier(refusees: ReadonlySet<string>) {
  const { port } = portDeTest(
    [
      collectionFigma('cmp', 'components', ['Light'], ['t']),
      collectionFigma('pri', 'primitives', ['Valeur'], ['p17']),
      collectionFigma('lay', 'layout', ['Valeur'], ['s4', 's4-25']),
    ],
    [
      variableFigma('t', 'cmp', 'Jauge/Size/sm', 'FLOAT', { 'cmp:Light': alias('p17') }),
      variableFigma('p17', 'pri', 'Dimension/17', 'FLOAT', { 'pri:Valeur': 17 }),
      variableFigma('s4', 'lay', 'Sizing/4', 'FLOAT', { 'lay:Valeur': 16 }),
      variableFigma('s4-25', 'lay', 'Sizing/4-25', 'FLOAT', { 'lay:Valeur': 17 }),
    ],
    [], [], { refusees },
  );
  return { variables: port, root: racine } as unknown as PluginAPI;
}

function fichierAvecFondationsDistantes() {
  const { port } = portDeTest(
    [collectionFigma('cmp', 'components', ['Light'], ['t', 'g'])],
    [
      variableFigma('t', 'cmp', 'Jauge/Size/sm', 'FLOAT', { 'cmp:Light': alias('p17') }),
      variableFigma('g', 'cmp', 'Jauge/Size/gap', 'FLOAT', { 'cmp:Light': alias('s4') }),
    ],
    [
      variableFigma('p17', 'pri', 'Dimension/17', 'FLOAT', { 'pri:Valeur': 17 }, true),
      variableFigma('s4', 'lay', 'Sizing/4', 'FLOAT', { 'lay:Valeur': 16 }, true),
      variableFigma('s4-25', 'lay', 'Sizing/4-25', 'FLOAT', { 'lay:Valeur': 17 }, true),
    ],
    [collectionFigma('pri', 'primitives', ['Valeur'], ['p17'], true), collectionFigma('lay', 'layout', ['Valeur'], ['s4', 's4-25'], true)],
  );
  return { variables: port, root: racine } as unknown as PluginAPI;
}

test('C-T2-1 témoin : l’échelle lue en entier donne le cran Sizing/4-25 pour remplaçant, aucune valeur en dur', async () => {
  const [c20] = controlerLesAliasDesComposants((await catalogueParLesLectures(fichier(new Set())))!);
  assert.equal(c20.faits.remplacant, 'Sizing/4-25');
  assert.equal(c20.faits.enDur, undefined);
});

test('C-T2-1 : un cran de sizing dont la lecture est refusée ne prouve pas que 17 est hors échelle', async () => {
  const catalogue = (await catalogueParLesLectures(fichier(new Set(['s4-25']))))!;
  const [c20] = controlerLesAliasDesComposants(catalogue);
  assert.equal(c20.correction, undefined, 'une lecture refusée ne produit aucune écriture en dur');
  assert.equal(c20.faits.enDur, undefined);
});

test('C-T2-1 : une collection layout distante lue en partie ne prouve pas que 17 est hors échelle', async () => {
  const catalogue = (await catalogueParLesLectures(fichierAvecFondationsDistantes()))!;
  const c20 = controlerLesAliasDesComposants(catalogue).find((constat) => constat.faits.token === 'Jauge/Size/sm');
  assert.ok(c20, 'C20 attendu sur Jauge/Size/sm');
  assert.equal(c20.correction, undefined, 'la collection distante n’est pas lue en entier');
});

// --- C-T2-2 -------------------------------------------------------------------------------------------------------------------

const releve = (nomDuToken: string, axe = 'Small'): ReleveDeComposant => jauge(nomDuToken, axe);

const jeton = (cle: string, nom: string, type: VariableDuCatalogue['type'], valeur: unknown): VariableDuCatalogue =>
  ({ cle, nom, collection: 'components', type, etat: 'presente', valeurs: { m: { valeur } } });

const contexte: ContexteDAFaire = { composant: 'Jauge', variants: [{ id: 'v', nom: 'Size=Small' }], layers: new Map([['racine', 'Cadre']]) };

function cartesIllisibles(extra: VariableDuCatalogue[]) {
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
    variables: [jeton('sm', 'Jauge/Size/sm', 'FLOAT', 16), ...extra],
  };
  return cartesDAFaire(controlerOublis(releve('Jauge/Size/sm'), catalogue).filter((c) => c.code === 'C32' && c.faits.motif === 'nom-illisible'), contexte);
}

test('C-T2-2 témoin : une taille illisible reçoit l’exemple des formes de taille', () => {
  const cartes = cartesIllisibles([jeton('t', 'Jauge/Size/radius/lg', 'FLOAT', 4)]);
  assert.equal(cartes.length, 1);
  assert.match(statutDe(cartes[0]) ?? '', /Jauge\/Size\/sm/);
});

test('C-T2-2 : un token STRING illisible reçoit le rôle de components, sans exemple de taille', () => {
  const cartes = cartesIllisibles([jeton('l', 'Jauge/Label/text', 'STRING', 'Envoyer')]);
  assert.equal(cartes.length, 1);
  assert.doesNotMatch(statutDe(cartes[0]) ?? '', /Size/, 'un libellé n’est pas une taille');
  assert.match(statutDe(cartes[0]) ?? '', /couleurs et des tailles/);
});

test('C-T2-2 : une taille, un libellé et une opacité illisibles se rangent en deux cartes, taille d’un côté et autres de l’autre', () => {
  const cartes = cartesIllisibles([
    jeton('t', 'Jauge/Size/radius/lg', 'FLOAT', 4), jeton('l', 'Jauge/Label/text', 'STRING', 'Envoyer'), jeton('o', 'Jauge/Opacity/disabled', 'FLOAT', 40),
  ]);
  const jetons = cartes.map((carte) => carte.groupe.map((membre) => membre.faits.token));
  assert.deepEqual(jetons, [['Jauge/Size/radius/lg'], ['Jauge/Label/text', 'Jauge/Opacity/disabled']]);
  assert.match(statutDe(cartes[0]) ?? '', /Jauge\/Size\/sm/);
  assert.doesNotMatch(statutDe(cartes[1]) ?? '', /Size/);
});

// --- C-T2-4 -------------------------------------------------------------------------------------------------------------------

const roles = (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' as const }));

function carteDuToken(cran: string, axe: string) {
  const variables: VariableDuCatalogue[] = [
    { cle: 't', nom: `Jauge/Size/${cran}`, collection: 'components', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { m: { alias: 'p' } } },
    { cle: 'p', nom: 'Dimension/16', collection: 'primitives', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 16 } } },
    { cle: 's4', nom: 'Sizing/4', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 16 } } },
  ];
  const c20 = controlerCouches(releve(`Jauge/Size/${cran}`, axe), { version: 1, library: null, collections: roles, variables }).filter((c) => c.code === 'C20');
  return cartesDAFaire(c20, { composant: 'Jauge', variants: [{ id: 'v', nom: `Size=${axe}` }], layers: new Map([['racine', 'Cadre']]) })[0];
}

test('C-T2-4 témoin : pour `Jauge/Size/sm`, la carte renvoie au mode Tokens', () => {
  assert.match(statutDe(carteDuToken('sm', 'Small')) ?? '', /mode Tokens/);
});

test('C-T2-4 : pour `Jauge/Size/Compact`, la carte garde le remplaçant et donne le geste dans la fenêtre Variables', () => {
  const carte = carteDuToken('Compact', 'Compact');
  assert.doesNotMatch(statutDe(carte) ?? '', /mode Tokens/);
  assert.match(statutDe(carte) ?? '', /fenêtre Variables/);
  assert.match(JSON.stringify(carte.details), /Sizing\/4/);
});
