/**
 * La phrase qui précède l'analyse cite le composant entre guillemets : « d’StressTest » élidait devant une consonne. Une seule variante
 * s'écrit au singulier.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { TEXTES } from '../src/ui/textes';

const P = TEXTES.panneau;

test('le nom du composant suit « de » entre guillemets, sans élision', () => {
  assert.equal(P.avantAnalyse(3, 'StressTest'), 'Analyser lit les 3 variantes de « StressTest », leurs liaisons et leurs règles.');
  assert.equal(P.avantAnalyse(2, 'Alert'), 'Analyser lit les 2 variantes de « Alert », leurs liaisons et leurs règles.');
});

test('une seule variante s’écrit au singulier', () => {
  assert.equal(P.avantAnalyse(1, 'Icon'), 'Analyser lit la variante de « Icon », ses liaisons et ses règles.');
});
