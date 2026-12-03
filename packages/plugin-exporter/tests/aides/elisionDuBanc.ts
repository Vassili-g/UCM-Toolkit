/** Le parcours interruptible d'élision conserve son entrée et le rendu de chaque propriétaire. */
import assert from 'node:assert/strict';
import { contratDeLaPiece } from '@ucm-kit/core/lecteurs';
import { CATALOGUES_DE_VUES, elideContractParEtapes } from 'ucm-plugin-socle/src/composant/contract/elideNeutrals';
import { adressesDesOccurrences, renduLu } from '../../../plugin-socle/tests/generateur/lecture';
import { egaux } from '../../../plugin-socle/tests/generateur/rendu';

export function verifierLElision(contrat: any): void {
  const avant = JSON.stringify(contrat);
  const calcul = elideContractParEtapes(contrat, CATALOGUES_DE_VUES);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  assert.equal(JSON.stringify(contrat), avant, "l'élision a modifié son entrée pendant un arrêt");
  const apres: any = etape.value;
  for (const cle of [undefined, ...Object.keys(contrat.pieces ?? {})]) {
    const a = cle === undefined ? contrat : contratDeLaPiece(contrat, cle);
    const b = cle === undefined ? apres : contratDeLaPiece(apres, cle);
    for (const v of a.variants) {
      for (const occurrence of [undefined, ...adressesDesOccurrences(a, v.nodeId).map(adresse => ({ adresse }))]) {
        const renduAvant = renduLu(a, v.nodeId, occurrence);
        const renduApres = renduLu(b, v.nodeId, occurrence);
        assert.ok(egaux(renduAvant, renduApres), `élision de ${cle ?? 'hôte'}, ${v.nodeId}, ${JSON.stringify(occurrence)}`);
      }
    }
  }
}
