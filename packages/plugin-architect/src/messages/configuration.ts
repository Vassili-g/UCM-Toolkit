/** Les messages de la configuration : la Library choisie, les collections de tokens de composant en structure libre, le niveau d'accessibilité et l'annulation de la structure. L'Historique de Nomenclature garde ses messages dans `nomenclature.ts`. */
import type { LigneDAnnulationSautee } from '../ecriture/structure';
import type { ChampDeFonction, ChampDeJeu, CouleurDeLaPiece, ChoixDeLaPaire, ChoixDePaire, ChoixDesJeux, CompteDeChamp, DossierDeComposants, DossierDeComposantsPropose, FonctionDuComposant, JeuPropose, MotsDesVariants, PaireProposee, RegleDAlias, RegleProposee, fonctionAConfigurer, variantesLibresAConfigurer } from '@ucm-kit/core/controles';

export type NiveauDAccessibilite = 'AA' | 'AAA';

export interface LibraryConfiguree {
  readonly cle: string;
  readonly nom: string;
  readonly liaisons: number;
}

/** Une collection que le designer peut cocher en structure libre : `library` nomme sa library, `null` pour une collection du fichier. */
export interface CollectionConfiguree {
  readonly nom: string;
  readonly library: string | null;
  readonly cochee: boolean;
  readonly groupes?: readonly { readonly nom: string; readonly nombre: number }[];
}

export interface ChoixDeComposant {
  readonly cle: string;
  readonly nom: string;
  readonly unites: readonly string[];
  readonly mots?: MotsDesVariants;
  readonly decoratifs?: readonly string[];
  /** Les réponses de la section « Fonction du composant » ; absent tant qu'aucune n'est rangée (P46 5.15). */
  readonly fonction?: FonctionDuComposant;
}

export type DemandeDeConfiguration =
  | { type: 'ranger-modes-des-jeux'; modesDesDossiers: NonNullable<ChoixDesJeux['modesDesDossiers']> }
  | { type: 'lire-configuration' }
  | { type: 'ranger-library'; cle: string }
  /** Sans composant, l'ancien protocole range le choix du fichier. L'interface donne toujours la clé du composant. */
  /** `rang` numérote le choix d'un composant : la réponse `configuration` le rend, et l'écran sait qu'elle suit son dernier clic. */
  | { type: 'ranger-collections'; noms: readonly string[]; composant?: string; nom?: string; rang?: number }
  | { type: 'retirer-choix-composant'; composant: string }
  | { type: 'ranger-mot'; composant: string; nom: string; propriete: string; valeur: string; mot: string | null }
  /** Range une réponse de la fonction du composant (5.15) ; `reponse` absent remet le champ à « À choisir », `null` répond « Aucune ». */
  | { type: 'ranger-fonction'; composant: string; nom: string; champ: ChampDeFonction; reponse?: boolean | string | null }
  /** Range la réponse d'une ligne « Icônes et composants placés » (5.15-F2) : `piece` est la clé de la ligne ; `reponse` absent la remet à « À choisir ». */
  | { type: 'ranger-couleur-de-piece'; composant: string; nom: string; piece: string; reponse?: CouleurDeLaPiece }
  | { type: 'retirer-mot-decoratif'; composant: string; nom: string; mot: string }
  | { type: 'ranger-regles-d-usage'; coche: boolean }
  | { type: 'ranger-niveau'; niveau: NiveauDAccessibilite }
  /** Les règles d'alias que les collections du fichier proposent, avec celles qui sont cochées. */
  | { type: 'lire-regles-d-alias' }
  /** Remplace les règles d'alias cochées : la liste vide les efface. */
  | { type: 'ranger-regles-d-alias'; regles: readonly RegleDAlias[] }
  /** Range les dossiers de composants cochés (P58, 11.9). */
  | { type: 'ranger-dossiers-de-composants'; dossiers: readonly DossierDeComposants[] }
  /** Range le choix du designer pour une paire de groupes (5.7-D) ; les écarts déjà gardés de la paire restent. */
  | { type: 'ranger-choix-de-paire'; collection: string; a: string; b: string; choix: ChoixDeLaPaire }
  /** Coche ou décoche un champ identique dans chaque jeu de styles (5.14) ; les exceptions déjà gardées restent. */
  | { type: 'ranger-champ-de-jeu'; champ: ChampDeJeu; coche: boolean }
  /** Coche ou décoche la règle des espaces au début et à la fin des textes des variables (5.14). */
  | { type: 'ranger-regle-des-espaces'; coche: boolean }
  /** Défait le dernier lot du journal de structure : scopes, alias de mode et variables créées. */
  | { type: 'annuler-structure'; demande: number };

