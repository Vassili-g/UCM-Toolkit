import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

const contient = (enfants: any[] | undefined, chemin: readonly string[]): boolean => {
  if (chemin.length === 0) return true;
  const slot = (enfants ?? []).find((enfant) => enfant.slot === chemin[0]);
  return slot !== undefined && contient(slot.children, chemin.slice(1));
};

test('une perte regroupée ne désigne à Architect que les variantes dont la vue contient son adresse (FORMAT §2.11)', async () => {
  await analyserLeDessin(dessinerLaboratoire('perte-regroupee'), async ({ interne, contrat }) => {
    const regroupees = contrat.meta.diagnostics.filter((d: any) => d.contractPath === 'pieces.Cellule.variants' && Array.isArray(d.slotPath) && d.slotPath.length > 0);
    assert.ok(regroupees.length > 0, 'le dessin publie au moins une perte regroupée');
    const variantes = contrat.pieces.Cellule.variants as any[];
    for (const diagnostic of regroupees) {
      // La règle du lecteur : garder, dans l'ordre du tableau, les variantes dont la structure contient slotPath.
      const attendues = variantes
        .filter((v) => contient(contrat.viewStructures[contrat.variantViews[v.view].structure].children, diagnostic.slotPath))
        .map((v) => v.nodeId);
      assert.match(diagnostic.message, new RegExp(`Dans ${attendues.length} variantes`));
      const point = (interne.pertesDesPieces ?? []).find((p: any) => p.phrase === diagnostic.message);
      assert.ok(point, `un point pour « ${diagnostic.message.slice(0, 60)} »`);
      assert.deepEqual([...point.variants].sort(), [...attendues].sort(), `variantes du point pour ${JSON.stringify(diagnostic.slotPath)}`);
    }
  });
});
