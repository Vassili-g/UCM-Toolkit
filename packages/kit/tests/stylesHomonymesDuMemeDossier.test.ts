/** Deux styles de même nom dans le même dossier ne forment pas un jeu de styles. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesJeuxDeStyles, jeuxDeStyles, type StyleDeTexteLu } from '../src/controles/index.js';

const style = (id: string, nom: string, taille: number): StyleDeTexteLu => ({
  sorte: 'texte', id, nom, famille: 'Inter', graisse: 'Bold', taille, interligne: { unite: 'PIXELS', valeur: 24 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [],
});

const styles = [style('a', 'Bureau/Titre', 16), style('b', 'Bureau/Titre', 20), style('c', 'Mobile/Corps', 16)];

test('deux styles du même dossier ne forment aucun jeu', () => {
  assert.deepEqual(jeuxDeStyles(styles).map(({ nom, dossiers }) => [nom, dossiers]), []);
});

test('aucun C63 de divergence entre dossiers pour deux styles du même dossier', () => {
  const constats = controlerLesJeuxDeStyles(styles, { champs: ['taille'], espaces: false, exceptions: [] });
  assert.deepEqual(constats.map(({ id }) => id), []);
});
