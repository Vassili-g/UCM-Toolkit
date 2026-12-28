/** Les messages de la structure et des scopes : les constats sur les variables et leur correction. */
import type { Constat, Correction } from './commun';
import type { JustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { DossierDeComposants, DossierDeComposantsPropose, RegleDAlias } from '@ucm-kit/core/controles';

/**
 * Les demandes d'Ignorer répondent comme `lire-structure`, sous leur propre numéro : le sandbox range la clé, puis relit la
 * structure. `constat` est l'identifiant d'un constat du dernier `structure` envoyé ; `role` est un rôle du thème (`surface/subtle`).
 */
export type DemandeDeStructure =
  | { type: 'lire-structure'; demande: number }
  | { type: 'repondre-au-lien'; demande: number; constat: string; choix: string }
  /**
   * `garder` : les constats que la même réponse garde tels quels (une réponse partielle relie des variables et garde les autres liens, P58 11.4).
   * `reponse` : la variable choisie pour un `alias-attendu` à plusieurs candidates ; ses corrections s'écrivent avec les autres.
   */
  | { type: 'appliquer-structure'; demande: number; ids: readonly string[]; garder?: readonly string[]; reponse?: { readonly constat: string; readonly choix: string; readonly modes?: readonly string[] } }
  /** Garde tous ces constats en une fois (alias, styles rangés par écran), puis juge de nouveau la dernière lecture sans relire Figma (P58, 11.8). */
  | { type: 'garder-les-constats'; demande: number; constats: readonly string[] }
  /** Range les dossiers de composants cochés, vides quand le designer ne réunit pas par composant, puis juge de nouveau la dernière lecture (P58, 11.9). */
  | { type: 'repondre-aux-dossiers'; demande: number; dossiers: readonly DossierDeComposants[] }
  /** Fusionne les variables du constat `role-en-double` (E4.4) dans celle que `garder` désigne par sa clé ; la réponse est `structure-appliquee`. */
  | { type: 'fusionner-variables'; demande: number; constat: string; garder: string }
  | { type: 'ignorer-constat-de-structure'; demande: number; constat: string; justification?: string }
  | { type: 'retablir-constat-de-structure'; demande: number; constat: string }
  | { type: 'ignorer-role'; demande: number; role: string; justification?: string }
  | { type: 'retablir-role'; demande: number; role: string }
  /** Garde l'écart que le constat `alias-entre-groupes` ou `nom-d-un-seul-cote` du dernier `structure` envoyé signale (5.7-D) : le sandbox le range dans la paire de groupes, sans texte, puis relit la structure. Pour un `alias-attendu` sans correction ni question (P58, 3.3), le sandbox range le constat dans la liste d'Ignorer avec la marque « gardé » et le rend dans `ignores.gardes`. */
  | { type: 'garder-un-ecart-de-paire'; demande: number; constat: string }
  /** Garde l'écart que le constat `style-hors-du-jeu`, `texte-avec-espace`, `couleur-transparente` ou `couleurs-confondues` du dernier `structure` envoyé signale (5.14) : le sandbox range l'exception dans le choix des jeux, sans texte, puis relit la structure. */
  | { type: 'garder-un-ecart-de-jeu'; demande: number; constat: string }
  /** Retire l'exception de l'écart gardé que `constat` désigne parmi les `ignores.gardes` du dernier `structure` envoyé (5.17), paire ou jeu : le sandbox la retire du choix rangé, sans texte, puis relit la structure. Un `alias-attendu` gardé sort de la liste d'Ignorer. */
  | { type: 'ne-plus-garder-un-ecart'; demande: number; constat: string };

/** Ce que le fichier écarte : les constats ignorés pour leur palette, sans correction ni question, les rôles ignorés dans tout le fichier et les écarts gardés. */
export interface IgnoresDeStructure {
  readonly constats: readonly Constat[];
  readonly roles: readonly string[];
  /** Les écarts de paire et de jeu que le designer a gardés (5.17) : le constat qu'ils auraient rendu, marqué `garde: 'oui'`. Absent quand aucun écart n'est gardé. */
  readonly gardes?: readonly Constat[];
  readonly justifications?: JustificationsDesIgnores;
  /** La justification de chaque rôle ignoré dans tout le fichier, par rôle ; un rôle ignoré avant l'exigence n'en a pas. */
  readonly justificationsDesRoles?: Readonly<Record<string, string>>;
}

export interface DossiersDeComposantsLus {
  readonly choisis: readonly DossierDeComposants[] | null;
  readonly proposes: readonly DossierDeComposantsPropose[];
}

/**
 * Pourquoi la lecture de la structure n'a pas abouti : le plugin n'a pas pu lire (`lecture-levee`), le catalogue d'un fichier UCM
 * manque (`catalogue-absent`), ou Figma a refusé la lecture des variables (`refus-de-figma`). Absent, la lecture est complète.
 */
export type EchecDeLecture = 'lecture-levee' | 'catalogue-absent' | 'refus-de-figma';

export type MessageDeStructure =
  | { type: 'structure'; demande: number; constats: readonly Constat[]; corrections: readonly Correction[]; ignores: IgnoresDeStructure;
    /** Absent quand la lecture est complète. Des listes vides avec `echec` ne disent pas « rien à régler » : rien n'a été lu. */
    echec?: EchecDeLecture;
    /** Vrai quand `elevation/page` du mode Light n'a pas la couleur du fond de la recette de Palettes ; absent sans recette lue ou sans écart. */
    pageDifferente?: true;
    /** Les règles d'alias rangées, quand un constat demande sa réponse sur un dossier : la carte range sa réponse parmi elles. */
    reglesDAlias?: readonly RegleDAlias[];
    /** Les dossiers de composants d'un fichier en structure libre : la réponse rangée, `null` sans réponse, et ceux que la question propose. */
    dossiersDeComposants?: DossiersDeComposantsLus }
  | { type: 'structure-appliquee'; demande: number; ecrites: number; sautees: readonly { id: string; motif: string }[];
    /** Les noms des variables créées que l'Historique ne pourra pas annuler ; vide sinon. */
    sansAnnulation: readonly string[] };
