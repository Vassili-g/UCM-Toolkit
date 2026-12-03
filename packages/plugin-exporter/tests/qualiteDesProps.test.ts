/** Les définitions et chaque argument public se jugent hors du rendu à la pose. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { genererComposantAPieces } from '../../plugin-socle/tests/generateur/pieces';
import { tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import { exporterLeDocument } from './aides/documentDuBanc';
import { ecartsDesArguments, ecartsDesDefinitions } from './aides/qualiteDesProps';

for (let numero = 1; numero <= 25; numero++) {
  if (numero === 19) continue;
  test(`StressTest ${numero} garde ses définitions et répond à chaque argument`, async () => {
    const doc = construireStressTest(numero).document;
    const { contrat } = await exporterLeDocument(doc);
    assert.deepEqual(ecartsDesDefinitions(doc, contrat), []);
    const signatures = [...new Set(ecartsDesArguments(doc, contrat).map(e => `${e.identite}/${e.champ}/${JSON.stringify(e.attendu)}/${JSON.stringify(e.lu)}`))];
    assert.deepEqual(signatures, []);
  });
}

test('le juge voit un défaut, un type, une option et une valeur préférée altérés', async () => {
  const spec = { ...tirerSpec(1717, 1), anatomie: ['texte', 'piece-interne'], construction: ['direct'], variantes: 1, wrapperTaille: undefined };
  const doc = genererComposantAPieces(1717, spec, { famille: 'exposition' });
  const { contrat } = await exporterLeDocument(doc);
  assert.deepEqual(ecartsDesDefinitions(doc, contrat), []);
  assert.deepEqual(ecartsDesArguments(doc, contrat), []);
  for (const [cle, champ, valeur] of [['afficher', 'default', false], ['texte', 'type', 'boolean'], ['size', 'values', ['small']], ['glyphe', 'preferredValues', []]] as const) {
    const mute = structuredClone(contrat);
    mute.pieces.Cellule.props[cle][champ] = valeur;
    assert.ok(ecartsDesDefinitions(doc, mute).some(e => e.variant.includes(`props.${cle}.${champ}`)), `${cle}.${champ}`);
  }
});
