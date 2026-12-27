/**
 * Un layer tourné à 90° et étiré avec son parent par ses contraintes : `inset` étire sa largeur quand Figma étire sa hauteur. L'Exporter et
 * Architect demandent un layer dessiné sans rotation, et rien d'autre.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsGardablesDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { resolveSlotSize } from 'ucm-plugin-socle/src/composant/contract/nodeBindings';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { exporterLeDocument } from './aides/documentDuBanc';
import { alias, resolverFor } from './aides/nodesLitteraux';

/* eslint-disable @typescript-eslint/no-explicit-any */
const TOURNE = { rotation: 90, relativeTransform: [[0, 1, 50], [-1, 0, 80]] };
const droit = (x: number, y: number) => ({ rotation: 0, relativeTransform: [[1, 0, x], [0, 1, y]] });

/** Chaque variant reçoit un cadre libre de 300 × 200, qui porte une barre de 40 × 20. */
function dessin(barre: Record<string, unknown>): any {
  const doc: any = dessinerLaboratoire('effacement');
  for (const variant of ['v', 'v-bis']) {
    poserUnCalque(doc, variant, { id: `cadre-${variant}`, type: 'FRAME', name: 'Support', props: {
      layoutMode: 'NONE', width: 300, height: 200, layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FILL', fills: [peintureLaboratoire('depart')],
    } });
    poserUnCalque(doc, `cadre-${variant}`, { id: `barre-${variant}`, type: 'RECTANGLE', name: 'Barre', props: {
      width: 40, height: 20, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', fills: [peintureLaboratoire('contour')], ...barre,
    } });
  }
  return doc;
}

async function deLaBarre(barre: Record<string, unknown>): Promise<{ publies: string[]; dArchitect: string[] }> {
  const { contrat } = await exporterLeDocument(dessin(barre)) as any;
  const publies = (contrat.meta.diagnostics ?? []).map((d: any) => d.message).filter((m: string) => m.includes('« Barre »'));
  let dArchitect: string[] = [];
  await analyserLeDessin(dessin(barre), async ({ interne }: any) => {
    const { points, pertes } = constatsGardablesDuMoteur(interne);
    dArchitect = [...points, ...pertes].map(({ phrase }: any) => phrase).filter((m: string) => m.includes('« Barre »'));
  });
  return { publies, dArchitect };
}

const ATTENDU = 'Layer « Barre » : il est tourné à 90° et ses contraintes l’étirent avec son parent. Le développeur ne pourra pas étirer ce layer comme dans Figma. Remplacez-le par un layer dessiné sans rotation, puis réexportez.';

test('tourné et étiré : un seul constat dans l\'Exporter et dans Architect, et aucune variable réclamée', async () => {
  const lu = await deLaBarre({ ...TOURNE, constraints: { horizontal: 'STRETCH', vertical: 'MIN' } });
  assert.deepEqual(lu, { publies: [`${ATTENDU} Dans 2 variantes.`], dArchitect: [ATTENDU] });
});

test('tourné et étiré : une hauteur liée reste publiée, et le constat ne se répète pas', async () => {
  const cadre = { type: 'FRAME', id: 'cadre', name: 'Support', width: 300, height: 200, layoutMode: 'NONE', children: [], boundVariables: {} } as unknown as SceneNode;
  const barre = {
    type: 'RECTANGLE', id: 'barre', name: 'Barre', visible: true, width: 40, height: 20, ...TOURNE, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED',
    constraints: { horizontal: 'STRETCH', vertical: 'MIN' }, boundVariables: { height: alias('v-hauteur') },
  } as unknown as SceneNode;
  const avertissements: string[] = [];
  assert.deepEqual(await resolveSlotSize(barre, resolverFor({ 'v-hauteur': 'size.hauteur' }), avertissements, cadre), { height: '{size.hauteur}' });
  assert.deepEqual(avertissements, [ATTENDU]);
});

test('témoins : un layer droit étiré, et un layer tourné sans étirement, ne reçoivent pas ce constat', async () => {
  for (const barre of [
    { ...droit(40, 30), constraints: { horizontal: 'STRETCH', vertical: 'MIN' } },
    { ...TOURNE, constraints: { horizontal: 'MIN', vertical: 'MIN' } },
  ]) {
    const lu = await deLaBarre(barre);
      assert.deepEqual([...lu.publies, ...lu.dArchitect].filter((m) => m.includes('tourné à 90°')), []);
  }
});
