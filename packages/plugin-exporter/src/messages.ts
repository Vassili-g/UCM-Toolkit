/**
 * Le domicile unique des messages qui traversent la frontière sandbox ↔ UI.
 *
 * Le type contraint les deux sens : les envois du sandbox par `versUi` dans
 * `code.ts`, ceux de l'interface par `versSandbox` dans `ui/pont.ts`. Un champ
 * renommé ici fait donc échouer la construction des deux côtés.
 */
import type { SettingsInput, SettingsValidation } from './config';
import type { NomDeForge } from './forges/termes';
import type { EtatConnexion, EtatDeCarte, EtatDuDepot, ResumeDepot } from './connexion';
import type { Cible } from './cible';
import type { CodeVerdict } from './prevol';
import type { Offre } from 'ucm-plugin-socle/src/composant/template/sources';
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import type { FamilleDePoint } from 'ucm-plugin-socle/src/composant/contract/famillesDePoint';
import type { DemandeDeTaille } from 'ucm-plugin-socle/src/ui/ResizeGrip';
import type { ReleveDesCollections } from './tokens/collections';
import type { VueDuChoix } from './tokens/vueDuChoix';
import type { ContenuConstruit, ExportVerifie } from './tokens/contenuConstruit';
import type { EtatDuDepot as DepotDuCalcul } from './depot';
import type { EnvoiRange } from './tokens/rangement';
import type { ContratsCitantLesTokens } from './tokens/contratsCitantLesTokens';
import type { LecturePourTransfert } from './tokens/instantane';
import type { CauseDeRepli } from 'ucm-plugin-socle/src/clientDeTravailleur';
import type { ChangementsDuContenu } from './tokens/baseDesChangements';
import type { EtatDuChoix } from './tokens/choix';
import type { SourceDuChoix } from './tokens/rangement';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import type { ReglageDuPlugin } from './tokens/sorties';

export { FAMILLES_DE_POINT } from 'ucm-plugin-socle/src/composant/contract/famillesDePoint';
export type { FamilleDePoint } from 'ucm-plugin-socle/src/composant/contract/famillesDePoint';

/** Niveau d'une ligne de compte rendu : il décide de sa couleur et de son marqueur. */
export type LogLevel = 'info' | 'success' | 'error';

export type Mode = 'tokens' | 'composant';

/** Un objet que le refus nomme : un fichier du dépôt. L'interface en fait la ligne Où de la carte. */
export type ObjetDeRefus = { sorte: 'fichier'; chemin: string };

/**
 * Ce qui fait d'un message d'état un refus ou une consigne : l'interface le rend par la carte commune, le texte du message en étant la
 * phrase. `objets` est vide quand le refus ne nomme aucun fichier.
 */
export interface ConstatDeRefus {
  readonly objets: readonly ObjetDeRefus[];
}

/** Ce que l'analyse d'un composant en structure UCM retient du sceau de validation, pour le pied. Hors structure UCM, aucun message ne part. */
export type JugementTransmis = import('@ucm-kit/core/protocoles').VerdictDuSceau | 'declaration-illisible';

/** Un contrôle fait, ou `en-cours` pendant l'analyse ; son absence ne vaut jamais un succès. */
export interface ControleDuComposant {
  cle: 'sceau' | 'variables' | 'tokens';
  etat: 'en-cours' | 'tenu' | 'bloquant' | 'verifier';
  cause?: Exclude<JugementTransmis, 'valide' | 'declaration-illisible'>;
  titre?: string;
  texte?: string;
  chemins?: string[];
}

/** Les compteurs du contrat publié et le fichier que l'analyse a produit. */
export interface ResumeDuComposant {
  filename: string;
  chemin: string;
  depot?: string;
  variants: number;
  tokens: number;
  pieces: number;
  controles: ControleDuComposant[];
}

/**
 * D'où vient un résultat d'opération : la clé de destination que l'opération a
 * lue, et le numéro que l'interface a donné à sa demande. L'interface écarte un
 * résultat d'une autre destination ou d'une opération plus ancienne.
 */
export type Provenance = { destination: string; operation: number };

