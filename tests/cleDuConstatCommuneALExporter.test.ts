/** Architect et l'Exporter relisent les mêmes identifiants rangés dans le fichier. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLES_D_ARCHITECT } from '@ucm-kit/core/referentiel';
import { constatsDuMoteur } from '../packages/plugin-architect/src/constatsDuMoteur';
import { pointsGardesDuMoteur } from '../packages/plugin-exporter/src/pointsGardes';
import { moteurAvec, point } from '../packages/plugin-architect/tests/outils/moteurDeTest';

test('un C42 gardé dans Architect est reconnu par l’Exporter', () => {
  const moteur = moteurAvec([point('proprietes', '« Button-a-exposer » n’est que dans 1 variant sur 3 : « Variant=Info ».')], { 0: ['v1'] });
  const [constat] = constatsDuMoteur(moteur);
  const root = { getSharedPluginData: (_espace: string, cle: string) => JSON.stringify(cle === CLES_D_ARCHITECT.ignorer ? [constat.id] : { [constat.id]: { garde: true, date: '2026-12-18' } }) };
  const [garde] = pointsGardesDuMoteur(moteur, root);
  assert.equal(garde.id, constat.id);
  assert.equal(garde.titre, constat.faits.titre);
  assert.equal(garde.impact, constat.faits.impact);
  assert.equal(pointsGardesDuMoteur(moteur, { getSharedPluginData: () => '[]' }).length, 0);
  const ignore = { getSharedPluginData: (_espace: string, cle: string) => JSON.stringify(cle === CLES_D_ARCHITECT.ignorer ? [constat.id] : { [constat.id]: { texte: 'Choix du designer.', date: '2026-12-18' } }) };
  assert.deepEqual(pointsGardesDuMoteur(moteur, ignore), []);
});
