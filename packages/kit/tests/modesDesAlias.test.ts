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

test('les dossiers des candidats associent les modes dès le contrôle et restent configurables', () => {
  const automatique: CatalogueDeReference = { ...catalogue,
    collections: catalogue.collections.map(c => c.cle === 'Source' ? { ...c, modes: [{ id: 'a', nom: 'Atelier' }, { id: 'b', nom: 'Boreal' }] } : c),
    variables: catalogue.variables.map(v => v.collection === 'Cible' ? { ...v, nom: `Couleurs/${v.cle === 'x' ? 'atelier' : 'BOREAL'}/bleu/500` } : v),
  };
  const constats = alias.controlerLesAliasAttendus(automatique, [regle]);
  assert.deepEqual(constats[0].corrections?.map(c => c.apres.cle), ['x', 'y']);
  assert.equal(constats[0].faits.parDossierDeMode, 'oui');
  assert.equal(constats[0].question, undefined);
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(automatique, [regle], constats)[0], {
    ...regle, dossiers: ['Couleurs/BOREAL', 'Couleurs/atelier'],
    associations: [{ dossier: 'Couleurs/BOREAL', mode: 'b' }, { dossier: 'Couleurs/atelier', mode: 'a' }],
  });
  const refusee = { ...regle, modesDesDossiers: [] };
  const questions = alias.controlerLesAliasAttendus(automatique, [refusee]);
  assert.equal(questions[0].question?.candidats.length, 2);
  assert.equal(questions[0].corrections, undefined);
  assert.deepEqual(alias.corrigerLaQuestionDAlias(automatique, questions[0], 'x').map(c => c.apres.cle), ['x', 'x']);
  assert.deepEqual(alias.dossiersDesQuestionsDAlias(automatique, [refusee], questions)[0].associations,
    [{ dossier: 'Couleurs/BOREAL', mode: null }, { dossier: 'Couleurs/atelier', mode: null }]);
});

test('les associations découvertes servent aussi aux autres variables de la règle', () => {
  const partage: CatalogueDeReference = { ...catalogue,
    collections: catalogue.collections.map(c => c.cle === 'Source' ? { ...c, modes: [{ id: 'a', nom: 'Atelier' }, { id: 'b', nom: 'Boreal' }] } : c),
    variables: [12, 13, 14].map(valeur => ({ ...catalogue.variables[0], cle: `source${valeur}`, valeurs: { a: { valeur }, b: { valeur } } })),
  };
  for (const [valeur, dossiers] of [[12, ['Couleurs/atelier', 'Couleurs/boreal']], [13, ['Autres/atelier', 'Autres/boreal']], [14, ['Couleurs/atelier', 'Autres/boreal']]] as const) {
    for (const dossier of dossiers) partage.variables.push({ ...catalogue.variables[1], cle: `${valeur}/${dossier}`, nom: `${dossier}/bleu/500`, valeurs: { m: { valeur } } });
  }
  const dernier = alias.controlerLesAliasAttendus(partage, [regle]).find(c => c.faits.cle === 'source14')!;
  assert.deepEqual(dernier.corrections?.map(c => c.apres.cle), ['14/Couleurs/atelier', '14/Autres/boreal']);
  assert.equal(dernier.faits.parDossierDeMode, 'oui');
});
