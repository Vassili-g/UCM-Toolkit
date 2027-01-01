/**
 * Le domaine `analyse` : l'analyse du composant sélectionné, son identité et ce
 * qui la rend périmée. En structure libre, les tokens reconnus par le kit départagent les libraries et le message final nomme leurs collections.
 *
 * `analyser` lit le relevé du jeu de variants et le catalogue de référence (la
 * library choisie, sinon les variables du fichier), lance le moteur de
 * l'exporteur, puis les contrôles du kit. Les constats rendus sont ceux du kit
 * et ceux du moteur, traduits. Rien n'est écrit dans le document, et un
 * résultat `partielle` ne produit jamais de contrat. Une seule opération court à
 * la fois, analyse ou écriture de corrections : une seconde demande reçoit
 * `occupe`. Les constats passent par `proposerLesCorrections` du kit puis par les ignorés rangés dans le document ; l'analyse retient les corrections des constats visibles, par identifiant.
 *
 * Une analyse se périme de trois façons, et une seule fois : après une
 * écriture du plugin (`ecriture`), sur un changement de la page qui touche un
 * nœud du jeu analysé (`document`, dont le Ctrl+Z), sur une sélection Figma
 * d'un autre jeu de variants (`selection`). La sélection que le plugin pose
 * lui-même, au clic sur un constat, ne périme rien.
 *
 * Les nœuds surveillés viennent de la topologie du jeu (`topologie.ts` du
 * socle), lue avec le sujet. L'écoute des pages s'ouvre avant cette lecture et
 * garde les identifiants reçus jusqu'à ce que l'inventaire soit connu : un
 * événement reçu dans l'intervalle périme l'analyse si son nœud y figure. La
 * couverture de l'inventaire, trous de lecture et pages non écoutées compris,
 * reste sur l'analyse (`analyseARelire`) : une analyse dont la couverture est
 * incomplète ou inconnue doit être relue, jamais réutilisée.
 *
 * La session (`sessionDesAnalyses`) retient d'un sujet les sorties des lecteurs, les requêtes pures calculées sur elles et
 * le suivi de l'acquisition. Une demande prépare une révision de travail ; la session ne la reçoit qu'à la promotion
 * (`promouvoirLaRevision`), et une révision jetée la laisse telle quelle. Le journal marque d'invalides les sujets retenus qu'il
 * a touchés (`etatDeLEntree`), et la marque survit aux demandes annulées, arrêtées ou périmées. Elle est séparée de `AnalyseCourante`, qui porte
 * l'état affiché d'une génération : réponses, corrections fixées et péremption ne passent jamais dans la session.
 *
 * Une demande Analyser ne reprend le résultat du moteur d'une entrée qu'après `validerLEntree` : relevé, catalogue,
 * dépendances du moteur et règles relus égaux à ceux de l'entrée, et rien dans le jeu que la relecture ne couvre pas
 * (maître distant ou hors page écoutée, style illisible). Contrôles, corrections et projection ne dépendent pas de cette validation : chaque requête
 * pure se reprend de l'entrée du sujet quand les entrées qu'elle lit égalent celles que la demande vient de lire (`creerLesRequetes`).
 *
 * Une demande d'origine `prelecture` (lot 16, `prelecture.ts`) est une analyse que l'interface ne voit pas : elle n'envoie rien (`emettre`,
 * et `perime` par `AnalyseCourante.silencieuse`), cède par tranches de `BUDGET_DISCRET_MS`, lit le catalogue sans import par clé et promeut
 * son entrée quand elle finit complète. Elle ne se lance que sans opération en cours, sans analyse applicable à l'écran et sans entrée
 * `utilisable` pour le sujet. Un clic Analyser la prend au premier plan (`EtatDeLaPrelecture.adopter`) ; une écriture du plugin ou un
 * événement du document la lève.
 */
