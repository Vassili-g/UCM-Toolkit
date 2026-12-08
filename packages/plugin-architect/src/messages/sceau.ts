/**
 * Le résultat de la pose du sceau de validation (P34), que le sandbox envoie à l'interface après une analyse et après Ignorer. Il n'a pas
 * de demande : l'interface ne pose rien. Un fichier qui ne déclare pas UCM, et une pièce interne, ne reçoivent aucun message du sceau.
 */
import type { IdentiteDAnalyse } from './commun';

/**
 * Pourquoi le sceau n'est pas posé : l'analyse est partielle, un constat `bloquant`, `corriger` ou `verifier` reste ouvert, l'analyse n'a
 * assemblé aucun contrat, ou Figma n'a pas laissé écrire le sceau sur le composant.
 */
export type RaisonDeNonPose = 'analyse-partielle' | 'constats-ouverts' | 'sans-contrat' | 'ecriture-refusee';

export type MessageDuSceau =
  /** `pose` : le sceau vient d'être écrit ; `deja-valide` : celui du composant reste valable, sa `date` aussi. */
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'pose' | 'deja-valide'; date: string }
  /** `ouverts` : le nombre de constats qui retiennent le sceau, calculé par le sandbox (`constatsQuiRetiennentLeSceau`). */
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'non-pose'; raison: 'constats-ouverts'; ouverts: number }
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'non-pose'; raison: Exclude<RaisonDeNonPose, 'constats-ouverts'> };
