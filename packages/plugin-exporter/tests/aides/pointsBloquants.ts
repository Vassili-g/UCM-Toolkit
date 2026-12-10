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
export function bloquantsAbsentsDe(
  sortie: TokensExport,
  reference: TokensExport,
  dejaSansValeur: (variable: string) => boolean = () => false,
): PointACorriger[] {
  const connus = new Set(bloquantsDe(reference).map(cleDuPoint));
  // Le point des valeurs absentes liste toutes les variables du fichier en un seul point : un choix en garde une partie.
  // Seules les variables que l'export complet ne nomme pas sont dues au choix. Une feuille qui cite, dans l'export complet,
  // une feuille sans valeur n'y est pas nommée : `dejaSansValeur` la reconnaît par sa valeur finale (« Collection / variable »).
  const absentesConnues = new Set(bloquantsDe(reference).filter(estLePointDesValeursAbsentes).flatMap((point) => point.elements ?? []));
  return bloquantsDe(sortie).flatMap((point) => {
    if (!estLePointDesValeursAbsentes(point)) return connus.has(cleDuPoint(point)) ? [] : [point];
    const nouvelles = (point.elements ?? []).filter((element) => !absentesConnues.has(element) && !dejaSansValeur(element.replace(/ \([^()]*\)$/, '')));
    return nouvelles.length > 0 ? [{ ...point, elements: nouvelles }] : [];
  });
}

/** Le point bloquant des feuilles publiées sans valeur dans un mode (recette 8.4 de P23). */
export const estLePointDesValeursAbsentes = (point: PointACorriger): boolean => point.titre.includes('pas de valeur dans un mode');
