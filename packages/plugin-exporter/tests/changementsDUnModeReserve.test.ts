/** Un mode nommé `__proto__` garde ses lectures dans les changements. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { collection, exporterLeFichier, variable } from './fichierDeVariables';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';

async function exporter(valeur: number) {
  const theme = collection('theme', 'Theme', ['Light', '__proto__'], 'Light');
  const exporte = await exporterLeFichier({ fichier: {
    collections: [theme], variables: [variable(theme, 'espace', 'espace', 'FLOAT', [8, valeur])], textStyles: [],
  } });
  return { document: JSON.parse(exporte.content), warnings: exporte.warnings };
}

test('les lectures du mode __proto__ restent dans l’aplati et la ligne du changement', async () => {
  const avant = await exporter(16);
  const apres = await exporter(20);
  assert.deepEqual(avant.warnings, []);
  assert.deepEqual(Object.keys(avant.document.theme.espace.$extensions['com.ucm.modes']), ['light', '__proto__']);
  const changements = comparerLesTokens(aplatirLesTokens(avant.document), aplatirLesTokens(apres.document));
  assert.equal(changements.length, 1);
  assert.equal(changements[0].mode, '__proto__');
  const lectureAvant = changements[0].avant?.a?.[changements[0].mode!];
  const lectureApres = changements[0].apres?.a?.[changements[0].mode!];
  assert.equal(typeof lectureAvant, 'string', 'la lecture publiée du mode __proto__ n’est pas un texte');
  assert.equal(lectureAvant, '16');
  assert.equal(lectureApres, '20');
});