/** Un dépôt enregistré, tel que l'interface le voit : sans son jeton. */
export type DepotPublic = {
  /** `forge:projet`, projet en minuscules : `gitlab:mon-groupe/design-system`. */
  id: string;
  forge: NomDeForge;
  projet: string;
  /** Le dernier segment du projet, calculé par le sandbox. */
  nom: string;
  repoUrl: string;
  baseBranch: string;
  /** La présence d'un jeton, jamais sa valeur. */
  jeton: boolean;
};

/** Ce que `settings` porte : les dépôts, le dépôt actif et les réglages du poste. */
export type ReglagesPublics = {
  /** La clé de destination : l'interface vide ses cartes quand elle change. */
  destination: string;
  /** Le réglage « Gérer les tokens » : la carte des tokens n'est affichée qu'à `true`. */
  tokens: boolean;
  /** Le réglage « Activer l'export local » : aucune carte n'est alors connectée. */
  exportLocal: boolean;
  /** Le dépôt actif enregistré, gardé pendant l'export local pour le rebranchement. */
  actif: string | null;
  depots: DepotPublic[];
};

/** Ce que l'UI demande au sandbox. */
export type UiRequest =
  /**
   * Analyser, puis publier : deux demandes, jamais une. L'analyse n'écrit
   * rien ; la publication consomme ce qu'elle a produit.
   */
  | { type: 'ui-ready' }
  /** L'écran de chargement vient de céder à la première vue. */
  | { type: 'premiere-vue' }
  | { type: 'regard' }
  | { type: 'mode'; mode: Mode }
  | { type: 'actualiser' }
  /** Le choix entier après chaque case changée (1.5) ; ignoré tant que le choix est « non lu ». */
  | { type: 'choix'; choix: SelectionDeTokens }
  /**
   * Range le réglage des fichiers pour le code du dépôt actif (P52, 4.2) puis relit le dépôt, que le mode Tokens soit ouvert ou non.
   * Sans dépôt actif ni en export local, rien ne s'écrit ; un réglage que le kit refuserait revient dans `sorties-du-plugin` avec ses champs.
   */
  | { type: 'regler-sorties'; reglage: ReglageDuPlugin }
  | { type: 'calcul-tokens-repli'; requete: CalculDeTokensEnRepli }
  | { type: 'tokens-verifies'; operation: number; generation: number; verdict: ExportVerifie; choix: EtatDuChoix }
  | { type: 'analyser-composant'; operation: number; composantId?: string }
  | { type: 'publier'; genre: 'component'; operation: number; composantId?: string }
  /**
   * Publier les tokens avec l'empreinte que le pied affiche (`null` avant la première construction) : le sandbox relit Figma,
   * le Worker reconstruit le contenu du choix affiché et refuse quand l'empreinte diffère (5.8).
   */
  | { type: 'publier'; genre: 'tokens'; operation: number; empreinte: string | null }
  /** Télécharger les tokens sans lire le dépôt ni ranger d'aplati : le pied le garde quand le choix ou le dépôt n'est pas lu. Même vérification que Publier. */
  | { type: 'telecharger-tokens'; operation: number; empreinte: string | null }
  /**
   * Enregistre un dépôt nouveau (`id` nul), ou la branche et le jeton de
   * l'entrée `id`. `requete` et `carte` reviennent dans `depot-enregistre` :
   * une carte nouvelle porte un identifiant temporaire jusqu'à sa réponse.
   */
  | { type: 'enregistrer-depot'; requete: number; carte: string; id: string | null; settings: SettingsInput }
  /** « Se connecter » : ce dépôt devient la destination des exports, et l'export local se désactive. */
  | { type: 'activer-depot'; id: string }
  /** Retire une entrée entière, jeton compris. */
  | { type: 'supprimer-depot'; id: string }
  /**
   * Remplace une liste de dépôts illisible par une liste vide. Seule écriture
   * qui n'en lit pas l'état : toutes les autres lèvent sur cette liste.
   */
  | { type: 'reinitialiser-depots' }
  /**
   * L'interrupteur « Gérer les tokens ». L'effet est immédiat : une analyse en
   * cours est annulée, une publication va à son terme.
   */
  | { type: 'gerer-tokens'; valeur: boolean }
  /**
   * L'interrupteur « Activer l'export local ». Activé, aucun export ne part vers
   * une forge ; désactivé, le dernier dépôt actif redevient la destination.
   */
  | { type: 'export-local'; valeur: boolean }
  | { type: 'open-external'; url: string }
  /**
   * La poignée de redimensionnement. Figma ne redimensionne pas une fenêtre de
   * plugin tout seul (aucune API ne l'expose et rien ne le fait à sa place),
   * donc la demande vient de l'UI, et le sandbox seul peut l'exécuter.
   */
  | DemandeDeTaille
  /**
   * Sélectionne et cadre ensemble les calques d'un point à corriger, sans
   * modifier le document Figma.
   */
  | { type: 'montrer-les-calques'; nodeIds: string[] }
  /**
   * La seule demande qui écrive dans le document : elle pose une instance de
   * « .componentRules » à côté du composant sélectionné, ou remplit une
   * instance vierge que le designer a collée. Supprimer cette instance défait
   * la création. Toutes les autres demandes lisent, sélectionnent ou cadrent.
   */
  | { type: 'creer-regles'; operation: number };

