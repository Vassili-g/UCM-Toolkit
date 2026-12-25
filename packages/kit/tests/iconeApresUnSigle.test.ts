/**
 * Un nom CamelCase à sigle terminé par `Icon` (`PDFIcon`, `SVGIcon`, `XIcon`) doit finir par un mot d'icône,
 * comme `ChevronIcon` (docstring de layers.ts ligne 6 et invariant referentiel.md ligne 25).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { estUneIcone, motDIconeCertainDansLeNom, motDIconeDansLeNom } from '../src/referentiel/layers.js';

const instance = (composant: string) => ({ nom: 'Leading', type: 'INSTANCE', instanceDe: { nom: composant, pilotee: null } });

test('témoins : ChevronIcon, PDF Icon et pdf-icon sont des icônes certaines', () => {
  for (const nom of ['ChevronIcon', 'PDF Icon', 'pdf-icon']) {
    assert.equal(motDIconeDansLeNom(nom), true, nom);
    assert.equal(motDIconeCertainDansLeNom(nom), true, nom);
    assert.equal(estUneIcone(instance(nom)), true, nom);
  }
});

test('un nom à sigle terminé par Icon finit par un mot d\'icône', () => {
  for (const nom of ['PDFIcon', 'SVGIcon', 'XIcon']) {
    assert.equal(motDIconeDansLeNom(nom), true, `motDIconeDansLeNom(${nom})`);
    assert.equal(motDIconeCertainDansLeNom(nom), true, `motDIconeCertainDansLeNom(${nom})`);
    assert.equal(estUneIcone(instance(nom)), true, `estUneIcone(${nom})`);
  }
});
