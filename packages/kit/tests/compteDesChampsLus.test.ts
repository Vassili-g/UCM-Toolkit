/** Le compte d'un champ de style ne porte que sur les jeux où il se lit. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { compterLesChamps, jeuxDeStyles, type StyleDeTexteLu } from '../src/controles/index.js';

const style = (nom: string, plus: Partial<StyleDeTexteLu> = {}): StyleDeTexteLu => ({
  sorte: 'texte', id: `S:${nom}`, nom, famille: 'Inter', graisse: 'Bold', taille: 16, interligne: { unite: 'PIXELS', valeur: 24 }, espacement: { unite: 'PIXELS', valeur: 0 }, liees: [], ...plus,
});

test('le dénominateur du compte d’un champ ne compte que les jeux où ce champ se lit', () => {
  const styles = [
    style('Bureau/Titre/Grand', { taille: 40 }), style('Mobile/Titre/Grand', { taille: 32 }),
    style('Bureau/Titre/Moyen', { taille: 28 }), style('Mobile/Titre/Moyen', { taille: 24 }),
    style('Bureau/Titre/Petit', { taille: 20 }), style('Mobile/Titre/Petit', { taille: undefined }),
  ];
  const jeux = jeuxDeStyles(styles);
  assert.equal(jeux.length, 3);
  const taille = compterLesChamps(jeux).find(({ cle }) => cle === 'taille')!;
  assert.equal(taille.differents, 2);
  assert.equal(taille.identiques, 0);
  assert.equal(taille.sur, 2, 'SPEC : « sur ceux dont il se lit » ; le jeu Titre/Petit, sans taille lisible, ne compte pas');
});