/** Ce que le sandbox dit à l'UI. */
export type PluginMessage =
  | ({ type: 'resume-composant' } & ResumeDuComposant & Provenance)
  | ({ type: 'echec-publication'; cause: string; geste: string; reponse: string; forge: string } & Provenance)
  | { type: 'mode'; mode: Mode }
  /** Les réglages publics rechargés : aucun jeton ne traverse cette frontière. */
  | { type: 'settings'; settings: ReglagesPublics }
  /**
   * La réponse à `enregistrer-depot` : l'identité enregistrée en cas de succès,
   * sinon les erreurs par champ ou une erreur générale.
   */
  | { type: 'depot-enregistre'; requete: number; carte: string; id: string | null; erreurs: SettingsValidation['errors'] }
  /**
   * Le test d'un dépôt, actif ou venant d'être enregistré, pour sa seule carte.
   * `generation` croît à chaque test du même dépôt ; `destination` porte les
   * chemins effectifs de ce dépôt quand le test les a lus.
   */
  | ({ type: 'depot-teste'; id: string; generation: number; destination: ResumeDepot | null } & EtatDeCarte)
  /**
   * La liste des dépôts de ce poste ne se lit plus. Aucun `settings` ne peut
   * partir : l'interface n'a alors ni liste, ni dépôt actif, ni destination, et
   * ce message est le seul qui lui dise pourquoi et comment en sortir.
   */
  | { type: 'depots-illisibles'; texte: string; geste: string }
  /**
   * Décision unique rendue en état visuel, libellé et geste éventuel.
   */
  | { type: 'connection'; state: EtatConnexion['state']; pastille: string; geste: string | null }
  /**
   * Le repository visé et l'endroit où l'export ira. `resume` vaut `null` tant
   * que la réponse est inconnue, jamais quand elle est incomplète : depuis que
   * le repository décide seul, un endroit à moitié connu n'existe plus.
   */
  | ({ type: 'depot' } & EtatDuDepot)
  /**
   * Ce sur quoi l'export va porter.
   *
   * Une structure, pas une phrase : le nom du composant n'existait que dans la
   * note d'état, que le premier clic écrase. Ce que l'interface doit garder
   * affiché ne peut pas voyager dans un texte qu'un autre texte remplace.
   */
  | {
      type: 'cible';
      selectionId?: string;
      cible: Cible | null;
      /** Le genre, « Component set », composé par `detailDeCible` ; les variantes se citent par `cible.mention`. */
      detail: string | null;
      /**
       * Ce que le document permet de créer pour ce composant, `null` quand il
       * n'y a rien à proposer. Facultatif : le premier message d'une sélection
       * part avant la lecture de la page, qui seule le sait. Une même sélection
       * en reçoit un second quand le parcours des autres pages finit.
       */
      offre?: Offre | 'creer-internes' | null;
      avertissement: string | null;
      /** Le sujet vient d'être sélectionné et son analyse n'est pas commencée : la jauge démarre, et l'analyse en cours ne vaut plus pour la carte. */
      analyseAVenir?: true;
    }
  /**
   * La page que le parcours des règles va charger, et le nombre de pages à
   * charger. Sur un document de cent pages, la note de recherche resterait
   * sinon la même pendant plusieurs minutes.
   */
  | { type: 'recherche-regles'; rang: number; total: number }
  /**
   * Ligne de compte rendu. `level` conserve la distinction : un avertissement demande
   * un geste, une note n'en demande aucun.
   */
  | ({ type: 'log'; text: string; level?: LogLevel } & Provenance)
  /**
   * L'état de l'action en cours, annoncé et repris dans le compte rendu. Sans
   * provenance, il vient du routeur, hors de toute opération.
   */
  | ({ type: 'status'; state: 'loading' | 'success' | 'info' | 'error'; text: string; composantId?: string; refus?: ConstatDeRefus } & Partial<Provenance>)
  /** Le téléchargement part toujours ; sa ligne de compte rendu suit la provenance. */
  | ({ type: 'download'; filename: string; content: string } & Partial<Provenance>)
  /** Le lien de la demande ouverte ou déjà en vol, et son libellé dans les mots de la forge. */
  | ({ type: 'demande'; url: string; libelle: string } & Provenance)
  /**
   * La version de schéma que ce bundle produit. Elle arrive une fois, à
   * l'ouverture, et l'UI la pose en pied de page : Figma peut servir un bundle
   * plus ancien que celui du disque, et c'est exactement l'information qu'un
   * export « sans changement » rend indispensable.
   */
  | { type: 'schema-version'; version: string }
  /**
   * L'étape en cours. L'analyse et le mode Tokens remplacent leur note ; une publication de composant garde la liste des étapes.
   *
   * La provenance est partielle : la création des règles ne lit aucun dépôt et
   * n'a donc pas de destination à porter.
   */
  | ({ type: 'phase'; texte: string } & Partial<Provenance>)
  /**
   * L'avancement de l'analyse d'un composant, entre 0 et 1, pour la barre de
   * la note. `fait` et `total` comptent les variants de la boucle en cours,
   * quand elle en parcourt. `resteMs` estime le temps restant, absent tant
   * que l'analyse n'a pas assez avancé pour l'estimer.
   */
  | ({ type: 'avancement'; fraction: number; fait?: number; total?: number; resteMs?: number }
    & Partial<Provenance>)
  /**
   * La trace de la dernière analyse terminée : durée par étape, compteurs et
   * empreinte. L'UI la pose en pied de page, à côté de la version de schéma.
   */
  | { type: 'mesure'; trace: TraceDeMesure }

  | { type: 'collections'; releve: ReleveDesCollections }
  /** Une copie sérialisée par génération ; le Worker relève les collections et rapproche le choix résolu. */
  | ({ type: 'lecture-tokens' } & LectureDuModeTokens)
  /** La fin de la lecture du dépôt après une `lecture-tokens` provisoire : le choix se résout de nouveau, sans renvoyer les variables. */
  | ({ type: 'depot-des-tokens' } & Omit<LectureDuModeTokens, 'instantane' | 'provisoire'>)
  /** L'étape de la lecture du mode Tokens, que l'écran de chargement et la carte en attente montrent. `total` à 0 : nombre inconnu. */
  | { type: 'avancement-de-la-lecture'; phase: PhaseDeLecture; fait: number; total: number }
  | { type: 'verification-tokens'; operation: number; generation: number; empreinte: string | null; choix: SelectionDeTokens | null }
  | { type: 'contrats-tokens'; generation: number; contrats?: ContratsCitantLesTokens }
  /**
   * Le réglage des fichiers pour le code que le plugin a rangé pour ce dépôt : à chaque lecture du mode Tokens et après chaque écriture.
   * `champsInvalides` : les champs que le dernier réglage envoyé a fait refuser (le réglage rendu est alors celui qui reste rangé).
   * Le réglage effectif et sa provenance viennent avec `contenu-construit` (`sorties`).
   */
  | { type: 'sorties-du-plugin'; depot: string; reglage: ReglageDuPlugin; champsInvalides: string[] }
  | { type: 'reponse-tokens-repli'; reponse: ReponseDuCalculDeTokens }
  /** Le choix affiché, après `collections`. `nonLu` : cases en lecture seule, Publier grisé jusqu'à un Actualiser réussi. */
  | { type: 'choix'; etat: EtatDuChoix; source: SourceDuChoix; nonLu: boolean; publication?: SelectionDeTokens | null }
  /** Ce que le choix affiché change sur les cartes (libraries, conflits, cibles illisibles). */
  | { type: 'vue-du-choix'; vue: VueDuChoix }
  /**
   * Le contenu que le choix affiché produit : à l'ouverture du mode Tokens, à Actualiser et après chaque case changée (5.7).
   * Il porte son empreinte, que le pied renvoie à Publier, et le verdict de 5.1 rejoué sans réseau (`null` sans dépôt lu, `depot` dit
   * pourquoi). `erreur` : le choix ne se construit pas, sans contenu.
   */
  | ({ type: 'contenu-construit' } & ContenuConstruit)
  /**
   * Les changements de ce contenu contre sa base (6.1), envoyés après chaque `contenu-construit`. `null` : le choix ne se construit
   * pas, rien à comparer. La bande de 6.2 les montre.
   */
  | { type: 'changements'; changements: ChangementsDuContenu | null }

  /**
   * Le module DTCG et la version du format de tokens que porte le contenu
   * que le choix affiché produit, lus dans ce contenu. Il informe sans rien
   * demander : la carte le pose au rang 3, sous le résumé.
   */
  | { type: 'format-tokens'; texte: string }

  /** Point exigeant un geste dans Figma, conservé dans ses trois parties. */
  | ({
      type: 'diagnostic';
      /**
       * Le poids du point. `avertissement` dit qu'un contrat exact manque de
       * quelque chose ; `danger` dit qu'il décrit déjà le composant de travers,
       * et qu'aucune relecture du résultat ne le rattrapera. Absent vaut
       * `avertissement`.
       */
      severite?: 'avertissement' | 'danger';
      /** Le geste que le designer fait dans Figma ; il range le point dans sa section. */
      famille: FamilleDePoint;
      /** Le nom du calque visé, quand le point en désigne un. */
      calque?: string;
      /** « Layer « Border » : l'alignement du stroke est illisible. » */
      titre: string;
      /**
       * Les éléments que le titre annonce, un par ligne.
       *
       * Une énumération de sept propriétés dans une phrase ne se lit plus, et le
       * designer les relève une à une dans Figma. Absente quand le point ne
       * nomme aucun élément, ce qui est le cas de presque tous.
       */
      elements?: string[];
      /** Ce que le développeur n'aura pas. Une phrase. */
      impact: string;
      /** Le geste exact à faire dans Figma. Une phrase impérative. */
      action: string;
      /**
       * Nodes du sujet : chaque calque qui a produit ce message. Absent pour un
       * style, une variable ou un agrégat ; l'UI ne propose alors aucune
       * navigation.
       */
      nodeIds?: string[];
      /**
       * Provenance partielle, comme `status` et `phase` : la création des règles
       * ne lit aucun dépôt et n'a donc pas de destination, alors qu'elle rend
       * des points à corriger. `resultatActuel` accepte déjà une destination
       * absente et n'écarte que sur le numéro d'opération.
       */
    } & Partial<Provenance>)
  /**
   * Le jugement du sceau de validation du composant analysé, envoyé avant le verdict. Il informe le pied ; le refus de publier reste
   * celui du sandbox. Absent d'un fichier `libre` ou sans déclaration.
   */
  | ({ type: 'sceau'; jugement: JugementTransmis } & Provenance)
  /**
   * Ce que l'analyse conclut, et l'action qu'elle propose.
   *
   * `action` est le libellé du bouton de publication, et `null` quand il n'y a
   * rien à publier : c'est ainsi que le clic supplémentaire n'est demandé que
   * lorsqu'il achète quelque chose.
   */
  | ({
      type: 'verdict';
      code: CodeVerdict;
      texte: string;
      action: string | null;
      etat: '' | 'warning' | 'error';
      /** Présent quand le texte est une consigne du dépôt : l'interface la rend par la carte commune. */
      refus?: ConstatDeRefus;
    } & Provenance);

