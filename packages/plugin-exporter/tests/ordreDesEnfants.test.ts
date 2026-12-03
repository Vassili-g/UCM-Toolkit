/** Une permutation de frères de noms différents doit rester visible au comparateur. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comparer } from '../../plugin-socle/tests/generateur/comparateur';
import { renduLu } from '../../plugin-socle/tests/generateur/lecture';
import { renduAttendu } from '../../plugin-socle/tests/generateur/verite';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';

test('permuter le texte et son icône change l’ordre sans changer leur identité', async () => {
  const doc = composantDuBanc(['texte', 'icone']);
  const { contrat } = await exporterLeDocument(doc);
  const v = contrat.variants[0];
  const arbre = contrat.viewStructures[contrat.variantViews[v.view].structure];
  assert.ok(arbre.children.length >= 2);
  const attendu = renduAttendu(doc, { variant: v.nodeId });
  assert.deepEqual(comparer(attendu, renduLu(contrat, v.nodeId), contrat.meta.diagnostics ?? []), []);
  arbre.children.reverse();
  const ecarts = comparer(attendu, renduLu(contrat, v.nodeId), contrat.meta.diagnostics ?? []);
  assert.ok(ecarts.some(e => e.champ === 'enfants'));
  assert.ok(ecarts.every(e => e.champ === 'enfants'));
});
