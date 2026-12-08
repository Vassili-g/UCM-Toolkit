/** Architect sélectionne les calques du maître que le moteur localise. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { localisationsDe, partiesDe } from '../../plugin-socle/src/composant/contract/localisation';
import { occurrence, pointsDuContour } from '../../plugin-socle/tests/aides/calquesDePiece';

test('le constat de contour reçoit le calque du maître dans ses layers', async () => {
  const warnings = await pointsDuContour([occurrence()]);
  const constats = constatsDuMoteur({ warnings, parties: partiesDe(warnings), localisations: localisationsDe(warnings) });
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].layers, ['1:2']);
  assert.deepEqual(constats[0].variants, []);
});
