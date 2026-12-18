/** Les aides des tests qui fabriquent la sortie du moteur de l'exporteur : un point à corriger et le moteur qui le rend. */
import { type FamilleDePoint } from 'ucm-plugin-socle/src/composant/contract/famillesDePoint';
import { phraseDe, type PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';

export function moteurAvec(points: readonly PointACorriger[], noeuds: Record<number, string[]> = {}) {
  const phrases = points.map(phraseDe);
  return {
    warnings: phrases,
    parties: new Map(points.map((point, rang) => [phrases[rang], point])),
    localisations: new Map(Object.entries(noeuds).map(([rang, ids]) => [phrases[Number(rang)], ids])),
  };
}

export const point = (famille: FamilleDePoint, titre: string, plus: Partial<PointACorriger> = {}): PointACorriger => ({ famille, titre, impact: 'Impact.', action: 'Action.', ...plus });
