/** Hôte qui pose deux fois la pièce `Segment` (qui contient une `Icon`) et une pièce sans interface. */
import { Icon } from "./DependanceIcon.tsx";

interface SegmentProps {
  selected?: boolean;
  label?: string;
}

function Segment({ selected, label }: SegmentProps) {
  return <span>{selected ? label : null}<Icon /></span>;
}

function Puce() {
  return <i />;
}

export interface PiecesFixtureProps {
  dense?: boolean;
}

export function PiecesFixture({ dense }: PiecesFixtureProps) {
  return <div>{dense ? null : <Puce />}<Segment /><Segment /></div>;
}