/**
 * Le Worker des tokens (P48, 2.2) : ce que l'écran lui demande et ce qu'il rend. Le repli passe la requête sans instantané au sandbox.
 * Chaque requête porte son numéro de demande et la génération de la lecture qu'elle vise ; la réponse reprend les deux. Une réponse dont la
 * génération n'est plus celle de la dernière lecture envoyée est ignorée par le client (`ui/calculDesTokens.ts`).
 */
type IdentiteDeCalcul = { demande: number; generation: number };

export type RequeteDeTokens =
  /** La lecture des variables (l'instantané sérialisé), le dépôt lu, le dernier envoi et les contrats : le Worker garde cette seule lecture, celle de `generation`. */
  | ({ type: 'lecture'; instantane: LecturePourTransfert; depot: DepotDuCalcul; envoi: EnvoiRange | null; contrats?: ContratsCitantLesTokens; choix?: SelectionDeTokens | null } & IdentiteDeCalcul)
  /** La fin de la recherche des contrats : les changements du dernier contenu se redessinent sans le reconstruire. */
  | ({ type: 'contrats'; contrats?: ContratsCitantLesTokens } & IdentiteDeCalcul)
  /** Le dépôt lu après les variables : la lecture gardée le reçoit et rapproche le choix résolu, sans relever de nouveau les collections. */
  | ({ type: 'depot'; depot: DepotDuCalcul; envoi: EnvoiRange | null; choix: SelectionDeTokens | null } & IdentiteDeCalcul)
  | ({ type: 'vue'; choix: EtatDuChoix } & IdentiteDeCalcul)
  | ({ type: 'contenu'; choix: EtatDuChoix } & IdentiteDeCalcul)
  /** Le verdict de Publier sur la lecture gardée, avec l'empreinte que le pied affichait. */
  | ({ type: 'verifier'; choix: EtatDuChoix; empreinte: string | null } & IdentiteDeCalcul);

