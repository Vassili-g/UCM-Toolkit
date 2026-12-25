/**
 * Les messages de l'analyse d'un composant, dont les collections des tokens en structure libre. Une seule opération à la fois : une
 * demande reçue pendant une opération rend `occupe` ; avec `demande`, c'est un
 * Analyser ou un Actualiser refusé, et l'écriture en cours continue. Après une écriture, un
 * Ctrl+Z ou la sélection d'un autre jeu de variants, le sandbox envoie
 * `perime` ; l'interface garde les constats et ne relance rien avant
 * Actualiser ou Analyser.
 */
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';

import type { ReleveDeComposant } from '@ucm-kit/core/controles';

import type { Constat, IdentiteDAnalyse } from './commun';

export type StatutDAnalyse = 'complete' | 'partielle' | 'annulee' | 'arretee';
/**
 * Pourquoi une analyse est partielle : une cause par lecture qui n'est pas allée au bout. `variants` et `layers` disent la lecture du
 * composant (`total` est `null` quand le moteur ne sait pas ce qui reste), `lectures` le nombre de champs que Figma a refusés, `regles`,
 * `niveau` et `ignores` une lecture du fichier refusée. `declaration` dit que la déclaration UCM ne se lit pas (`illisible`, y compris
 * une lecture qui lève) ou vient d'une version plus récente (`future`). `catalogue` dit que les tokens se lisent dans le fichier faute de
 * library lisible, ou qu'une collection de la library est inaccessible ; `library` est la library nommée, `null` quand aucune ne l'est.
 * Une lecture complète n'a aucune cause.
 */
export type CauseDePartielle =
  | { cause: 'variants'; lus: number; total: number }
  | { cause: 'layers'; lus: number; total: number | null }
  | { cause: 'lectures'; nombre: number }
  | { cause: 'regles' }
  | { cause: 'niveau' }
  | { cause: 'ignores' }
  | { cause: 'declaration'; etat: 'illisible' | 'future' }
  | { cause: 'catalogue'; library: string | null };
/** Ce qui a rendu l'analyse périmée : une écriture du plugin, un changement du document, une autre sélection. */
export type CauseDePeremption = 'ecriture' | 'document' | 'selection';

/**
 * Ce qui a périmé l'analyse, pour la cause `document` : le premier changement de nœud ou de style (`type`, `id`, `nom` quand il se lit
 * sans lever, `proprietes`), la portée qu'on lui a trouvée (`sujet` ou `inconnue`) et la raison d'une portée inconnue ; ou le point du
 * journal, des hôtes ou des pages que `source` nomme. L'interface le garde sans l'afficher : le rapport d'analyse le porte.
 */
export interface DetailDePeremption {
  readonly source: 'noeud' | 'style' | 'journal' | 'hotes' | 'page';
  readonly type?: string;
  readonly id?: string;
  readonly nom?: string;
  readonly proprietes?: readonly string[];
  readonly portee?: 'sujet' | 'inconnue';
  readonly raison?: string;
}

export type PhaseDAnalyse = 'sujet' | 'releve' | 'catalogue' | 'imbriques' | 'structure' | 'regles' | 'controles' | 'corrections' | 'projection';
export type ProgressionDAnalyse = { phase: PhaseDAnalyse; fraction: number; fait?: number; total?: number };
export type RenduDAnalyse = 'premier-affichage' | 'premiers-constats' | 'resultat-final';

/**
 * Ce que le designer a demandé. Analyser autorise la réutilisation après validation ; Actualiser contourne les résultats des demandes
 * précédentes et réacquiert les entrées. Absente, la demande est un Analyser.
 */
export type IntentionDAnalyse = 'analyser' | 'actualiser';

/**
 * Qui lance la demande. `prelecture` : le sandbox, après un silence à la sélection (lot 16, 16.16) ; l'analyse ne parle pas à
 * l'interface. L'interface n'envoie jamais cette origine.
 */
export type OrigineDAnalyse = 'prelecture';

/**
 * Où en est la recherche du composant qui pose une pièce interne analysée seule (P41). `unique` et `choisi` désignent l'hôte dont les
 * tokens jugent les couleurs ; `plusieurs` attend le choix du designer parmi `choix` ; `aucun` dit une recherche complète sans hôte ;
 * `incomplet` dit une recherche interrompue (`raison`), jamais « aucun ». `choix` liste tous les hôtes trouvés.
 */