import { lireLesReglesDUsage } from '../ecriture/configuration';
import { adapterLesExpositionsIcones, lectureComplete, CONSTATS_DES_REGLES_D_USAGE, CONSTATS_DE_LA_STRUCTURE_LIBRE } from '@ucm-kit/core/controles';
import { jugeeCommeUcm, type ArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import {
  calquesDuReleve, controlerCouchesParEtapes, controlerLAccessibiliteParEtapes, controlerLeContrasteDeLaPieceParEtapes, controlerLeNommageDesCalques, controlerLaStructureParEtapes, controlerLaTypographieParEtapes, controlerLeThemeParEtapes, controlerMappingParEtapes, controlerNommageParEtapes, controlerOublisParEtapes, estUnePieceInterne, sansLaCascadeDesVariants, sansLesConstatsDesIconesCorrigees, clesDesCandidatsDeRepliDeLAncienneLibrary, clesDesTokensDeCouleurAttendus, clesDesVariablesDeLayoutDesAliasDeComposant, clesDesTokensDeTailleAttendus, proposerLesCorrectionsParEtapes, tokensDuComposant,
  type CatalogueDeReference, type Constat, type ContexteDHote, type Correction, type CouleurDePieceJugee, type OccurrenceDeContraste, type LiaisonLue, type LibrariesActives, type ReleveDeComposant,
} from '@ucm-kit/core/controles';
import type { NomsDesIcones } from '@ucm-kit/core/referentiel';
import { lireLesLibraries, type LectureDesLibraries, type PortDeBibliotheque } from 'ucm-plugin-socle/src/bibliotheque';
import { acquis, doitEtreRelue, type Couverture, type FaitDeRessource, type MaitreLu } from 'ucm-plugin-socle/src/composant/analyse/faits';
import { porteeDuChangement, porteeDesChangementsDeStyle, relecturesObligatoires, type AnciensParents, type ChangementDeStyleRecu, type ChangementRecu, type PorteeDuChangement } from 'ucm-plugin-socle/src/composant/analyse/couverture';
import { creerLeJournal, type JournalDeChangements, type OrigineDEcriture, type RaisonDInterruption } from 'ucm-plugin-socle/src/composant/analyse/journal';
import { lectureNative, type LecteurDeChamp } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import { creerInventairesDeLaDemande, type InventairesDeLaDemande } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { BORNES_DE_RETENTION, type BornesDeRetention } from 'ucm-plugin-socle/src/composant/analyse/retention';
import { creerLaSession, type EntreeDeSession, type RequeteRetenue, type SessionDAnalyse } from 'ucm-plugin-socle/src/composant/analyse/session';
import { raisonsDInvalidation, type RaisonDInvalidation } from 'ucm-plugin-socle/src/composant/analyse/invalidations';
import { ouvrirUneRevision, type RevisionDeTravail } from 'ucm-plugin-socle/src/composant/analyse/revisions';
import { ecartsDesSorties, egalesExactement, egalesExactementParEtapes, type EcartDeSortie } from 'ucm-plugin-socle/src/composant/analyse/validation';
import { executerAuPlus } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { creerMemoireDeRessources, type LecturesDeRessources } from 'ucm-plugin-socle/src/composant/analyse/ressources';
import { avecLesPagesNonEcoutees, inventaireDePeremption, lireLaTopologieDuJeu, type NoeudALire } from 'ucm-plugin-socle/src/composant/analyse/topologie';
import { BUDGET_DE_LAYERS_PAR_DEFAUT } from 'ucm-plugin-socle/src/composant/contract/budget';
import { analyserLeComposant, type ResultatSansPublication } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { estContracte, nomsDeLaPage, nomsGardesDeLaPage } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { extractRules, type ExtractedRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { avecLeFondDeLHote, fondsDesOccurrences, occurrencesDeContraste } from '../contrasteDeLaPiece';
import { anomaliesDesPieces, constatsDesInstances, constatsDesPieces, couleursDeLaPiece, sansLesCouleursJugeesParLHote } from '../couleursDesPieces';
import { ouvrirLaMesure, fermerLaMesure, etape, compter, retenirLeMaximum, attendrePourLaMesure, mesurerLeCalcul, mesurerSousCompteur, type Compteur, type TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { AnalyseAnnulee, creerContexteCooperatif, verifierLAnnulation, type ContexteCooperatif, type JetonDAnnulation, type OptionsDeCooperation } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';

import { avecLesFondsDElevation, catalogueDuFichier, chargerLesTaillesLibres, chargerLesValeurs, clesDesFondsDElevation, fondDeLaPageFigma, lireLeCatalogueDeLibrary, type OptionsDeCatalogue } from '../catalogue';
import type { NoeudLu } from '../consommateurs';
import { constatsDuMoteur, sansLesDoublonsDuMoteur, sansLesPointsDUnProprietaire } from '../constatsDuMoteur';
import { avecLesMentionsDeLayers } from '../mentionsDesConstats';
import { enregistrerLesImports, idsDesLocales, lireLesVariables } from '../lecture';
import { sujetDe, type PortDuComposant } from '../lectureDuComposant';
import { lireLaLibraryRangee, lireLeChoixDuComposant, lireLesChoixDesComposants } from '../ecriture/configuration';
import { variablesDuComposantLibre } from '@ucm-kit/core/controles';
import { propositionsRetirees, separerLesIgnores } from '../ecriture/ignores';
import { lireLesGardes, lireLesIgnores, lireLesJustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { PluginMessage } from '../messages';
import type { NiveauDAccessibilite } from '../messages/configuration';
import type { CauseDePartielle, CauseDePeremption, DemandeDAnalyse, DetailDePeremption, HotesDeLAnalyse, IntentionDAnalyse, StatutDAnalyse, PhaseDAnalyse, ProgressionDAnalyse } from '../messages/analyse';
import type { IdentiteDAnalyse, OrigineDeSelection } from '../messages/commun';
import { constatsDeRegles, constatsDesProprietesExposees, lireLesEditionsDesIcones, internesAPoser, lireLesRegles, retenirLesModeles, type ReleveDesRegles } from '../regles';
import { lireLeReleve, type IssueDuReleve } from '../releveDuComposant';
import { controlerLesTextesSansPropriete } from '../textesSansPropriete';
import { lireLesLibrariesAuClic } from './anticipation';
import { capturerSiDemande, PROPRIETES_DE_STYLE } from './capture';
import { lireLaDeclaration } from './commun';
import { etablirLeContexte, rechercheRefusee, type HotesRetenus } from './contexteDeLaPiece';
import { hotesDeLaPiece, portDesHotesDeFigma, type HotesDeLaPiece, type NoeudHote } from './hotesDeLaPiece';
import { liaisonsRetenues, librariesDuComposant, libraryDeReference, retenirLesLiaisons } from './bibliotheque';
import { FAMILLES_DE_CONTROLES, FAMILLES_UCM, PROJECTIONS, type NomDeFamille } from './projectionsDesControles';
import { lireLeNiveau } from './configuration';
import type { Contexte, Traiter } from './contexte';
import { portDeLecture, selectionLue } from './lectureDeFigma';

export const TYPES: readonly DemandeDAnalyse['type'][] = ['analyser', 'annuler-analyse', 'analyse-rendue'];

interface AnalyseCourante {
  readonly identite: IdentiteDAnalyse;
  /** Les identifiants des nœuds du jeu analysé : le jeu, ses variants et leurs calques. */
  readonly noeuds: ReadonlySet<string>;
  /** Les sujets que la sélection peut désigner sans périmer l'analyse : le jeu et ses variants. */
  readonly admis: ReadonlySet<string>;
  /** Ce que la surveillance couvre : les trous de lecture du jeu et les pages non écoutées. */
  couverture: Couverture;
  /** Le curseur du journal à l'ouverture de l'écoute de la demande : `depuis(curseur)` rend ce qui a changé depuis. */
  readonly curseur: number;
  /** Le parent de chaque sommet de l'inventaire, tel que la topologie l'a lu : de quoi situer une suppression ou un déplacement. */
  readonly parents: ReadonlyMap<string, string>;
  /** Les pages que l'écoute de l'analyse couvre : celle du sujet et la page courante à l'ouverture. */
  readonly pages: ReadonlySet<string>;
  /**
   * Les maîtres locaux des instances du jeu, sur une page écoutée, et leurs descendants : un changement dessous touche le
   * sujet. Connus après la lecture des dépendances (`suivreLesMaitres`), vides avant.
   */
  maitres: ReadonlySet<string>;
  /**
   * Les nœuds que la recherche d'hôtes d'une pièce a lus (hôtes, pièces intermédiaires, instances qui posent la pièce) : ils entrent dans
   * `maitres`, qu'une relecture des dépendances ne doit pas écraser (`suivreLesHotes`, P41 lot 3.3).
   */
  hotes: ReadonlySet<string>;
  /**
   * Les nœuds que le plugin a écrits hors du sujet, le témoin du sceau avec ses descendants (`ecarterDuSujet`). La session retient cette
   * même instance : l'ensemble se remplit après la promotion, et la reprise sur la foi du journal le voit.
   */
  readonly horsSujet: Set<string>;
  /**
   * Vrai dès que la recherche d'hôtes d'une pièce a servi à l'analyse, même sans hôte trouvé : un composant ou une instance créés ensuite
   * peuvent ajouter un hôte que ce suivi ne nomme pas (`jugerLesHotes`).
   */
  rechercheDHotes?: true;
  /**
   * Vrai dès qu'un nœud pouvant poser une instance a été créé ou déplacé depuis le début de la demande, avant que la recherche d'hôtes ait rendu son
   * résultat : cette recherche a pu le lire ou non, et `suivreLesHotes` périme l'analyse plutôt que de le deviner.
   */
  posePossibleAvantLaRecherche?: true;
  /** Les corrections des constats rendus, par identifiant : l'écriture n'écrit que celles-là. */
  corrections: ReadonlyMap<string, Correction>;
  /** Tous les constats de l'analyse, ignorés compris, par identifiant : Ignorer et les questions les retrouvent ici. */
  constats: ReadonlyMap<string, Constat>;
  releve: ReleveDeComposant | null;
  /** Le catalogue de l'analyse : la propagation depuis un modèle y cherche les variables visées. */
  catalogue: CatalogueDeReference | null;
  /** Les noms de calque que les règles `@icons` citent, ou `'inconnus'` quand elles n'ont pas été lues : la Préparation ne renomme aucun calque cité (`citeParUneRegleDIcone`). */
  nomsDesIcones: NomsDesIcones;
  /** Où le sceau se pose et sous quel statut final l'analyse a rendu ses constats (`sujetDuSceau`) ; `null` tant que le résultat final manque. */
  sceau: { readonly noeud: string; readonly statut: StatutDAnalyse } | null;
  /** Vrai dès que le résultat final complet ou partiel a retenu ses corrections ; ni le provisoire, ni une fin annulée ou arrêtée n'y suffisent. */
  finalisee: boolean;
  perimee: boolean;
  /** Vrai pour une prélecture que l'interface ne connaît pas : sa péremption ne lui est pas annoncée (`perimer`). */
  silencieuse: boolean;
}

let generation = 0;
let courante: AnalyseCourante | null = null;
/** La page du sujet de la dernière analyse, que le suivi écoute avec la page courante. */
let pageDuSujet: PageNode | undefined;

/** L'hôte que le designer a choisi pour juger une pièce posée par plusieurs composants, par clé de la pièce : l'analyse suivante le garde tant que l'hôte pose encore la pièce. */
const hotesChoisis = new Map<string, string>();

/**
 * Le relevé des règles tel que la session le retient : les nœuds Figma de `ReleveDeSource` (conteneur vierge, maître local,
 * instance source) y sont réduits à leur identifiant. Aucune requête reprise ni validation ne les lit : les règles se relisent
 * sur la page, et seul `lireLesRegles` lit le scan frais.
 */
export type RelevesDeSourceRetenu = { readonly conteneurDuComposant: boolean; readonly conteneurVierge: string | null; readonly maitreLocal: string | null; readonly instanceSource: string | null };

/** Le résultat du moteur tel que la session le retient : sans `pourLaPublication` ni nœud Figma (voir `sansPublication`). */
export type MoteurRetenu = Omit<ResultatInterne, 'pourLaPublication' | 'rules'> & {
  /** Les faits des props exposées, calculés avant le retrait des entrées de publication. */
  questionsExposees?: readonly Constat[];
  rules: Omit<ExtractedRules, 'releve'> & { releve: RelevesDeSourceRetenu };
  /** Les couleurs des pièces jugées en anomalie (8.2) : le jugement lit `pourLaPublication`, que la session ne garde pas. Absent d'un double de test. */
  couleursDesPieces?: readonly CouleurDePieceJugee[];
  /**
   * Les verdicts d'aperçu des couleurs que les pièces de l'hôte tiennent de leurs icônes (D2) : chaque occurrence les repeint, et C92 n'a rien à
   * en dire. Même source que le jugement d'une pièce analysée seule ; absent d'un double de test.
   */
  apercusDesPieces?: readonly CouleurDePieceJugee[];
  /**
   * Les noms des composants internes de l'hôte qui recevront un bloc de règles (`internesAPoser`, même définition que l'écriture) :
   * le calcul lit `pourLaPublication`. Absent d'un double de test. `moteur` n'entre dans aucune comparaison de
   * `ecartsDesSorties` : la valeur n'invalide pas l'entrée de session.
   */
  internesAPoser?: readonly string[];
};

/** Ce que la lecture des règles prend du moteur : un résultat interne ou un résultat retenu. */
export type SurfaceDuMoteurRetenu = Pick<MoteurRetenu, 'props' | 'stateModel' | 'imbriques'>;

/** Un style de texte ou d'effet du jeu, avec sa définition lue par identifiant. */
export interface StyleDeDependance {
  /** `mixte` pour un texte dont le style ne se lit pas en un identifiant. */
  readonly id: string;
  /** Les propriétés de `PROPRIETES_DE_STYLE`, en valeurs simples ; `null` quand le style ne se lit pas (mixte, introuvable, refusé). */
  readonly definition: unknown;
}

/** Le maître d'une ou plusieurs instances du jeu, ou d'une instance sous un autre maître local, tel que `getMainComponentAsync` le rend. */
export interface MaitreDeDependance {
  readonly id: string;
  /** Combien d'instances du jeu ont ce maître ; 0 pour un maître atteint seulement sous un autre maître. */
  readonly instances: number;
  /** Vrai pour un maître de library ; `null` quand `remote` ne se lit pas. */
  readonly remote: boolean | null;
  /** La page du maître ; `null` sans page (maître distant). */
  readonly page: string | null;
  /** Le maître local, ou son jeu de variants, et tous leurs descendants. Vide pour un maître distant ou d'origine inconnue. */
  readonly noeuds: readonly string[];
  /**
   * Les instances sous le maître local (son jeu compris). Leurs maîtres entrent à leur tour dans `DependancesDuMoteur.maitres`.
   * 0 pour un maître distant, non parcouru.
   */
  readonly instancesImbriquees: number;
  /** Ce que le moteur lit de la page du maître local, par la même fonction (`nomsDeLaPage`) : les noms de composant des conteneurs de règles. `null` sans page ou pour un maître distant. */
  readonly nomsDeLaPage: readonly string[] | null;
  /**
   * Les liaisons de chaque nœud de `noeuds`, dans le même ordre : `boundVariables` en valeurs simples, `null` sans liaison.
   * `NodeChangeProperty` ne nomme pas `boundVariables` : tant que E4 n'a pas montré qu'un changement de liaison émet un
   * `nodechange`, elles se relisent et se comparent. Vide pour un maître distant.
   */
  readonly liaisons: readonly unknown[];
  /**
   * Pour un maître distant, ce que le moteur en lit (`CHAMPS_DU_MAITRE_DISTANT`, son parent, et son jeu quand il en a un),
   * relu à chaque demande : une mise à jour de library le change sans événement démontré. `null` pour un maître local ou
   * d'origine inconnue.
   */
  readonly definition: unknown;
}

/**
 * Un calque sous une instance d'un maître distant, relu : `[id, parent, ...valeurs de CHAMPS_SOUS_UNE_INSTANCE, maître]`.
 * Le parent et le maître sont des identifiants ; le maître est celui lu pour un calque `INSTANCE`, `null` sinon.
 */
export type CalqueDInstanceDistante = readonly unknown[];

/**
 * Ce que le moteur lit hors du jeu, du relevé et du catalogue, lu avant lui à chaque demande : le scan des règles de la
 * page du sujet, l'index des variables et collections locales, la définition des styles du jeu et le maître de ses
 * instances. La validation les compare ; ce qu'elle ne peut pas relire refuse la reprise.
 */
export interface DependancesDuMoteur {
  /** Le scan des règles (`extractRules`), ses nœuds réduits à leur identifiant. */
  readonly regles: unknown;
  readonly collectionsLocales: readonly { readonly id: string; readonly nom: string }[];
  /** Dans l'ordre de `getLocalVariablesAsync` : le premier occupant d'un nom de token garde ce nom dans l'index du moteur. */
  readonly variablesLocales: readonly { readonly id: string; readonly nom: string; readonly collection: string }[];
  /** Les styles de texte et d'effet du jeu et de ses calques, dans l'ordre du parcours. */
  readonly styles: readonly StyleDeDependance[];
  /** Les instances du jeu et de ses calques, y compris celles dont le maître ne se lit pas. */
  readonly instances: number;
  /**
   * La fermeture des maîtres, un par identifiant : ceux des instances du jeu dans l'ordre du parcours, puis, niveau par
   * niveau, ceux des instances sous un maître local déjà lu. Le moteur lit ces maîtres-là à travers les composants imbriqués.
   */
  readonly maitres: readonly MaitreDeDependance[];
  /**
   * Les instances sous un maître local dont le maître ne se lit pas, ou qui restent au-delà de `PROFONDEUR_DES_MAITRES` :
   * la fermeture ne sait pas ce que le moteur lit à travers elles.
   */
  readonly imbriqueesNonLues: number;
  /**
   * Les calques des instances dont le maître est distant, dans le jeu et sous les maîtres locaux de la fermeture, dans
   * l'ordre du parcours, sans doublon. Figma n'émet aucun `nodechange` quand une mise à jour de library les change.
   */
  readonly calquesDesInstancesDistantes: readonly CalqueDInstanceDistante[];
  /**
   * Les variables hors du fichier que nomment les liaisons des maîtres, ces calques et les styles, avec leur collection, relues
   * par identifiant (`variablesDesDependances`). Absent d'une lecture de `dependancesDeFigma` seul : l'analyse l'ajoute avant la
   * validation.
   */
  readonly variablesLiees?: readonly VariableDeDependance[];
}

/** Une variable que le moteur lit par identifiant pour nommer un token : les faits de la variable et de sa collection, en valeurs simples. */
export interface VariableDeDependance {
  readonly id: string;
  /** L'état de `MemoireDeRessources.variable` : clé, nom, collection et origine, ou le refus. */
  readonly variable: unknown;
  /** L'état de `MemoireDeRessources.collection` pour sa collection ; `null` quand la variable n'en nomme aucune. */
  readonly collection: unknown;
}

/** Ce que les lecteurs ont rendu à une analyse complète. */
export interface SortiesDeSession {
  readonly releve: ReleveDeComposant;
  readonly catalogue: CatalogueDeReference;
  readonly moteur: MoteurRetenu;
  readonly regles: ReleveDesRegles | null;
  /** `null` sans lecteur de dépendances : l'entrée ne se valide alors jamais. */
  readonly dependances: DependancesDuMoteur | null;
  readonly niveau: NiveauDAccessibilite;
  readonly architectureUcm: boolean;
  readonly ignores: readonly string[];
  /** Les lecteurs (`regles`, `niveau`, `ignores`, `dependances`) dont la lecture a levé et dont la sortie est une valeur par défaut. */
  readonly lecturesRefusees: readonly string[];
  /** Le contexte d'hôte d'une pièce interne analysée seule (P41, lot 3.2) ; absent d'un autre composant et d'une recherche qui attend le choix de l'hôte. */
  readonly hote?: ContexteDHote;
  /** Les verdicts de l'hôte sur les couleurs de la pièce ; absents sans hôte établi ou quand le jugement de l'hôte n'a pas abouti. */
  readonly couleursDeLaPiece?: readonly CouleurDePieceJugee[];
  /**
   * Ce que le contraste de toutes les variantes d'une pièce lit en plus des verdicts (P41, lot 3.4) : les occurrences de la pièce dans l'hôte
   * et ce qu'elles repeignent, et le niveau, que seul ce contraste lit parmi les entrées des corrections.
   */
  readonly contrasteDeLaPiece?: { readonly niveau: NiveauDAccessibilite; readonly occurrences: readonly OccurrenceDeContraste[] };
}

type NomDeRequete = NomDeFamille | 'corrections' | 'projection';
/** `controles` : les constats des familles du kit, rassemblés dans l'ordre du produit ; `corrections` les lit. */
type NomDEntree = keyof SortiesDeSession | NomDeRequete | 'controles';

/**
 * Les requêtes pures de l'analyse, avec ce que chacune a lu. Les constats sont ceux du kit, sans réponse ni correction fixée.
 * Une famille de contrôles est une requête ; `controle-theme` et `controle-structure` n'y figurent que pour une architecture
 * UCM (clés de l'index) : une entrée qui ne les porte pas ne les a pas jugées.
 */
export interface RequetesDeSession extends Record<string, RequeteRetenue<unknown, NomDEntree>> {
  readonly 'controle-nommage': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly 'controle-mapping': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly 'controle-couches': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly 'controle-oublis': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly 'controle-accessibilite': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly 'controle-typographie': RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly corrections: RequeteRetenue<readonly Constat[], NomDEntree>;
  readonly projection: RequeteRetenue<{ readonly visibles: readonly Constat[]; readonly ignores: readonly string[] }, NomDEntree>;
}

export type EntreeDeSessionDAnalyse = EntreeDeSession<SortiesDeSession, RequetesDeSession>;

/**
 * Ce que chaque requête lit, et rien d'autre : l'entrée retenue en session part de cette liste. Aucune requête ne lit un
 * état de module, l'heure ni un ordre d'itération rempli ailleurs : les mémoires du kit sont des `WeakMap` par catalogue ou
 * relevé, qui ne changent pas un résultat.
 * - une famille de contrôles : le relevé et le catalogue, dont elle ne lit qu'une part (`projectionsDesControles.ts`) ; le
 *   niveau d'accessibilité pour l'accessibilité et le thème (C59 juge sa proposition à ce niveau) ;
 * - `corrections` : les constats du moteur et des règles s'ajoutent aux contrôles, d'où `moteur` et `regles` ; le `niveau` fixe le seuil que C25 et C59 gardent ;
 * - `projection` : les ignorés rangés écartent des constats des corrections.
 */
const ENTREES_DES_REQUETES: Readonly<Record<NomDeRequete, readonly NomDEntree[]>> = {
  'controle-nommage': ['releve', 'catalogue'],
  'controle-mapping': ['releve', 'catalogue'],
  'controle-couches': ['releve', 'catalogue'],
  'controle-oublis': ['releve', 'catalogue'],
  'controle-accessibilite': ['releve', 'catalogue', 'niveau'],
  'controle-typographie': ['releve', 'catalogue', 'hote'],
  'controle-theme': ['releve', 'catalogue', 'niveau'],
  'controle-structure': ['releve', 'catalogue'],
  corrections: ['releve', 'catalogue', 'niveau', 'moteur', 'regles', 'controles', 'architectureUcm', 'hote', 'couleursDeLaPiece', 'contrasteDeLaPiece'],
  projection: ['corrections', 'ignores'],
};

/**
 * Rend les deux fonctions par lesquelles `analyser` passe ses requêtes, sur l'entrée promue `entree` du sujet, quel que soit son
 * état (`null` pour Actualiser et sans entrée : rien ne se reprend alors) et les valeurs `actuelles` de la demande.
 * Une requête est une fonction pure de ses entrées : son résultat retenu vaut pour les entrées que la demande a lues, et la
 * comparaison suffit, que l'entrée soit invalidée par le journal, à relire ou refusée par la validation. Chacune compte la requête dans
 * `requetesNonRejouees` ou `requetesRejouees`, et sous son nom (`reprise:<requête>`, `rejeu:<requête>`).
 * - `famille` reprend le résultat de l'entrée quand la part des données que la famille lit est égale (`egalesExactement`) à
 *   celle de l'entrée, projection fraîche contre projection retenue ; la famille se calcule toujours sur les données entières.
 *   La projection retenue se recalcule sur le relevé et le catalogue de l'entrée : la session ne la double pas. Quand le
 *   relevé, le catalogue et le niveau sont égaux en entier, les projections le sont aussi, sans être calculées. Une famille
 *   que l'entrée n'a pas jugée (UCM déclarée depuis) se calcule.
 * - `requete` reprend `corrections` ou `projection` quand toutes leurs entrées égalent les valeurs `actuelles`. Une valeur
 *   absente de `actuelles` ne vaut jamais égale. Le résultat de chaque requête s'y inscrit, repris ou recalculé : une requête
 *   amont rejouée dont le résultat reste égal ne rejoue pas celles qui la lisent. `controles` y est le rassemblement des
 *   familles, sans la cascade des variants (`sansLaCascadeDesVariants`), posé par l'appelant.
 */
export function creerLesRequetes(entree: EntreeDeSessionDAnalyse | null, actuelles: Map<NomDEntree, unknown>) {
  const egales = new Map<NomDEntree, boolean>();
  const retenue = (nom: Exclude<NomDEntree, NomDeFamille>): unknown => {
    if (nom === 'controles') return entree && sansLaCascadeDesVariants(FAMILLES_DE_CONTROLES.flatMap((famille) => (entree.requetes[famille] as RequeteRetenue<readonly Constat[]> | undefined)?.resultat ?? []));
    return nom === 'corrections' || nom === 'projection' ? entree?.requetes[nom].resultat : entree?.sorties[nom];
  };
  const egale = (nom: Exclude<NomDEntree, NomDeFamille>): boolean => {
    let issue = egales.get(nom);
    if (issue === undefined) {
      issue = actuelles.has(nom) && egalesExactement(retenue(nom), actuelles.get(nom));
      egales.set(nom, issue);
    }
    return issue;
  };
  const entreesIdentiques = (): boolean => egale('releve') && egale('catalogue') && egale('niveau') && egale('hote');
  const projectionInchangee = (nom: NomDeFamille, retenu: EntreeDeSessionDAnalyse): boolean => {
    if (entreesIdentiques()) return true;
    if (!actuelles.has('releve') || !actuelles.has('catalogue') || !actuelles.has('niveau')) return false;
    const fraiche = PROJECTIONS[nom](actuelles.get('releve') as ReleveDeComposant, actuelles.get('catalogue') as CatalogueDeReference, { niveau: actuelles.get('niveau') as NiveauDAccessibilite, hote: actuelles.get('hote') as ContexteDHote | undefined });
    const gardee = PROJECTIONS[nom](retenu.sorties.releve, retenu.sorties.catalogue, { niveau: retenu.sorties.niveau, hote: retenu.sorties.hote });
    return egalesExactement(fraiche, gardee);
  };
  const famille = async (nom: NomDeFamille, calculer: () => Promise<Constat[]>): Promise<readonly Constat[]> => {
    const gardee = entree?.requetes[nom] as RequeteRetenue<readonly Constat[]> | undefined;
    if (entree && gardee && projectionInchangee(nom, entree)) {
      compter('requetesNonRejouees');
      compter(`reprise:${nom}`);
      return gardee.resultat;
    }
    compter('requetesRejouees');
    compter(`rejeu:${nom}`);
    return calculer();
  };
  const requete = async <N extends 'corrections' | 'projection'>(nom: N, calculer: () => Promise<RequetesDeSession[N]['resultat']>): Promise<RequetesDeSession[N]['resultat']> => {
    let resultat: RequetesDeSession[N]['resultat'];
    if (entree && ENTREES_DES_REQUETES[nom].every((lue) => egale(lue as Exclude<NomDEntree, NomDeFamille>))) {
      resultat = entree.requetes[nom].resultat as RequetesDeSession[N]['resultat'];
      compter('requetesNonRejouees');
      compter(`reprise:${nom}`);
    } else {
      compter('requetesRejouees');
      compter(`rejeu:${nom}`);
      resultat = await calculer();
    }
    actuelles.set(nom, resultat);
    return resultat;
  };
  return { famille, requete };
}

let bornesDeRetention: BornesDeRetention = BORNES_DE_RETENTION;

/** Pour les tests : change les bornes de la session jusqu'à `reinitialiserLAnalyse`. */
export function fixerLesBornesDeRetention(bornes: Partial<BornesDeRetention>): void {
  bornesDeRetention = { ...BORNES_DE_RETENTION, ...bornes };
}

const session: SessionDAnalyse<SortiesDeSession, RequetesDeSession> = creerLaSession({
  bornes: () => bornesDeRetention,
  // Les ressources que la validation relit : chacune est une arête entre l'entrée et ce qu'elle suppose de Figma.
  aretes: ({ sorties: { dependances } }) => dependances ? dependances.collectionsLocales.length + dependances.variablesLocales.length + dependances.styles.length + dependances.maitres.length : 0,
});

/** La session d'analyse : une entrée par sujet, remplie par les analyses complètes. */
export function sessionDesAnalyses(): SessionDAnalyse<SortiesDeSession, RequetesDeSession> {
  return session;
}

/** Toutes les variantes : le filtre de `couleursDeLaPiece` quand le jugement de l'hôte se garde en entier, pour les pièces qu'il pose. */
const TOUTES_LES_VARIANTES: ReadonlySet<string> = { has: () => true } as unknown as ReadonlySet<string>;

/**
 * Le résultat du moteur sans `pourLaPublication` et sans les nœuds Figma que `rules.releve` porte. Les doubles de test
 * du moteur n'ont pas de `rules` : ils passent tels quels.
 */
async function sansPublication(interne: ResultatInterne, releveDuComposant: ReleveDeComposant, inventaires?: InventairesDeLaDemande): Promise<MoteurRetenu> {
  const { pourLaPublication, rules, ...reste } = interne;
  if (!rules) return reste as MoteurRetenu;
  const { releve } = rules;
  const couleursDesPieces = anomaliesDesPieces(interne);
  const apercusDesPieces = couleursDeLaPiece(interne, TOUTES_LES_VARIANTES).filter(({ verdict }) => verdict === 'apercu');
  const internes = internesAPoser(interne);
  return { ...reste, questionsExposees: constatsDesProprietesExposees(interne, releveDuComposant, await lireLesEditionsDesIcones(interne, inventaires)), ...(couleursDesPieces.length > 0 ? { couleursDesPieces } : {}), ...(apercusDesPieces.length > 0 ? { apercusDesPieces } : {}), ...(internes ? { internesAPoser: internes } : {}), rules: { ...rules, releve: { conteneurDuComposant: releve.conteneurDuComposant, conteneurVierge: idDuNoeud(releve.conteneurVierge), maitreLocal: idDuNoeud(releve.maitreLocal), instanceSource: idDuNoeud(releve.instanceSource) } } };
}

export type RevisionDAnalyse = RevisionDeTravail<SortiesDeSession, RequetesDeSession>;

/**
 * Promeut la révision de l'analyse `identite` dans la session, ou la jette. La promotion exige une fin `complete`, une
 * identité encore courante (même sujet, même génération), une analyse non périmée (génération inapplicable comprise) et
 * rien au journal depuis son curseur qui l'invalide : écriture, interruption de page, débordement. Un changement de
 * portée `sujet` ou `inconnue` a déjà périmé l'analyse à sa réception. Un changement reçu après la promotion n'y change
 * rien : l'entrée promue passe alors par la validation de la demande suivante.
 */
function promouvoirLaRevision(revision: RevisionDAnalyse, identite: IdentiteDAnalyse, statut: StatutDAnalyse, sorties: SortiesDeSession, requetes: RequetesDeSession): void {
  if (statut !== 'complete' || !courante || !memeIdentite(courante.identite, identite)) return revision.jeter();
  const { curseur, noeuds, admis, parents, pages, couverture, maitres, horsSujet, perimee } = courante;
  revision.preparer({ sorties, requetes, suivi: { curseur, noeuds, admis, parents, pages, couverture, maitres, horsSujet } });
  revision.promouvoir(!perimee && !ecritureDepuisLAnalyse(identite) && !couvertureInterrompue(identite));
}

/** Pourquoi une entrée retenue ne se réutilise pas, quoi qu'en dise le journal : une lecture refusée ou une couverture incomplète. */
export type RaisonDeRelecture = 'releve-incomplet' | 'catalogue-inaccessible' | 'moteur-partiel' | 'couverture-incomplete' | `lecture-refusee:${string}`;

/**
 * Pourquoi la validation refuse une entrée `utilisable` à la demande courante :
 * - `couverture-de-la-demande` : l'écoute de la demande est incomplète ou interrompue, ou une écriture suit son curseur ;
 * - `page-des-regles` : le jeu n'a pas de page, et le moteur balaierait les règles de la page courante ;
 * - `page-non-suivie` : la page du jeu n'est pas une des pages que l'entrée écoutait ;
 * - `non-couvert:maitres` : un maître de la fermeture (maîtres des instances du jeu, puis des instances sous un maître
 *   local) n'est ni suivi par le journal ni relu, ou une instance du jeu n'a pas de maître lu. Un maître local est suivi
 *   sur une page que l'entrée et la demande écoutent (matrice de couverture) ; un maître distant est relu
 *   (`MaitreDeDependance.definition`, avec les calques de ses instances) ; un maître d'origine inconnue n'est ni l'un ni
 *   l'autre ;
 * - `non-couvert:maitres-autres-instances` : la fermeture est incomplète. Une instance sous un maître local n'a pas de
 *   maître lu, ou reste au-delà de `PROFONDEUR_DES_MAITRES` (`DependancesDuMoteur.imbriqueesNonLues`) ;
 * - `non-couvert:styles` : un style du jeu ne se lit pas par identifiant (mixte, introuvable, refusé). Sa définition,
 *   sinon, est relue avec les dépendances et comparée ;
 * - `lecture-refusee:dependances`, `lecture-refusee:regles` : la relecture a levé ;
 * - `different:<sortie>` : le relevé, le catalogue, les dépendances ou les règles relus diffèrent de ceux de l'entrée.
 */
export type RaisonDeNonReprise =
  | 'couverture-de-la-demande' | 'page-des-regles' | 'page-non-suivie' | 'non-couvert:maitres' | 'non-couvert:maitres-autres-instances' | 'non-couvert:styles'
  | 'lecture-refusee:dependances' | 'lecture-refusee:regles' | EcartDeSortie<'releve' | 'catalogue' | 'dependances' | 'regles'>;

export type EtatDeLEntree =
  | { readonly etat: 'absent' }
  | { readonly etat: 'utilisable' }
  | { readonly etat: 'invalide'; readonly raisons: readonly (RaisonDInvalidation | RaisonDeNonReprise)[] }
  | { readonly etat: 'a-relire'; readonly raisons: readonly RaisonDeRelecture[] };

function raisonsDeRelecture({ sorties, suivi }: EntreeDeSessionDAnalyse): RaisonDeRelecture[] {
  const raisons: RaisonDeRelecture[] = [];
  const { lecture } = sorties.releve;
  if (lecture.manquees.length > 0 || lecture.layersNonLus !== 0 || lecture.variantsNonLus.length > 0) raisons.push('releve-incomplet');
  if (sorties.catalogue.collections.some(({ etat }) => etat === 'inaccessible') || sorties.catalogue.variables.some(({ etat }) => etat === 'inaccessible')) raisons.push('catalogue-inaccessible');
  if (sorties.moteur.couverture.etat !== 'complete') raisons.push('moteur-partiel');
  if (doitEtreRelue(suivi.couverture)) raisons.push('couverture-incomplete');
  for (const lecteur of sorties.lecturesRefusees) raisons.push(`lecture-refusee:${lecteur}`);
  return raisons;
}

/**
 * Pose sur chaque entrée retenue les raisons que le journal donne depuis le dernier point évalué, puis avance ce point.
 * Les raisons restent jusqu'à la promotion d'une nouvelle entrée : une demande annulée, arrêtée ou périmée ne les efface pas.
 * Sans relecture de Figma. Appelée à l'ouverture de chaque demande, avant que le journal oublie ses vieilles entrées.
 */
function evaluerLesInvalidations(sujets: Iterable<string> = session.sujets()): void {
  if (!journal) return;
  const fin = journal.marquer();
  for (const sujet of sujets) {
    const entree = session.entree(sujet);
    if (!entree) continue;
    session.invalider(sujet, raisonsDInvalidation(entree.suivi, session.evalueJusqua(sujet) ?? entree.suivi.curseur, journal));
    session.avancerLEvaluation(sujet, fin);
  }
}

/**
 * Ce que 9.4 consulte avant de valider une entrée : `absent` sans entrée, `invalide` quand le journal a touché le sujet
 * depuis son curseur, `a-relire` quand une lecture refusée ou une couverture incomplète la rend irréutilisable,
 * `utilisable` sinon. `utilisable` n'est pas encore `valide` : les ressources sans événement se revalident par `validerLEntree`.
 */
export function etatDeLEntree(sujet: string): EtatDeLEntree {
  const entree = session.entree(sujet);
  if (!entree) return { etat: 'absent' };
  evaluerLesInvalidations([sujet]);
  const invalidations = session.invalidations(sujet) as (RaisonDInvalidation | RaisonDeNonReprise)[];
  if (invalidations.length > 0) return { etat: 'invalide', raisons: invalidations };
  const relectures = raisonsDeRelecture(entree);
  return relectures.length > 0 ? { etat: 'a-relire', raisons: relectures } : { etat: 'utilisable' };
}

/** L'issue de la validation. Seul `valide` permet de reprendre le résultat du moteur retenu ; `regles` est la relecture, égale à celle de l'entrée. */
export type ValidationDeLEntree =
  | { readonly etat: 'valide'; readonly moteur: MoteurRetenu; readonly regles: ReleveDesRegles | null }
  | { readonly etat: 'invalide'; readonly raisons: readonly RaisonDeNonReprise[] };

/** Ce que la demande courante a déjà lu avant le moteur : la validation ne relit ni le relevé ni le catalogue. `dependances` vaut `null` quand sa lecture a levé. */
export interface SortiesRelues {
  readonly releve: ReleveDeComposant;
  readonly catalogue: CatalogueDeReference;
  readonly dependances: DependancesDuMoteur | null;
}

/** La lecture des règles sur la surface d'un moteur ; `refusee` quand le lecteur a levé. */
export type RelireLesRegles = (moteur: SurfaceDuMoteurRetenu) => Promise<{ readonly regles: ReleveDesRegles | null; readonly refusee: boolean }>;

/**
 * Les maîtres des instances du jeu que le journal couvre sur les `pages` écoutées (`relecturesObligatoires`, 8.2), et
 * les identifiants que `SuivisDuSujet.maitres` doit porter : chaque maître suivi et ses descendants.
 */
function maitresSuivisParLeJournal(dependances: DependancesDuMoteur | null, pages: ReadonlySet<string>): { readonly maitres: ReadonlySet<string>; readonly noeuds: ReadonlySet<string> } {
  const aucun = { maitres: new Set<string>(), noeuds: new Set<string>() };
  if (!dependances || dependances.maitres.length === 0) return aucun;
  const faits: Record<string, FaitDeRessource<MaitreLu>> = {};
  const pageDe = new Map<string, string | null>();
  for (const { id, remote, page } of dependances.maitres) {
    pageDe.set(id, page);
    faits[id] = {
      id,
      provenance: { appel: { appel: 'getMainComponentAsync', instance: id }, origine: remote === null ? 'inconnue' : remote ? 'distante' : 'locale' },
      etat: acquis({ id, key: '', nom: '', remote: remote === true, jeu: null }),
    };
  }
  const { maitresSuivis } = relecturesObligatoires(
    { noeudsParIdentifiant: {}, variables: {}, collections: {}, styles: {}, maitres: faits, variablesDeLibrary: {}, inventaires: {} },
    { ecoutees: pages, pageDe: (id) => pageDe.get(id) ?? null },
  );
  const suivis = new Set(maitresSuivis);
  const noeuds = new Set<string>();
  // Les variants d'un même jeu partagent la même liste de nœuds : elle se parcourt une fois.
  const listes = new Set<readonly string[]>();
  for (const maitre of dependances.maitres) {
    if (!suivis.has(maitre.id)) continue;
    noeuds.add(maitre.id);
    listes.add(maitre.noeuds);
  }
  for (const liste of listes) for (const id of liste) noeuds.add(id);
  return { maitres: suivis, noeuds };
}

/**
 * Vrai quand chaque maître de la fermeture est couvert et que chaque instance du jeu a un maître lu. Un maître local est
 * couvert quand l'entrée le suivait et que la demande l'écoute encore : le journal a vu tout ce qui lui est arrivé depuis
 * le curseur de l'entrée. Un maître distant l'est par sa définition relue, que la comparaison des dépendances juge.
 */
function maitresCouverts(dependances: DependancesDuMoteur, retenus: ReadonlySet<string>, maintenant: ReadonlySet<string>): boolean {
  let instancesLues = 0;
  for (const { id, instances, remote, definition } of dependances.maitres) {
    const relu = remote === true && definition !== null;
    if (!relu && (!retenus.has(id) || !maintenant.has(id))) return false;
    instancesLues += instances;
  }
  return instancesLues === dependances.instances;
}

function raisonsDeNonReprise({ sorties, suivi }: EntreeDeSessionDAnalyse, sujet: SujetAAnalyser, identite: IdentiteDAnalyse, relues: SortiesRelues): RaisonDeNonReprise[] {
  const raisons: RaisonDeNonReprise[] = [];
  if (analyseARelire(identite)) raisons.push('couverture-de-la-demande');
  const page = pageDuNoeud<{ readonly id?: unknown } | null>(sujet.noeud, null)?.id;
  if (typeof page !== 'string') raisons.push('page-des-regles');
  else if (!suivi.pages.has(page)) raisons.push('page-non-suivie');
  if (relues.dependances === null) raisons.push('lecture-refusee:dependances');
  const { dependances } = relues;
  if (dependances) {
    const instancesDuReleve = relues.releve.variants.reduce((total, { layers }) => total + layers.filter((layer) => layer.instanceDe !== undefined).length, 0);
    const pagesEcoutees = courante && memeIdentite(courante.identite, identite) ? courante.pages : new Set<string>();
    const couverts = maitresCouverts(dependances, suivi.maitres ?? new Set(), maitresSuivisParLeJournal(dependances, pagesEcoutees).maitres);
    if (!couverts || instancesDuReleve > dependances.instances) raisons.push('non-couvert:maitres');
    if (dependances.imbriqueesNonLues > 0) raisons.push('non-couvert:maitres-autres-instances');
    if (dependances.styles.some(({ definition }) => definition === null)) raisons.push('non-couvert:styles');
  }
  raisons.push(...ecartsDesSorties<'releve' | 'catalogue' | 'dependances'>([
    { nom: 'releve', retenue: sorties.releve, relue: relues.releve },
    // Une library choisie autre change tout le catalogue. Le moteur ne lit ni le catalogue ni la library choisie : seules les
    // requêtes qui le lisent se rejouent, par la comparaison de leurs entrées (`creerLesRequetes`).
    ...(egalesExactement(sorties.catalogue.library, relues.catalogue.library) ? [{ nom: 'catalogue' as const, retenue: sorties.catalogue, relue: relues.catalogue }] : []),
    { nom: 'dependances', retenue: sorties.dependances, relue: relues.dependances },
  ]));
  return raisons;
}

/**
 * Valide l'entrée du sujet avant que la demande `identite` reprenne le résultat de son moteur. `null` quand l'entrée n'est
 * pas `utilisable` (`etatDeLEntree`) : rien à valider, la demande suit le chemin complet. Sinon chaque condition de
 * `RaisonDeNonReprise` se vérifie ; quand aucune ne manque, les règles se relisent sur le moteur retenu et se comparent
 * à celles de l'entrée. Une entrée refusée reçoit ses raisons comme marque d'invalidation, levée par la promotion suivante.
 */
export async function validerLEntree(sujet: SujetAAnalyser, identite: IdentiteDAnalyse, relues: SortiesRelues, relireLesRegles: RelireLesRegles): Promise<ValidationDeLEntree | null> {
  const entree = session.entree(sujet.cle);
  if (!entree || etatDeLEntree(sujet.cle).etat !== 'utilisable') return null;
  const raisons = raisonsDeNonReprise(entree, sujet, identite, relues);
  let regles = entree.sorties.regles;
  if (raisons.length === 0) {
    const relu = await relireLesRegles(entree.sorties.moteur);
    if (relu.refusee) raisons.push('lecture-refusee:regles');
    else raisons.push(...ecartsDesSorties([{ nom: 'regles' as const, retenue: entree.sorties.regles, relue: relu.regles }]));
    regles = relu.regles;
  }
  if (raisons.length > 0) {
    session.invalider(sujet.cle, raisons);
    return { etat: 'invalide', raisons };
  }
  return { etat: 'valide', moteur: entree.sorties.moteur, regles };
}

/**
 * Dit dans la trace pourquoi le moteur est repris ou ne l'est pas : `repriseDuMoteur`, ou un `nonReprise:<raison>` par raison.
 * Une entrée absente, invalidée par le journal ou à relire n'a pas été validée : ses raisons sont celles de `etatDeLEntree`.
 */
function compterLaValidation(sujet: string, validation: ValidationDeLEntree | null): void {
  if (validation?.etat === 'valide') return compter('repriseDuMoteur');
  if (validation) {
    for (const raison of validation.raisons) compter(`nonReprise:${raison}`);
    return;
  }
  const etat = etatDeLEntree(sujet);
  if (etat.etat === 'absent') compter('nonReprise:entree-absente');
  else if (etat.etat !== 'utilisable') for (const raison of etat.raisons) compter(`nonReprise:${raison}`);
}

/**
 * Les changements reçus depuis le début d'une demande d'analyse, tant que son inventaire n'est pas connu ; `null` hors
 * de cet intervalle. Le journal les garde aussi, mais sans l'ascendance des nœuds que la décision lit.
 */
let changementsEnAttente: { noeuds: ChangementRecu[]; styles: ChangementDeStyleRecu[] } | null = null;

/** Borne du journal : au-delà, ses lecteurs savent qu'il manque des changements (`debordeDepuis`). */
const BORNE_DU_JOURNAL = 5000;

/**
 * Le journal des changements reçus depuis la première analyse : il survit à la péremption et à l'analyse suivante.
 * `null` avant la première demande d'analyse.
 */
let journal: JournalDeChangements | null = null;

function ouvrirLeJournal(): JournalDeChangements {
  journal ??= creerLeJournal({ borne: BORNE_DU_JOURNAL });
  return journal;
}

/** Le journal des changements, `null` avant la première analyse. */
export function journalDesChangements(): JournalDeChangements | null {
  return journal;
}

/**
 * Pourquoi l'analyse est partielle, dans l'ordre où le panneau les dit : la lecture du composant, les champs refusés par Figma, puis les
 * règles, le niveau et les ignorés quand leur lecture a été refusée, puis la déclaration UCM et le catalogue. Le relevé et le moteur ne se cumulent pas : les layers que le
 * relevé a laissés sont la cause quand il les compte, sinon les variants non lus, sinon des layers en nombre inconnu, sinon la
 * couverture du moteur.
 */
export function causesDeLaPartielle({ lecture, variants }: Pick<ReleveDeComposant, 'lecture' | 'variants'>, couverture: { readonly etat: string; readonly lus?: number; readonly nonLus?: number | 'inconnu' }, refusees: readonly string[], precisions: PrecisionsDeLaPartielle = {}): CauseDePartielle[] {
  const causes: CauseDePartielle[] = [];
  const variantsNonLus = lecture.variantsNonLus.length;
  if (typeof lecture.layersNonLus === 'number' && lecture.layersNonLus > 0) {
    causes.push({ cause: 'layers', lus: lecture.layersLus, total: lecture.layersLus + lecture.layersNonLus });
  } else if (variantsNonLus > 0) {
    causes.push({ cause: 'variants', lus: variants.length, total: variants.length + variantsNonLus });
  } else if (lecture.layersNonLus === 'inconnu') {
    causes.push({ cause: 'layers', lus: lecture.layersLus, total: null });
  } else if (couverture.etat === 'partielle') {
    const nonLus = couverture.nonLus ?? 'inconnu';
    causes.push({ cause: 'layers', lus: couverture.lus ?? 0, total: nonLus === 'inconnu' ? null : (couverture.lus ?? 0) + nonLus });
  }
  if (lecture.manquees.length > 0) causes.push({ cause: 'lectures', nombre: lecture.manquees.length });
  // Un moteur coupé ne rend pas les règles : elles ne se lisent que sur un composant lu en entier.
  if (refusees.includes('regles') || couverture.etat === 'partielle') causes.push({ cause: 'regles' });
  for (const lecteur of ['niveau', 'ignores'] as const) if (refusees.includes(lecteur)) causes.push({ cause: lecteur });
  if (refusees.includes('declaration')) causes.push({ cause: 'declaration', etat: precisions.declaration ?? 'illisible' });
  if (refusees.includes('catalogue')) causes.push({ cause: 'catalogue', library: precisions.library ?? null });
  return causes;
}

/** Ce que les causes `declaration` et `catalogue` disent en plus : l'état de la déclaration, et la library à nommer. */
export interface PrecisionsDeLaPartielle {
  readonly declaration?: 'illisible' | 'future';
  readonly library?: string | null;
}

/** Sans topologie lue, aucun trou n'est connu et rien n'est couvert : la couverture est inconnue. */
const COUVERTURE_INCONNUE: Couverture = { instances: 'descendues', complete: false, trous: [] };

/**
 * Ouvre une analyse : la génération monte, l'analyse précédente n'est plus la courante. `couverture` est celle de
 * l'inventaire `noeuds` ; les pages que Figma ne laisse pas écouter s'y ajoutent.
 */
export function commencerUneAnalyse(sujet: string, noeuds: Iterable<string>, contexte: Contexte, admis?: Iterable<string>, page?: PageNode, couverture: Couverture = COUVERTURE_INCONNUE, curseur: number = ouvrirLeJournal().marquer(), parents: ReadonlyMap<string, string> = new Map()): IdentiteDAnalyse {
  generation += 1;
  const identite = { sujet, generation };
  const tous = new Set(noeuds);
  pageDuSujet = page;
  const nonEcoutees = contexte.surveillerLeDocument(page) ?? [];
  const pages = new Set<string>();
  for (const candidate of [page, contexte.figma.currentPage]) if (typeof candidate?.id === 'string') pages.add(candidate.id);
  courante = { identite, noeuds: tous, admis: admis ? new Set(admis) : tous, couverture: avecLesPagesNonEcoutees(couverture, nonEcoutees), curseur, parents, pages, maitres: new Set(), hotes: new Set(), horsSujet: new Set(), corrections: new Map(), constats: new Map(), releve: null, catalogue: null, nomsDesIcones: [], sceau: null, finalisee: false, perimee: false, silencieuse: false };
  return identite;
}

export function analyseCourante(): IdentiteDAnalyse | null {
  return courante?.identite ?? null;
}

/** Le curseur du journal au début de la demande de l'analyse `identite` ; `null` quand cette identité n'est plus la courante. */
export function curseurDeLAnalyse(identite: IdentiteDAnalyse): number | null {
  return courante && memeIdentite(courante.identite, identite) ? courante.curseur : null;
}

/** La couverture de la surveillance de l'analyse `identite` ; `null` quand cette identité n'est plus la courante. */
export function couvertureDeLAnalyse(identite: IdentiteDAnalyse): Couverture | null {
  return courante && memeIdentite(courante.identite, identite) ? courante.couverture : null;
}

/** Vrai quand une réutilisation de l'analyse `identite` doit relire Figma : couverture incomplète ou inconnue, ou analyse qui n'est plus la courante. */
export function analyseARelire(identite: IdentiteDAnalyse): boolean {
  const couverture = couvertureDeLAnalyse(identite);
  if (couverture === null || doitEtreRelue(couverture)) return true;
  return couvertureInterrompue(identite) || ecritureDepuisLAnalyse(identite);
}

/** Vrai quand une écriture du plugin ou un changement de configuration est postérieur au curseur de l'analyse `identite`. */
export function ecritureDepuisLAnalyse(identite: IdentiteDAnalyse): boolean {
  if (!courante || !journal || !memeIdentite(courante.identite, identite)) return false;
  return journal.ecritureDepuis(courante.curseur);
}

/** Vrai quand une page de l'analyse a cessé d'être écoutée, ou que le journal a perdu des changements, depuis son curseur. */
export function couvertureInterrompue(identite: IdentiteDAnalyse): boolean {
  if (!courante || !journal || !memeIdentite(courante.identite, identite)) return false;
  return journal.couvertureDepuis(courante.curseur, courante.pages).etat === 'interrompue';
}

/**
 * Une page a cessé d'être écoutée (quittée, ou que Figma refuse d'écouter). Le journal l'inscrit ; l'analyse courante
 * dont c'est une page ne reçoit plus ses changements et se périme.
 */
export function surInterruptionDePage(page: string, raison: RaisonDInterruption, contexte: Contexte): void {
  ouvrirLeJournal().signaler(page, raison);
  if (courante?.pages.has(page)) perimer('document', contexte, { source: 'page', id: page, raison });
}

const memeIdentite = (a: IdentiteDAnalyse, b: IdentiteDAnalyse): boolean => a.sujet === b.sujet && a.generation === b.generation;

/** Les corrections qu'un constat porte, par identifiant : la correction seule, puis celles d'un constat à plusieurs cibles (C89, C90). */
export const correctionsDuConstat = (constat: Constat): Array<readonly [string, Correction]> =>
  [...(constat.correction ? [constat.correction] : []), ...(constat.corrections ?? [])].map((correction) => [correction.id, correction] as const);

/**
 * Retient les corrections des constats que l'analyse `identite` vient de rendre ;
 * une autre analyse courante les ignore. `tous` ajoute les constats écartés
 * (ignorés), `releve` sert à bâtir la correction qu'une réponse tire.
 */
export function retenirLesCorrections(identite: IdentiteDAnalyse, constats: readonly Constat[], releve: ReleveDeComposant | null = null, tous: readonly Constat[] = constats, catalogue: CatalogueDeReference | null = null, nomsDesIcones: NomsDesIcones = [], sceau: AnalyseCourante['sceau'] = null): void {
  if (!courante || !memeIdentite(courante.identite, identite)) return;
  courante.finalisee = true;
  courante.sceau = sceau;
  courante.catalogue = catalogue;
  courante.nomsDesIcones = nomsDesIcones;
  courante.corrections = new Map(constats.flatMap(correctionsDuConstat));
  courante.constats = new Map(tous.map((constat) => [constat.id, constat] as const));
  courante.releve = releve;
}

/** Le catalogue de l'analyse `identite`, `null` quand elle n'est plus la courante ou n'en a pas lu. */
export function catalogueDeLAnalyse(identite: IdentiteDAnalyse): CatalogueDeReference | null {
  return courante && courante.finalisee && memeIdentite(courante.identite, identite) ? courante.catalogue : null;
}

/**
 * Ce que la pose du sceau demande à l'analyse `identite` : l'identifiant du nœud qui le porte (le jeu de variants ou le composant autonome), le statut final de
 * l'analyse, et si le sujet est une pièce interne, qui n'a pas de sceau. `null` quand cette identité n'est plus la courante ou que son résultat final manque.
 */
export function sujetDuSceau(identite: IdentiteDAnalyse): { readonly noeud: string; readonly statut: StatutDAnalyse; readonly pieceInterne: boolean } | null {
  if (!courante || !courante.finalisee || !courante.sceau || !memeIdentite(courante.identite, identite)) return null;
  return { ...courante.sceau, pieceInterne: courante.releve !== null && estUnePieceInterne(courante.releve) };
}

/** Tous les constats de l'analyse `identite`, ignorés compris ; vide quand cette identité n'est plus la courante. */
export function constatsDeLAnalyse(identite: IdentiteDAnalyse): readonly Constat[] {
  return courante && courante.finalisee && memeIdentite(courante.identite, identite) ? [...courante.constats.values()] : [];
}

/** Les noms de calque que les règles `@icons` de l'analyse `identite` citent, `'inconnus'` quand elles n'ont pas été lues ; `[]` quand cette identité n'est plus la courante. */
export function nomsDesIconesDeLAnalyse(identite: IdentiteDAnalyse): NomsDesIcones {
  return courante && courante.finalisee && memeIdentite(courante.identite, identite) ? courante.nomsDesIcones : [];
}

/**
 * Ajoute les corrections et les constats d'une propagation depuis un modèle à
 * l'analyse `identite`, sans toucher aux autres. `false` quand cette identité
 * n'est plus la courante ou que l'analyse est périmée.
 */
export function retenirLaPropagation(identite: IdentiteDAnalyse, constats: readonly Constat[]): boolean {
  if (!courante || !courante.finalisee || courante.perimee || !memeIdentite(courante.identite, identite)) return false;
  courante.corrections = new Map([...courante.corrections, ...constats.flatMap(correctionsDuConstat)]);
  courante.constats = new Map([...courante.constats, ...constats.map((constat) => [constat.id, constat] as const)]);
  return true;
}

/** Le constat de l'analyse `identite`, ignoré ou non ; `null` quand cette identité n'est plus la courante. */
export function constatDeLAnalyse(identite: IdentiteDAnalyse, id: string): Constat | null {
  if (!courante || !courante.finalisee || !memeIdentite(courante.identite, identite)) return null;
  return courante.constats.get(id) ?? null;
}

/** Le constat dont la question porte l'identifiant `question`. */
export function constatDeLaQuestion(identite: IdentiteDAnalyse, question: string): Constat | null {
  if (!courante || !courante.finalisee || courante.perimee || !memeIdentite(courante.identite, identite)) return null;
  return [...courante.constats.values()].find((constat) => constat.question?.id === question) ?? null;
}

export function releveDeLAnalyse(identite: IdentiteDAnalyse): ReleveDeComposant | null {
  return courante && courante.finalisee && memeIdentite(courante.identite, identite) ? courante.releve : null;
}

/**
 * Pose ou retire la correction `id` du lot de l'analyse `identite` : la réponse
 * à une question en pose une, Annuler la réponse et Ignorer la retirent.
 * `false` quand cette identité n'est plus la courante.
 */
export function fixerUneCorrection(identite: IdentiteDAnalyse, id: string, correction: Correction | null): boolean {
  if (!courante || !courante.finalisee || !memeIdentite(courante.identite, identite)) return false;
  const suivantes = new Map(courante.corrections);
  if (correction) suivantes.set(id, correction);
  else suivantes.delete(id);
  courante.corrections = suivantes;
  return true;
}

/**
 * Les corrections de l'analyse `identite`, par identifiant. `null` quand cette
 * identité n'est plus la courante, que l'analyse est périmée ou que son résultat
 * final manque : rien ne s'écrit alors.
 */
export function correctionsDeLAnalyse(identite: IdentiteDAnalyse): ReadonlyMap<string, Correction> | null {
  if (!courante || !courante.finalisee || courante.perimee || !memeIdentite(courante.identite, identite)) return null;
  return courante.corrections;
}

/**
 * Vrai quand l'analyse `identite` est la courante et que son résultat final a retenu ses corrections. Pendant le provisoire, ou après une fin
 * annulée ou arrêtée, aucune réponse, aucun Ignorer ni aucune préparation ne s'appuie sur elle.
 */
export function analyseFinalisee(identite: IdentiteDAnalyse): boolean {
  return courante !== null && courante.finalisee && memeIdentite(courante.identite, identite);
}

/** Comme `analyseFinalisee`, et non périmée : Ignorer et Ne plus ignorer s'y limitent, comme les cases à cocher (QV-2). */
export function analyseFinaliseeNonPerimee(identite: IdentiteDAnalyse): boolean {
  return analyseFinalisee(identite) && courante?.perimee === false;
}

/** Oublie l'analyse courante, sans toucher à la génération. */
export function oublierLAnalyse(): void {
  courante = null;
}

function perimer(cause: CauseDePeremption, contexte: Contexte, detail?: DetailDePeremption): void {
  if (!courante || courante.perimee) return;
  courante.perimee = true;
  const deLOperation = operation?.connue && memeIdentite(operation.connue, courante.identite);
  if (deLOperation) operation?.cloreMesure?.('perimee');
  // Une prélecture périmée en silence ne doit devenir l'analyse d'aucun clic : elle n'annoncerait jamais sa péremption.
  if (courante.silencieuse && deLOperation && operation?.prelecture?.discrete) operation.jeton.leve = true;
  if (!courante.silencieuse) contexte.envoyer({ type: 'perime', analyse: courante.identite, cause, ...(detail ? { detail } : {}) });
}

/**
 * À appeler quand le plugin vient d'écrire (document) ou de changer effectivement la configuration. L'écriture entre au journal avec le
 * sujet entier pour portée, même sans analyse courante ; l'analyse courante se périme et la prélecture en cours s'arrête, même
 * avant d'avoir ouvert son analyse : elle a pu lire l'état d'avant. Un refus ou une valeur identique n'appelle pas.
 */
export function perimerApresUneEcriture(contexte: Contexte, origine: OrigineDEcriture = 'ecriture'): void {
  ouvrirLeJournal().signalerUneEcriture(origine);
  annulerLaPrelecture();
  perimer('ecriture', contexte);
}

/**
 * Dernier contrôle avant le résultat final, après une cession de la main : les changements du nœud et du style se jugent à
 * leur réception, donc déjà ; reste ce que le journal sait sans nœud. Une écriture du plugin ou un journal débordé depuis le
 * curseur de l'analyse la rendent inapplicable (`perimee`), le résultat restant lisible. Les interruptions de page ne comptent
 * pas ici : `surveillerLeDocument` en inscrit une à chaque demande pour une page que Figma refuse, et cette couverture
 * incomplète est déjà dite par `analyseARelire`.
 */
function verifierLaGeneration(contexte: Contexte): void {
  if (!courante || courante.perimee || !journal) return;
  if (journal.ecritureDepuis(courante.curseur)) perimer('document', contexte, { source: 'journal', raison: 'ecriture' });
}

/** Un identifiant seul (tests) se lit comme une propriété changée d'un nœud sans parent : hors de l'inventaire, il n'a pas de portée. */
const enChangement = (changement: string | ChangementRecu): ChangementRecu =>
  typeof changement === 'string' ? { type: 'PROPERTY_CHANGE', id: changement, node: { id: changement, parent: null } } : changement;

/**
 * Les anciens parents que connaît l'analyse courante : la topologie de l'inventaire, puis `depuisLeCurseur`, ce que le
 * journal a vu de ses nœuds. Un nœud vu sans parent lisible (supprimé, illisible) vaut `null`.
 */
function ancienParents(depuisLeCurseur: ReadonlyMap<string, string | null>): AnciensParents | null {
  if (!courante || !journal) return null;
  const { parents, curseur } = courante;
  const perdu = journal.debordeDepuis(curseur);
  return {
    deborde: perdu,
    parentDe(id) {
      const vu = depuisLeCurseur.get(id);
      if (typeof vu === 'string') return vu;
      return parents.get(id) ?? (vu === null ? null : undefined);
    },
  };
}

/** Ce que le journal a appris des parents depuis le curseur de l'analyse courante : le dernier parent lisible de chaque nœud. */
function parentsVusParLeJournal(): Map<string, string | null> {
  const vus = new Map<string, string | null>();
  if (!courante || !journal) return vus;
  for (const entree of journal.depuis(courante.curseur)) {
    if (entree.nature !== 'noeud') continue;
    if (entree.parent !== null) vus.set(entree.id, entree.parent);
    else if (!vus.has(entree.id)) vus.set(entree.id, null);
  }
  return vus;
}

/** Ce qui se lit d'un changement de nœud pour le rapport : son type, son identifiant, son nom s'il se lit sans lever, ses propriétés. */
function detailDuChangement(changement: ChangementRecu, portee: Exclude<PorteeDuChangement, { portee: 'hors-sujet' }>): DetailDePeremption {
  let nom: string | undefined;
  try {
    const lu = (changement.node as { readonly name?: unknown } | undefined)?.name;
    if (typeof lu === 'string') nom = lu;
  } catch {
    // Un nœud supprimé refuse la lecture de son nom : le détail s'en passe.
  }
  return {
    source: 'noeud', type: changement.type, id: changement.id, ...(nom !== undefined ? { nom } : {}), ...(changement.properties ? { proprietes: [...changement.properties] } : {}),
    portee: portee.portee, ...(portee.portee === 'inconnue' ? { raison: portee.raison } : {}),
  };
}

/**
 * Périme l'analyse courante quand un changement touche le jeu analysé ou que sa portée est inconnue. Le premier de ces changements
 * est le détail de la péremption. Les nœuds que le plugin a écrits hors du sujet (`horsSujet`) ne la touchent jamais.
 */
function jugerLesNoeuds(changements: readonly ChangementRecu[], contexte: Contexte, depuisLeCurseur: ReadonlyMap<string, string | null>): void {
  if (!courante || courante.perimee || changements.length === 0) return;
  const anciens = ancienParents(depuisLeCurseur) ?? undefined;
  const suivis = { noeuds: courante.noeuds, maitres: courante.maitres, horsSujet: courante.horsSujet };
  for (const changement of changements) {
    const portee = porteeDuChangement(changement, suivis, anciens);
    if (portee.portee !== 'hors-sujet') return perimer('document', contexte, detailDuChangement(changement, portee));
  }
}

/**
 * Le plugin vient d'écrire ces nœuds hors du sujet de l'analyse `identite` : le témoin du sceau, créé ou retiré, et ses descendants. Leurs
 * changements ne la périment pas, y compris la suppression de l'ancien témoin, dont le parent n'est plus connu. Sans effet quand cette
 * identité n'est plus la courante.
 */
export function ecarterDuSujet(identite: IdentiteDAnalyse, ids: readonly string[]): void {
  if (!courante || !memeIdentite(courante.identite, identite)) return;
  for (const id of ids) courante.horsSujet.add(id);
}

/**
 * Les dépendances de l'analyse `identite` sont lues : ses maîtres locaux suivis, avec leurs descendants, entrent dans ce
 * qui touche le sujet. Les changements déjà au journal depuis le curseur se rejugent contre eux, parce qu'un événement
 * reçu avant cette lecture a pu viser un maître que l'on ne connaissait pas.
 */
function suivreLesMaitres(identite: IdentiteDAnalyse, noeuds: ReadonlySet<string>, contexte: Contexte): void {
  if (!courante || !memeIdentite(courante.identite, identite) || noeuds.size === 0) return;
  courante.maitres = new Set([...noeuds, ...courante.hotes]);
  rejugerLeJournal(contexte);
}

/** Les changements déjà au journal depuis le curseur de l'analyse courante se rejugent contre ce qu'elle suit désormais. */
function rejugerLeJournal(contexte: Contexte): void {
  if (!courante || courante.perimee || !journal) return;
  const { curseur, admis, parents, pages, couverture, maitres, horsSujet } = courante;
  const raisons = raisonsDInvalidation({ curseur, noeuds: courante.noeuds, admis, parents, pages, couverture, maitres, horsSujet }, curseur, journal);
  const raison = raisons.find((candidate) => candidate === 'sujet-touche' || candidate === 'portee-inconnue');
  if (raison) perimer('document', contexte, { source: 'journal', raison });
}

/**
 * La recherche d'hôtes d'une pièce a lu ces nœuds et ces pages (P41, lot 3.3) : le verdict de l'analyse dépend de leurs repeints. Les
 * nœuds se suivent comme des maîtres locaux, avec leurs descendants. Une page que l'écoute de l'analyse ne couvre pas, ou qu'aucune
 * remontée ne situe, est un trou de couverture : l'entrée est à relire et ne se reprend jamais sur la foi du journal.
 */
function suivreLesHotes(identite: IdentiteDAnalyse, lues: { readonly noeuds: readonly string[]; readonly pages: ReadonlyArray<string | null> }, contexte: Contexte): void {
  if (!courante || !memeIdentite(courante.identite, identite)) return;
  courante.hotes = new Set(lues.noeuds);
  courante.rechercheDHotes = true;
  // Un nœud posé pendant la recherche n'est dans aucune liste de `lues` : seul son événement le dit.
  if (courante.posePossibleAvantLaRecherche) return perimer('document', contexte, { source: 'hotes', raison: 'pose-pendant-la-recherche' });
  courante.maitres = new Set([...courante.maitres, ...courante.hotes]);
  const nonEcoutees = [...new Set(lues.pages.map((page) => page ?? 'page-inconnue'))].filter((page) => !courante?.pages.has(page));
  if (nonEcoutees.length > 0) courante.couverture = avecLesPagesNonEcoutees(courante.couverture, nonEcoutees);
  rejugerLeJournal(contexte);
}

/** Les types dont la création ou le déplacement ne peut pas poser d'instance : une forme ou un texte ne contient rien. */
const TYPES_SANS_INSTANCE: ReadonlySet<string> = new Set(['TEXT', 'RECTANGLE', 'ELLIPSE', 'VECTOR', 'LINE', 'STAR', 'POLYGON', 'SLICE']);

/**
 * Un nœud créé ou déplacé qui peut contenir une instance, ou en être une. Le type d'un nœud supprimé ou illisible reste inconnu, et inconnu
 * compte comme un nœud qui peut contenir une instance.
 */
function peutPoserUneInstance(changement: ChangementRecu): boolean {
  if (changement.type !== 'CREATE' && !(changement.type === 'PROPERTY_CHANGE' && changement.properties?.includes('parent'))) return false;
  try {
    const type = (changement.node as { readonly type?: unknown } | undefined)?.type;
    return typeof type !== 'string' || !TYPES_SANS_INSTANCE.has(type);
  } catch {
    return true;
  }
}

/**
 * La recherche d'hôtes de l'analyse courante est relancée à chaque demande, mais elle ne nomme pas une instance créée depuis : un composant
 * ou une instance ajoutés peuvent poser la pièce dans un hôte qu'elle ne suit pas. L'analyse affichée se périme alors (P41, lot 3.3).
 */
function jugerLesHotes(changements: readonly ChangementRecu[], contexte: Contexte): void {
  if (!courante || courante.perimee) return;
  // Un nœud que le plugin a écrit hors du sujet (le témoin du sceau) ne pose aucune instance.
  const poseur = changements.find((changement) => !courante?.horsSujet.has(changement.id) && peutPoserUneInstance(changement));
  if (!poseur) return;
  if (courante.rechercheDHotes) perimer('document', contexte, { source: 'hotes', type: poseur.type, id: poseur.id, raison: 'pose-apres-la-recherche' });
  else courante.posePossibleAvantLaRecherche = true;
}

/** Périme l'analyse courante pour un changement de style : elle ne sait pas quels styles elle a lus. */
function jugerLesStyles(changements: readonly ChangementDeStyleRecu[], contexte: Contexte): void {
  if (!courante) return;
  const premier = changements.find((changement) => porteeDesChangementsDeStyle([changement], null).portee !== 'hors-sujet');
  if (premier) perimer('document', contexte, { source: 'style', type: premier.type, id: premier.id });
}

/**
 * `nodechange` de la page. Le journal inscrit chaque changement, même sans analyse courante ou après sa péremption.
 * La portée décide avant l'inscription : un nœud de l'inventaire, un calque sous l'un d'eux, un nœud supprimé ou déplacé
 * dont l'ancien parent est dans l'inventaire, ou une portée inconnue (dont un journal débordé) périme l'analyse. Tant qu'une demande d'analyse n'a pas son inventaire, les changements sont gardés pour
 * `rejouerLesEvenementsRecus`.
 */
export function surChangementDuDocument(recus: Iterable<string | ChangementRecu>, contexte: Contexte): void {
  const changements = [...recus].map(enChangement);
  // La décision lit les parents d'avant ces changements : elle précède leur inscription.
  jugerLesNoeuds(changements, contexte, parentsVusParLeJournal());
  jugerLesHotes(changements, contexte);
  journal?.enregistrer(changements.map((changement) => ({ nature: 'noeud', ...changement })));
  if (changementsEnAttente) changementsEnAttente.noeuds.push(...changements);
}

/**
 * `stylechange` : les changements de style, inscrits au journal comme les nœuds. L'analyse ne sait pas quels styles
 * ses lecteurs ont lus (le relevé, le moteur et les effets les chargent chacun) : tout changement de style d'un type
 * connu la périme.
 */
export function surChangementDeStyle(changements: Iterable<ChangementDeStyleRecu>, contexte: Contexte): void {
  const recus = [...changements];
  journal?.enregistrer(recus.map((changement) => ({ nature: 'style', ...changement })));
  if (changementsEnAttente) changementsEnAttente.styles.push(...recus);
  jugerLesStyles(recus, contexte);
}

/** L'inventaire de l'analyse courante est connu : les changements gardés se jugent contre lui, puis la garde se ferme. */
function rejouerLesEvenementsRecus(contexte: Contexte): void {
  const attente = changementsEnAttente;
  changementsEnAttente = null;
  if (!attente) return;
  // Le journal ne contient alors que ces changements : leurs anciens parents ne viennent que de la topologie.
  jugerLesNoeuds(attente.noeuds, contexte, new Map());
  jugerLesStyles(attente.styles, contexte);
}

/**
 * Une sélection a changé. `sujetId` est le composant que la sélection désigne,
 * `null` quand elle n'en désigne aucun : une sélection vide ou hors composant
 * ne périme pas l'analyse.
 */
export function surSelection(sujetId: string | null, origine: OrigineDeSelection, contexte: Contexte): void {
  if (!courante || origine === 'plugin' || sujetId === null) return;
  if (!courante.admis.has(sujetId)) perimer('selection', contexte);
}


/** Le jeu de variants que la sélection désigne : sa clé, le nœud que les lectures reçoivent et ses nœuds. */
export interface SujetAAnalyser {
  readonly cle: string;
  readonly noeud: NoeudLu;
  /** Le jeu, ses variants et leurs calques. */
  readonly noeuds: readonly string[];
  /** Le jeu, ses variants et l'instance sélectionnée au départ : une sélection d'un autre nœud, calque ou composant imbriqué, périme l'analyse. Absent : `noeuds`. */
  readonly admis?: readonly string[];
  /** La couverture de `noeuds` ; absente, elle est inconnue et l'analyse doit être relue avant toute réutilisation. */
  readonly couverture?: Couverture;
  /** Le parent des sommets de l'inventaire (variants → jeu). Absent : aucun ancien parent connu. */
  readonly parents?: ReadonlyMap<string, string>;
}

/** L'issue d'une lecture des libraries lancée en avance : une promesse qui ne rejette jamais, l'erreur y est une valeur. */
export type LibrariesEnAvance = Promise<{ readonly lecture: LectureDesLibraries } | { readonly erreur: unknown }>;

/** Les lectures de Figma d'une analyse : le sandbox donne les siennes, les tests des doubles. */
export interface Lecteurs {
  /** Le sujet de la sélection, `null` hors de tout composant. */
  sujet(contexte: Contexte): Promise<SujetAAnalyser | null>;
  /** `inventaires` est celui de la demande : sa mémoire de ressources est celle que le moteur lit ensuite. */
  releve(sujet: SujetAAnalyser, jeton: JetonDAnnulation, contexte: Contexte, progresser?: (fait: number, total: number) => void, cooperation?: ContexteCooperatif, inventaires?: InventairesDeLaDemande): Promise<IssueDuReleve>;
  /**
   * Demande en avance, dans `inventaires`, ce que le relevé `retenu` a lu par identifiant, pendant que le relevé se relit.
   * Elle ne rend rien : le relevé relit tout, et la prélecture ne fait qu'avancer ses appels. Sans ce lecteur, rien n'est prélu.
   */
  prelecture?(retenu: ReleveDeComposant, sujet: SujetAAnalyser, contexte: Contexte, jeton: JetonDAnnulation, inventaires: InventairesDeLaDemande): Promise<number>;
  /**
   * Les libraries activées, lues sans le relevé. L'analyse les lance avec le relevé et passe leur issue à `catalogue` ;
   * sans ce lecteur, `catalogue` les lit après le relevé.
   */
  bibliotheques?(contexte: Contexte, cooperation?: ContexteCooperatif): Promise<LectureDesLibraries>;
  /** `inventaires` est celui de la demande : les libraries et les variables locales s'y lisent une fois pour tous les lecteurs. */
  catalogue(releve: ReleveDeComposant, jeton: JetonDAnnulation, contexte: Contexte, cooperation?: ContexteCooperatif, libraries?: LibrariesEnAvance, inventaires?: InventairesDeLaDemande, options?: OptionsDeCatalogue): Promise<CatalogueDeReference>;
  moteur(sujet: SujetAAnalyser, jeton: JetonDAnnulation, contexte: Contexte, progresser?: (phase: PhaseDAnalyse) => void, cooperation?: ContexteCooperatif, inventaires?: InventairesDeLaDemande): Promise<ResultatSansPublication>;
  /** Les règles d'usage du composant, lues avec les props, le modèle d'états et les imbriqués du moteur ; sans lecteur, aucun constat C43 ni C45. */
  regles?(sujet: SujetAAnalyser, interne: SurfaceDuMoteurRetenu, contexte: Contexte, inventaires?: InventairesDeLaDemande): Promise<ReleveDesRegles>;
  /** Ce que le moteur lit hors du relevé et du catalogue, lu avant lui. Sans ce lecteur, aucune demande ne valide ni ne reprend une entrée de session. */
  dependances?(sujet: SujetAAnalyser, contexte: Contexte, inventaires?: InventairesDeLaDemande, cooperation?: ContexteCooperatif): Promise<DependancesDuMoteur>;
  /**
   * Les composants qui posent une pièce interne (P41, lot 3.2). Sans ce lecteur, une pièce analysée seule n'a aucun contexte d'hôte :
   * ses contrôles de couleur se taisent. Une lecture qui lève rend une recherche `incomplet`, jamais « aucun hôte ».
   */
  hotes?(sujet: SujetAAnalyser, contexte: Contexte, jeton: JetonDAnnulation): Promise<HotesDeLaPiece>;
  /** Le niveau d'accessibilité rangé ; AA sans lecteur. */
  niveau?(contexte: Contexte): Promise<NiveauDAccessibilite>;
  /** Les clés d'Ignorer rangées dans le document ; aucune sans lecteur. */
  ignores?(contexte: Contexte): Promise<readonly string[]>;
}

const estUnVariant = (noeud: NoeudLu): boolean => noeud.type === 'COMPONENT' && noeud.parent?.type === 'COMPONENT_SET';

async function sujetDeFigma(contexte: Contexte): Promise<SujetAAnalyser | null> {
  const depart = selectionLue(contexte.figma)[0];
  const trouve = depart ? sujetDe(depart) : null;
  if (!trouve) return null;
  let { sujet } = trouve;
  if (sujet.type === 'INSTANCE') {
    const maitre = await sujet.getMainComponentAsync?.().catch(() => null);
    if (!maitre) return null;
    sujet = maitre;
  }
  const jeu = sujet.type !== 'COMPONENT_SET' && estUnVariant(sujet) && sujet.parent ? sujet.parent : sujet;
  // Un `children` ou un `findAll` qui lève laisse un trou dans la couverture, et seuls les nœuds lus font périmer l'analyse.
  const topologie = lireLaTopologieDuJeu(jeu as unknown as NoeudALire);
  const inventaire = inventaireDePeremption(topologie);
  const parents = new Map<string, string>();
  for (const noeud of Object.values(topologie.topologie)) if (noeud.parent !== null) parents.set(noeud.id, noeud.parent);
  const cle = (jeu as unknown as { key?: unknown }).key;
  return { cle: typeof cle === 'string' && cle !== '' ? cle : jeu.id, noeud: jeu, noeuds: inventaire.noeuds, couverture: inventaire.couverture, parents,
    // L'instance d'où part l'analyse désigne le même composant : la resélectionner ne périme rien.
    admis: trouve.sujet.type === 'INSTANCE' ? [...inventaire.admis, trouve.sujet.id] : inventaire.admis };
}

function portDuComposant({ figma }: Contexte): PortDuComposant {
  return {
    selection: () => selectionLue(figma),
    getNodeByIdAsync: (id) => attendrePourLaMesure(() => figma.getNodeByIdAsync(id), 'api', undefined, 'getNodeByIdAsync') as unknown as Promise<NoeudLu | null>,
    getStyleByIdAsync: (id) => attendrePourLaMesure(() => figma.getStyleByIdAsync(id), 'api', undefined, 'getStyleByIdAsync') as never,
    variables: portDeLecture(figma),
    pause: () => new Promise((resolve) => setTimeout(resolve, 0)),
  };
}

/** Une déclaration incertaine garde le choix UCM ; seules les déclarations absente ou libre ouvrent la reconnaissance libre. */
export function fichierEnStructureLibre(figma: PluginAPI): boolean {
  const declaration = declarationDuFichier(figma);
  return declaration === 'absente' || declaration === 'libre';
}

function nomDuJeuLibre(figma: PluginAPI, nom: string): string | undefined {
  return fichierEnStructureLibre(figma) ? nom : undefined;
}

/**
 * Les lignes d'icônes et de composants placés que le designer a répondues « Couleur de {composant} » (P46, 5.15-F2b) : le relevé lit la
 * peinture de ces instances seules. Vide en structure UCM et sans réponse, donc sans lecture de plus.
 */
function piecesRepondueesComposant(figma: PluginAPI, cle: string): ReadonlySet<string> {
  if (!fichierEnStructureLibre(figma)) return new Set();
  const reponses = lireLesChoixDesComposants(figma).find((choix) => choix.cle === cle)?.fonction?.couleursDesPieces ?? {};
  return new Set(Object.entries(reponses).filter(([, reponse]) => reponse === 'composant').map(([ligne]) => ligne));
}

/** Les collections cochées, seulement en structure libre : en structure UCM un choix rangé ne change rien. */
function collectionsChoisies(figma: PluginAPI, cle: string): readonly string[] | undefined {
  if (!fichierEnStructureLibre(figma)) return undefined;
  const choix = lireLeChoixDuComposant(figma, cle);
  return choix.length > 0 ? choix : undefined;
}

/** En libre, seules les libraries de tokens du composant demandent un choix. Le choix UCM porte sur toutes les libraries. */
async function libraryAChoisir(libraries: LibrariesEnAvance, liaisons: ReadonlyMap<string, number>, figma: PluginAPI, nomDuJeu: string, cle: string): Promise<boolean> {
  const issue = await libraries;
  if ('erreur' in issue || issue.lecture.etat !== 'lue') return false;
  const { collections } = issue.lecture;
  const libre = nomDuJeuLibre(figma, nomDuJeu);
  const choix = collectionsChoisies(figma, cle);
  const candidates = libre === undefined ? [...new Set(collections.map(({ library }) => library))] : librariesDuComposant(collections, libre, choix);
  return candidates.length > 1 && libraryDeReference(collections, liaisons, lireLaLibraryRangee(figma), libre, choix) === null;
}

/** Le nombre de calques liés, par clé de variable : de quoi départager des libraries. */
function liaisonsParCle(releve: ReleveDeComposant): Map<string, number> {
  const comptes = new Map<string, number>();
  for (const layer of calquesDuReleve(releve)) {
    for (const cle of new Set(layer.liaisons.map((liaison) => liaison.variable.cle))) comptes.set(cle, (comptes.get(cle) ?? 0) + 1);
  }
  return comptes;
}

/** L'identifiant de chaque clé de variable liée, quand le relevé le porte : la valeur se lit par lui, sans import. */
function identifiantsParCle(releve: ReleveDeComposant): Map<string, string> {
  const ids = new Map<string, string>();
  const noter = (liaisons: readonly LiaisonLue[]) => {
    for (const { variable, illisible } of liaisons) if (!illisible && variable.cle !== '' && variable.id !== '' && !ids.has(variable.cle)) ids.set(variable.cle, variable.id);
  };
  for (const layer of calquesDuReleve(releve)) {
    noter(layer.liaisons);
    for (const plage of layer.texte?.plages ?? []) noter(plage.liaisons);
  }
  return ids;
}

/**
 * Le catalogue de référence : la library choisie, sinon les variables du fichier. Avec `libraries`, la lecture des
 * libraries est déjà lancée : la fonction attend son issue au lieu de la relancer, et une erreur y garde le repli sur
 * le fichier. Avec `inventaires`, la lecture des libraries et celle des variables locales, quand une autre de la
 * demande les a faites, sont reprises.
 */
export async function catalogueDeFigma(releve: ReleveDeComposant, jeton: JetonDAnnulation, contexte: Contexte, cooperation?: ContexteCooperatif, libraries?: LibrariesEnAvance, inventaires?: InventairesDeLaDemande, options: OptionsDeCatalogue = {}): Promise<CatalogueDeReference> {
  const retenues: { actives?: LibrariesActives } = {};
  const choix = collectionsChoisies(contexte.figma, releve.jeu?.cle ?? '');
  const lu = avecLesFondsDElevation(await catalogueSansFonds(releve, jeton, contexte, cooperation, libraries, inventaires, options, retenues));
  // Les mots du composant valent dans les deux structures (P55) ; seul le choix des collections reste propre à la structure libre.
  const retenu = lireLesChoixDesComposants(contexte.figma).find((c) => c.cle === releve.jeu?.cle);
  const mots = retenu?.mots;
  const decoratifs = retenu?.decoratifs;
  // La fonction du composant (5.15) ne sert qu'en structure libre : le kit ne la lit pas en structure UCM.
  const fonction = retenu?.fonction;
  const catalogue = { ...lu, ...(choix === undefined ? {} : { collectionsDuComposant: choix }), ...(mots ? { motsDesVariants: mots } : {}), ...(decoratifs ? { motsDecoratifs: decoratifs } : {}), ...(fonction ? { fonctionDuComposant: fonction } : {}) };
  const page = fondDeLaPageFigma(contexte.figma.currentPage);
  const avecLesLibraries = retenues.actives ? { ...catalogue, librariesActives: retenues.actives } : catalogue;
  return page ? { ...avecLesLibraries, fondDeLaPageFigma: page } : avecLesLibraries;
}

/** Les libraries activées que `teamLibrary` a rendues, pour dire qu'une variable distante vient d'une library qui ne l'est plus (C86). */
function librariesActivesDe(lecture: Extract<LectureDesLibraries, { etat: 'lue' }>): LibrariesActives {
  return {
    collections: [
      ...lecture.collections.map((collection) => ({ cle: collection.cle, nom: collection.nom, library: collection.library, lue: true })),
      ...lecture.illisibles.map((collection) => ({ cle: collection.cle, nom: collection.nom, library: collection.library, lue: false })),
    ],
    variables: lecture.collections.flatMap((collection) => collection.variables.map((variable) => ({ cle: variable.cle, nom: variable.nom, type: variable.type, collection: collection.cle }))),
  };
}

/** L'architecture du catalogue : une déclaration illisible, future ou que Figma refuse de lire ne dit pas que le fichier est libre. */
function architectureLue(figma: PluginAPI): 'ucm' | 'libre' {
  return fichierEnStructureLibre(figma) ? 'libre' : 'ucm';
}

async function catalogueSansFonds(releve: ReleveDeComposant, jeton: JetonDAnnulation, contexte: Contexte, cooperation?: ContexteCooperatif, libraries?: LibrariesEnAvance, inventaires?: InventairesDeLaDemande, options: OptionsDeCatalogue = {}, retenues: { actives?: LibrariesActives } = {}): Promise<CatalogueDeReference> {
  const { figma } = contexte;
  const liaisons = liaisonsParCle(releve);
  try {
    let lecture: LectureDesLibraries;
    if (libraries) {
      // Ce qui reste à attendre des libraries après le relevé ; sa durée, avec celle de la phase `libraries`, donne le chevauchement.
      etape('catalogue-attente-libraries');
      const issue = await libraries;
      if ('erreur' in issue) throw issue.erreur;
      lecture = issue.lecture;
      etape('catalogue-valeurs');
    } else {
      const lireLesLibrariesDuFichier = () => lireLesLibraries(figma as unknown as PortDeBibliotheque, cooperation);
      lecture = await (inventaires ? inventaires.libraries(lireLesLibrariesDuFichier) : lireLesLibrariesDuFichier());
    }
    if (lecture.etat === 'illisible') options.repliSurLeFichier?.(lireLaLibraryRangee(figma));
    if (lecture.etat === 'lue') {
      retenues.actives = librariesActivesDe(lecture);
      const choisie = libraryDeReference(lecture.collections, liaisons, lireLaLibraryRangee(figma), nomDuJeuLibre(figma, releve.jeu.nom), collectionsChoisies(figma, releve.jeu.cle));
      if (choisie !== null) {
        const catalogue = await lireLeCatalogueDeLibrary(figma as unknown as PortDeBibliotheque, choisie, lecture, architectureLue(figma));
        if (catalogue.etat === 'lu') {
          // C29 compare les valeurs en dur aux tokens de taille du composant : on charge celles-là, et chargerLesValeurs suit leurs alias.
          const tailles = mesurerSousCompteur('msTokensDeTailleCatalogue', () => clesDesTokensDeTailleAttendus(releve, catalogue.catalogue));
          // C25 propose un token de couleur que le relevé ne lie peut-être nulle part : ses valeurs, et celles du thème qu'il atteint, se chargent aussi.
          const couleurs = clesDesTokensDeCouleurAttendus(releve, catalogue.catalogue);
          // C86 compare la valeur de chaque candidat de repli à celle du layer : ces variables des libraries actives se chargent aussi.
          const replis = retenues.actives ? clesDesCandidatsDeRepliDeLAncienneLibrary(releve, { ...catalogue.catalogue, librariesActives: retenues.actives }) : [];
          // C20 cherche, pour un alias de token vers une primitive, le token de layout de même valeur : les valeurs des variables de layout des familles liées se chargent aussi.
          const remplacants = clesDesVariablesDeLayoutDesAliasDeComposant(releve, catalogue.catalogue);
          const charge = (await chargerLesValeurs(
            portDeLecture(figma), catalogue.catalogue, [...liaisons.keys(), ...tailles, ...couleurs, ...replis, ...remplacants, ...clesDesFondsDElevation(catalogue.catalogue)], identifiantsParCle(releve),
            (nom, n) => compter(nom === 'imports' ? 'catalogueImports' : 'catalogueParIdentifiant', n),
            { ...options, annulee: () => jeton.leve },
          )).catalogue;
          return chargerLesTaillesLibres(portDeLecture(figma), charge, identifiantsParCle(releve),
            (nom, n) => compter(nom === 'imports' ? 'catalogueImports' : 'catalogueParIdentifiant', n),
            { annulee: () => jeton.leve });
        }
      }
    }
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    // La library ne se lit pas : le catalogue du fichier ouvert suit.
    options.repliSurLeFichier?.(lireLaLibraryRangee(figma));
  }
  const port = portDeLecture(figma);
  const locales = await (inventaires ? inventaires.variablesLocales(() => port.getLocalVariablesAsync()) : port.getLocalVariablesAsync());
  const lues = await lireLesVariables(port, locales.map((variable) => variable.id), { annulee: () => jeton.leve }, idsDesLocales(locales), {
    sansImport: options.sansImport,
    importEvite: () => options.importsEvites?.(1),
  });
  return catalogueDuFichier({ collections: [...(lues?.collections.values() ?? [])], variables: [...(lues?.variables.values() ?? [])], manquees: [...(lues?.manquees.values() ?? [])] }, architectureLue(figma));
}

/**
 * La page qui porte `noeud` : on remonte `parent` jusqu'au nœud `PAGE`. Le
 * maître d'une instance peut vivre sur une autre page que la page courante, et
 * le moteur y cherche les règles d'usage. Sans page trouvée : `repli`.
 */
export function pageDuNoeud<T>(noeud: { readonly type?: string; readonly parent?: unknown } | null | undefined, repli: T, lire: LecteurDeChamp = lectureNative): T {
  let courant = noeud as { type?: string; parent?: unknown } | null | undefined;
  for (let i = 0; courant && i < 1000; i += 1) {
    if (courant.type === 'PAGE') return courant as unknown as T;
    courant = lire(courant, 'parent');
  }
  return repli;
}

/** Un nœud tel que le parcours des dépendances le lit. */
interface NoeudDeDependance {
  readonly id?: unknown;
  readonly type?: string;
  readonly parent?: unknown;
  readonly remote?: unknown;
  readonly textStyleId?: unknown;
  readonly effectStyleId?: unknown;
  readonly boundVariables?: unknown;
  readonly name?: unknown;
  readonly componentPropertyDefinitions?: unknown;
  findAll?(filtre: (noeud: NoeudDeDependance) => boolean): readonly NoeudDeDependance[];
  getMainComponentAsync?(): Promise<NoeudDeDependance | null>;
}

/** Une valeur de style en données simples : les paints, effets et grilles de Figma deviennent des objets comparables. */
function valeurSimple(valeur: unknown): unknown {
  const texte = JSON.stringify(valeur);
  return texte === undefined ? null : JSON.parse(texte) as unknown;
}

/** La définition du style `id`, `null` quand il ne se lit pas : un identifiant mixte, un style introuvable ou refusé. Avec la mémoire de la demande, le style est celui que le relevé et le moteur lisent. */
async function definitionDuStyle(figma: PluginAPI, id: string, inventaires?: InventairesDeLaDemande): Promise<unknown> {
  if (id === 'mixte') return null;
  try {
    let style: Record<string, unknown> | null | undefined;
    if (inventaires?.ressources) {
      const lu = await inventaires.ressources.styleNatif(id);
      style = lu.etat === 'lu' ? lu.natif as Record<string, unknown> : null;
    } else {
      style = await (figma as unknown as { getStyleByIdAsync?(id: string): Promise<Record<string, unknown> | null> }).getStyleByIdAsync?.(id);
    }
    if (!style) return null;
    const definition: Record<string, unknown> = {};
    for (const propriete of PROPRIETES_DE_STYLE) definition[propriete] = valeurSimple(style[propriete]);
    return definition;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return null;
  }
}

/** Une valeur lue d'un nœud, en données simples : `mixte` pour `figma.mixed`, `{ illisible }` quand la lecture lève. */
function champSimple(noeud: object, champ: string, lire: LecteurDeChamp): unknown {
  try {
    const valeur = lire(noeud, champ);
    return typeof valeur === 'symbol' ? 'mixte' : valeurSimple(valeur);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return { illisible: erreur instanceof Error ? erreur.message : String(erreur) };
  }
}

/** L'identifiant du nœud que porte `champ` (parent, variant par défaut), `null` sans nœud, `{ illisible }` quand la lecture lève. */
function identifiantDuChamp(noeud: object, champ: string, lire: LecteurDeChamp): unknown {
  try {
    const cible = lire<object | null | undefined>(noeud, champ);
    return cible ? champSimple(cible, 'id', lectureNative) : null;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return { illisible: erreur instanceof Error ? erreur.message : String(erreur) };
  }
}

/**
 * Les champs que le moteur lit d'un maître distant et de son jeu, fixés par l'enregistrement des accès (16.4,
 * `tests/outils/accesDuMoteur.ts`) ; l'identifiant et le parent s'y ajoutent.
 */
export const CHAMPS_DU_MAITRE_DISTANT = ['name', 'remote', 'componentPropertyDefinitions'] as const;

/** Les champs que le moteur lit d'un calque sous une instance d'un maître distant, fixés par le même enregistrement. */
export const CHAMPS_SOUS_UNE_INSTANCE = ['type', 'name', 'visible', 'boundVariables', 'componentPropertyReferences', 'fills', 'strokes', 'strokeWeight'] as const;

/** Ce que le moteur lit d'un maître distant : ses champs, son parent, et les champs de son jeu de variants s'il en a un. */
function definitionDuMaitreDistant(maitre: NoeudDeDependance, lire: LecteurDeChamp): unknown {
  const champs = (noeud: object) => Object.fromEntries(CHAMPS_DU_MAITRE_DISTANT.map((champ) => [champ, champSimple(noeud, champ, lire)]));
  const parent = lire<NoeudDeDependance | null | undefined>(maitre, 'parent');
  const parentLu = parent ? { id: champSimple(parent, 'id', lectureNative), type: champSimple(parent, 'type', lire) } : null;
  const jeu = parent?.type === 'COMPONENT_SET' ? { ...champs(parent), defaultVariant: identifiantDuChamp(parent, 'defaultVariant', lectureNative) } : null;
  return { ...champs(maitre), parent: parentLu, jeu };
}

/**
 * Les niveaux de maîtres que `dependancesDeFigma` lit sous les maîtres des instances du jeu. Au-delà, les instances qui
 * restent comptent dans `imbriqueesNonLues` et refusent la reprise.
 */
export const PROFONDEUR_DES_MAITRES = 8;

/** Ce qu'un maître local, ou son jeu de variants, contient : ses nœuds, leurs liaisons et ses instances imbriquées. */
interface ContenuDUnMaitre {
  readonly noeuds: readonly string[];
  readonly liaisons: readonly unknown[];
  readonly imbriquees: readonly NoeudDeDependance[];
}

/** Lit le contenu d'un maître local une fois par lecture des dépendances : les variants d'un même jeu partagent le même parcours. */
function contenuDuMaitre(racine: NoeudDeDependance, lire: LecteurDeChamp, contenus: Map<unknown, ContenuDUnMaitre>): ContenuDUnMaitre & { readonly dejaLu: boolean } {
  const deja = contenus.get(racine.id);
  if (deja) return { ...deja, dejaLu: true };
  const noeuds: string[] = [];
  const liaisons: unknown[] = [];
  const imbriquees: NoeudDeDependance[] = [];
  for (const noeud of [racine, ...(racine.findAll?.(() => true) ?? [])]) {
    if (typeof noeud.id === 'string') {
      noeuds.push(noeud.id);
      liaisons.push(valeurSimple(lire(noeud, 'boundVariables')));
    }
    if (noeud !== racine && lire(noeud, 'type') === 'INSTANCE') imbriquees.push(noeud);
  }
  const contenu: ContenuDUnMaitre = { noeuds, liaisons, imbriquees };
  if (typeof racine.id === 'string') contenus.set(racine.id, contenu);
  return { ...contenu, dejaLu: false };
}

/**
 * Le maître d'une instance tel que le moteur le lira, avec les instances qu'il contient (son jeu compris) ; `null` quand
 * il ne se lit pas. Un maître distant ou d'origine inconnue n'est pas parcouru. `imbriquees` est vide quand un autre variant du
 * même jeu a déjà rendu ces instances.
 */
async function decrireLeMaitre(maitre: NoeudDeDependance, contenus: Map<unknown, ContenuDUnMaitre>, inventaires?: InventairesDeLaDemande): Promise<{ readonly maitre: Omit<MaitreDeDependance, 'instances'>; readonly imbriquees: readonly NoeudDeDependance[] } | null> {
  try {
    if (typeof maitre.id !== 'string') return null;
    const lire = inventaires?.champs ?? lectureNative;
    const remoteLu = lire(maitre, 'remote');
    const remote = typeof remoteLu === 'boolean' ? remoteLu : null;
    const pageId = pageDuNoeud<{ readonly id?: unknown } | null>(maitre as { type?: string; parent?: unknown }, null)?.id;
    let contenu: ContenuDUnMaitre & { readonly dejaLu: boolean } = { noeuds: [], liaisons: [], imbriquees: [], dejaLu: false };
    let noms: readonly string[] | null = null;
    if (remote === false) {
      // Un variant se lit avec son jeu : le moteur en lit les propriétés et les autres variants.
      const parent = lire<NoeudDeDependance | null | undefined>(maitre, 'parent');
      const racine = lire(maitre, 'type') === 'COMPONENT' && parent?.type === 'COMPONENT_SET' ? parent : maitre;
      contenu = contenuDuMaitre(racine, lire, contenus);
      const page = pageDuNoeud<PageNode | null>(maitre as { type?: string; parent?: unknown }, null);
      if (page) noms = [...(inventaires ? inventaires.nomsDeLaPage(page, () => nomsDeLaPage(page)) : nomsDeLaPage(page))];
    }
    const definition = remote === true ? definitionDuMaitreDistant(maitre, lire) : null;
    const { noeuds, liaisons, imbriquees, dejaLu } = contenu;
    return {
      maitre: { id: maitre.id, remote, page: typeof pageId === 'string' ? pageId : null, noeuds, instancesImbriquees: imbriquees.length, nomsDeLaPage: noms, liaisons, definition },
      imbriquees: dejaLu ? [] : imbriquees,
    };
  } catch {
    return null;
  }
}

/**
 * Vrai quand le composant du maître a ses règles : un conteneur de règles le nomme sur la page de son maître, comme
 * `estContracte` le juge pour le moteur. Un maître distant n'en a jamais ; sans page, aucune règle n'est trouvée.
 */
function composantAvecRegles(maitre: NoeudDeDependance, inventaires?: InventairesDeLaDemande): boolean {
  const lire = inventaires?.champs ?? lectureNative;
  if (lire(maitre, 'remote') === true) return false;
  const page = pageDuNoeud<PageNode | null>(maitre as { type?: string; parent?: unknown }, null);
  if (!page) return false;
  const noms = inventaires ? inventaires.nomsDeLaPage(page, () => nomsDeLaPage(page)) : nomsDeLaPage(page);
  const parent = lire<NoeudDeDependance | null | undefined>(maitre, 'parent');
  const proprietaire = parent?.type === 'COMPONENT_SET' ? parent : maitre;
  return estContracte(proprietaire as unknown as ComponentSetNode, noms, maitre as unknown as ComponentNode);
}

/** Le maître d'une instance, `null` quand il ne se lit pas ; l'annulation de l'analyse passe. */
async function maitreDeLInstance(instance: NoeudDeDependance, inventaires?: InventairesDeLaDemande): Promise<NoeudDeDependance | null> {
  try {
    if (inventaires?.ressources && typeof instance.id === 'string') {
      const lu = await inventaires.ressources.maitre({ id: instance.id, getMainComponentAsync: instance.getMainComponentAsync?.bind(instance) });
      return lu.etat === 'lu' ? lu.natif as NoeudDeDependance : null;
    }
    return await instance.getMainComponentAsync?.() ?? null;
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return null;
  }
}

const idDuNoeud = (noeud: { readonly id: string } | null): string | null => noeud?.id ?? null;

/**
 * Le scan des règles, chaque nœud de son relevé réduit à son identifiant. Un nœud qu'un autre champ porterait se compare
 * par identité, et la validation refuse alors l'entrée.
 */
function reglesSansNoeuds(regles: ExtractedRules): unknown {
  const { releve } = regles;
  return {
    ...regles,
    releve: { conteneurDuComposant: releve.conteneurDuComposant, conteneurVierge: idDuNoeud(releve.conteneurVierge), maitreLocal: idDuNoeud(releve.maitreLocal), instanceSource: idDuNoeud(releve.instanceSource) },
  };
}

/**
 * Les dépendances du moteur, lues dans Figma. Avec `inventaires`, le scan des règles et les listes locales sont ceux que
 * le moteur de la même demande reprend. Les styles et les instances viennent d'un parcours du jeu par `findAll` ; un
 * texte dont `textStyleId` n'est pas une chaîne compte comme `mixte`. Chaque style se relit par identifiant (local ou
 * distant), et chaque instance par `getMainComponentAsync` : un style ou un maître qui ne se lit pas manque à la liste et
 * refuse la reprise. Les instances sous un maître local lu donnent à leur tour leur maître, niveau par niveau, jusqu'à
 * `PROFONDEUR_DES_MAITRES` : le moteur lit ces maîtres à travers les composants imbriqués. Un maître distant se relit
 * (`definitionDuMaitreDistant`), et les calques de ses instances aussi (`CHAMPS_SOUS_UNE_INSTANCE`). Les scans et les
 * listes qui lèvent font lever la lecture.
 */
export async function dependancesDeFigma(sujet: SujetAAnalyser, { figma }: Contexte, inventaires?: InventairesDeLaDemande, cooperation?: ContexteCooperatif): Promise<DependancesDuMoteur> {
  const composant = sujet.noeud as unknown as ComponentSetNode;
  const page = pageDuNoeud(sujet.noeud, figma.currentPage);
  const scanDesRegles = () => extractRules(composant, page, inventaires);
  const lireLesCollections = () => figma.variables.getLocalVariableCollectionsAsync();
  const lireLesVariables = () => figma.variables.getLocalVariablesAsync();
  const [regles, collections, variables] = await Promise.all([
    inventaires ? inventaires.reglesDeLaPage(page, composant, scanDesRegles) : scanDesRegles(),
    inventaires ? inventaires.collectionsLocales(lireLesCollections) : lireLesCollections(),
    inventaires ? inventaires.variablesLocales(lireLesVariables) : lireLesVariables(),
  ]);
  const jeu = sujet.noeud as unknown as NoeudDeDependance;
  const lire = inventaires?.champs ?? lectureNative;
  const identifiants: string[] = [];
  const lesInstances: NoeudDeDependance[] = [];
  for (const noeud of [jeu, ...(jeu.findAll?.(() => true) ?? [])]) {
    await cooperation?.cederSiBesoin();
    const type = lire(noeud, 'type');
    if (type === 'INSTANCE') lesInstances.push(noeud);
    if (type === 'TEXT') {
      const style = lire(noeud, 'textStyleId');
      if (typeof style !== 'string') identifiants.push('mixte');
      else if (style !== '') identifiants.push(style);
    }
    const effet = lire(noeud, 'effectStyleId');
    if (typeof effet === 'string' && effet !== '') identifiants.push(effet);
  }
  const definitions = new Map<string, unknown>();
  const styles: StyleDeDependance[] = [];
  for (const id of identifiants) {
    await cooperation?.cederSiBesoin();
    if (!definitions.has(id)) definitions.set(id, await definitionDuStyle(figma, id, inventaires));
    styles.push({ id, definition: definitions.get(id) });
  }
  const lus = new Map<string, { maitre: Omit<MaitreDeDependance, 'instances'>; instances: number }>();
  const contenus = new Map<unknown, ContenuDUnMaitre>();
  // Le maître lu de chaque instance parcourue, et les instances dont le maître est distant : leurs calques se relisent.
  const maitreLu = new Map<unknown, string>();
  const instancesDistantes: NoeudDeDependance[] = [];
  const noterLeMaitre = (instance: NoeudDeDependance, natif: NoeudDeDependance) => {
    maitreLu.set(instance.id, natif.id as string);
    if (lire(natif, 'remote') === true) instancesDistantes.push(instance);
  };
  // Les instances sous les maîtres lus à ce niveau : leurs maîtres forment le niveau suivant de la fermeture.
  let sousLesMaitres: NoeudDeDependance[] = [];
  for (const instance of lesInstances) {
    await cooperation?.cederSiBesoin();
    const natif = await maitreDeLInstance(instance, inventaires);
    const id = natif?.id;
    if (!natif || typeof id !== 'string') continue;
    noterLeMaitre(instance, natif);
    const deja = lus.get(id);
    if (deja) {
      deja.instances += 1;
      continue;
    }
    const decrit = await decrireLeMaitre(natif, contenus, inventaires);
    if (!decrit) continue;
    lus.set(id, { maitre: decrit.maitre, instances: 1 });
    sousLesMaitres.push(...decrit.imbriquees);
  }
  let imbriqueesNonLues = 0;
  for (let niveau = 0; niveau < PROFONDEUR_DES_MAITRES && sousLesMaitres.length > 0; niveau += 1) {
    const suivantes: NoeudDeDependance[] = [];
    for (const instance of sousLesMaitres) {
      await cooperation?.cederSiBesoin();
      const natif = await maitreDeLInstance(instance, inventaires);
      const id = natif?.id;
      if (!natif || typeof id !== 'string') {
        imbriqueesNonLues += 1;
        continue;
      }
      noterLeMaitre(instance, natif);
      if (lus.has(id)) continue;
      const decrit = await decrireLeMaitre(natif, contenus, inventaires);
      if (!decrit) {
        imbriqueesNonLues += 1;
        continue;
      }
      lus.set(id, { maitre: decrit.maitre, instances: 0 });
      suivantes.push(...decrit.imbriquees);
    }
    sousLesMaitres = suivantes;
  }
  imbriqueesNonLues += sousLesMaitres.length;
  const calquesDesInstancesDistantes: CalqueDInstanceDistante[] = [];
  const calquesVus = new Set<unknown>();
  for (const instance of instancesDistantes) {
    for (const calque of instance.findAll?.(() => true) ?? []) {
      await cooperation?.cederSiBesoin();
      if (calquesVus.has(calque.id)) continue;
      calquesVus.add(calque.id);
      calquesDesInstancesDistantes.push([calque.id, identifiantDuChamp(calque, 'parent', lire), ...CHAMPS_SOUS_UNE_INSTANCE.map((champ) => champSimple(calque, champ, lire)), maitreLu.get(calque.id) ?? null]);
    }
  }
  return {
    regles: reglesSansNoeuds(regles),
    collectionsLocales: collections.map(({ id, name }) => ({ id, nom: name })),
    variablesLocales: variables.map(({ id, name, variableCollectionId }) => ({ id, nom: name, collection: variableCollectionId })),
    styles,
    instances: lesInstances.length,
    maitres: [...lus.values()].map(({ maitre, instances }) => ({ ...maitre, instances })),
    imbriqueesNonLues,
    calquesDesInstancesDistantes,
  };
}

/** Ajoute à `vers` l'identifiant de chaque alias de variable (`VARIABLE_ALIAS`) que porte `valeur`, à toute profondeur. */
function noterLesAlias(valeur: unknown, vers: Set<string>): void {
  if (Array.isArray(valeur)) {
    for (const element of valeur) noterLesAlias(element, vers);
    return;
  }
  if (typeof valeur !== 'object' || valeur === null) return;
  const { type, id } = valeur as { type?: unknown; id?: unknown };
  if (type === 'VARIABLE_ALIAS' && typeof id === 'string') vers.add(id);
  for (const element of Object.values(valeur)) noterLesAlias(element, vers);
}

/**
 * Ajoute aux dépendances `variablesLiees` : la variable et sa collection, relues par identifiant, de chaque alias que les
 * dépendances relisent déjà (liaisons des maîtres locaux, calques des instances distantes, définitions des styles), hors des
 * variables locales, que `variablesLocales` compare. Le moteur tire le nom d'un token de ces deux lectures
 * (`VariableNameResolver`), et une mise à jour de library les change sans événement. Avec `inventaires`, chacune passe par
 * la mémoire de ressources de la demande, où le moteur lit la même réponse ; elle attend donc la fin des imports du catalogue.
 */
export async function variablesDesDependances(dependances: DependancesDuMoteur, { figma }: Contexte, inventaires?: InventairesDeLaDemande, jeton?: JetonDAnnulation): Promise<DependancesDuMoteur> {
  const alias = new Set<string>();
  for (const liaisons of new Set(dependances.maitres.map((maitre) => maitre.liaisons))) noterLesAlias(liaisons, alias);
  const rangDesLiaisons = 2 + CHAMPS_SOUS_UNE_INSTANCE.indexOf('boundVariables');
  for (const calque of dependances.calquesDesInstancesDistantes) noterLesAlias(calque[rangDesLiaisons], alias);
  for (const { definition } of dependances.styles) noterLesAlias(definition, alias);
  const locales = new Set(dependances.variablesLocales.map(({ id }) => id));
  const ids = [...alias].filter((id) => !locales.has(id));
  const ressources = inventaires?.ressources ?? creerMemoireDeRessources({ lectures: () => figma.variables as unknown as LecturesDeRessources });
  const { resultats } = await executerAuPlus(ids, async (id) => {
    const { etat } = await ressources.variable(id);
    const collection = etat.etat === 'acquis' ? etat.valeur.variableCollectionId : undefined;
    const lue = collection?.etat === 'acquis' && collection.valeur !== '' ? (await ressources.collection(collection.valeur)).etat : null;
    return { id, variable: valeurSimple(etat), collection: valeurSimple(lue) };
  }, { avant: () => !jeton?.leve });
  return { ...dependances, variablesLiees: resultats.filter((lue) => lue !== undefined) };
}

/** Le port du relevé ; avec `inventaires`, chaque `getNodeByIdAsync` passe par la mémoire de la demande, que la prélecture remplit. */
function portDuReleve(contexte: Contexte, inventaires?: InventairesDeLaDemande): PortDuComposant {
  const port = portDuComposant(contexte);
  if (!inventaires) return port;
  return { ...port, getNodeByIdAsync: (id) => inventaires.noeudParIdentifiant(id, () => port.getNodeByIdAsync(id)) };
}

/** Un calque tel que la prélecture le parcourt : le chemin du relevé, jusqu'aux instances, qu'il ne descend pas. */
type CalqueDuParcours = { readonly id: string; readonly type: string; getMainComponentAsync?(): Promise<object | null> };

/**
 * Les instances que le relevé lit sous le jeu : son parcours (`parcourir` de `releveDuComposant.ts`), variants puis
 * calques, arrêté à chaque instance. `children` passe par la mémoire de champs de la demande, que le relevé relit.
 */
function instancesDuParcours(jeu: CalqueDuParcours, lire: LecteurDeChamp): CalqueDuParcours[] {
  const enfants = (noeud: CalqueDuParcours) => lire<readonly CalqueDuParcours[] | undefined>(noeud, 'children') ?? [];
  const variants = jeu.type === 'COMPONENT_SET' ? enfants(jeu).filter(({ type }) => type === 'COMPONENT') : [jeu];
  const instances: CalqueDuParcours[] = [];
  for (const variant of variants) {
    const aVisiter = [...enfants(variant)];
    while (aVisiter.length > 0) {
      const noeud = aVisiter.pop() as CalqueDuParcours;
      if (noeud.type === 'INSTANCE') instances.push(noeud);
      else aVisiter.push(...enfants(noeud));
    }
  }
  return instances;
}

/**
 * Prélit dans la mémoire de la demande ce que le relevé `retenu` a lu par identifiant : ses variables liées et leurs
 * collections, les cibles de ses surcharges (`getNodeByIdAsync`) et le maître de ses instances. Chaque liste passe par
 * `executerAuPlus` (huit en vol) et s'arrête au jeton levé. Le relevé, lancé en même temps, relit tout par les mêmes
 * mémoires : une ressource prélue lui donne la réponse de Figma plus tôt, une ressource que le retenu ne nomme pas se lit
 * à son tour. Rien de l'entrée n'entre dans le relevé ; les identifiants n'orientent que l'ordre des appels. Une lecture
 * qui échoue reste rangée dans la mémoire, comme si le relevé l'avait faite. Rend le nombre de ressources demandées.
 */
export async function prelireLeReleve(retenu: ReleveDeComposant, sujet: SujetAAnalyser, contexte: Contexte, jeton: JetonDAnnulation, inventaires: InventairesDeLaDemande): Promise<number> {
  const { ressources } = inventaires;
  if (!ressources) return 0;
  const variables = new Set<string>();
  const cibles = new Set<string>();
  const instances = new Set<string>();
  const noter = (liaisons: readonly LiaisonLue[]) => {
    for (const { variable, illisible, surcharge } of liaisons) {
      if (!illisible && variable.id !== '') variables.add(variable.id);
      if (surcharge) cibles.add(surcharge.id);
    }
  };
  for (const layer of calquesDuReleve(retenu)) {
    noter(layer.liaisons);
    for (const plage of layer.texte?.plages ?? []) noter(plage.liaisons);
    if (layer.instanceDe) instances.add(layer.id);
  }
  const avant = () => !jeton.leve;
  const collections = new Set<string>();
  await executerAuPlus([...variables], async (id) => {
    const { etat } = await ressources.variable(id);
    const collection = etat.etat === 'acquis' ? etat.valeur.variableCollectionId : undefined;
    if (collection?.etat === 'acquis' && collection.valeur !== '') collections.add(collection.valeur);
  }, { avant });
  await executerAuPlus([...collections], async (id) => { await ressources.collection(id); }, { avant });
  const port = portDuComposant(contexte);
  await executerAuPlus([...cibles], async (id) => { await inventaires.noeudParIdentifiant(id, () => port.getNodeByIdAsync(id)); }, { avant });
  const lesInstances = instances.size === 0 ? [] : instancesDuParcours(sujet.noeud as unknown as CalqueDuParcours, inventaires.champs).filter(({ id }) => instances.has(id));
  const trouvees = new Set(lesInstances.map(({ id }) => id));
  await executerAuPlus([...instances].filter((id) => !trouvees.has(id)), async (id) => {
    const noeud = await inventaires.noeudParIdentifiant(id, () => port.getNodeByIdAsync(id));
    if (noeud?.type === 'INSTANCE') lesInstances.push(noeud);
  }, { avant });
  // Le même appel mesuré que le moteur (`maitreDe`) : la trace compte cette lecture, que le relevé et le moteur reprennent ensuite.
  const lireLeMaitre = (instance: CalqueDuParcours) => () => (instance.getMainComponentAsync
    ? attendrePourLaMesure(() => instance.getMainComponentAsync!(), 'parallele', undefined, 'getMainComponentAsync')
    : undefined);
  await executerAuPlus(lesInstances, async (instance) => {
    const lu = await ressources.maitre(instance, { lire: lireLeMaitre(instance) });
    if (lu.etat === 'lu') await ressources.faitDuMaitre(instance.id, lu.natif);
  }, { avant });
  return variables.size + collections.size + cibles.size + lesInstances.length;
}

/** Le chargeur du socle prépare chaque page rencontrée une fois avant les enfants d'un maître et le jugement de ses règles ; la mémoire de la demande le partage avec le moteur et ne survit pas à la demande. */
function preparerLesPagesDuReleve(jeton: JetonDAnnulation, inventaires?: InventairesDeLaDemande, cooperation?: ContexteCooperatif): (maitre: NoeudLu) => Promise<void> {
  const pages = new Map<string, Promise<void>>();
  const partage = inventaires?.pagesDeLaDemande ?? new Map();
  return async (maitre) => {
    verifierLAnnulation(jeton);
    const page = pageDuNoeud<PageNode | null>(maitre, null, inventaires?.champs);
    if (!page) return;
    let lecture = pages.get(page.id);
    if (!lecture) {
      lecture = (async () => {
        const entree = await nomsGardesDeLaPage(page, { avantChaquePage: async () => {
          verifierLAnnulation(jeton);
          await cooperation?.cederSiBesoin();
        } }, undefined, partage);
        verifierLAnnulation(jeton);
        inventaires?.nomsDeLaPage(page, () => entree.noms);
      })();
      pages.set(page.id, lecture);
    }
    await lecture;
  };
}

export const LECTEURS_DE_FIGMA: Lecteurs = {
  sujet: sujetDeFigma,
  prelecture: prelireLeReleve,
  releve: (sujet, jeton, contexte, progresser, cooperation, inventaires) => lireLeReleve(portDuReleve(contexte, inventaires), sujet.noeud, {
      budgetDeLayers: BUDGET_DE_LAYERS_PAR_DEFAUT,
      jeton,
      cooperation,
      ressources: inventaires?.ressources,
      champs: inventaires?.champs,
      preparerLeMaitre: preparerLesPagesDuReleve(jeton, inventaires, cooperation),
      reglesTrouvees: (maitre) => composantAvecRegles(maitre as unknown as NoeudDeDependance, inventaires),
      piecesADeclarer: piecesRepondueesComposant(contexte.figma, sujet.cle),
    progresser,
    espaceDeCouleur: contexte.figma.root.documentColorProfile === 'DISPLAY_P3' ? 'display-p3' : 'srgb',
  }),
  bibliotheques: ({ figma }, cooperation) => lireLesLibrariesAuClic(figma, cooperation),
  catalogue: catalogueDeFigma,
  niveau: ({ figma }) => lireLeNiveau(figma, true),
  ignores: async ({ figma }) => lireLesIgnores(figma, true),
  regles: (sujet, interne, _contexte, inventaires) => lireLesRegles(sujet.noeud as unknown as ComponentSetNode, interne, inventaires),
  dependances: dependancesDeFigma,
  hotes: (sujet, { figma }, jeton) => hotesDeLaPiece(sujet.noeud as unknown as NoeudHote, portDesHotesDeFigma(figma, jeton)),
  moteur: async (sujet, jeton, { figma }, progresser, cooperation, inventaires) => {
    const resultat = await analyserLeComposant(async (texte) => {
      progresser?.(texte.includes('variables') ? 'structure' : 'imbriques');
    }, {
      composant: sujet.noeud as unknown as ComponentSetNode,
      page: pageDuNoeud(sujet.noeud, figma.currentPage),
      budgetDeLayers: BUDGET_DE_LAYERS_PAR_DEFAUT,
      jeton,
      cooperation,
      inventaires,
      respirer: () => new Promise((resolve) => setTimeout(resolve, 0)),
      publier: false,
    });
    // La phase « structure » finissait avec les annonces de la publication, que ce lecteur n'émet plus.
    if (resultat.etat === 'calculee') progresser?.('structure');
    return resultat;
  },
};

/**
 * Ce qu'une prélecture (16.16) expose à la place d'opération : une analyse discrète, que l'interface ne connaît pas, qu'un clic
 * peut prendre au premier plan (`adopter`) et qu'une écriture ou un événement du document annule.
 */
interface EtatDeLaPrelecture {
  /** Vrai tant que l'interface ne reçoit rien de cette analyse. */
  readonly discrete: boolean;
  /** Vrai dès que le résultat est rendu ou que la demande n'a plus rien à faire : un clic ne la prend plus. */
  readonly terminee: boolean;
  /** Faux quand le catalogue lu sans import a évité un import : la demande ordinaire en lirait un autre, le clic la relance. */
  adoptable(): boolean;
  /** Passe l'analyse au budget normal et fait parler l'interface, au nom de la demande du clic. */
  adopter(clic: Extract<DemandeDAnalyse, { type: 'analyser' }>): void;
}

interface Operation {
  prelecture?: EtatDeLaPrelecture;
  progresser?: (phase: PhaseDAnalyse, fait?: number, total?: number) => void;
  demande?: number;
  cloreMesure?: (fin: string, contenu?: string) => TraceDeMesure | null;
  /** Connue dès que le sujet est résolu ; une seconde demande l'attend pour répondre `occupe`. */
  readonly identite: Promise<IdentiteDAnalyse>;
  connue: IdentiteDAnalyse | null;
  readonly jeton: { leve: boolean };
  /** Se résout quand l'opération a rendu la place ; absent d'une écriture, qui ne s'interrompt pas. */
  fini?: Promise<void>;
}

let operation: Operation | null = null;

/** Le nombre d'analyses que le designer a lancées : une prélecture ne compte pas. */
let analysesDuDesigner = 0;

/** L'entrée de session qu'une prélecture a promue en dernier : le clic qui la trouve intacte compte `clicApresPrelecture:repris`. */
let entreeDeLaPrelecture: EntreeDeSessionDAnalyse | null = null;

/** La trace de la dernière analyse demandée et le nœud de son sujet, que le rapport du composant joint. */
let derniereTrace: { readonly noeud: string | null; readonly trace: TraceDeMesure } | null = null;

/** Les durées et les comptes de la dernière analyse de ce nœud, ou `undefined` si la dernière analyse a porté sur un autre. */
export const traceDeLaDerniereAnalyse = (noeud: string): TraceDeMesure | undefined =>
  (derniereTrace?.noeud === noeud ? derniereTrace.trace : undefined);

/** Les compteurs de la prélecture, versés dans la trace de la première demande mesurée qui suit. */
const bilanDeLaPrelecture = new Map<Compteur, number>();

/**
 * Ce qui tient la place d'opération : `prelecture` tant qu'une prélecture discrète court, `ecriture` pour une écriture du plugin,
 * `analyse` pour toute autre analyse (une prélecture qu'un clic a prise au premier plan en est une), `null` sans opération.
 */
export function operationEnCours(): 'prelecture' | 'ecriture' | 'analyse' | null {
  if (!operation) return null;
  if (operation.prelecture?.discrete) return 'prelecture';
  return operation.fini === undefined ? 'ecriture' : 'analyse';
}

/** Le nombre d'analyses lancées par le designer depuis l'ouverture : il change à chaque Analyser ou Actualiser servi. */
export const analysesLanceesParLeDesigner = (): number => analysesDuDesigner;

/** Lève le jeton de la prélecture discrète en cours, s'il y en a une ; rend vrai si elle courait. */
export function annulerLaPrelecture(): boolean {
  if (!operation?.prelecture?.discrete || operation.jeton.leve) return false;
  operation.jeton.leve = true;
  return true;
}

const mesuresEnvoyees = new Map<number, { reception: number; identite: IdentiteDAnalyse; envois: Partial<Record<import('../messages/analyse').RenduDAnalyse, number>> }>();

const messageDErreur = (erreur: unknown): string => (erreur instanceof Error ? erreur.message : String(erreur));

/**
 * Les contrôles du kit, famille par famille dans l'ordre du produit ; le budget partagé se consulte avant chacune, et chacune
 * ouvre l'étape qui porte son nom. `famille` décide de la reprendre ou de la calculer (`creerLesRequetes`). Rend les constats
 * rassemblés et ceux de chaque famille jugée.
 */
async function controlesDuKit(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference, niveau: NiveauDAccessibilite, architectureUcm: boolean, cooperation: ContexteCooperatif,
  famille: (nom: NomDeFamille, calculer: () => Promise<Constat[]>) => Promise<readonly Constat[]>, hote?: ContexteDHote,
): Promise<{ constats: Constat[]; parFamille: Partial<Record<NomDeFamille, readonly Constat[]>> }> {
  const calculs: Record<NomDeFamille, () => Generator<void, Constat[]>> = {
    'controle-nommage': () => controlerNommageParEtapes(releve, catalogue),
    'controle-mapping': () => controlerMappingParEtapes(releve, catalogue),
    'controle-couches': () => controlerCouchesParEtapes(releve, catalogue),
    'controle-oublis': () => controlerOublisParEtapes(releve, catalogue),
    // Sans contexte d'hôte : C49 et C50 mesureraient les couleurs d'aperçu de la pièce et leurs fonds, que l'hôte repeint. La mesure de
    // toutes les variantes, sur les couleurs réelles, est le lot 3.4 ; d'ici là une pièce n'a ni C49 ni C50 de couleur.
    'controle-accessibilite': () => controlerLAccessibiliteParEtapes(releve, catalogue, { niveau }),
    'controle-typographie': () => controlerLaTypographieParEtapes(releve, catalogue, hote),
    'controle-theme': () => controlerLeThemeParEtapes(releve, catalogue, niveau),
    'controle-structure': () => controlerLaStructureParEtapes(releve, catalogue),
  };
  const constats: Constat[] = [];
  const parFamille: Partial<Record<NomDeFamille, readonly Constat[]>> = {};
  for (const nom of FAMILLES_DE_CONTROLES) {
    await cooperation.cederSiBesoin();
    etape(nom);
    // Hors UCM, une famille d'architecture ne rend que les constats déclarés de la structure libre (C86). Elle ne passe pas par une requête
    // retenue : la reprise des familles ne la compte pas.
    if (!architectureUcm && FAMILLES_UCM.includes(nom)) {
      constats.push(...(await calculerParEtapes(calculs[nom](), cooperation)).filter(({ code }) => CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code)));
      continue;
    }
    const resultat = await famille(nom, () => calculerParEtapes(calculs[nom](), cooperation));
    parFamille[nom] = resultat;
    constats.push(...resultat);
  }
  // D10 : le seul endroit où les constats des familles se rassemblent. `parFamille` garde les résultats bruts, la reprise d'une famille les compare.
  return { constats: sansLaCascadeDesVariants(constats), parFamille };
}

/** Les C66 de couleur (`couleur-sans-variable`, `couleur-hors-premier-plan`) : sur une pièce, ils attendent les verdicts de l'hôte. */
const estUnC66DeCouleur = ({ code, faits }: Constat): boolean => code === 'C66' && String(faits.motif ?? '').startsWith('couleur');

/** Les constats sans les C66 de couleur d'une pièce dont les verdicts ne sont pas connus : provisoire, ou jugement de l'hôte qui n'a pas abouti. */
const sansLesCouleursDeLaPieceAJuger = (constats: readonly Constat[]): Constat[] => constats.filter((constat) => !estUnC66DeCouleur(constat));

/**
 * Le fond que l'hôte pose autour de chacune de ses instances (P41, lot 3.4) : le relevé de l'hôte, lu comme celui de tout composant,
 * par les mémoires de la demande. Une lecture qui lève ou ne rend pas de relevé ne donne aucun fond : la mesure reste indéterminée
 * (`fond-externe-absent`). L'hôte lu et ses variants descendent de l'hôte que `suivreLesHotes` suit déjà : un fond modifié périme l'analyse.
 */
async function fondsDeLHote(
  noeud: unknown, lecteurs: Lecteurs, contexte: Contexte, jeton: JetonDAnnulation, cooperation: ContexteCooperatif, inventaires: InventairesDeLaDemande,
): Promise<ReturnType<typeof fondsDesOccurrences>> {
  try {
    const { id } = noeud as { id: string };
    const lu = await lecteurs.releve({ cle: id, noeud: noeud as NoeudLu, noeuds: [] }, jeton, contexte, undefined, cooperation, inventaires);
    if (lu.statut === 'lu') return fondsDesOccurrences(lu.releve);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee || jeton.leve) throw erreur;
  }
  return () => undefined;
}

/**
 * Les verdicts de l'hôte sur les couleurs de la pièce `releve` : le moteur analyse l'hôte comme un composant, `jugerLesCouleursDesPieces`
 * en juge les pièces, et seuls les verdicts des variantes de la pièce et de ses sous-pièces sont gardés. `undefined` quand le nœud de
 * l'hôte ne se lit pas ou que son analyse n'est pas complète : aucun verdict ne se déduit d'une lecture partielle.
 */
async function jugerDepuisLHote(
  idDeLHote: string, releve: ReleveDeComposant, lecteurs: Lecteurs, contexte: Contexte, jeton: JetonDAnnulation, cooperation: ContexteCooperatif, inventaires: InventairesDeLaDemande,
): Promise<{ couleurs: CouleurDePieceJugee[]; occurrences: OccurrenceDeContraste[] } | undefined> {
  try {
    const noeud = await contexte.figma.getNodeByIdAsync(idDeLHote);
    if (!noeud) return undefined;
    const resultat = await lecteurs.moteur({ cle: idDeLHote, noeud: noeud as unknown as NoeudLu, noeuds: [] }, jeton, contexte, undefined, cooperation, inventaires);
    if (resultat.etat !== 'calculee' || resultat.interne.couverture.etat !== 'complete') return undefined;
    const variantes = new Set([...releve.variants.map(({ id }) => id), ...(releve.wrappers ?? []).flatMap(({ variants }) => variants.map(({ id }) => id))]);
    const resoudre = async (identifiant: string): Promise<string | undefined> => {
      const variable = await contexte.figma.variables.getVariableByIdAsync(identifiant);
      return variable ? variable.key || variable.id : undefined;
    };
    const occurrences = await occurrencesDeContraste(resultat.interne, variantes, resoudre);
    return { couleurs: couleursDeLaPiece(resultat.interne, variantes), occurrences: occurrences.length > 0 ? avecLeFondDeLHote(occurrences, await fondsDeLHote(noeud, lecteurs, contexte, jeton, cooperation, inventaires)) : occurrences };
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee || jeton.leve) throw erreur;
    return undefined;
  }
}

/**
 * Les constats de nom de calque (C89, C90, C91). Ils se jugent après la lecture des règles : une règle `@icons` qui cite un calque l'écarte des
 * propositions. Le catalogue ne se passe qu'en architecture UCM : sans lui, aucun nom d'élément n'est proposé. Les règles d'une pièce
 * protègent ses propres calques (`iconesDesPieces`, lues par le moteur) : sans elles, le renommage d'un calque qu'elles citent ferait
 * perdre l'icône de la pièce à l'export de l'hôte.
 */
function constatsDuNommageDesCalques(releve: ReleveDeComposant, catalogue: CatalogueDeReference, nomsDesIcones: NomsDesIcones, architectureUcm: boolean, nomsDesIconesDesPieces?: ReadonlyMap<string, NomsDesIcones>): Constat[] {
  return controlerLeNommageDesCalques(releve, { ...(architectureUcm ? { catalogue } : {}), nomsDesIcones, ...(nomsDesIconesDesPieces ? { nomsDesIconesDesPieces } : {}) });
}

/**
 * Les noms que les règles `@icons` citent. Les règles sont inconnues quand le moteur est partiel (elles ne se lisent pas) ou que leur lecture
 * a été refusée : tout calque qu'une règle pourrait viser reste alors sans proposition de nom, car le renommer ferait perdre l'icône à l'export.
 */
function nomsDesIconesCites(regles: ReleveDesRegles | null, couverture: MoteurRetenu['couverture'], lecturesRefusees: readonly string[]): NomsDesIcones {
  return couverture.etat !== 'complete' || lecturesRefusees.includes('regles') ? 'inconnus' : regles?.iconesCitees ?? [];
}

/** Bornes du nombre d'étapes enchaînées entre deux lectures de l'horloge. */
const ETAPES_MAX_ENTRE_DEUX_LECTURES = 4096;

/**
 * Un calcul du kit (contrôle ou corrections) conduit par tranches : une tranche enchaîne les étapes jusqu'à ce que le
 * budget soit écoulé ou le jeton levé, puis cède. Une étape du kit peut couvrir 256 variables : un nombre fixe
 * d'étapes par tranche ne bornerait pas sa durée.
 *
 * L'horloge se lit toutes les N étapes, pas à chaque étape (une lecture coûte plus qu'une étape vide). N part de 1 et
 * double tant que, au coût mesuré d'une étape, la fenêtre suivante tient dans la moitié du budget restant ; il
 * redescend sinon. Une fenêtre dépasse donc le budget d'une étape au plus, à coût d'étape constant. Le jeton ne change
 * pas pendant une fenêtre synchrone : aucune étape n'attend celui qui se lève à la cession.
 */
export async function calculerParEtapes<T>(calcul: Generator<void, T>, cooperation: ContexteCooperatif, phase: 'controles' | 'corrections' | 'validation-du-releve' = 'controles'): Promise<T> {
  let fenetre = 1;
  for (;;) {
    await cooperation.cederSiBesoin();
    const fin = mesurerLeCalcul(() => {
      let restant = cooperation.restantMs();
      for (;;) {
        for (let fait = 0; fait < fenetre; fait++) {
          const suivant = calcul.next();
          if (suivant.done) return suivant;
        }
        const apres = cooperation.restantMs();
        if (cooperation.doitCeder()) return null;
        // Coût moyen d'une étape de la fenêtre ; une horloge qui n'a pas avancé ne borne rien : la fenêtre double.
        const coutParEtape = (restant - apres) / fenetre;
        const cible = coutParEtape > 0 ? Math.floor(apres / 2 / coutParEtape) : ETAPES_MAX_ENTRE_DEUX_LECTURES;
        fenetre = Math.max(1, Math.min(cible, fenetre * 2, ETAPES_MAX_ENTRE_DEUX_LECTURES));
        restant = apres;
      }
    }, phase, true);
    if (fin) return fin.value;
  }
}

/** L'issue d'une lecture lancée avant d'être attendue : sa valeur, ou l'erreur que l'analyse relève à sa place. */
type Anticipe<T> = { readonly valeur: T } | { readonly erreur: unknown };

function reprendre<T>(anticipe: Anticipe<T>): T {
  if ('erreur' in anticipe) throw anticipe.erreur;
  return anticipe.valeur;
}

/**
 * L'information d'un premier variant plus gros que le budget : il se lit sans borne, tous les suivants sont jugés sur ce qui reste. Le
 * code C42 sert de réserve à la famille `export` ; `limite` la tient hors d'Ignorer.
 */
export function informationDuPremierVariant(releve: Pick<ReleveDeComposant, 'variants'>): Constat | null {
  const [premier] = releve.variants;
  if (!premier || premier.layers.length <= BUDGET_DE_LAYERS_PAR_DEFAUT) return null;
  return {
    id: 'C42:premier-variant-hors-budget', code: 'C42', type: 'info', famille: 'export', variants: [premier.nom], layers: [], limite: true,
    faits: { genre: 'premier-variant-hors-budget', layers: premier.layers.length, budget: BUDGET_DE_LAYERS_PAR_DEFAUT },
  };
}

/** La déclaration d'architecture du fichier ; `illisible` quand Figma refuse de la lire. */
function declarationDuFichier(figma: PluginAPI): ArchitectureDuFichier {
  try { return lireLaDeclaration(figma); }
  catch { return 'illisible'; }
}

/**
 * Hors structure UCM, l'écran ne reçoit que les constats de la structure libre : une correction ou une question suit son constat, et
 * la case du fichier ouvre aussi les règles d’usage. Les autres familles restent calculées sans être montrées.
 */
export const constatsDeLaStructureLibre = (constats: readonly Constat[], api: Parameters<typeof lireLesReglesDUsage>[0]): readonly Constat[] => constats.filter(({ code }) => CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code) || (lireLesReglesDUsage(api) && CONSTATS_DES_REGLES_D_USAGE.includes(code))).map((constat) => {
  if (constat.correction?.sorte !== 'exposition-instance') return constat;
  const { correction: _correction, ...sansCorrection } = constat;
  return sansCorrection;
});

