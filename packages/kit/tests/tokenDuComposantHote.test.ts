/**
 * P22, case 5.4 (F13, F17) : un token est « du composant hôte » par une seule définition, que l'Exporter et Architect appellent.
 * Les noms sont inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { estDuComposant, estUnTokenDuComposantHote } from '../src/controles/index.js';

test('un token du dossier de l’hôte est du composant', () => {
  assert.equal(estUnTokenDuComposantHote('components.lanternon.color.fond', 'Lanternon', 'components'), true);
  assert.equal(estUnTokenDuComposantHote('components/Lanternon/color/fond', 'Lanternon', 'components'), true);
});

test('le nom de l’hôte se compare par sa forme reconnue : casse, espaces et tirets ne comptent pas', () => {
  assert.equal(estUnTokenDuComposantHote('components.champ-de-saisie.color.fond', 'Champ de saisie', 'components'), true);
  assert.equal(estUnTokenDuComposantHote('Components/Champ de saisie/color/fond', 'champ-de-saisie', 'components'), true);
});

test('un token d’une library ou des primitives n’est pas du composant', () => {
  assert.equal(estUnTokenDuComposantHote('primitives.grey.300', 'Lanternon', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('theme.primary.solid.default', 'Lanternon', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('lanternon.color.fond', 'Lanternon', 'components'), false, 'le dossier manque au chemin');
});

test('un token d’un autre composant n’est pas du composant hôte', () => {
  assert.equal(estUnTokenDuComposantHote('components.girouette.color.fond', 'Lanternon', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components.lanternon-bis.color.fond', 'Lanternon', 'components'), false);
});

test('sans dossier désigné (fichier libre), aucun token n’est du composant, même sous le nom de l’hôte', () => {
  assert.equal(estUnTokenDuComposantHote('components.lanternon.color.fond', 'Lanternon', undefined), false);
  assert.equal(estUnTokenDuComposantHote('lanternon.color.fond', 'Lanternon', undefined), false);
});

test('le dossier désigné peut compter plusieurs segments', () => {
  assert.equal(estUnTokenDuComposantHote('systeme.composants.lanternon.color.fond', 'Lanternon', 'systeme.composants'), true);
  assert.equal(estUnTokenDuComposantHote('systeme.composants.lanternon.color.fond', 'Lanternon', 'systeme'), false);
  assert.equal(estUnTokenDuComposantHote('systeme.theme.lanternon.color.fond', 'Lanternon', 'systeme.composants'), false);
});

test('un chemin ou un nom vide n’est du composant de personne', () => {
  assert.equal(estUnTokenDuComposantHote('', 'Lanternon', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components', 'Lanternon', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components.lanternon', '', 'components'), false);
});

test('la définition s’appuie sur celle de estDuComposant : un seul propriétaire pour l’appartenance au jeu', () => {
  for (const [nom, jeu] of [['Lanternon/color/fond', 'Lanternon'], ['girouette/color/fond', 'Lanternon'], ['Champ de saisie/x', 'champ-de-saisie']] as const) {
    assert.equal(estUnTokenDuComposantHote(`components/${nom}`, jeu, 'components'), estDuComposant(nom, jeu), nom);
  }
});