/** Ce que le Worker calcule pour une requête, sans son identité ni ses heures. `perimee` : la génération de la requête n'est pas celle de la lecture gardée. */
export type ResultatDeCalculDeTokens =
  | { type: 'lue'; releve: ReleveDesCollections; etat: EtatDuChoix }
  | { type: 'vue'; vue: VueDuChoix }
  /** Le contenu construit, les changements contre sa base (`null` sans contenu) et le format que le fichier annonce (`null` sans contenu ou sans format courant). */
  | { type: 'contenu'; construit: ContenuConstruit; changements: ChangementsDuContenu | null; annonce: string | null }
  | { type: 'changements'; changements: ChangementsDuContenu | null }
  | { type: 'verifie'; verdict: ExportVerifie }
  | { type: 'perimee' }
  | { type: 'echec' };

export type PhaseDeLecture = 'variables' | 'libraries' | 'collections';

export type LectureDuModeTokens = Omit<Extract<RequeteDeTokens, { type: 'lecture' }>, 'type' | 'demande' | 'choix'> & {
  choix: SelectionDeTokens | null;
  source: SourceDuChoix;
  nonLu: boolean;
  publication: SelectionDeTokens | null;
  /** Vrai quand le dépôt se lit encore : les collections s'affichent, cases et Publier grisés, jusqu'à `depot-des-tokens`. */
  provisoire?: true;
};

