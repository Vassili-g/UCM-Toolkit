import assert from 'node:assert/strict';
import test from 'node:test';

import { jugerLeDepot } from '../src/depot';
import type { DepotLu, RepositoryArtifact } from '../src/depot';

const contrat = (exportedAt: string, taille = 'md') => JSON.stringify({
  name: 'IconButton',
  meta: { exportedAt, figma: { nodeId: '12:34', fileName: 'Design System' } },
  props: { size: taille },
}, null, 2);

const depot = (contenu: string): DepotLu => ({
  etat: 'lu',
  layout: { components: 'design/contrats', tokens: 'design/tokens.json', source: 'ucm.config.json' as DepotLu['layout']['source'] },
  path: 'design/contrats/IconButton/IconButton.contract.json',
  ouLaBase: 'branche main',
  surLaBase: { contenu, version: { sha: 'abc' } as never },
  enVol: [],
  historique: null,
});

const artefact = (content: string): RepositoryArtifact => ({ kind: 'component', filename: 'IconButton.contract.json', content, warnings: [] });

test('témoin : sans BOM, un réexport de même identité ne refuse pas', () => {
  const jugement = jugerLeDepot(depot(contrat('2026-01-01T00:00:00Z')), artefact(contrat('2026-12-24T00:00:00Z', 'lg')));
  assert.equal(jugement.refus, null);
});

test('un contrat du dépôt avec BOM et la même identité n\'est pas une collision', () => {
  const jugement = jugerLeDepot(depot('\uFEFF' + contrat('2026-01-01T00:00:00Z')), artefact(contrat('2026-12-24T00:00:00Z', 'lg')));
  assert.equal(jugement.refus, null);
});

test('un contrat du dépôt avec BOM et le même contenu est un jumeau', () => {
  const jugement = jugerLeDepot(depot('\uFEFF' + contrat('2026-01-01T00:00:00Z')), artefact(contrat('2026-12-24T00:00:00Z')));
  assert.notEqual(jugement.jumeau, null);
});
