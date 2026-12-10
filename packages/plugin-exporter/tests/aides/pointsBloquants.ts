/** Les points bloquants d'un export, et ceux qu'un choix ajoute à l'export complet du même fichier. */
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { TokensExport } from '../../src/tokens/exportTokens';

/** Les points bloquants du fichier : ce qui refuse la publication. */
export const bloquantsDe = (sortie: TokensExport): PointACorriger[] =>
  sortie.warnings.map((phrase) => sortie.parties.get(phrase)!).filter((point) => point.severite === 'danger');

/** Une clé qui ne dépend pas du texte : la famille et les éléments triés, ou le titre d'un point sans éléments. */
export const cleDuPoint = (point: PointACorriger): string =>
  `${point.famille}|${point.elements ? [...point.elements].sort().join('|') : point.titre}`;

/**
 * Les points bloquants de `sortie` que `reference` (l'export complet du même fichier) ne porte pas : un point déjà présent
 * dans l'export complet n'est pas une perte due au choix.
 */
export function bloquantsAbsentsDe(sortie: TokensExport, reference: TokensExport): PointACorriger[] {
  const connus = new Set(bloquantsDe(reference).map(cleDuPoint));
  return bloquantsDe(sortie).filter((point) => !connus.has(cleDuPoint(point)));
}
