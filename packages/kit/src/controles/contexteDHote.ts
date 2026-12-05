/**
 * Le contexte d'hôte d'une pièce interne (D22, P41) : ce que la recherche du composant qui pose la pièce a établi. Il se passe en
 * paramètre facultatif aux contrôles de couleur, séparé de `releve.jeu.nom`, qui garde le nom de la pièce : les gardes de
 * `estUnePieceInterne` restent donc actives, et le propriétaire des tokens vient du contexte.
 *
 * Quatre statuts :
 * - `unique` : un seul composant pose la pièce ;
 * - `choisi` : plusieurs la posent et le designer en a choisi un comme référence ;
 * - `aucun` : la recherche est complète et aucun composant ne la pose ;
 * - `incomplet` : la recherche s'est arrêtée (borne, annulation, lecture refusée). Ce n'est jamais `aucun` : `limites.raison` dit la cause.
 *
 * Le contexte est établi quand le statut est `unique` ou `choisi`, avec un `hote`. Sans contexte établi, une pièce analysée seule ne
 * reçoit ni mesure de contraste (C49, C50), ni C66 de couleur, ni C87 sur une sous-pièce, ni C88, ni C92 : aucun propriétaire ne dit
 * quels tokens sont les siens. Les contrôles qui ne dépendent pas de ce propriétaire restent actifs (voir `estUnePieceInterne`).
 */
import type { ReleveDeComposant } from './releve.js';
import { estUnePieceInterne } from './nommage.js';

export type StatutDuContexteDHote = 'unique' | 'choisi' | 'aucun' | 'incomplet';

/** Le composant propriétaire des tokens que la pièce emploie. */
export interface HoteDuContexte {
  readonly id: string;
  /** Le nom du composant : celui dont le token porte le nom (`estUnTokenDuComposantHote`). */
  readonly nom: string;
}

/** Une instance de la pièce, ou d'une pièce qui la contient, trouvée dans l'hôte. */
export interface OccurrenceDuContexte {
  readonly instance: string;
  /** La variante de la pièce que l'instance cite. */
  readonly variante: string;
  /** Les pièces entre la pièce analysée et l'hôte, la plus proche de la pièce analysée d'abord. */
  readonly chemin: readonly string[];
  /** L'instance ou l'un de ses ancêtres est masqué. */
  readonly masquee: boolean;
}

/** Un calque du maître de la pièce et son homologue dans une instance de l'hôte, par identifiant. */
export interface CorrespondanceDuMaitre {
  readonly maitre: string;
  readonly instance: string;
}

/** Ce que la recherche n'a pas pu lire ou a ignoré. */
export interface LimitesDeLectureDuContexte {
  /** Présent quand le statut est `incomplet`. */
  readonly raison?: 'borne' | 'annulation' | 'lecture';
  readonly erreur?: string;
  /** Deux pièces se posent l'une l'autre : la recherche a ignoré le cycle. */
  readonly cycle: boolean;
  /** Les instances sous un calque masqué ne sont pas lues : une occurrence masquée peut manquer. */
  readonly instancesMasqueesIgnorees: boolean;
  readonly instancesLues: number;
}

interface BaseDuContexte {
  /** Le dossier des composants (`components`) ; absent : fichier libre sans dossier désigné (F17). */
  readonly dossier?: string;
  readonly occurrences: readonly OccurrenceDuContexte[];
  readonly correspondances: readonly CorrespondanceDuMaitre[];
  readonly limites: LimitesDeLectureDuContexte;
}

export interface ContexteEtabli extends BaseDuContexte {
  readonly statut: 'unique' | 'choisi';
  readonly hote: HoteDuContexte;
}

export interface ContexteSansHote extends BaseDuContexte {
  readonly statut: 'aucun' | 'incomplet';
  readonly hote?: undefined;
}

export type ContexteDHote = ContexteEtabli | ContexteSansHote;

/** Vrai quand la recherche a désigné l'hôte des tokens de la pièce. */
export function contexteEtabli(contexte: ContexteDHote | undefined): contexte is ContexteEtabli {
  return contexte !== undefined && (contexte.statut === 'unique' || contexte.statut === 'choisi') && contexte.hote !== undefined;
}

/**
 * Vrai quand les contrôles de couleur se taisent : le sujet est une pièce interne et aucun hôte n'est établi. Un composant qui n'est
 * pas une pièce n'est jamais concerné, même avec un contexte.
 */
export function couleursDeLaPieceSansHote(releve: Pick<ReleveDeComposant, 'jeu'>, contexte: ContexteDHote | undefined): boolean {
  return estUnePieceInterne(releve) && !contexteEtabli(contexte);
}

/** Le nom du composant dont les tokens se jugent : l'hôte du contexte pour une pièce, sinon le composant analysé. */
export function proprietaireDesTokens(releve: Pick<ReleveDeComposant, 'jeu'>, contexte: ContexteDHote | undefined): string {
  return estUnePieceInterne(releve) && contexteEtabli(contexte) ? contexte.hote.nom : releve.jeu.nom;
}
