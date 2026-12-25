import assert from 'node:assert/strict';
import test from 'node:test';

import { departDe, ecrireHexa, profilPorteur, validerRecette, type Palette } from 'ucm-couleur';
import { ajouter, choisirLaBase, choisirLesIntensites, nouvellePalette, reglerTeinte } from '../src/edition';
import { recetteAuxPartsDe045 } from './recetteAuxPartsDe045';

const RECETTE = recetteAuxPartsDe045();
const BLEU: Palette = { ...nouvellePalette(RECETTE, 'p-0000001a', '#1E6FD9', 2)!, nom: 'Bleu' };

test('passer à une intensité une palette de base Soft réglée garde la référence et le départ', () => {
  const soft = choisirLaBase(RECETTE, BLEU, 'soft');
  assert.equal(profilPorteur(RECETTE, soft), 'soft');
  const reglee = reglerTeinte(RECETTE, soft, 'soft', 5);
  assert.equal(reglee.originale, BLEU.reference.toUpperCase());
  assert.notEqual(reglee.reference, BLEU.reference);
  const une = choisirLesIntensites(RECETTE, reglee, 1);
  const lue = validerRecette(ajouter(RECETTE, une));
  assert.ok('recette' in lue);
  assert.deepEqual(une.reglages?.teinte, { vivid: 5 });
  assert.equal(une.reference, reglee.reference, 'la référence ne change pas (Z10.5)');
  assert.equal(ecrireHexa(departDe(RECETTE, une)), ecrireHexa(departDe(RECETTE, reglee)), 'le départ reste l’originale');
});
