/** Les messages des corrections : l'écriture d'un lot sur le composant et la sélection des calques d'un constat. */
import type { Constat, Correction, IdentiteDAnalyse } from './commun';

/**
 * Les sortes de correction que le plugin écrit : l'interface n'envoie que celles-ci, le sandbox n'écrit que celles-ci. Un `alias-de-mode`
 * ne s'écrit que pour un C63 (`sandbox/corrections.ts`). Une sorte ajoutée ici part au sandbox avec la même liste.
 */
export const SORTES_ECRITES = ['liaison', 'delier', 'regles', 'nom-de-valeur', 'nom-de-calque', 'alias-de-mode', 'exposition-instance', 'mot-de-variante', 'texte-modifiable'] as const satisfies readonly Correction['sorte'][];
export type SorteEcrite = (typeof SORTES_ECRITES)[number];
export const estEcrite = (sorte: Correction['sorte']): sorte is SorteEcrite => (SORTES_ECRITES as readonly string[]).includes(sorte);

export type DemandeDeCorrections =
  | { type: 'appliquer-corrections'; analyse: IdentiteDAnalyse; ids: readonly string[] }
  /** Sélectionne les calques d'un constat : seul geste du plugin qui change la sélection. */
  /** `blocsDeRegles` : les composants dont montrer le bloc de règles, à la place de layers ; la page change au besoin. */
  | { type: 'selectionner'; analyse: IdentiteDAnalyse; layers: readonly string[]; blocsDeRegles?: readonly string[] }
  /** Le variant `variant` (son id) sert de modèle : ses liaisons se proposent aux autres variants. */
  | { type: 'servir-de-modele'; analyse: IdentiteDAnalyse; variant: string };

export type MessageDeCorrections =
  /** `resume` est la ligne de réussite : elle compte les corrections sautées et dit pourquoi. `blocs` : les composants dont un bloc de règles a été écrit. */
  | { type: 'corrections-appliquees'; analyse: IdentiteDAnalyse; ecrites: number; sautees: readonly { id: string; motif: string }[]; resume: string; blocs?: readonly string[] }
  /**
   * Les constats C24 du modèle ; leurs corrections sont retenues dans l'analyse courante. Vide quand l'analyse est périmée.
   * `retires` : les C81 de ce modèle, que ces constats remplacent dans le panneau.
   */
  | { type: 'modele-propose'; analyse: IdentiteDAnalyse; variant: string; constats: readonly Constat[]; retires: readonly string[] };
