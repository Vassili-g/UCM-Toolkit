import assert from 'node:assert/strict';
import test from 'node:test';
import { collection, exporterLeFichier, rgba, variable } from '../tests/fichierDeVariables';

test('un mode par défaut sans valeur ne produit qu’un avertissement de mode sans valeur', async () => {
  const theme = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const fond = variable(theme, 'fond', 'fond', 'COLOR', [undefined as never, rgba(0, 0, 0, 1)]);
  const exporte = await exporterLeFichier({ fichier: { collections: [theme], variables: [fond], textStyles: [] } });
  const phrases = exporte.warnings.filter((p) => p.includes('le mode « Clair » n’a pas de valeur'));
  console.log(JSON.stringify(exporte.warnings, null, 1));
  assert.equal(phrases.length, 1);
});

test('témoin : un mode non défaut sans valeur ne produit qu’un avertissement', async () => {
  const theme = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const fond = variable(theme, 'fond', 'fond', 'COLOR', [rgba(0, 0, 0, 1)]);
  const exporte = await exporterLeFichier({ fichier: { collections: [theme], variables: [fond], textStyles: [] } });
  const phrases = exporte.warnings.filter((p) => p.includes('le mode « Sombre » n’a pas de valeur'));
  assert.equal(phrases.length, 1);
});