/** L'unique constat d'une analyse arrêtée : le code C42 sert de réserve à la famille `export`. */
function bloquant(message: string): Constat {
  return { id: 'export:arret', code: 'C42', type: 'bloquant', famille: 'export', variants: [], layers: [], faits: { message } };
}

/** L'intention d'une demande ; un ancien émetteur n'en envoie pas et demande un Analyser. */
export const intentionDe = (demande: Extract<DemandeDAnalyse, { type: 'analyser' }>): IntentionDAnalyse => demande.intention ?? 'analyser';

/**
 * Vrai quand la demande peut reprendre un résultat d'une demande précédente, après validation. Actualiser n'en reprend aucun.
 * Point unique : toute mémoire entre demandes se branche ici, et seulement ici.
 */
export const reutilisationPermise = (demande: Extract<DemandeDAnalyse, { type: 'analyser' }>): boolean => intentionDe(demande) === 'analyser';

/**
 * Le calcul que l'analyse enchaîne entre deux cessions. Chaque cession coûte environ 7 ms dans Figma (trace 9.9) : 50 ms en
 * divisent le nombre par deux et gardent la réponse à une entrée sous 100 ms. Une attente d'API ne rend pas la main à
 * l'interface (E3, lot 16) : elle reste comptée dans le budget.
 */
