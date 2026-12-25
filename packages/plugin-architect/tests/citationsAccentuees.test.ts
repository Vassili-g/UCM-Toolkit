/** Une paire de Figma ou un chemin de token à lettres accentuées se cite en entier, ou reste du texte. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { morceauxDuTexte, versLesMorceaux } from '../src/ui/ignores/modele';

/** Recolle les morceaux : le texte d'origine doit se retrouver, et aucun morceau ne s'arrête au milieu d'un mot. */
function coupeAuMilieu(morceaux: ReturnType<typeof morceauxDuTexte>): string[] {
  const coupes: string[] = [];
  for (let rang = 1; rang < morceaux.length; rang += 1) {
    const precedent = morceaux[rang - 1];
    const courant = morceaux[rang];
    const fin = typeof precedent === 'string' ? precedent : 'variant' in precedent ? precedent.variant : 'chemin' in precedent ? precedent.chemin : '';
    const debut = typeof courant === 'string' ? courant : 'variant' in courant ? courant.variant : 'chemin' in courant ? courant.chemin : '';
    if (/[\p{L}\d]$/u.test(fin) && /^[\p{L}\d]/u.test(debut)) coupes.push(`${fin}|${debut}`);
  }
  return coupes;
}

test('une valeur de variante accentuée n’est pas coupée', () => {
  const morceaux = morceauxDuTexte('Le variant Style=Désactivé n’a pas de token.');
  assert.ok(!morceaux.some((m) => typeof m !== 'string' && 'variant' in m && m.variant === 'Style=D'), JSON.stringify(morceaux));
  assert.deepEqual(coupeAuMilieu(morceaux), [], JSON.stringify(morceaux));
});

test('une valeur « Très grand » n’est pas coupée après « Tr »', () => {
  const morceaux = morceauxDuTexte('Taille=Très grand manque.');
  assert.deepEqual(coupeAuMilieu(morceaux), [], JSON.stringify(morceaux));
});

test('un chemin à segment accentué se cite en entier ou reste du texte', () => {
  const morceaux = morceauxDuTexte('Le token colors/info/éclat est lié.');
  const chemins = morceaux.filter((m) => typeof m !== 'string' && 'chemin' in m).map((m) => (m as { chemin: string }).chemin);
  assert.ok(chemins.every((chemin) => chemin === 'colors/info/éclat'), JSON.stringify(morceaux));
});

test('la phrase rendue ne montre pas une mention « Style=D » suivie de « ésactivé »', () => {
  const contexte = { composant: 'Bouton', variants: [{ id: 'v1', nom: 'Style=Désactivé' }, { id: 'v2', nom: 'Style=Actif' }] };
  const rendus = versLesMorceaux('Le variant Style=Désactivé n’a pas de token.', contexte as never);
  const textes = rendus.map((m) => JSON.stringify(m));
  assert.ok(!textes.some((t) => t.includes('"ésactivé') || t.startsWith('{"texte":"ésactivé')), textes.join('\n'));
});
