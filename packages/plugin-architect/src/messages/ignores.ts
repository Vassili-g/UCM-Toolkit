/** Les messages des constats ignorés. */
import type { IdentiteDAnalyse } from './commun';
import type { JustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';

export type DemandeDIgnores =
  | { type: 'ignorer'; analyse: IdentiteDAnalyse; constat: string; portee: 'constat' | 'proposition'; justification?: string }
  | { type: 'ne-plus-ignorer'; analyse: IdentiteDAnalyse; constat: string };

export type MessageDIgnores =
  | { type: 'ignores'; analyse: IdentiteDAnalyse; constats: readonly string[]; propositions?: readonly string[]; justifications?: JustificationsDesIgnores; refus?: 'justification-vide' };
