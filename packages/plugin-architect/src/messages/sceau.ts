/**
 * Le résultat de la pose du sceau de validation (P34), que le sandbox envoie à l'interface après une analyse et après Ignorer. Il n'a pas
 * de demande : l'interface ne pose rien. Un fichier qui ne déclare pas UCM, et une pièce interne, ne reçoivent aucun message du sceau.
 */
import type { IdentiteDAnalyse } from './commun';

/**
 * Pourquoi le sceau n'est pas posé : l'analyse est partielle, un constat `bloquant`, `corriger` ou `verifier` reste ouvert, la lecture du
 * composant pour l'empreinte a échoué (la projection a levé), ou Figma n'a pas laissé écrire le sceau sur le composant.
 */
export type RaisonDeNonPose = 'analyse-partielle' | 'constats-ouverts' | 'lecture-echouee' | 'ecriture-refusee';

export type MessageDuSceau =
  /** `pose` : le sceau vient d'être écrit ; `deja-valide` : celui du composant reste valable, sa `date` aussi. */
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'pose' | 'deja-valide'; date: string }
  /** `ouverts` : le nombre de points (cartes du panneau) que les constats qui retiennent le sceau laissent, calculé par le sandbox (`pointsDuSceau`). La marque dans Figma le dit ; la ligne du panneau lit le panneau. */
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'non-pose'; raison: 'constats-ouverts'; ouverts: number }
  | { type: 'sceau'; analyse: IdentiteDAnalyse; etat: 'non-pose'; raison: Exclude<RaisonDeNonPose, 'constats-ouverts'> };