/** Le sandbox possède déjà la copie de cette génération ; le repli ne la retransmet pas. */
export type CalculDeTokensEnRepli = Exclude<RequeteDeTokens, { type: 'lecture' | 'depot' }> | ({ type: 'lecture' } & IdentiteDeCalcul);
export type ReponseDuCalculDeTokens = ResultatDeCalculDeTokens & IdentiteDeCalcul;

/** Les heures du Worker, en millisecondes d'horloge : réception de la requête, début et fin du calcul. */
type HorlogeDuTravailleur = { recuA: number; calculDebutA: number; calculFinA: number };

export type ReponseDuTravailleurDeTokens =
  | { type: 'demarre' }
  | (ResultatDeCalculDeTokens & IdentiteDeCalcul & HorlogeDuTravailleur);

/** Les heures d'un calcul distant vues de l'écran : `recuA` est celle de l'écran, `demarrage` dit que cette requête a payé l'attente du Worker. */
export interface MesureDuCalculDeTokens {
  recuA: number;
  demarrage: boolean;
  travailleurRecuA: number;
  calculDebutA: number;
  calculFinA: number;
}

/**
 * Ce que l'écran rend à son appelant : la réponse du Worker avec sa mesure, ou `non-calcule` quand le Worker ne servira pas la requête
 * (`cause`, du client du socle). Une requête remplacée ne reçoit aucune réponse.
 */
export type ReponseDeTokens =
  | (Exclude<ResultatDeCalculDeTokens, { type: 'perimee' | 'echec' }> & IdentiteDeCalcul & { mesure: MesureDuCalculDeTokens })
  | ({ type: 'non-calcule'; requete: RequeteDeTokens['type']; cause: CauseDeRepli } & IdentiteDeCalcul);
