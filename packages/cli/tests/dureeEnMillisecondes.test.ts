import assert from 'node:assert/strict';
import test from 'node:test';
import { comparerAuTokenPublie } from '../../kit/src/lecteurs/comparaison-dtcg.mjs';
import { catalogueDepuisTokens } from '../../kit/src/controles/projection-dtcg';
import { feuilleDesTokens } from '../src/tokens-css.mjs';

// Un même fichier, une durée DTCG valide en millisecondes, lue par les trois lecteurs du dépôt.
const document = () => ({
  $extensions: { 'com.ucm.formatVersion': 4 },
  motion: { rapide: { $type: 'duration', $value: { value: 200, unit: 'ms' } } },
});

const verdictDeLaComparaison = () =>
  JSON.stringify(comparerAuTokenPublie({ nature: 'duree', secondes: 0.2 }, 'duration', { value: 200, unit: 'ms' }));

const valeurProjetee = () => {
  const { catalogue } = catalogueDepuisTokens(document());
  const variable = catalogue.variables.find((v) => v.nom.endsWith('rapide'));
  const modes = Object.values(variable?.valeurs ?? {}) as Array<{ valeur?: unknown }>;
  return modes[0]?.valeur;
};

const refusDeLaFeuille = (): string[] => (feuilleDesTokens(document()) as { refus: string[] }).refus;

test('la comparaison juge 200 ms égal à 0,2 s', () => {
  assert.match(verdictDeLaComparaison(), /egal/i);
});

test('attendu : la projection vers le catalogue lit la même durée que la comparaison (0,2 s)', () => {
  // Si la comparaison convertit les ms, la projection doit rendre 0,2 et non 200.
  assert.equal(valeurProjetee(), 0.2);
});

test('attendu : la feuille CSS ne refuse pas une durée que la comparaison accepte', () => {
  assert.deepEqual(refusDeLaFeuille().filter((texte) => /duration/.test(texte)), []);
});
