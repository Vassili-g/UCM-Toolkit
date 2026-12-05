/**
 * Ce que la recherche d'hôtes d'une pièce interne devient dans l'analyse (P41, lot 3.2) : le résumé que l'interface affiche
 * (`HotesDeLAnalyse`) et le contexte d'hôte que les contrôles du kit reçoivent (`ContexteDHote`).
 *
 * Un seul hôte l'établit. Plusieurs hôtes l'établissent seulement quand le designer en a choisi un parmi ceux que la recherche a
 * trouvés ; sans choix, l'analyse attend ce choix et aucun contrôle de couleur ne tourne. Une recherche interrompue ou sans hôte n'établit
 * rien, et ne se confond jamais : `aucun` dit une recherche complète, `incomplet` en dit la cause.
 */
import { DOSSIER_DES_COMPOSANTS_UCM, type ContexteDHote } from '@ucm-kit/core/controles';

import type { HotesDeLAnalyse } from '../messages/analyse';
import type { HoteDeLaPiece, HotesDeLaPiece } from './hotesDeLaPiece';

/** L'issue de la recherche telle que l'analyse la garde. */
export interface HotesRetenus {
  /** Ce que l'interface affiche. */
  readonly resume: HotesDeLAnalyse;
  /** L'hôte dont les tokens jugent les couleurs ; absent tant qu'aucun hôte n'est établi. */
  readonly hote?: HoteDeLaPiece;
  /** Le contexte des contrôles du kit ; absent quand la recherche attend le choix du designer. */
  readonly contexte?: ContexteDHote;
}

/**
 * Les hôtes retenus d'une recherche. `choisi` est l'identifiant que le designer a désigné : il ne compte que si la recherche a trouvé
 * plusieurs hôtes dont l'un porte cet identifiant.
 *
 * @example etablirLeContexte(trouves, 'jeu-de-groupe', true) // { resume: { statut: 'choisi', … }, hote, contexte }
 */
export function etablirLeContexte(trouves: HotesDeLaPiece, choisi: string | undefined, architectureUcm: boolean): HotesRetenus {
  const { instancesMasqueesIgnorees } = trouves;
  const limites = { cycle: trouves.cycle, instancesMasqueesIgnorees, instancesLues: trouves.instancesLues, ...(trouves.raison ? { raison: trouves.raison } : {}), ...(trouves.erreur ? { erreur: trouves.erreur } : {}) };
  const base = { ...(architectureUcm ? { dossier: DOSSIER_DES_COMPOSANTS_UCM } : {}), limites };
  if (trouves.statut === 'incomplet') {
    return { resume: { statut: 'incomplet', ...(trouves.raison ? { raison: trouves.raison } : {}), instancesMasqueesIgnorees }, contexte: { ...base, statut: 'incomplet', occurrences: [], correspondances: [] } };
  }
  if (trouves.statut === 'aucun') {
    return { resume: { statut: 'aucun', instancesMasqueesIgnorees }, contexte: { ...base, statut: 'aucun', occurrences: [], correspondances: [] } };
  }
  const choix = trouves.hotes.map(({ id, nom }) => ({ id, nom }));
  const retenu = trouves.statut === 'unique' ? trouves.hotes[0] : trouves.hotes.find(({ id }) => id === choisi);
  if (!retenu) return { resume: { statut: 'plusieurs', choix, instancesMasqueesIgnorees } };
  const statut = trouves.statut === 'unique' ? 'unique' : 'choisi';
  return {
    resume: { statut, hote: { id: retenu.id, nom: retenu.nom }, choix, instancesMasqueesIgnorees },
    hote: retenu,
    contexte: { ...base, statut, hote: { id: retenu.id, nom: retenu.nom }, occurrences: retenu.occurrences, correspondances: [] },
  };
}

/** Une recherche dont la lecture a levé : jamais « aucun hôte ». */
export function rechercheRefusee(erreur: unknown, instancesMasqueesIgnorees: boolean): HotesDeLaPiece {
  return { statut: 'incomplet', hotes: [], raison: 'lecture', erreur: erreur instanceof Error ? erreur.message : String(erreur), cycle: false, instancesMasqueesIgnorees, instancesLues: 0, lues: { noeuds: [], pages: [] } };
}
