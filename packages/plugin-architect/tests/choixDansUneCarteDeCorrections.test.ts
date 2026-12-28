/**
 * SPEC.md §Choisir une variable dans la carte. « Choisir une variable » ne vaut que pour un
 * alias-attendu sans correction ou une correction sans effet. Une carte de corrections sans effet réunit aussi un alias entre groupes de la
 * même collection et de la même sorte. Le choix ne doit compter ni ouvrir que les variables qui admettent un choix.
 * Le test monte le vrai mode Tokens sur le DOM de test, avec les vrais contrôles du kit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { CatalogueDeReference, ChoixDePaire } from '@ucm-kit/core/controles';

import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { brute, collection, deuxModes, modes, regle } from './outils/cataloguesDAlias';
import { modeTokensDuFichier, constatsDAlias } from './outils/ecranDesAlias';

poserLeDom();

const PAIRE: ChoixDePaire = { collection: 'Ambiance', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };

/** `lien/a` a la couleur de `ton/bleu` sans lien (correction sans effet) ; `nuit/bloc/fond` cite `jour/x`, de même couleur que `nuit/x`. */
const catalogue = (): CatalogueDeReference => ({
  version: 1, architecture: 'libre', library: null, collections: [collection('Teintes'), collection('Ambiance', modes)],
  variables: [
    brute('ton/bleu', '#1f63e0'), brute('ton/vert', '#1f8040'),
    deuxModes('lien/a', '#1f63e0'),
    deuxModes('jour/x', 'ton/vert'), deuxModes('nuit/x', 'ton/vert'), deuxModes('nuit/bloc/fond', 'jour/x'),
  ],
});

test('la carte réunit une correction d’alias attendu et une correction d’alias entre groupes', () => {
  const genres = constatsDAlias(catalogue(), [regle], [PAIRE]).filter(({ faits }) => faits.renduIdentique === 'oui').map(({ faits }) => faits.genre);
  assert.deepEqual(genres, ['alias-attendu', 'alias-entre-groupes']);
});

test('« Choisir une variable » ne compte ni n’ouvre l’alias entre groupes réuni dans la même carte de corrections', async () => {
  const b = await modeTokensDuFichier(catalogue(), { regles: [regle], paires: [PAIRE] });
  const carte = () => b.cartes()[0];
  assert.equal(b.cartes().length, 1);
  b.bouton(carte(), 'Choisir une variable').clic();
  const ouverte = carte().textContent;
  const passer = carte().querySelectorAll('button').find(({ textContent }) => textContent === 'Passer cette variable');
  passer?.clic();
  const apres = carte().textContent;
  assert.deepEqual(
    { compte: /2 variables restent à relier/.test(ouverte), passer: passer !== undefined, vide: /Choisissez la variable de\s+à relier/.test(apres) },
    { compte: false, passer: false, vide: false },
    `ouverte : ${ouverte}\naprès Passer : ${apres}`,
  );
});
