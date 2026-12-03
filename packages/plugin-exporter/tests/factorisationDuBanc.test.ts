/** Les mutations de forme prouvent le jugement des catalogues, indépendamment du rendu à la pose. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { exporterLeDocument } from './aides/documentDuBanc';
import { verifierLaFactorisation } from './lois';

test('les catalogues refusent une entrée inutile, identique ou pendante', async () => {
  const { contrat } = await exporterLeDocument(construireStressTest(1).document);
  verifierLaFactorisation(contrat, 'base');
  const inutile = structuredClone(contrat);
  inutile.samples.inutile = { args: { invente: true } };
  assert.throws(() => verifierLaFactorisation(inutile, 'mutation'), /inutilisé/);
  const identique = structuredClone(contrat);
  identique.variantViews.copie = { ...identique.variantViews[contrat.variants[0].view] };
  identique.variants[0].view = 'copie';
  identique.variants.push({ ...identique.variants[0], view: contrat.variants[0].view });
  assert.throws(() => verifierLaFactorisation(identique, 'mutation'), /identique/);
  const pendante = structuredClone(contrat);
  pendante.pieces.Cellule.variants[0].view = 'absente';
  assert.throws(() => verifierLaFactorisation(pendante, 'mutation'), /ne se résout pas/);
});

for (let numero = 1; numero <= 25; numero++) if (numero !== 19) {
  test(`StressTest ${numero} partage ses catalogues sans entrée inutilisée`, async () => {
    const { contrat } = await exporterLeDocument(construireStressTest(numero).document);
    verifierLaFactorisation(contrat, `StressTest ${numero}`);
  });
}
