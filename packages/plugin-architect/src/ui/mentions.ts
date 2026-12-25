/**
 * Ce que les cartes d'Architect posent des mentions du kit dans le DOM : la liste dépliable d'une mention à plusieurs variantes, en frère de
 * la phrase qui la porte. La règle d'une mention (valeurs communes, préfixe de propriété, porteurs, modes) est dans `mentions.ts` du kit, le
 * dessin dans `creerMention` du socle, et la construction d'une mention depuis des noms (variants, layer, modes) dans `mentions-de-noms.ts`
 * du kit, que ce fichier reprend. Le layer d'un constat n'est pas relu ici : le sandbox calcule sa mention (`mentionsDesConstats.ts`).
 */
import { mentionDeMode, type Mention } from '@ucm-kit/core/referentiel';
import { creerListeDeMention, creerMention } from 'ucm-plugin-socle/src/ui/Mention';

/** Les mentions qu'on construit depuis des noms (variants, layer connu par son nom, modes d'une mesure) sont dans le kit : ses phrases de constat les emploient aussi. */
export { jeuDeMention, mentionDesModes, mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, mentionDuModeNomme, modesDeLEtiquette, texteDeLaMention } from '@ucm-kit/core/referentiel';

/**
 * Pose une mention dans `parent`. Une mention à plusieurs variantes est un bouton dont la liste se pose ailleurs, en frère de la phrase :
 * la liste rejoint `listes`, que l'appelant place après la ligne qui porte la mention.
 */
export function poserUneMention(parent: Element | DocumentFragment, mention: Mention, listes: HTMLElement[]): void {
  const element = creerMention(mention);
  parent.append(element);
  const liste = creerListeDeMention(mention, element);
  if (liste) listes.push(liste);
}
