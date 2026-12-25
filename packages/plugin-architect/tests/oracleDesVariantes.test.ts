import assert from 'node:assert/strict';
import test from 'node:test';

import { mesurerLeCas } from '../scripts/stress/f8-analyse/cas';
import { operateursLectures } from '../scripts/stress/f8-analyse/operateursLectures';
import { DIT, JAMAIS_N_SUR_N } from '../scripts/stress/f8-analyse/seance';
import { TEXTES_ANALYSE } from '../src/ui/textes/analyse';

test('DIT.budget reconnaît la phrase que le produit écrit pour des variantes non lues', () => {
  const phrase = TEXTES_ANALYSE.panneauDesConstats.partielleCauses.variants(35, 36);
  console.log('phrase :', phrase);
  assert.match(phrase, DIT.budget);
});

test('JAMAIS_N_SUR_N refuse « N variantes sur N »', () => {
  assert.match('Le moteur a lu 12 variantes sur 12.', JAMAIS_N_SUR_N);
});

test('N7-6 : aucun écart « l’écran ne dit pas » sur le budget', async () => {
  const cas = operateursLectures().find((candidat) => candidat.id === 'N7-6')!;
  console.log(cas.entree.description);
  const resultat = await mesurerLeCas(cas);
  console.log(resultat.exception ?? '', JSON.stringify(resultat.ecarts));
  assert.equal(resultat.exception, undefined);
  assert.deepEqual(resultat.ecarts.filter((ecart) => ecart.detail.includes('ne dit pas /a lu')), []);
});