export const BUDGET_DE_CALCUL_DE_L_ANALYSE_MS = 50;

/**
 * Le mode discret de la prélecture (16.16) : des tranches de 8 ms au plus, rendues au sandbox par une pause de 16 ms, pour que le
 * fil reste libre plus de 60 % du temps pendant que le designer travaille. Un clic ramène l'analyse au budget normal.
 */
export const BUDGET_DISCRET_MS = 8;
export const PAUSE_DISCRETE_MS = 16;

/** Les réglages de l'analyse que les tests injectent : ceux de la coopération, et la pause du mode discret. */
export type OptionsDeLAnalyse = Omit<OptionsDeCooperation, 'jeton'> & { readonly pauseDiscrete?: (ms: number) => Promise<void> };

/**
 * Les constats que l'entrée retenue du sujet permet de montrer au clic, avant toute relecture ; `null` quand l'entrée n'est pas
 * `utilisable`. Ils partent en provisoire : une valeur de variable changée ne produit aucun événement, donc seul le résultat final
 * permet d'écrire. Les ignorés se relisent, car Ignorer ne touche pas à l'entrée. Une pièce interne attend la recherche de son hôte.
 */
async function constatsRepris(sujet: SujetAAnalyser, identite: IdentiteDAnalyse, lecteurs: Lecteurs, contexte: Contexte, horsUcm: boolean): Promise<Extract<PluginMessage, { type: 'analyse-provisoire' }> | null> {
  if (etatDeLEntree(sujet.cle).etat !== 'utilisable') return null;
  const entree = session.entree(sujet.cle);
  if (!entree || estUnePieceInterne(entree.sorties.releve)) return null;
  const rangees: unknown = lecteurs.ignores && !horsUcm ? await lecteurs.ignores(contexte).catch((): undefined => undefined) : [];
  if (!Array.isArray(rangees)) return null;
  const { releve } = entree.sorties;
  const tous = entree.requetes.corrections.resultat;
  const propositions = propositionsRetirees(rangees as readonly string[]);
  return {
    type: 'analyse-provisoire', analyse: identite, repris: true,
    constats: horsUcm ? constatsDeLaStructureLibre(tous, contexte.figma) : tous,
    ignores: separerLesIgnores(tous, rangees as readonly string[]).ignores,
    ...(propositions.length > 0 ? { propositions } : {}),
    lecture: releve.lecture, variants: releve.variants.map(({ id, nom }) => ({ id, nom })),
  };
}

