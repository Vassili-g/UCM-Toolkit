/** Un relevé qui fait disparaître le groupe ouvert ramène la navigation sur sa collection (doc de poserReleve, etat.ts:203-206). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { etatInitial, poserReleve, variablesAffichees } from '../src/ui/etat';
import { constructeur, couleur } from '../tests/fixtures';

function releve(noms: readonly string[], revision: number) {
  const c = constructeur('Vue');
  c.collection('C1', 'collection C1', ['Clair']);
  noms.forEach((nom, rang) => c.variable(`v:${rang}`, 'C1', nom, 'COLOR', { Clair: couleur('#FFFFFF') }, { cle: `cle:${rang}` }));
  return c.releve(revision);
}

test('le groupe ouvert disparu au relevé suivant laisse la collection ouverte, sans groupe', () => {
  const etat = etatInitial();
  poserReleve(etat, releve(['surface/a', 'surface/b'], 1));
  etat.position = { ...etat.position, collection: 'C1', groupe: ['surface'] };
  assert.equal(variablesAffichees(etat, () => '').length, 2);
  poserReleve(etat, releve(['fond/a', 'fond/b'], 2));
  assert.equal(etat.position.collection, 'C1');
  assert.deepEqual(etat.position.groupe, [], 'le groupe « surface » n’existe plus');
  assert.equal(variablesAffichees(etat, () => '').length, 2);
});

test('le groupe ouvert qui existe encore reste ouvert', () => {
  const etat = etatInitial();
  poserReleve(etat, releve(['surface/a', 'fond/b'], 1));
  etat.position = { ...etat.position, collection: 'C1', groupe: ['surface'] };
  poserReleve(etat, releve(['surface/a', 'fond/c'], 2));
  assert.deepEqual(etat.position.groupe, ['surface']);
});
