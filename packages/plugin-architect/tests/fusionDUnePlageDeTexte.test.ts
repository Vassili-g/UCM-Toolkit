/** Une plage de texte liée hors d'une peinture refuse la fusion au lieu de garder la variable retirée. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { fusionnerLesVariables, type ApiDeStructure, type DemandeDeFusion } from '../src/ecriture/structure';
import type { PortDeRegles } from '../src/ecriture/journal';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const CLAIR = 'm-light';
const SOMBRE = 'm-dark';
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const aliasPartout = (id: string) => ({ [CLAIR]: alias(id), [SOMBRE]: alias(id) });
const theme = (id: string, nom: string, vers: string): VariableDEcriture =>
  ({ id, key: `k-${id.slice(2)}`, name: nom, scopes: [], collection: 'C:3', valuesByMode: aliasPartout(vers) });

const locales = (): VariableDEcriture[] => [
  theme('V:1', 'primary/surface/background', 'V:10'),
  theme('V:2', 'primary/surface/bg', 'V:11'),
  { id: 'V:10', key: 'k-10', name: 'brands/primary/light/50', scopes: [], collection: 'C:2', valuesByMode: {} },
  { id: 'V:11', key: 'k-11', name: 'brands/primary/light/100', scopes: [], collection: 'C:2', valuesByMode: {} },
];

const DEMANDE: DemandeDeFusion = { garde: { cle: 'k-1', nom: 'primary/surface/background' }, autres: [{ cle: 'k-2', nom: 'primary/surface/bg' }] };

test('une plage de texte liée à la retirée hors peinture est réécrite ou refuse la fusion', async () => {
  const a = atelierDEcriture({ locales: locales() });
  const donnees = new Map<string, string>();
  const port: PortDeRegles = {
    cles: () => [...donnees.keys()],
    lire: (cle) => donnees.get(cle) ?? '',
    ecrire: (cle, texte) => { donnees.set(cle, texte); },
    effacer: (cle) => { donnees.delete(cle); },
  };
  a.layer('L2', 'TEXT', {
    name: 'Titre',
    segments: [{ start: 0, end: 5, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }], boundVariables: { fontSize: alias('V:2') } }],
  });
  let rang = 0;
  const rendu = await fusionnerLesVariables(DEMANDE, { api: a.api as unknown as ApiDeStructure, stockage: port, heure: () => 'h', lot: () => `lot${rang++}` });
  const layer = a.api.root.findAll((noeud) => (noeud as { id: string }).id === 'L2')[0] as Record<string, any>;
  const encoreLiee = JSON.stringify(layer.segments).includes('"V:2"');
  // Soit la fusion refuse, soit elle est écrite et la plage ne vise plus la retirée.
  if (rendu.ecrite) {
    assert.equal(encoreLiee, false, `fusion rendue écrite (${JSON.stringify(rendu)}) mais la plage garde fontSize = alias V:2`);
  } else {
    assert.equal(rendu.motif, 'non-pris-en-charge');
  }
});
