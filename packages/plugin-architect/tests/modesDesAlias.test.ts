/** Les associations de palettes dans la Configuration et les corrections. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { bancDeLaConfiguration, envoyes } from './outils/configurationDeTest';
import { lireLesCorrections } from '../src/ui/structure/lecture';
import { controlerLesAliasAttendus, type CatalogueDeReference } from '@ucm-kit/core/controles';
test('Configuration montre les dossiers et range le mode choisi', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  const r = { source: 'S', cible: 'C', type: null };
  b.recevoir({ rangees: [r], proposees: [{ ...r, alias: 1, sur: 2 }], collectionsDesModes: [{ cle: 's', nom: 'S', modes: ['x', 'y'].map(id => ({ id, nom: id })) }], dossiersDesAlias: [{ ...r, dossiers: ['p/x', 'p/y'] }] });
  const selects = b.panneau().querySelectorAll('select');
  assert.deepEqual(selects.map(s => s.value), ['x', 'y']);
  // La proposition affichée est rangée sans attendre un geste.
  const premier = envoyes.find(e => JSON.stringify(e).includes('ranger-regles-d-alias'));
  assert.deepEqual((premier as { regles: { modesDesDossiers?: unknown }[] }).regles[0].modesDesDossiers, [{ dossier: 'p/x', mode: 'x' }, { dossier: 'p/y', mode: 'y' }]);
  selects[0].value = 'y'; selects[0].dispatchEvent(new Event('change'));
  assert.ok(JSON.stringify(envoyes.at(-1)).includes('ranger-regles-d-alias'));
  assert.ok(JSON.stringify(envoyes.at(-1)).includes('p/x'));
});
test('une correction par dossier arrive décochée, une correction exacte reste cochée', () => {
  const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null,
    collections: ['S', 'C'].map(cle => ({ cle, nom: cle, role: null, etat: 'lue', modes: [{ id: 'm', nom: 'm' }] })),
    variables: ['s', 'x', 'y'].map(cle => ({ cle, nom: `p/${cle}/500`, collection: cle === 's' ? 'S' : 'C', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 12 } } })),
  };
  const constats = controlerLesAliasAttendus(catalogue, [{ source: 'S', cible: 'C', type: null, modesDesDossiers: [{ dossier: 'p/x', mode: 'm' }] }]);
  const noms = { nom: () => null, cle: () => null };
  const lire = () => lireLesCorrections(constats.flatMap(c => c.corrections ?? []), noms, constats).modes[0].cocheeParDefaut;
  assert.equal(lire(), false);
  delete constats[0].faits.parDossierDeMode;
  assert.equal(lire(), true);
});