async function analyser(contexte: Contexte, lecteurs: Lecteurs, demandeRecue: Extract<DemandeDAnalyse, { type: 'analyser' }>, optionsDeLAnalyse: OptionsDeLAnalyse): Promise<void> {
  let demande = demandeRecue;
  const { pauseDiscrete = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)), ...optionsDeCooperation } = optionsDeLAnalyse;
  const enPrelecture = demande.origine === 'prelecture';
  if (enPrelecture) {
    // Une prélecture annulée finit sa lecture en cours avant de rendre la place : la suivante l'attend.
    while (operation?.prelecture && operation.jeton.leve && operation.fini) await operation.fini;
    // Elle ne prend jamais la place d'une opération, ne répond jamais `occupe`, et ne remplace pas l'analyse que l'interface affiche.
    if (operation || (courante && !courante.perimee && !courante.silencieuse)) return;
  } else if (operation?.prelecture?.discrete && operation.fini) {
    // Un clic pendant une prélecture : il la prend au premier plan quand elle peut devenir l'analyse du clic ; sinon elle s'arrête
    // et la demande du clic court seule.
    const { prelecture: prise, fini } = operation;
    if (!prise.terminee && !operation.jeton.leve && intentionDe(demande) === 'analyser' && demande.capturer !== true && prise.adoptable()) {
      prise.adopter(demande);
      await fini;
      return;
    }
    operation.jeton.leve = true;
    await fini;
    return analyser(contexte, lecteurs, demande, optionsDeLAnalyse);
  }
  // Une analyse déjà périmée ne sert plus à personne : sa suite annulée, la nouvelle demande est servie. Une opération non périmée,
  // et toute écriture, gardent la réponse `occupe`.
  if (operation?.fini && operation.connue && courante?.perimee && memeIdentite(operation.connue, courante.identite)) {
    operation.jeton.leve = true;
    await operation.fini;
    return analyser(contexte, lecteurs, demande, optionsDeLAnalyse);
  }
  if (operation) {
    contexte.envoyer({ type: 'occupe', analyse: await operation.identite, ...(demande.demande !== undefined ? { demande: demande.demande } : {}) });
    return;
  }
  if (!enPrelecture) analysesDuDesigner += 1;
  // Les libraries lues à la sélection servent aussi à Actualiser : `lireLesLibrariesAuClic` relit la liste et ne reprend
  // la lecture anticipée que si elle est identique. Aucun résultat d'une demande précédente n'est repris.
  const reception = Date.now();
  let connaitre!: (identite: IdentiteDAnalyse) => void;
  const courant: Operation = { identite: new Promise((resolve) => { connaitre = resolve; }), connue: null, jeton: { leve: false } };
  courant.demande = demande.demande;
  operation = courant;
  let terminer!: () => void;
  courant.fini = new Promise<void>((resolve) => { terminer = resolve; });
  // Une prélecture ne parle à l'interface qu'après qu'un clic l'a prise au premier plan, et ne prend le budget normal qu'alors.
  let discrete = enPrelecture;
  let terminee = false;
  const emettre = (message: PluginMessage): void => { if (!discrete) contexte.envoyer(message); };
  // Un seul contexte par analyse : le relevé, le moteur et les contrôles se partagent son budget.
  const normale = creerContexteCooperatif({
    respirer: () => new Promise((resolve) => setTimeout(resolve, 0)),
    budgetDeCalculMs: BUDGET_DE_CALCUL_DE_L_ANALYSE_MS,
    ...optionsDeCooperation,
    jeton: courant.jeton,
  });
  const reservee = enPrelecture
    ? creerContexteCooperatif({ ...optionsDeCooperation, respirer: () => pauseDiscrete(PAUSE_DISCRETE_MS), budgetDeCalculMs: BUDGET_DISCRET_MS, jeton: courant.jeton })
    : null;
  const actif = (): ContexteCooperatif => (discrete && reservee ? reservee : normale);
  const cooperation: ContexteCooperatif = reservee
    ? { verifier: () => actif().verifier(), cederSiBesoin: () => actif().cederSiBesoin(), doitCeder: () => actif().doitCeder(), restantMs: () => actif().restantMs() }
    : normale;
  // Les inventaires de la demande : ils meurent avec elle, Actualiser et l'analyse suivante relisent.
  // Une seule mémoire de ressources par demande : le relevé, les dépendances et le moteur y lisent chaque variable, style et maître une fois.
  const portDeLaDemande = portDuComposant(contexte);
  const inventaires = creerInventairesDeLaDemande({
    ressources: {
      lectures: () => ({
        getVariableByIdAsync: (id) => portDeLaDemande.variables.getVariableByIdAsync(id),
        getVariableCollectionByIdAsync: (id) => portDeLaDemande.variables.getVariableCollectionByIdAsync(id),
        getStyleByIdAsync: (id) => portDeLaDemande.getStyleByIdAsync(id),
      }),
      champsDeVariable: ['key', 'name', 'variableCollectionId'],
      champsDeCollection: ['name', 'modes'],
      cooperation,
      propager: (erreur) => erreur instanceof AnalyseAnnulee,
    },
  });
  const ouvrirLaTrace = (): void => {
    ouvrirLaMesure();
    if (!demande.mesurer) return;
    // Les compteurs d'une prélecture passée n'avaient aucune trace où se poser : la première demande mesurée après elle les reçoit.
    for (const [nom, n] of bilanDeLaPrelecture) compter(nom, n);
    bilanDeLaPrelecture.clear();
  };
  // Chaque analyse demandée se mesure : le rapport du composant dit quelle étape a duré. Seule une demande `mesurer` reçoit la trace.
  if (!enPrelecture) ouvrirLaTrace();
  const importsEnregistres = enregistrerLesImports(demande.capturer === true);
  let mesureOuverte = !enPrelecture;
  // Un seul provisoire par analyse : celui d'une prélecture attend ici le clic qui la prend au premier plan.
  let provisoire: Omit<Extract<PluginMessage, { type: 'analyse-provisoire' }>, 'demande'> | null = null;
  let provisoireEnvoye = false;
  const envoyerLeProvisoire = (): void => {
    if (discrete || provisoireEnvoye || provisoire === null) return;
    provisoireEnvoye = true;
    const envoyee = demande.demande === undefined ? undefined : mesuresEnvoyees.get(demande.demande);
    if (envoyee && provisoire.constats.length) envoyee.envois['premiers-constats'] = Date.now();
    emettre({ ...provisoire, ...(demande.demande !== undefined ? { demande: demande.demande } : {}) });
  };
  const noterLaPrelecture = (nom: Compteur): void => {
    if (mesureOuverte && demande.mesurer) compter(nom);
    else bilanDeLaPrelecture.set(nom, (bilanDeLaPrelecture.get(nom) ?? 0) + 1);
  };
  let mesureClose: TraceDeMesure | null = null;
  courant.cloreMesure = (fin, contenu = '') => {
    if (!mesureOuverte) return mesureClose;
    mesureOuverte = false;
    const trace = fermerLaMesure(contenu);
    if (trace) {
      trace.fin = fin;
      derniereTrace = { noeud: noeudDuSujet, trace };
    }
    mesureClose = trace;
    return trace;
  };
  let progression: ProgressionDAnalyse = { phase: 'sujet', fraction: 0 };
  let dernierProgres = '';
  courant.progresser = (phase, fait, total) => {
    const fractions: Record<PhaseDAnalyse, number> = { sujet: 0, releve: 0.05, catalogue: 0.25, imbriques: 0.5, structure: 0.65, regles: 0.8, controles: 0.35, corrections: 0.9, projection: 0.98 };
    progression = { phase, fraction: Math.max(progression.fraction, fractions[phase] + (phase === 'releve' && total ? 0.19 * Math.min(fait ?? 0, total) / total : 0)), ...(fait !== undefined && total !== undefined ? { fait, total } : {}) };
    const cle = JSON.stringify(progression);
    if (!identite || cle === dernierProgres) return;
    dernierProgres = cle;
    emettre({ type: 'analyse-en-cours', analyse: identite, ...(demande.demande !== undefined ? { demande: demande.demande } : {}), variantsLus: phase === 'releve' ? fait ?? 0 : 0, variantsTotal: phase === 'releve' ? total ?? 0 : 0, progression });
  };
  let phaseCourante: PhaseDAnalyse = 'sujet';
  const phase = (nom: PhaseDAnalyse): void => { phaseCourante = nom; etape(nom); courant.progresser?.(nom); };
  const lecturesRefusees: string[] = [];
  // Les noms des règles `@icons` : posés avec les règles, retenus avec les corrections pour la Préparation.
  let nomsDesIcones: NomsDesIcones = [];
  // La recherche d'hôtes d'une pièce interne (P41, lot 3.2) : posée avant les contrôles, dite dans chaque message de résultat.
  let hotes: HotesRetenus | null = null;
  const lancerLaRechercheDHotes = async (sujetAnalyse: SujetAAnalyser, architectureUcm: boolean, contexteDeLAnalyse: Contexte, jetonDeLAnalyse: JetonDAnnulation): Promise<HotesRetenus | null> => {
    const lire = lecteurs.hotes;
    if (!lire) return null;
    const masquees = contexteDeLAnalyse.figma.skipInvisibleInstanceChildren === true;
    const trouves = await attendrePourLaMesure(() => lire(sujetAnalyse, contexteDeLAnalyse, jetonDeLAnalyse).catch((erreur: unknown) => rechercheRefusee(erreur, masquees)), 'attente', 'hotes');
    if (identite) suivreLesHotes(identite, trouves.lues, contexteDeLAnalyse);
    const choix = demande.hote ?? hotesChoisis.get(sujetAnalyse.cle);
    const retenus = etablirLeContexte(trouves, choix, architectureUcm);
    if (retenus.resume.statut === 'choisi' && choix !== undefined) hotesChoisis.set(sujetAnalyse.cle, choix);
    // Une recherche arrêtée (borne, annulation, lecture refusée) ne dit pas que l'hôte choisi ne pose plus la pièce.
    else if (trouves.statut !== 'incomplet') hotesChoisis.delete(sujetAnalyse.cle);
    return retenus;
  };
  // Les lectures lancées avant d'être attendues : leur issue se range sans rejet, et l'analyse les reprend à leur place d'avant.
  const anticipees = new Set<Promise<unknown>>();
  const anticiper = <T>(travail: () => Promise<T>): Promise<Anticipe<T>> => {
    const lancee = travail().then((valeur): Anticipe<T> => ({ valeur }), (erreur: unknown): Anticipe<T> => ({ erreur }));
    anticipees.add(lancee);
    void lancee.then(() => anticipees.delete(lancee));
    return lancee;
  };
  let identite: IdentiteDAnalyse | null = null;
  // La déclaration que l'analyse a lue, posée avec les contrôles : avant elle, `horsUcm` relit le fichier.
  let declarationLue: ArchitectureDuFichier | null = null;
  // Une déclaration illisible ou d'une version plus récente ne dit pas que le fichier est libre : l'analyse y reste complète (`declarationIncertaine`).
  const horsUcm = (): boolean => {
    const declaration = declarationLue ?? declarationDuFichier(contexte.figma);
    return declaration === 'absente' || declaration === 'libre';
  };
  let revision: RevisionDAnalyse | null = null;
  let catalogueLu: CatalogueDeReference | null = null;
  let noeudDuSujet: string | null = null;
  let catalogueResolu = false;
  let importsEvites = 0;
  // La library dont le catalogue s'est replié sur le fichier faute de la lire (`library` nul : aucune n'est nommée) ; `null` sans repli.
  let repliDuCatalogue = null as { readonly library: string | null } | null;
  let libraries: LibrariesEnAvance | undefined;
  let librariesEnCours = false;
  // La lecture des libraries ne dépend pas du relevé : elle court pendant lui, et `catalogue` en attend l'issue. Elle partage le jeton et
  // le budget de l'analyse ; `libraries` ne rejette jamais. Rend sa lecture, `null` sans lecteur de libraries.
  const lancerLesLibraries = (): LibrariesEnAvance | null => {
    if (!lecteurs.bibliotheques) return null;
    if (libraries !== undefined) return libraries;
    const lire = lecteurs.bibliotheques;
    librariesEnCours = true;
    libraries = attendrePourLaMesure(async () => inventaires.libraries(() => lire(contexte, cooperation)), 'parallele', 'libraries')
      .then((lecture) => ({ lecture }), (erreur: unknown) => ({ erreur }))
      .finally(() => { librariesEnCours = false; });
    return libraries;
  };
  // Les liaisons et les modèles de la dernière analyse, que la Configuration et l'écriture des règles lisent : une analyse ne les pose
  // qu'à son résultat `complete` ou `partielle` (N-71), une prélecture discrète qu'à sa promotion. Une analyse annulée ou arrêtée laisse
  // ceux de l'analyse affichée.
  const retenuesEnAttente: (() => void)[] = [];
  const retenir = (effet: () => void): void => { retenuesEnAttente.push(effet); };
  const poserLesRetenues = (): void => { for (const effet of retenuesEnAttente.splice(0)) effet(); };
  const rendre = (statut: StatutDAnalyse, constats: readonly Constat[], releve: ReleveDeComposant | null, ecartes: readonly string[] = [], tous: readonly Constat[] = constats, retirees: readonly string[] = [], causes: readonly CauseDePartielle[] = []): void => {
    terminee = true;
    if (statut === 'annulee' && discrete) noterLaPrelecture('prelecturesAnnulees');
    phase('projection');
    const lireLesTokens = (lu: ReleveDeComposant | null): { readonly sansTokens: boolean; readonly collections: readonly string[] } => {
      if (lu === null || catalogueLu === null || estUnePieceInterne(lu)) return { sansTokens: false, collections: [] };
      const tokens = tokensDuComposant(lu, catalogueLu);
      compter('tokensDuComposant', tokens.length);
      const cles = new Set(tokens.map(({ variable }) => variable.collection));
      const collections = catalogueLu.collections.filter(({ cle }) => cles.has(cle));
      const noms = catalogueLu.collections.map(({ nom }) => nom);
      const unites = catalogueLu.collectionsDuComposant?.filter((unite) => collections.some((collection) => variablesDuComposantLibre(collection.nom, tokens.filter(({ variable }) => variable.collection === collection.cle).map(({ variable }) => variable), lu.jeu.nom, [unite], noms).length > 0));
      return { sansTokens: tokens.length === 0, collections: unites?.length ? [...new Set(unites)] : [...new Set(collections.map(({ nom }) => nom))] };
    };
    const lecture = lireLesTokens(releve);
    const libre = horsUcm();
    if (statut === 'complete' || statut === 'partielle') mesurerLeCalcul(() => retenirLesCorrections(identite as IdentiteDAnalyse, constats, releve, tous, catalogueLu, nomsDesIcones, noeudDuSujet === null ? null : { noeud: noeudDuSujet, statut }), 'projection');
    const sortie = mesurerLeCalcul(() => ({
      constats: tous,
      lecture: releve?.lecture ?? null,
      variants: releve?.variants.map(({ id, nom }) => ({ id, nom })) ?? [],
      sansTokens: lecture.sansTokens,
      ...(hotes ? { hotes: hotes.resume } : {}),
    }), 'projection');
    const contenu = mesureOuverte && demande.mesurer ? JSON.stringify(sortie) : '';
    if (contenu !== '') compter('tailleSortieArchitect', contenu.length);
    const mesure = courant.cloreMesure?.(statut, contenu);
    const envoyee = demande.demande === undefined ? undefined : mesuresEnvoyees.get(demande.demande);
    if (envoyee) {
      envoyee.envois['resultat-final'] = Date.now();
      if (tous.length && envoyee.envois['premiers-constats'] === undefined) envoyee.envois['premiers-constats'] = Date.now();
    }
    emettre({ type: 'analyse', analyse: identite as IdentiteDAnalyse, ...(demande.demande !== undefined ? { demande: demande.demande } : {}), statut, architecture: libre ? 'libre' : 'ucm', ...(libre && lecture.collections.length > 0 ? { collectionsDesTokens: lecture.collections } : {}), ...sortie, ...(causes.length > 0 ? { causes } : {}), progression: { phase: 'projection', fraction: 1 }, ...(mesure && demande.mesurer ? { mesure } : {}) });
    // Les propositions retirées partent avec les ignorés : sans elles, une nouvelle analyse rendrait la correction ou la question.
    if (releve !== null) {
      const justifications = lireLesJustificationsDesIgnores(contexte.figma);
      const gardes = lireLesGardes(contexte.figma);
      emettre({ type: 'ignores', analyse: identite as IdentiteDAnalyse, constats: ecartes, ...(retirees.length > 0 ? { propositions: retirees } : {}), ...(Object.keys(justifications).length ? { justifications } : {}), ...(gardes.length > 0 ? { gardes } : {}) });
    }
  };
  if (enPrelecture) {
    courant.prelecture = {
      get discrete() { return discrete; },
      get terminee() { return terminee; },
      adoptable: () => !(catalogueResolu && importsEvites > 0),
      adopter(clic) {
        discrete = false;
        demande = clic;
        courant.demande = clic.demande;
        analysesDuDesigner += 1;
        if (courante && identite && memeIdentite(courante.identite, identite)) courante.silencieuse = false;
        ouvrirLaTrace();
        mesureOuverte = true;
        etape(phaseCourante);
        noterLaPrelecture('clicApresPrelecture:premierPlan');
        if (!identite) return;
        if (clic.mesurer && clic.demande !== undefined) {
          mesuresEnvoyees.clear();
          mesuresEnvoyees.set(clic.demande, { reception: Date.now(), identite, envois: { 'premier-affichage': Date.now() } });
        }
        emettre({ type: 'analyse-commencee', analyse: identite, ...(clic.demande !== undefined ? { demande: clic.demande } : {}), ...(clic.mesurer ? { mesure: true } : {}) });
        // L'interface reçoit l'avancement actuel : le message de progression suit celui que l'ordinaire aurait déjà envoyé.
        dernierProgres = '';
        courant.progresser?.(progression.phase, progression.fait, progression.total);
        envoyerLeProvisoire();
      },
    };
  }
  try {
    phase('sujet');
    // L'écoute de la page courante précède la première lecture du document : l'inventaire n'est connu qu'après le sujet.
    // Le journal n'a plus besoin de ce qui précède le curseur le plus ancien que la session ou l'analyse précédente retient.
    evaluerLesInvalidations();
    const plusAncien = Math.min(courante?.curseur ?? Infinity, ...session.sujets().map((sujet) => session.evalueJusqua(sujet) ?? Infinity));
    if (Number.isFinite(plusAncien)) ouvrirLeJournal().oublierAvant(plusAncien);
    const curseur = ouvrirLeJournal().marquer();
    changementsEnAttente = { noeuds: [], styles: [] };
    // La page du sujet précédent reste écoutée : la nouvelle analyse porte le plus souvent sur le même sujet, et quitter sa page
    // interromprait sa couverture. `commencerUneAnalyse` la quitte quand le sujet a changé de page.
    contexte.surveillerLeDocument(pageDuSujet);
    const sujet = await attendrePourLaMesure(() => lecteurs.sujet(contexte).catch(() => null), 'attente', 'sujet');
    // Une prélecture n'a rien à faire sans sujet, ou quand l'entrée du sujet se valide déjà : le clic la reprendra. Un clic arrivé
    // pendant la lecture du sujet l'a prise au premier plan : elle court alors comme une analyse ordinaire.
    if (discrete && (!sujet || etatDeLEntree(sujet.cle).etat === 'utilisable')) {
      terminee = true;
      connaitre({ sujet: sujet?.cle ?? '', generation });
      return;
    }
    // Une prélecture ne lit rien tant que la library reste à choisir (Q-F89-20, N-82) : ni le relevé, ni les libraries au-delà de leur liste.
    const librariesDeLaPrelecture = discrete ? lancerLesLibraries() : null;
    if (librariesDeLaPrelecture && await libraryAChoisir(librariesDeLaPrelecture, liaisonsRetenues(), contexte.figma, sujet?.noeud.name ?? '', sujet?.cle ?? '')) {
      terminee = true;
      connaitre({ sujet: sujet?.cle ?? '', generation });
      return;
    }
    if (enPrelecture && discrete) noterLaPrelecture('prelecturesLancees');
    if (!enPrelecture && sujet && entreeDeLaPrelecture !== null && session.entree(sujet.cle) === entreeDeLaPrelecture) noterLaPrelecture('clicApresPrelecture:repris');
    identite = commencerUneAnalyse(sujet?.cle ?? '', sujet?.noeuds ?? [], contexte, sujet?.admis, sujet ? pageDuNoeud<PageNode | undefined>(sujet.noeud, undefined) : undefined, sujet?.couverture, curseur, sujet?.parents);
    if (courante && memeIdentite(courante.identite, identite)) courante.silencieuse = discrete;
    courant.connue = identite;
    revision = ouvrirUneRevision(session, identite.sujet);
    connaitre(identite);
    if (demande.mesurer && demande.demande !== undefined) {
      mesuresEnvoyees.clear();
      mesuresEnvoyees.set(demande.demande, { reception, identite, envois: { 'premier-affichage': Date.now() } });
    }
    emettre({ type: 'analyse-commencee', analyse: identite, ...(demande.demande !== undefined ? { demande: demande.demande } : {}), ...(demande.mesurer ? { mesure: true } : {}) });
    // `perime` part après `analyse-commencee` : l'interface ignore le message d'une identité qu'elle n'a pas retenue.
    rejouerLesEvenementsRecus(contexte);
    courant.progresser('sujet');
    if (courant.jeton.leve) return rendre('annulee', [], null);
    if (!sujet || !sujet.noeud) return rendre('arretee', [bloquant('Aucun composant n’est sélectionné.')], null);
    if (!discrete && reutilisationPermise(demande)) {
      const repris = await constatsRepris(sujet, identite, lecteurs, contexte, horsUcm());
      if (repris && !courant.jeton.leve) {
        provisoire = repris;
        envoyerLeProvisoire();
        // L'interface dessine les constats avant que le relevé occupe le fil que Figma partage avec elle.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      if (courant.jeton.leve) return rendre('annulee', [], null);
    }
    const { jeton } = courant;
    noeudDuSujet = sujet.noeud.id;

    phase('releve');
    lancerLesLibraries();
    // Validation du relevé (16.15) : sur une entrée qui peut se valider, le relevé se relit en entier, ses appels par
    // identifiant demandés en avance, puis se compare au retenu. Égal, l'objet retenu sert : les comparaisons suivantes
    // (requêtes, validation de l'entrée) le trouvent identique sans le parcourir. Le relevé lu porte les valeurs résolues
    // (peintures, boîtes, plages) au moment de la lecture : ce qui change sans événement, valeur de variable, mode ou
    // style de library compris, se voit dans la relecture. Actualiser ne prend jamais ce chemin.
    const entreeDuReleve = reutilisationPermise(demande) && lecteurs.dependances && etatDeLEntree(sujet.cle).etat === 'utilisable' ? session.entree(sujet.cle) : null;
    const debutDeLaValidation = Date.now();
    if (entreeDuReleve && lecteurs.prelecture) {
      const prelire = lecteurs.prelecture;
      void anticiper(() => attendrePourLaMesure(async () => compter('prelecturesDuReleve', await prelire(entreeDuReleve.sorties.releve, sujet, contexte, jeton, inventaires)), 'parallele', 'prelecture-du-releve'));
    }
    const issue = await attendrePourLaMesure(() => lecteurs.releve(sujet, jeton, contexte, (fait, total) => courant.progresser?.('releve', fait, total), cooperation, inventaires), 'attente', 'releve');
    if (issue.statut === 'annule' || jeton.leve) return rendre('annulee', [], null);
    if (issue.statut === 'sans-sujet') return rendre('arretee', [bloquant('Aucun composant n’est sélectionné.')], null);
    let { releve } = issue;
    if (entreeDuReleve) {
      const egal = await calculerParEtapes(egalesExactementParEtapes(entreeDuReleve.sorties.releve, releve), cooperation, 'validation-du-releve');
      if (jeton.leve) return rendre('annulee', [], null);
      if (egal) releve = entreeDuReleve.sorties.releve;
      compter(egal ? 'repriseDuReleve' : 'nonRepriseDuReleve:different');
      compter('msValidationDuReleve', Date.now() - debutDeLaValidation);
    }
    courant.progresser('releve', releve.variants.length, releve.variants.length + releve.lecture.variantsNonLus.length);

    const liaisonsDuReleve = liaisonsParCle(releve);
    retenir(() => retenirLesLiaisons(liaisonsDuReleve));
    // Un niveau qui lève ou que ni AA ni AAA ne désigne est une lecture refusée : AA s'applique, et l'analyse le dit.
    const niveau = await attendrePourLaMesure(async (): Promise<NiveauDAccessibilite> => {
      if (!lecteurs.niveau) return 'AA';
      const lu: unknown = await lecteurs.niveau(contexte).catch((): undefined => undefined);
      if (lu === 'AA' || lu === 'AAA') return lu;
      lecturesRefusees.push('niveau');
      return 'AA';
    });
    phase('catalogue');
    // Une prélecture lit le catalogue sans import par clé, qui abonnerait le fichier à la variable. Si cela a évité un import, ce
    // catalogue n'est pas celui d'une demande ordinaire : la prélecture ne promeut rien, un clic ne la prend pas, et un clic
    // arrivé pendant cette lecture la refait avec les imports.
    const lireLeCatalogue = async (): Promise<CatalogueDeReference> => {
      const sansImport = discrete;
      repliDuCatalogue = null;
      const options: OptionsDeCatalogue = { repliSurLeFichier: (library) => { repliDuCatalogue = { library }; }, ...(sansImport ? { sansImport, importsEvites: (n: number) => { importsEvites += n; } } : {}) };
      const lu = await lecteurs.catalogue(releve, jeton, contexte, cooperation, libraries, inventaires, options);
      if (!sansImport || importsEvites === 0 || discrete) {
        catalogueResolu = true;
        return lu;
      }
      importsEvites = 0;
      repliDuCatalogue = null;
      const complet = await lecteurs.catalogue(releve, jeton, contexte, cooperation, libraries, inventaires, { repliSurLeFichier: (library) => { repliDuCatalogue = { library }; } });
      catalogueResolu = true;
      return complet;
    };
    const catalogueEnCours = attendrePourLaMesure(lireLeCatalogue, 'attente', 'catalogue');
    // Les imports du catalogue rendent lisible ce que le relevé a vu refusé : la mémoire fait attendre leur fin à toute lecture de
    // variable ou de collection qui n'a pas eu lieu, et le moteur, qui tourne pendant eux, les lit comme s'il les suivait.
    inventaires.ressources?.attendreLesImports(catalogueEnCours);
    // Ni les dépendances ni le moteur ne lisent le relevé ou le catalogue : ils courent pendant les appels du catalogue, les
    // dépendances d'abord et le moteur quand elles sont lues (9.4 : elles ne sont jamais plus récentes que lui). Une entrée qui peut
    // se valider garde le moteur pour après la validation, qui peut le dispenser de tourner.
    const annonces: { ouvert: boolean; vues: PhaseDAnalyse[] } = { ouvert: false, vues: [] };
    const lireLesDependances = lecteurs.dependances;
    const dependancesEnCours = lireLesDependances ? anticiper(() => attendrePourLaMesure(() => lireLesDependances(sujet, contexte, inventaires, cooperation), 'parallele', 'dependances')) : null;
    // Les variables que nomment les liaisons relues attendent la fin des imports, comme le moteur qui les lit : le moteur part
    // sans elles, et la validation les attend.
    const dependancesCompletes = dependancesEnCours
      ? anticiper(async () => variablesDesDependances(reprendre(await dependancesEnCours), contexte, inventaires, jeton))
      : null;
    // Lue une fois, avant le moteur qui part pendant le catalogue. Une déclaration que Figma refuse de lire, illisible ou d'une version plus
    // récente ne dit pas que le fichier est libre : les familles thème et structure tournent, et l'analyse dit qu'elle n'a pas pu juger si le
    // fichier suit UCM.
    const declaration = declarationDuFichier(contexte.figma);
    declarationLue = declaration;
    const lancerLeMoteur = (nature: 'attente' | 'parallele') => attendrePourLaMesure(
      () => lecteurs.moteur(sujet, jeton, contexte, (nom) => { if (annonces.ouvert) courant.progresser?.(nom); else annonces.vues.push(nom); }, cooperation, inventaires),
      nature, 'moteur',
    );
    const moteurEnCours = !reutilisationPermise(demande) || !lireLesDependances || etatDeLEntree(sujet.cle).etat !== 'utilisable'
      ? anticiper(async (): Promise<ResultatSansPublication> => {
        await dependancesEnCours;
        return jeton.leve ? { etat: 'annulee' } : lancerLeMoteur('parallele');
      })
      : null;
    const catalogue = await catalogueEnCours;
    catalogueLu = catalogue;
    compter('variablesDuCatalogue', catalogue.variables.length);
    if (jeton.leve) return rendre('annulee', [], null);
    // Une analyse sans library choisie s'arrête et l'écran demande le choix (Q-F89-20, N-82). La décision attend les libraries que le
    // catalogue attendait déjà : elle ne retarde ni le catalogue, ni les dépendances, ni le moteur.
    if (!discrete && libraries !== undefined && await libraryAChoisir(libraries, liaisonsDuReleve, contexte.figma, releve.jeu.nom, releve.jeu.cle)) {
      terminee = true;
      emettre({ type: 'library-a-choisir', analyse: identite, ...(demande.demande !== undefined ? { demande: demande.demande } : {}) });
      return;
    }

    // Les valeurs actuelles que les requêtes comparent à celles de l'entrée retenue (`creerLesRequetes`).
    const actuelles = new Map<NomDEntree, unknown>([['releve', releve], ['catalogue', catalogue], ['niveau', niveau]]);
    const declarationIncertaine = declaration === 'illisible' || declaration === 'future';
    if (declarationIncertaine) lecturesRefusees.push('declaration');
    const architectureUcm = jugeeCommeUcm(declaration);
    actuelles.set('architectureUcm', architectureUcm);
    // Une lecture des règles qui lève ne coûte que C43, C45 et les noms que C89 à C91 proposent (`nomsDesIconesCites`) : le reste de l'analyse reste vrai.
    const lireLesReglesDe: RelireLesRegles = (surface) => attendrePourLaMesure(async () => {
      if (!lecteurs.regles) return { regles: null, refusee: false };
      try {
        const lues = await lecteurs.regles(sujet, surface, contexte, inventaires);
        return lues === undefined ? { regles: null, refusee: true } : { regles: lues, refusee: false };
      } catch (erreur) {
        // Une annulation n'est pas un refus de Figma : la demande s'arrête, sans marquer l'entrée de session ni l'analyse.
        if (jeton.leve) throw erreur;
        return { regles: null, refusee: true };
      }
    }, 'attente', 'regles');
    // Ce que le moteur lit hors du relevé et du catalogue se lit avant lui, puis la validation décide de reprendre le sien.
    // `undefined` sans lecteur de dépendances, `null` quand sa lecture lève : l'entrée ne se valide alors pas.
    let dependances = undefined as DependancesDuMoteur | null | undefined;
    let validation = null as ValidationDeLEntree | null;
    const lireLesDependancesEtValider = async (): Promise<void> => {
      phase('imbriques');
      // Les phases du moteur, tues pendant le catalogue et les contrôles, s'annoncent ici dans l'ordre où il les a rendues.
      annonces.ouvert = true;
      for (const nom of annonces.vues) courant.progresser?.(nom);
      if (dependancesCompletes) {
        try {
          dependances = reprendre(await dependancesCompletes);
        } catch (erreur) {
          if (erreur instanceof AnalyseAnnulee) throw erreur;
          lecturesRefusees.push('dependances');
          dependances = null;
        }
      }
      if (jeton.leve) return;
      if (dependances) suivreLesMaitres(identite as IdentiteDAnalyse, maitresSuivisParLeJournal(dependances, courante?.pages ?? new Set()).noeuds, contexte);
      // Seule une validation `valide` reprend le moteur retenu (les requêtes pures ne la demandent pas) ; Actualiser et un sujet sans lecteur de dépendances n'en demandent pas.
      validation = reutilisationPermise(demande) && dependances !== undefined
        ? await validerLEntree(sujet, identite as IdentiteDAnalyse, { releve, catalogue, dependances }, lireLesReglesDe)
        : null;
      if (reutilisationPermise(demande) && dependances !== undefined) compterLaValidation(sujet.cle, validation);
      // Des dépendances refusées ne disent rien à l'écran : elles interdisent la reprise d'une entrée et se lisent dans la trace.
      if (dependances === null && !(validation?.etat === 'invalide' && validation.raisons.includes('lecture-refusee:dependances'))) compter('nonReprise:lecture-refusee:dependances');
    };
    // Les requêtes pures se reprennent de l'entrée promue du sujet, quel que soit son état : leurs entrées se comparent aux
    // valeurs lues par cette demande, jamais à celles de l'entrée. Actualiser ne reprend rien. Les contrôles précèdent donc la
    // lecture des dépendances, et le provisoire part avec les familles reprises.
    // Une pièce interne analysée seule se juge depuis son hôte : la recherche précède les contrôles de couleur.
    if (estUnePieceInterne(releve)) {
      hotes = await lancerLaRechercheDHotes(sujet, architectureUcm, contexte, jeton);
      if (jeton.leve) return rendre('annulee', [], null);
    }
    // Le contexte que les familles ont reçu : l'entrée de session le garde, même si le jugement de l'hôte échoue ensuite.
    const contexteDesFamilles = hotes?.contexte;
    actuelles.set('hote', contexteDesFamilles);
    const { famille, requete } = creerLesRequetes(reutilisationPermise(demande) ? session.entree(sujet.cle) : null, actuelles);
    // Les contrôles du kit passent avant le moteur : leurs constats partent en provisoire, sans correction, pendant que le moteur lit les composants imbriqués.
    phase('controles');
    const { constats: controles, parFamille } = await controlesDuKit(releve, catalogue, niveau, architectureUcm, cooperation, famille, hotes?.contexte);
    actuelles.set('controles', controles);
    if (jeton.leve) return rendre('annulee', [], null);
    // Les ignorés se lisent avant le premier envoi : le provisoire dit déjà lesquels ne comptent pas. Son étape garde leur coût hors du dernier contrôle.
    etape('provisoire');
    const rangees = await attendrePourLaMesure(async (): Promise<readonly string[]> => {
      // Hors structure UCM, Ignorer n'existe pas : les clés qu'un fichier d'avant a rangées ne cachent aucun constat.
      if (!lecteurs.ignores || horsUcm()) return [];
      const lues: unknown = await lecteurs.ignores(contexte).catch((): undefined => undefined);
      if (Array.isArray(lues)) return lues as readonly string[];
      lecturesRefusees.push('ignores');
      return [];
    });
    actuelles.set('ignores', rangees);
    if (jeton.leve) return rendre('annulee', [], null);
    // Le provisoire précède le jugement de l'hôte : un C66 de couleur d'une pièce attend les verdicts qui retirent les aperçus repeints.
    const provisoires = hotes?.hote ? sansLesCouleursDeLaPieceAJuger(controles) : controles;
    if (!provisoireEnvoye) provisoire = {
      type: 'analyse-provisoire', analyse: identite,
      constats: horsUcm() ? constatsDeLaStructureLibre(provisoires, contexte.figma) : provisoires, ignores: separerLesIgnores(provisoires, rangees).ignores, lecture: releve.lecture, variants: releve.variants.map(({ id, nom }) => ({ id, nom })),
      ...(hotes ? { hotes: hotes.resume } : {}),
    };
    envoyerLeProvisoire();
    await cooperation.cederSiBesoin();
    if (jeton.leve) return rendre('annulee', [], null);

    await lireLesDependancesEtValider();
    if (jeton.leve) return rendre('annulee', [], null);
    let moteur: MoteurRetenu;
    let reglesLues: ReleveDesRegles | null = null;
    if (validation?.etat === 'valide') {
      phase('regles');
      ({ moteur, regles: reglesLues } = validation);
    } else {
      const resultat = moteurEnCours ? reprendre(await moteurEnCours) : await lancerLeMoteur('attente');
      if (resultat.etat === 'annulee' || jeton.leve) return rendre('annulee', [], null);
      moteur = await sansPublication(resultat.interne, releve, inventaires);
      phase('regles');
      if (moteur.couverture.etat === 'complete') {
        const lues = await lireLesReglesDe(resultat.interne);
        if (lues.refusee) lecturesRefusees.push('regles');
        reglesLues = lues.regles;
      }
    }
    actuelles.set('moteur', moteur);
    actuelles.set('regles', reglesLues);
    // Les verdicts de l'hôte sur les couleurs de la pièce : le jugement du socle sur l'analyse de l'hôte, sans second calcul.
    let couleursJugees: readonly CouleurDePieceJugee[] | undefined;
    let occurrencesJugees: readonly OccurrenceDeContraste[] | undefined;
    if (hotes?.hote) {
      const jugement = await jugerDepuisLHote(hotes.hote.id, releve, lecteurs, contexte, jeton, cooperation, inventaires);
      couleursJugees = jugement?.couleurs;
      occurrencesJugees = jugement?.occurrences;
      if (jeton.leve) return rendre('annulee', [], null);
      // Un hôte que le moteur n'a pas lu en entier ne dit pas ce qu'il repeint : la pièce n'a alors aucun hôte établi.
      if (couleursJugees === undefined) {
        hotes = etablirLeContexte(rechercheRefusee(new Error(`L'hôte ${hotes.hote.nom} n'a pas pu être analysé en entier.`), hotes.resume.instancesMasqueesIgnorees), undefined, architectureUcm);
      }
    }
    actuelles.set('couleursDeLaPiece', couleursJugees);
    const contrasteJuge = occurrencesJugees ? { niveau, occurrences: occurrencesJugees } : undefined;
    actuelles.set('contrasteDeLaPiece', contrasteJuge);
    const contexteDHote = hotes?.contexte;
    const modeles = reglesLues;
    nomsDesIcones = nomsDesIconesCites(reglesLues, moteur.couverture, lecturesRefusees);
    retenir(() => retenirLesModeles(modeles, moteur.questionsExposees));
    const tous = await requete('corrections', async () => {
      etape('controle-fusion');
      const variantsDuReleve = releve.variants;
      const information = informationDuPremierVariant({ variants: variantsDuReleve });
      const duMoteur = constatsDuMoteur(moteur, new Set(variantsDuReleve.map((variant) => variant.id)), { releve, architectureUcm });
      const estUnePiece = estUnePieceInterne(releve);
      // Les anomalies d'une pièce analysée seule sont celles de son hôte : celles du moteur jugeraient ses sous-pièces sur le nom de la pièce.
      const anomalies = estUnePiece ? (couleursJugees ?? []).filter(({ verdict }) => verdict === 'anomalie') : moteur.couleursDesPieces;
      const duKit = estUnePiece ? (couleursJugees ? sansLesCouleursJugeesParLHote(controles, couleursJugees, releve) : sansLesCouleursDeLaPieceAJuger(controles)) : controles;
      // Le contraste d'une pièce se mesure après le jugement de l'hôte : ses couleurs d'aperçu ne se mesurent jamais, seules celles que les occurrences posent.
      const contrasteDeLaPiece = estUnePiece && couleursJugees && occurrencesJugees && contexteDHote
        ? await calculerParEtapes(controlerLeContrasteDeLaPieceParEtapes(releve, catalogue, { niveau, hote: contexteDHote, couleurs: { verdicts: couleursJugees, occurrences: occurrencesJugees } }), cooperation)
        : [];
      const brut = mesurerLeCalcul(() => [...adapterLesExpositionsIcones(releve, duKit, nomsDesIcones === 'inconnus' ? [] : reglesLues?.politiquesDesIcones ?? []), ...contrasteDeLaPiece, ...constatsDuNommageDesCalques(releve, catalogue, nomsDesIcones, architectureUcm, moteur.iconesDesPieces && new Map([...moteur.iconesDesPieces].map(([id, noms]) => [id, [...noms]] as const))), ...controlerLesTextesSansPropriete(releve), ...(estUnePiece ? [] : [...constatsDeRegles(reglesLues, moteur.internesAPoser), ...(reglesLues?.instancePresente && !reglesLues.homonymes?.length && lectureComplete(releve) ? moteur.questionsExposees ?? [] : [])]), ...(estUnePieceInterne(releve) ? sansLesPointsDUnProprietaire(duMoteur) : duMoteur), ...constatsDesPieces(releve, anomalies, architectureUcm, contexteDHote), ...constatsDesInstances(releve, architectureUcm, contexteDHote, catalogue, estUnePiece ? couleursJugees : moteur.apercusDesPieces), ...(information ? [information] : [])], 'controles', true);
      phase('corrections');
      await cooperation.cederSiBesoin();
      // C25 et C29 naissent des corrections : le doublon du moteur se retire après elles. Un C49 d'icône sous un C92 corrigeable mesure l'aperçu de l'icône : il se retire aussi.
      // Les constats qui citent un layer portent sa mention, calculée ici où le relevé existe : l'interface n'a pas ses parents.
      return avecLesMentionsDeLayers(releve, sansLesConstatsDesIconesCorrigees(sansLesDoublonsDuMoteur(await calculerParEtapes(proposerLesCorrectionsParEtapes(releve, catalogue, brut, estUnePiece ? { hote: contexteDHote, couleurs: couleursJugees } : undefined, niveau), cooperation, 'corrections'))));
    });
    if (jeton.leve) return rendre('annulee', [], null);
    await cooperation.cederSiBesoin();
    const { visibles, ignores } = await requete('projection', async () => separerLesIgnores(tous, rangees));
    // Les événements déjà émis par Figma n'arrivent qu'à la prochaine macrotâche : sans cette cession, le résultat partirait comme
    // applicable alors que le sujet a changé pendant le calcul. Aucune barrière atomique : un changement émis après la cession
    // périme l'analyse par le chemin ordinaire.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (jeton.leve) return rendre('annulee', [], null);
    verifierLaGeneration(contexte);
    // Un catalogue replié sur le fichier est une lecture refusée de la library ; une collection inaccessible aussi. Les deux nomment la library.
    if (repliDuCatalogue !== null || catalogue.collections.some(({ etat }) => etat === 'inaccessible')) lecturesRefusees.push('catalogue');
    const causes = causesDeLaPartielle(releve, moteur.couverture, lecturesRefusees, {
      library: repliDuCatalogue !== null ? repliDuCatalogue.library : catalogue.library?.nom ?? null,
      ...(declaration === 'future' ? { declaration: 'future' as const } : {}),
    });
    const statutFinal: StatutDAnalyse = causes.length > 0 || (discrete && importsEvites > 0) ? 'partielle' : 'complete';
    // Une lecture du fichier refusée (règles, niveau, ignorés, déclaration, catalogue) rend l'analyse partielle pour le designer, mais
    // l'entrée de session la retient à relire (`lecture-refusee`) : seules une lecture incomplète du composant ou un moteur coupé la jettent.
    const statutDeLaSession: StatutDAnalyse = statutFinal === 'partielle' && !(discrete && importsEvites > 0) && causes.every(({ cause }) => cause === 'regles' || cause === 'niveau' || cause === 'ignores' || cause === 'declaration' || cause === 'catalogue') ? 'complete' : statutFinal;
    // La promotion précède l'envoi du résultat : la trace qu'il porte se ferme à l'envoi et doit déjà compter ce que la session retient.
    if (revision) {
      const entreeAvant = session.entree(identite.sujet);
      promouvoirLaRevision(revision, identite, statutDeLaSession, { releve, catalogue, moteur, regles: reglesLues, dependances: dependances ?? null, niveau, architectureUcm, ignores: rangees, lecturesRefusees, ...(contexteDesFamilles ? { hote: contexteDesFamilles } : {}), ...(couleursJugees ? { couleursDeLaPiece: couleursJugees } : {}), ...(contrasteJuge ? { contrasteDeLaPiece: contrasteJuge } : {}) }, {
        ...Object.fromEntries(Object.entries(parFamille).map(([nom, resultat]) => [nom, { resultat, entrees: ENTREES_DES_REQUETES[nom as NomDeFamille] }])) as Record<NomDeFamille, RequeteRetenue<readonly Constat[], NomDEntree>>,
        corrections: { resultat: tous, entrees: ENTREES_DES_REQUETES.corrections },
        projection: { resultat: { visibles, ignores }, entrees: ENTREES_DES_REQUETES.projection },
      });
      if (discrete && session.entree(identite.sujet) !== entreeAvant) {
        noterLaPrelecture('prelecturesPromues');
        entreeDeLaPrelecture = session.entree(identite.sujet);
        poserLesRetenues();
      }
      const retenu = session.mesure();
      retenirLeMaximum('sujetsRetenus', retenu.sujets);
      retenirLeMaximum('octetsRetenus', retenu.octets);
      retenirLeMaximum('aretesRetenues', retenu.aretes);
      retenirLeMaximum('entreesDuJournal', journal?.depuis(0).length ?? 0);
    }
    if (!discrete) poserLesRetenues();
    const pourLEnvoi = (constats: readonly Constat[]): readonly Constat[] => {
      const complets = statutFinal === 'complete' ? constats : constats.filter((constat) => constat.code !== 'C105' && constat.code !== 'C106');
      return horsUcm() ? constatsDeLaStructureLibre(complets, contexte.figma) : complets;
    };
    // Le seul filtre de la structure libre : ce qui part à l'écran, et ce que `retenirLesCorrections` garde pour Appliquer.
    rendre(statutFinal, pourLEnvoi(visibles), releve, ignores, pourLEnvoi(tous), propositionsRetirees(rangees), causes);
    // La capture suit l'envoi de la trace et garde la place d'opération : une écriture demandée pendant ce temps rend `occupe`.
    await capturerSiDemande(demande, contexte, { noeud: sujet.noeud, page: pageDuNoeud(sujet.noeud, contexte.figma.currentPage), imports: importsEnregistres });
  } catch (erreur) {
    if (identite === null) {
      identite = commencerUneAnalyse('', [], contexte);
      connaitre(identite);
    }
    if (courant.jeton.leve) rendre('annulee', [], null);
    else rendre('arretee', [bloquant(messageDErreur(erreur))], null);
  } finally {
    changementsEnAttente = null;
    // Une révision non promue (fin annulée, arrêtée, erreur) est jetée : la session garde l'entrée d'avant.
    (revision as RevisionDAnalyse | null)?.jeter();
    // Une analyse finie avant d'avoir attendu les libraries (arrêt, erreur) ne laisse pas leur lecture courir : le jeton ne sert plus.
    if (librariesEnCours) courant.jeton.leve = true;
    // Il en va de même des dépendances et du moteur lancés pendant le catalogue : ils s'arrêtent avant que la place se libère,
    // pour que la demande suivante ne trouve ni leur portée ouverte ni leurs lectures en vol.
    if (anticipees.size > 0) {
      courant.jeton.leve = true;
      await Promise.all(anticipees);
    }
    terminee = true;
    courant.cloreMesure?.('arretee');
    enregistrerLesImports(false);
    if (operation === courant) operation = null;
    terminer();
  }
}

