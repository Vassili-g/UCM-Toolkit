import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { releveTerme, releveFiche } = require('../galerie/recherche/donnees.cjs');
const { renommagesInterface } = require('../galerie/nomenclature/donnees.cjs');
const { releveIntencial } = require('../galerie/etats/nomenclature.cjs');

const interfaceDe = (releve: any) => releve.variables.filter((v: any) => v.collection === 'interface');

test('le relevé de base et releveFiche comptent 66 variables dans Interface, comme le bilan', () => {
  assert.equal(renommagesInterface.collections[0].nombre, 66);
  assert.equal(interfaceDe(releveIntencial()).length, 66);
  assert.equal(interfaceDe(releveFiche()).length, 66);
});

test('releveTerme garde les 66 variables de Interface (55 avec un terme de fond, 11 sans)', () => {
  const releve = releveTerme();
  const collection = releve.collections.find((c: any) => c.id === 'interface');
  const variables = interfaceDe(releve);
  assert.equal(collection.variables.length, 66, `la collection range ${collection.variables.length} identifiants`);
  assert.equal(variables.length, 66, `le relevé porte ${variables.length} variables d'Interface`);
  const sansTerme = variables.filter((v: any) => !/\/(background|bg|back)\//.test(v.nom));
  assert.equal(sansTerme.length, 11, `${sansTerme.length} variables sans terme`);
});