export interface HotesDeLAnalyse {
  readonly statut: 'unique' | 'choisi' | 'plusieurs' | 'aucun' | 'incomplet';
  readonly hote?: { readonly id: string; readonly nom: string };
  readonly choix?: readonly { readonly id: string; readonly nom: string }[];
  readonly raison?: 'borne' | 'annulation' | 'lecture';
  /** Figma ignore les instances sous un calque masqué : une occurrence masquée peut manquer. */
  readonly instancesMasqueesIgnorees: boolean;
}

export type DemandeDAnalyse =
  /** `hote` : l'identifiant de l'hôte que le designer choisit pour juger une pièce posée par plusieurs composants. */
  | { type: 'analyser'; demande?: number; intention?: IntentionDAnalyse; origine?: OrigineDAnalyse; mesurer?: boolean; capturer?: boolean; hote?: string }
  | { type: 'annuler-analyse'; analyse?: IdentiteDAnalyse; demande?: number }
  | { type: 'analyse-rendue'; demande: number; analyse: IdentiteDAnalyse; rendu: RenduDAnalyse; depuisClicMs: number; receptionAuRenduMs: number };

export type MessageDAnalyse =
  | { type: 'analyse-commencee'; analyse: IdentiteDAnalyse; demande?: number; mesure?: true }
  | { type: 'analyse-en-cours'; analyse: IdentiteDAnalyse; variantsLus: number; variantsTotal: number; demande?: number; progression?: ProgressionDAnalyse }
  /**
   * Les premiers constats, publiés une fois par analyse avant la fin du calcul. Ce n'est pas un statut de `analyse` : il ne porte ni
   * `statut`, ni `sansTokens`, et l'interface ne le prend jamais pour un résultat final. `repris` : les constats complets de la dernière
   * analyse du composant, corrections comprises, montrés au clic pendant que l'analyse les vérifie ; `propositions` les accompagne.
   */
  | { type: 'analyse-provisoire'; analyse: IdentiteDAnalyse; demande?: number; constats: readonly Constat[]; ignores: readonly string[]; lecture: ReleveDeComposant['lecture']; variants: readonly { id: string; nom: string }[];
      repris?: true;
      /** Les constats dont le designer a retiré la proposition, comme dans `ignores`. */
      propositions?: readonly string[];
      /** La recherche d'hôtes d'une pièce interne ; absent d'un composant qui n'est pas une pièce. */
      hotes?: HotesDeLAnalyse }
  | { type: 'analyse'; analyse: IdentiteDAnalyse; statut: StatutDAnalyse; constats: readonly Constat[]; lecture: ReleveDeComposant['lecture'] | null; variants: readonly { id: string; nom: string }[];
      /**
       * `libre` : le fichier ne déclare pas la structure UCM, et `constats` se réduit à ceux de `CONSTATS_DE_LA_STRUCTURE_LIBRE` et aux règles d’usage demandées dans Configuration, sans sceau ni Ignorer.
       * Le sandbox l'envoie toujours ; absent, l'écran lit `ucm`.
       */
      architecture?: 'ucm' | 'libre';
      /** En structure libre, les noms des collections qui portent un token du composant, dans l'ordre du catalogue ; absent sans token ou en structure UCM. */
      collectionsDesTokens?: readonly string[];
      /** Vrai quand le relevé et le catalogue sont lus et que la collection `components` n'a aucune variable du jeu. */
      sansTokens: boolean;
      /** Pourquoi le statut est `partielle`, dans l'ordre où l'interface les dit ; absent ou vide quand l'analyse est complète. */
      causes?: readonly CauseDePartielle[]; demande?: number; progression?: ProgressionDAnalyse; mesure?: TraceDeMesure;
      /** La recherche d'hôtes d'une pièce interne ; absent d'un composant qui n'est pas une pièce. */
      hotes?: HotesDeLAnalyse }
  | { type: 'perime'; analyse: IdentiteDAnalyse; cause: CauseDePeremption; detail?: DetailDePeremption }
  | { type: 'occupe'; analyse: IdentiteDAnalyse; demande?: number }
  /** Plusieurs libraries portent des variables et aucune n'est choisie : l'analyse demandée ne part pas, l'écran demande le choix. */
  | { type: 'library-a-choisir'; analyse: IdentiteDAnalyse; demande?: number };
