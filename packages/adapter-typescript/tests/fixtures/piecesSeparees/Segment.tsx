import { Icon } from "../DependanceIcon.tsx";

export interface SegmentProps {
  selected?: boolean;
  label?: string;
}

export function Segment({ selected, label }: SegmentProps) {
  return <span>{selected ? label : null}<Icon /></span>;
}