/**
 * Une écriture prend l'unique place d'opération : une analyse ou une autre
 * écriture demandée pendant ce temps rend `occupe`. Rend `occupe` avec
 * l'identité de l'opération en cours quand la place est prise, sinon la
 * libération à appeler quand l'écriture finit.
 *
 * Une prélecture discrète n'a rien montré au designer : l'écriture lève son jeton et attend sa fin effective, son `finally`
 * compris, avant de prendre la place. La demande qui suit l'écriture ne trouve donc ni les lectures de la prélecture en vol,
 * ni sa portée ouverte, ni sa garde des événements.
 */
export async function prendreLaPlaceDUneEcriture(identite: IdentiteDAnalyse): Promise<{ liberer(): void } | { occupe: Promise<IdentiteDAnalyse> }> {
  while (operation?.prelecture?.discrete && operation.fini) {
    operation.jeton.leve = true;
    await operation.fini;
  }
  if (operation) return { occupe: operation.identite };
  const prise: Operation = { identite: Promise.resolve(identite), connue: identite, jeton: { leve: false } };
  operation = prise;
  return { liberer: () => { if (operation === prise) operation = null; } };
}

function annuler(demande: Extract<DemandeDAnalyse, { type: 'annuler-analyse' }>): void {
  const identite = demande.analyse;
  if (operation && demande.demande !== undefined && operation.demande === demande.demande) { operation.jeton.leve = true; return; }
  const connue = operation?.connue;
  if (!operation || !connue || !identite || connue.sujet !== identite.sujet || connue.generation !== identite.generation) return;
  operation.jeton.leve = true;
}

