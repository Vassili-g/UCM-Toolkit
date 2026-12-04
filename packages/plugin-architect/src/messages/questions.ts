/** Les messages des questions : la réponse du designer et la correction qu'elle tire. */
import type { RefusDeNom } from '@ucm-kit/core/controles';

import type { Correction, IdentiteDAnalyse } from './commun';

export type DemandeDeQuestions =
  | { type: 'repondre'; analyse: IdentiteDAnalyse; question: string; reponse: string }
  | { type: 'annuler-reponse'; analyse: IdentiteDAnalyse; question: string };

/** `refus` : la raison pour laquelle le nom saisi pour une cible n'est pas admis ; la correction est alors `null` et rien n'est retenu. */
export type MessageDeQuestions =
  | { type: 'question-repondue'; analyse: IdentiteDAnalyse; question: string; correction: Correction | null; refus?: RefusDeNom };

/**
 * L'identifiant sous lequel une cible d'une question à saisie se répond, s'annule et se retient : la question d'un constat en porte
 * une par cible (`question.saisie.cibles`), et chaque réponse est une correction à part. Le sandbox et l'interface l'écrivent pareil.
 */
export const cleDeCible = (question: string, rang: number): string => `${question}:cible:${rang}`;

/** La question et le rang de cible qu'une clé de `cleDeCible` désigne, ou `null` quand l'identifiant est celui d'une question ordinaire. */
export function lireLaCleDeCible(cle: string): { readonly question: string; readonly rang: number } | null {
  const trouve = /^(.+):cible:(\d+)$/s.exec(cle);
  return trouve === null ? null : { question: trouve[1], rang: Number(trouve[2]) };
}
