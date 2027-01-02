/** Une étiquette de mesure et la mention d'un mode gardent les noms que le designer a saisis, même avec « en » ou une virgule. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { etiquetteDUnMode, mentionDuModeNomme, modesDeLEtiquette, texteDeLaMention } from '../src/referentiel/mentions-de-noms.js';

test('un nom de mode s’affiche tel quel', () => {
  for (const nom of ['Clair en veille', 'Sombre en veille', 'Dark, compact', 'Dark']) assert.equal(texteDeLaMention(mentionDuModeNomme(nom)!), nom);
});

test('une étiquette se relit sans perte, quels que soient les noms de la collection et du mode', () => {
  const noms = ['Theme', 'Couleurs en ligne', 'Dark, compact', 'Clair en veille', 'a en en b', 'fin en', 'en', 'en ligne', 'en en Light'];
  for (const collection of noms) {
    for (const mode of noms) assert.deepEqual(modesDeLEtiquette(etiquetteDUnMode(collection, mode)), [{ collection, mode }]);
  }
  const deux = [etiquetteDUnMode('Couleurs en ligne', 'Light'), etiquetteDUnMode('Theme', 'Dark, compact')].join(', ');
  assert.deepEqual(modesDeLEtiquette(deux), [{ collection: 'Couleurs en ligne', mode: 'Light' }, { collection: 'Theme', mode: 'Dark, compact' }]);
});

// Régression referentiel-vocabulaire-024
test('une collection terminée par une virgule se relit sans perte', () => {
  assert.deepEqual(modesDeLEtiquette(etiquetteDUnMode('Theme,', 'Dark')), [{ collection: 'Theme,', mode: 'Dark' }]);
});