/** `variables` : ce que la vérification signale, ou ajouterait si elle est décochée ; `aCocher` : les règles que sa case range. */
export interface VerificationDAlias { readonly source: string; readonly type: RegleDAlias['type']; readonly variables: number; readonly aCocher: readonly RegleDAlias[] }

export interface DossiersDesNuances {
  readonly source: string; readonly cible: string; readonly type: RegleDAlias['type']; readonly dossiers: readonly string[];
  /** Le mode en vigueur de chaque dossier, `null` sans mode. */
  readonly associations: readonly { readonly dossier: string; readonly mode: string | null }[];
}

export interface DossierAVoir {
  readonly source: string; readonly type: RegleDAlias['type']; readonly dossier: string;
  readonly nombre: number; readonly ailleurs: number; readonly ailleursSur: number; readonly choix?: 'voulu' | 'signaler';
  /** Une variable d'un dossier déjà répondu a reçu un alias. */
  readonly avecAlias?: true;
}

/** `differences` : tout ce que la comparaison signalerait, les `gardees` comprises. */
export type PaireAVoir = PaireProposee & { readonly differences: number; readonly gardees: number };

export interface ExempleDeStyles { readonly nom: string; readonly dossiers: readonly string[]; readonly styles: readonly string[] }

export type MessageDeConfiguration =
  /** `collections` : seulement en structure libre, celles du fichier et de la library retenue. */
  | { type: 'configuration'; library: LibraryConfiguree | null; candidates: readonly LibraryConfiguree[]; niveau: NiveauDAccessibilite; reglesDUsage?: boolean; collections?: readonly CollectionConfiguree[]; composant?: ChoixDeComposant | null; composants?: readonly ChoixDeComposant[]; choixDuFichier?: readonly string[]; rang?: number; variantes?: ReturnType<typeof variantesLibresAConfigurer>; fonction?: ReturnType<typeof fonctionAConfigurer> }
  /** `proposees` : absent quand la réponse suit un rangement, l'écran garde alors la liste qu'il a reçue. Hors structure libre, les deux listes sont vides. */
  | { type: 'regles-d-alias'; rangees: readonly RegleDAlias[]; dossiersDesAlias?: readonly DossiersDesNuances[]; proposees?: readonly RegleProposee[];
    /** Par source et type de `proposees`. */
    verifications?: readonly VerificationDAlias[];
    /** Les dossiers hors règle des règles rangées, sans la clé de leurs variables. */
    dossiersHorsRegle?: readonly DossierAVoir[];
    /** Les paires de groupes à comparer (5.7-D), avec les choix rangés ; absents quand la réponse suit le rangement d'un choix. */
    paires?: readonly PaireAVoir[]; choixDePaires?: readonly ChoixDePaire[];
    /** Les jeux de styles et le compte de chaque champ (5.14), absents quand la réponse suit un rangement ; `espaces` : les valeurs de texte qui commencent ou finissent par une espace. */
    jeux?: readonly JeuPropose[]; champsDesJeux?: readonly CompteDeChamp[]; espaces?: number;
    /** Le nom de style présent dans le plus de dossiers, que les exemples de la page citent ; `null` sans nom commun. */
    exempleDeStyles?: ExempleDeStyles | null;
    /** Vrai quand le catalogue ou les styles ne se sont pas lus : des listes vides ne disent alors pas « rien à régler ». */
    lectureEchouee?: true;
    collectionsDesModes?: readonly { cle: string; nom: string; modes: readonly { id: string; nom: string }[] }[];
    /** Les dossiers de composants : la réponse rangée, `null` sans réponse, et les dossiers à proposer quand le catalogue vient d'être lu. */
    dossiersDeComposants?: { readonly choisis: readonly DossierDeComposants[] | null; readonly proposes?: readonly DossierDeComposantsPropose[] };
    /** Les choix rangés sur les jeux et les textes (5.14) ; présents après chaque lecture et chaque rangement. */
    choixDesJeux?: ChoixDesJeux }
  /**
   * Ce que l'annulation a fait. `refus` : une autre opération court (`occupe`) ou le fichier ne déclare plus UCM (`hors-ucm`), rien n'est
   * touché. `journal` : `absent` sans journal, `illisible` quand il existe sans se lire (laissé tel quel). `sautees` reste au journal ;
   * `limiteDesUsages` vaut vrai quand le lot porte une création, dont les usages dans d'autres fichiers échappent au plugin.
   */
  | {
    type: 'structure-annulee'; demande: number; refus: 'occupe' | 'hors-ucm' | null; journal: 'lu' | 'absent' | 'illisible';
    defaites: number; sautees: readonly LigneDAnnulationSautee[]; restantes: number; limiteDesUsages: boolean;
  };
