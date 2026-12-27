/** La vue d'une occurrence nomme le glyphe que l'hôte y échange, et les autres occurrences gardent celui de la pièce. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { analyserLeDessin } from './generateur/analyse';
import { echanger, idDeCopie } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

/* eslint-disable @typescript-eslint/no-explicit-any */
function iconeGaucheDuRenvoi(contrat: any, nodeId: string): any {
  const renvoi = contrat.variants.flatMap((v: any) => v.pieces ?? []).find((r: any) => r.nodeId === nodeId);
  assert.ok(renvoi, `renvoi ${nodeId} absent`);
  const vue = contrat.variantViews[renvoi.view];
  const icones = contrat.viewIcons[vue.icons] ?? {};
  return Object.values<any>(icones).find((i) => JSON.stringify(i.slotPath) === JSON.stringify(['icone-gauche']));
}

test('témoin : sans échange par l’hôte, les deux occurrences montrent Lune', async () => {
  const { contrat } = await analyserLeDessin(dessinerLaboratoire('icones-bouton'));
  assert.equal(iconeGaucheDuRenvoi(contrat, 'pose')?.figmaName, 'Lune');
  assert.equal(iconeGaucheDuRenvoi(contrat, 'pose-bis')?.figmaName, 'Lune');
});

test('l’occurrence dont l’hôte remet le glyphe à Etoile publie une vue qui nomme Etoile', async () => {
  const doc: any = dessinerLaboratoire('icones-bouton');
  echanger(doc, idDeCopie('pose', idDeCopie('icone-gauche', 'glyphe-0')), 'etoile-maitre');
  const { contrat } = await analyserLeDessin(doc);
  // L'autre occurrence garde Lune.
  assert.equal(iconeGaucheDuRenvoi(contrat, 'pose-bis')?.figmaName, 'Lune');
  // L'occurrence `pose` montre Etoile dans Figma : sa vue ne doit pas annoncer Lune.
  const icone = iconeGaucheDuRenvoi(contrat, 'pose');
  assert.equal(icone?.figmaName, 'Etoile', `vue du renvoi pose : ${JSON.stringify(icone)}`);
});
