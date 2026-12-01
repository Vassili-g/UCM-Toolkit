/** Hôte qui pose deux fois une pièce définie dans un autre fichier. */
import { Segment } from "./piecesInexistantes/Segment.tsx";

export interface PiecesAbsentesFixtureProps {
  dense?: boolean;
}

export function PiecesAbsentesFixture({ dense }: PiecesAbsentesFixtureProps) {
  return <div>{dense}<Segment /><Segment /></div>;
}
