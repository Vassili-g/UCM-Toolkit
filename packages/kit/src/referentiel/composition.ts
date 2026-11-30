/**
 * Les sortes de composant imbriqué, et la façon de les reconnaître.
 *
 * Le kit définit les sortes ; l'exporteur et le relevé d'Architect relèvent les mêmes faits dans Figma, puis appellent `sorteDeLImbrique`.
 * Le préfixe `.` ou `_` est la convention UCM de la pièce interne : un composant sans collection ni contrat, qui ne sert jamais seul.
 * Une pièce interne peut servir un seul composant ou plusieurs ; une seule sorte les couvre.
 * Les dimensions et l'exposition ne changent pas la sorte.
 */

export const SORTES_D_IMBRIQUE = ['dependance', 'piece-interne', 'detail'] as const;

export type SorteDImbrique = (typeof SORTES_D_IMBRIQUE)[number];

/** Les préfixes qui déclarent une pièce interne. */
export const PREFIXES_DE_PIECE_INTERNE = ['.', '_'] as const;

/** Faits sérialisables d'un composant imbriqué, relevés dans Figma. */
export interface FaitsDImbrique {
  /** Nom du composant imbriqué (set ou composant), tel que Figma le porte. */
  nom: string;
  /** Une instance de `.componentRules` nomme ce composant sur la page de son composant principal. */
  reglesTrouvees: boolean;
}

/**
 * Un préfixe désigne une pièce, même documentée. Sans préfixe, les règles désignent une dépendance, sinon un détail.
 *
 * @example sorteDeLImbrique({ nom: '.Ring', reglesTrouvees: false }) // 'piece-interne'
 */
export function sorteDeLImbrique(faits: FaitsDImbrique): SorteDImbrique {
  if (PREFIXES_DE_PIECE_INTERNE.some((prefixe) => faits.nom.startsWith(prefixe))) return 'piece-interne';
  if (faits.reglesTrouvees) return 'dependance';
  return 'detail';
}

/**
 * Une dépendance a son propre contrat et ses propres contrôles : l'hôte ne juge pas ce que son composant y dessine. Le relevé
 * d'Architect ne lit donc pas les textes et les icônes qu'elle contient (D31). Une sorte absente n'est pas une dépendance.
 */
export function estUneDependance(sorte: SorteDImbrique | undefined): boolean {
  return sorte === 'dependance';
}
