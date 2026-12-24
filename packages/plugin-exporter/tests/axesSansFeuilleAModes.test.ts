/** `com.ucm.axes` s'écrit seulement quand une feuille porte des modes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { alias, collection, rgba, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';

test('une couleur composée sans feuille à modes ne déclare pas les axes', () => {
  const c = collection('c', 'Tokens', ['Clair']);
  const fichier = avecDesCles({
    collections: [c], textStyles: [], variables: [
      variable(c, 'base', 'base', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8)]),
      variable(c, 'opacite', 'opacity/forte', 'FLOAT', [50]),
      variable(c, 'voile', 'voile', 'COLOR', [
        { color: alias('base'), opacity: alias('opacite') } as unknown as VariableValue,
      ]),
    ],
  });
  const sortie = construireLesTokens(lectureDuFichier(fichier));
  const document = JSON.parse(sortie.content);
  assert.deepEqual(sortie.warnings, []);
  assert.deepEqual(Object.keys(document.tokens.voile.$extensions), ['com.ucm.id', 'com.ucm.aliasOpacity']);
  assert.deepEqual(document.tokens.voile.$value, {
    colorSpace: 'srgb', components: [0.2, 0.3, 0.4], alpha: 0.4,
  });
  for (const feuille of [document.tokens.base, document.tokens.opacity.forte, document.tokens.voile]) {
    assert.equal('com.ucm.modes' in feuille.$extensions, false);
  }
  assert.equal('com.ucm.axes' in document.$extensions, false,
    'Une feuille avec aliasOpacity et sans modes ne doit pas créer com.ucm.axes.');
});
