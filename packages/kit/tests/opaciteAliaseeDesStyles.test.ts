/** Une opacité aliasée se lit pour choisir la variable d'un style et juger une couleur transparente. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesStyles } from '../src/controles/styles.js';
import { controlerLesCouleursTransparentes } from '../src/controles/jeuxDeStyles.js';
import { fractionDeLOpacite, type CatalogueDeReference } from '../src/controles/catalogue.js';

const catalogue = (pourcentage: number): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'c', nom: 'Couleurs', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Mode' }] }],
  variables: [
    { cle: 'rouge', nom: 'rouge', collection: 'c', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: { r: 1, g: 0, b: 0, a: 1 }, opacite: { alias: 'alpha' } } } },
    { cle: 'alpha', nom: 'alpha', collection: 'c', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: pourcentage } } },
  ],
});

test('la règle commune lit alpha=50 comme 0.5', () => {
  assert.equal(fractionDeLOpacite(catalogue(50), { alias: 'alpha' }, () => 'm'), 0.5);
});

test('C95 propose rouge (opacité aliasée 50 %) pour une ombre rouge à 0,5', () => {
  const constats = controlerLesStyles({
    catalogue: catalogue(50), architecture: 'libre',
    styles: [{ sorte: 'ombre', id: 's', nom: 'Ombre', effets: [{ type: 'DROP_SHADOW', couleur: { r: 1, g: 0, b: 0, a: 0.5 }, liees: [] }] }],
  });
  const candidats = constats[0]?.champsDeStyle?.find((c) => c.cle === 'couleur')?.candidats.map((c) => c.cle) ?? [];
  assert.deepEqual(candidats, ['rouge']);
});

test('une couleur dont l’opacité aliasée vaut 0 est signalée transparente', () => {
  assert.deepEqual(controlerLesCouleursTransparentes(catalogue(0)).map((c) => c.faits.cle), ['rouge']);
});
