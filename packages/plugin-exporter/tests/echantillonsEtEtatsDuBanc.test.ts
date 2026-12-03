/** Les échantillons et les modèles d'états du StressTest s'accordent avec leur dessin. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { exporterLeDocument } from './aides/documentDuBanc';
import { ecartsDesEchantillonsEtEtats } from './aides/echantillonsEtEtats';
import { calqueDe, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';

for (let numero = 1; numero <= 25; numero++) if (numero !== 19) {
  test(`StressTest ${numero} garde ses échantillons et ses états`, async () => {
    const doc = construireStressTest(numero).document;
    const { contrat } = await exporterLeDocument(doc);
    assert.deepEqual(ecartsDesEchantillonsEtEtats(doc, contrat), []);
  });
}

test('un état supprimé ou un sélecteur changé ne passent pas le juge', async () => {
  const doc = construireStressTest(1).document;
  const { contrat } = await exporterLeDocument(doc);
  delete contrat.pieces.Pastille.stateModel.states.default;
  contrat.pieces.Pastille.stateModel.states.hover.selector = ':active';
  assert.equal(ecartsDesEchantillonsEtEtats(doc, contrat).length, 2);
});

test('un argument d’échantillon ne masque pas un dessin visible', async () => {
  const doc = construireStressTest(1).document;
  calqueDe(doc, doc.selection[0]).props.componentPropertyDefinitions['VoirFond#97:0'] = { type: 'BOOLEAN', defaultValue: true };
  poserUnCalque(doc, 'v', { id: 'fond-pilote', name: 'Fond piloté', type: 'RECTANGLE', props: { visible: true, componentPropertyReferences: { visible: 'VoirFond#97:0' } } });
  const { contrat } = await exporterLeDocument(doc);
  contrat.samples[contrat.variants[0].sample].args.voirFond = false;
  assert.ok(ecartsDesEchantillonsEtEtats(doc, contrat).some(e => e.variant.endsWith('Fond piloté#0.visible')));
});
