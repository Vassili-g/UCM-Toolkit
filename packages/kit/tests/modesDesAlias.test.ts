/** Les associations déclarées départagent les valeurs égales sans lire les noms. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as alias from '../src/controles/aliasEntreCollections.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null,
  collections: ['Source', 'Cible'].map(cle => ({ cle, nom: cle, role: null, etat: 'lue', modes: (cle === 'Source' ? ['a', 'b'] : ['m']).map(id => ({ id, nom: id })) })),
  variables: [{ cle: 's', nom: 'usage', collection: 'Source', type: 'FLOAT', etat: 'presente', valeurs: { a: { valeur: 12 }, b: { valeur: 12 } } },
    ...['x', 'y'].map(cle => ({ cle, nom: `palettes/${cle}/500`, collection: 'Cible', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: 12 } } }))],
};
const regle = { source: 'Source', cible: 'Cible', type: null };
const modesDesDossiers = [{ dossier: 'palettes/x', mode: 'a' }, { dossier: 'palettes/y', mode: 'b' }];
test('les associations départagent chaque mode et marquent la correction', () => {
  assert.equal(alias.controlerLesAliasAttendus(catalogue, [regle])[0].question?.candidats.length, 2);
  const c = alias.controlerLesAliasAttendus(catalogue, [{ ...regle, modesDesDossiers }])[0];
  assert.deepEqual(c.corrections?.map(c => c.apres.cle), ['x', 'y']);
  assert.equal(c.faits.parDossierDeMode, 'oui');
});
test('une association partielle garde la question entière', () => {
  const c = alias.controlerLesAliasAttendus(catalogue, [{ ...regle, modesDesDossiers: modesDesDossiers.slice(0, 1) }])[0];
  assert.equal(c.corrections, undefined);
  // La question garde les candidats communs à tous les modes, car une réponse pose la même variable dans chaque mode.
  assert.equal(c.question?.candidats.length, 2);
  assert.equal(c.faits.parDossierDeMode, undefined);
});
test('la lecture conserve les anciennes règles et écarte les associations invalides', () => {
  assert.deepEqual(alias.lireLesReglesDAlias([regle]), [regle]);
  assert.deepEqual(alias.lireLesReglesDAlias([{ ...regle, modesDesDossiers: [...modesDesDossiers, { mode: 'a' }, { dossier: 'x' }] }])[0].modesDesDossiers, modesDesDossiers);
});
test('le dossier proposé est le premier où les chemins diffèrent, et l’association vaut pour tout ce qu’il range', () => {
  const profond: CatalogueDeReference = { ...catalogue, variables: catalogue.variables.map(v => v.collection === 'Cible' ? { ...v, nom: `${v.cle}/palette/500` } : v) };
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(profond, [regle], alias.controlerLesAliasAttendus(profond, [regle])).map(r => r.dossiers), [['x', 'y']]);
  const c = alias.controlerLesAliasAttendus(profond, [{ ...regle, modesDesDossiers: [{ dossier: 'x', mode: 'a' }, { dossier: 'y', mode: 'b' }] }])[0];
  assert.deepEqual(c.corrections?.map(c => c.apres.cle), ['x', 'y']);
  // Deux candidats qui ne diffèrent que par leur dernier segment n'ont pas de dossier à associer.
  const plats: CatalogueDeReference = { ...catalogue, variables: catalogue.variables.map(v => v.collection === 'Cible' ? { ...v, nom: `palette/${v.cle}` } : v) };
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(plats, [regle], alias.controlerLesAliasAttendus(plats, [regle])).map(r => r.dossiers), [[]]);
});
test('les dossiers proposés viennent des questions', () => {
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(catalogue, [regle], alias.controlerLesAliasAttendus(catalogue, [regle])).map(r => r.dossiers), [['palettes/x', 'palettes/y']]);
  // Une règle déjà associée garde ses dossiers, pour que le designer puisse changer son choix.
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(catalogue, [{ ...regle, modesDesDossiers }], alias.controlerLesAliasAttendus(catalogue, [{ ...regle, modesDesDossiers }])).map(r => r.dossiers), [['palettes/x', 'palettes/y']]);
});
