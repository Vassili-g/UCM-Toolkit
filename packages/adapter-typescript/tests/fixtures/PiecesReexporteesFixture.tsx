/** Hôte qui pose deux fois une pièce définie dans un autre fichier. */
import { Segment } from "./piecesSeparees/index.tsx";

export interface PiecesReexporteesFixtureProps {
  dense?: boolean;
}

export function PiecesReexporteesFixture({ dense }: PiecesReexporteesFixtureProps) {
  return <div>{dense}<Segment /><Segment /></div>;
}
