/** architect-ecriture-005 : une liste d'ignorés illisible n'est pas écrasée par un clic sur Ignorer ou Ne plus ignorer. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { ignorerUnConstat, ignorerUnRole, nePlusIgnorer, retablirUnRole } from '../src/ecriture/ignores';
import { atelierDEcriture } from './figmaDeTest';

const constat: Constat = { id: 'C32:nom', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { motif: 'nom-illisible' } };

for (const illisible of ['{"cle":"x"}', '["C1:a","C2:b"']) {
  for (const [nom, geste] of [
    ['ignorerUnConstat', (api: never) => ignorerUnConstat(api, constat, 'constat', 'Terme métier.')],
    ['nePlusIgnorer', (api: never) => nePlusIgnorer(api, 'C1:a')],
    ['ignorerUnRole', (api: never) => ignorerUnRole(api, 'surface/subtle', 'Raison.')],
    ['retablirUnRole', (api: never) => retablirUnRole(api, 'surface/subtle')],
  ] as const) {
    test(`${nom} sur une donnée illisible (${illisible}) refuse sans toucher à la clé`, () => {
      const a = atelierDEcriture();
      a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, illisible);
      const resultat = geste(a.api as never);
      assert.equal(a.api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer), illisible, 'la donnée illisible reste');
      assert.equal(resultat.ecrit, false);
    });
  }
}
