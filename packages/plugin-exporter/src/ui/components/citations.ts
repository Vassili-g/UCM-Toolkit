/**
 * Ce que la vue du composant cite : une mention du socle à la place du nom. La règle d'une mention vit dans le kit
 * (`mentions.ts`), son dessin dans `creerMention` : ce fichier la pose dans la vue.
 */
import type { Mention } from '@ucm-kit/core/referentiel';
import { creerListeDeMention, creerMention } from 'ucm-plugin-socle/src/ui/Mention';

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