/** Le traitement du domaine sur des lectures données. */
export function traiterAvec(lecteurs: Lecteurs, optionsDeCooperation: OptionsDeLAnalyse = {}): Traiter<DemandeDAnalyse> {
  return async (demande, contexte) => {
    switch (demande.type) {
      case 'analyser':
        await analyser(contexte, lecteurs, demande, optionsDeCooperation);
        return;
      case 'analyse-rendue': {
        const envoyee = mesuresEnvoyees.get(demande.demande);
        const envoi = envoyee?.envois[demande.rendu];
        if (!envoyee || envoi === undefined || !memeIdentite(envoyee.identite, demande.analyse)) return;
        delete envoyee.envois[demande.rendu];
        console.info('Analyse : acquittement sandbox', { ...demande, receptionAAcquittementMs: Date.now() - envoyee.reception, allerRetourMs: Date.now() - envoi });
        if (Object.keys(envoyee.envois).length === 0) mesuresEnvoyees.delete(demande.demande);
        return;
      }
      case 'annuler-analyse':
        annuler(demande);
        return;
    }
  };
}

export const traiter = traiterAvec(LECTEURS_DE_FIGMA);

/**
 * Fermeture du plugin : l'analyse en cours s'arrête, et la session, le journal et l'analyse courante sont vidés. Une analyse
 * qui finit après ne promeut rien (plus d'analyse courante). Les écoutes de Figma se retirent dans `code.ts`.
 */
export function fermerLaSession(): void {
  if (operation) operation.jeton.leve = true;
  hotesChoisis.clear();
  entreeDeLaPrelecture = null;
  bilanDeLaPrelecture.clear();
  courante = null;
  changementsEnAttente = null;
  journal = null;
  session.vider();
}

/** Pour les tests : oublie l'opération en cours et l'analyse courante. */
export function reinitialiserLAnalyse(): void {
  operation = null;
  derniereTrace = null;
  hotesChoisis.clear();
  generation = 0;
  pageDuSujet = undefined;
  entreeDeLaPrelecture = null;
  bilanDeLaPrelecture.clear();
  analysesDuDesigner = 0;
  courante = null;
  changementsEnAttente = null;
  journal = null;
  bornesDeRetention = BORNES_DE_RETENTION;
  session.vider();
  mesuresEnvoyees.clear();
}
