/** Hôte qui pose deux fois une pièce définie dans un autre fichier. */
import { Segment } from "./piecesSeparees/Segment.tsx";

export interface PiecesImporteesFixtureProps {
  dense?: boolean;
}

export function PiecesImporteesFixture({ dense }: PiecesImporteesFixtureProps) {
  return <div>{dense}<Segment /><Segment /></div>;
}
