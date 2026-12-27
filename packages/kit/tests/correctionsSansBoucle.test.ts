/** Les corrections d'une même analyse ne ferment ensemble aucune boucle d'alias. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesPairesDeGroupes } from '../src/controles/pairesDeGroupes.js';
import type { CatalogueDeReference, VariableDuCatalogue } from '../src/controles/catalogue.js';

const variable = (cle: string, nom: string, valeur: { alias: string } | { valeur: number }): VariableDuCatalogue => ({
  cle, nom, collection: 'c', type: 'FLOAT', etat: 'presente', valeurs: { m: valeur },
});

test('les corrections d’une même analyse, appliquées ensemble, ne ferment aucune boucle d’alias', () => {
  const catalogue: CatalogueDeReference = {
    version: 1, library: null, architecture: 'libre',
    collections: [{ cle: 'c', nom: 'Mode', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Défaut' }] }],
    variables: [
      variable('ax', 'clair/x', { alias: 'by' }),
      variable('ay', 'clair/y', { alias: 'bx' }),
      variable('bx', 'sombre/x', { valeur: 10 }),
      variable('by', 'sombre/y', { valeur: 20 }),
    ],
  };
  const constats = controlerLesPairesDeGroupes(catalogue, [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] }]);
  const corrections = constats.flatMap(c => c.corrections ?? []);
  const cibles = new Map<string, string>();
  for (const v of catalogue.variables) { const e = v.valeurs!.m; if ('alias' in e) cibles.set(v.cle, e.alias); }
  for (const c of corrections) cibles.set(c.cible.variable!, c.apres.cle!);
  for (const depart of cibles.keys()) {
    const vus = new Set<string>();
    let courante: string | undefined = depart;
    while (courante !== undefined) {
      assert.ok(!vus.has(courante), `boucle après application conjointe : ${[...vus, courante].join(' -> ')}`);
      vus.add(courante);
      courante = cibles.get(courante);
    }
  }
});
