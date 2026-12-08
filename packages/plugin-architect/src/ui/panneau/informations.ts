/**
 * Ce que la section Informations du panneau montre d'un constat `info` : sa phrase et sa ligne de lieu. Le calcul ne touche pas au DOM.
 * Une information dit ce que l'analyse n'a pas pu ou pas voulu mesurer ; elle n'a ni sévérité, ni statut, ni geste. La phrase vient du
 * kit (`phraseDInformation`), en morceaux : les mots entre accents graves sont cités en code, comme ceux d'un constat à faire dans Figma.
 *
 * Le kit rend huit sortes d'information : les variants désactivés exclus du contraste (C53), une limite de lecture du contraste (C49,
 * C50), le fond de repli pris sur la page Figma (C49, C50), la borne des combinaisons de modes (C49) et une icône que les règles ne pilotent pas
 * (C67, cause `icone-non-pilotee` ; la cause `icones-permises-non-lues` reste dans le rapport), un texte à plusieurs text styles (C64), une pièce interne analysée seule (C85) et une propriété de variant à une
 * seule valeur ou au nom par défaut de Figma (C63). Un autre constat `info` garde la phrase qu'il porte, ou une phrase générique.
 */
import { phraseDInformation } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';

import type { Constat } from '../../messages/commun';
import { enMorceauxDeTexte, lieuDeLaPhrase, type MorceauDeTexte, type ContexteDAFaire } from '../ignores/modele';
import type { MorceauDeLieu } from '../composant/variants';

export interface LigneDInformation {
  readonly constat: Constat;
  readonly phrase: string;
  readonly morceaux?: readonly MorceauDeTexte[];
  readonly composant?: string;
  /** La ligne de lieu ; vide quand l'information ne désigne aucun variant ni layer. */
  readonly lieu: readonly MorceauDeLieu[];
}

export function ligneDInformation(constat: Constat, contexte: ContexteDAFaire): LigneDInformation {
  const { quoi, lieu } = phraseDInformation(constat, contexte);
  return { constat, composant: contexte.composant, phrase: aplatirLesMorceaux(quoi), morceaux: enMorceauxDeTexte(quoi), lieu: lieuDeLaPhrase(lieu, constat, contexte) };
}
