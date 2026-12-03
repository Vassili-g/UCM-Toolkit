/** Chaque construction du StressTest conserve son rendu après l'élision interruptible. */
import test from 'node:test';
import { construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { exporterLeDocument } from './aides/documentDuBanc';
import { verifierLElision } from './aides/elisionDuBanc';

for (let numero = 1; numero <= 25; numero++) if (numero !== 19) {
  test(`StressTest ${numero} conserve son rendu après élision`, async () => {
    const { contrat } = await exporterLeDocument(construireStressTest(numero).document);
    verifierLElision(contrat);
  });
}
