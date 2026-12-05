/**
 * Ce que la carte du composant cite : une mention du socle à la place du nom, et des morceaux de texte qui portent des mentions.
 * La règle d'une mention vit dans le kit (`mentions.ts`), son dessin dans `creerMention` : ce fichier les pose dans la carte.
 */
import type { Mention } from '@ucm-kit/core/referentiel';
import { creerListeDeMention, creerMention } from 'ucm-plugin-socle/src/ui/Mention';
import type { MorceauDeTexte } from '../../cible';

/**
 * Remplace le contenu de `nom` par la mention. Rend la liste que le bouton d'une mention à plusieurs variantes déplie, ou `null` :
 * l'appelant la place comme frère de `nom`.
 */
export function ecrireLaCible(nom: HTMLElement, mention: Mention): HTMLElement | null {
  nom.replaceChildren();
  const rendue = creerMention(mention);
  nom.append(rendue);
  return creerListeDeMention(mention, rendue);
}

/** Remplace le contenu de `phrase` par ses morceaux : le texte tel quel, la mention dessinée par le socle. */
export function ecrireLesMorceaux(phrase: HTMLElement, morceaux: readonly MorceauDeTexte[]): void {
  phrase.replaceChildren();
  for (const morceau of morceaux) {
    phrase.append('texte' in morceau ? document.createTextNode(morceau.texte) : creerMention(morceau.mention));
  }
}
