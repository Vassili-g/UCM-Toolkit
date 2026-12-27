/** La ligne « N règles d’alias s’appliquent dans ce fichier » en tête d'Alias : elle se dit une fois, et son bouton ouvre les règles. */
import { TEXTES_ALIAS as T } from '../textes/alias';
import { creerBoutonTexte } from '../tokens/cochage';

export function creerLaRegleDuFichier(nombre: number, ouvrir?: () => void): HTMLElement {
  const ligne = document.createElement('p');
  ligne.className = 'section-regle';
  ligne.append(T.regle(nombre));
  if (ouvrir) {
    const bouton = creerBoutonTexte(T.modifier, ouvrir);
    bouton.setAttribute('aria-label', T.modifierLesRegles);
    ligne.append(' ', bouton);
  }
  return ligne;
}
