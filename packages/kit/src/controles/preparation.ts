/**
 * Préparation des tokens d'un composant : les variables de `components` à créer, ce qu'elles visent dans `theme` et `layout`,
 * et les questions que le relevé ne tranche pas. Fonction pure ; l'identifiant, le stockage et la création sont ceux d'Architect.
 */
import { hexaDeFigma } from '../emplois/couleur.js';
import { cranDeLaVariable, DOSSIERS, ETAT_DU_FOND, ETATS, VARIABLES_DU_THEME, type VariableDuTheme } from '../emplois/dossiers.js';
import { REGISTRE_PALETTES_COMPOSANT, type Collection } from '../referentiel/architecture.js';
import { PREFIXES_DE_PIECE_INTERNE } from '../referentiel/composition.js';
import { citeParUneRegleDIcone, estUnAnneau, nomParDefautDeFigma, type NomsDesIcones } from '../referentiel/layers.js';
import { formeDuChemin, formeReconnue, termeReconnu } from '../referentiel/reconnaissance.js';
import { MODES, PROFILS, REGISTRE_ETATS, REGISTRE_ROLES, REGISTRE_STATUTS, REGISTRE_TAILLES } from '../referentiel/vocabulaire.js';
import { cheminComplet, cheminDansLaCollection, collectionParCle, variableDuCatalogue, variableRetireeDeLibrary, variablesParCheminComplet, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import { candidatDeLongueur, classerLesCandidats, EGALITE_EN_PIXELS, indexDeLongueurs } from './candidatsDeLongueur.js';
import { controlerLesLibrariesAnciennes, longueurDuLayer } from './ancienneLibrary.js';
import { liaisonHorsDuComposant } from './couche.js';
import { proposerLesCorrections, proprietesDeComposantDuChamp } from './corrections.js';
import type { Correction, Question } from './constat.js';
import { emplacementDUneIcone } from './couleursDansLesInstances.js';
import { DOSSIER_DES_COMPOSANTS_UCM } from './couleursDesPieces.js';
import { FORMES_SIMPLES } from './mapping.js';
import { axesDuReleve, estUnePieceInterne, estUnTokenDuComposantHote, rolesDesProprietes, type AxeDuComposant, type ProprieteDAxe } from './nommage.js';
import { validerUnNomDeCalque, type RefusDeNom } from './nommageDesCalques.js';
import { couvertureDesEmplacements, emplacementsDuReleve, lectureComplete, liaisonsPropres, variantsDuReleve, type CouvertureDesEmplacements, type EmplacementDuReleve, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant, type VariantLu } from './releve.js';

/** Les réponses du designer, par identifiant de question : le nom d'un candidat, ou un texte libre pour un nom de layer ou de palette. */
export type ReponsesDePreparation = Readonly<Record<string, string>>;

export interface ViseDePreparation {
  /** Le chemin complet de la variable visée, sa collection en tête (`theme/primary/solid`) : Figma ne l'écrit pas dans le nom. */
  nom: string;
  /** Une couleur du thème : sa variable de dossier, d'où viennent les crans. */
  crans?: Record<(typeof MODES)[number], number | 'texteDesBoutons' | undefined>;
  /** Une taille de `layout` : sa valeur en pixels. */
  valeur?: number;
}

export interface LieuDePreparation {
  variant: string; layer: string; champ: string; indice?: number;
  /**
   * Un emplacement d'instance (P31, 3.21) : l'identifiant du layer d'instance de l'hôte qui pose la pièce. `layer` est alors le calque peint sous cette
   * instance. Absent pour un layer de l'hôte.
   */
  instance?: string;
  /** La plage de texte que le lieu vise, pour un texte à plusieurs peintures. */
  plage?: { debut: number; fin: number };
  /** Le designer a déclaré la pièce neutre en répondant à `piece:…` : la reconnaissance ne l'établissait pas. */
  declaree?: true;
  /**
   * Un emplacement du maître local d'un wrapper que le designer a déclaré propre à l'hôte (P31, 3.22) : la clé du wrapper (`cleDuMaitre`). `variant` est alors un variant
   * du wrapper, `instance` l'instance qu'il pose, `layer` le calque peint. Absent : le lieu est dans l'hôte.
   */
  maitre?: string;
  /** La clé de la variable que le layer lie déjà (C80, C86) : la liaison au nouveau token la remplace. Absente pour une valeur en dur. */
  liee?: string;
}

export interface VariableAPreparer {
  /** Le chemin complet, `components/composant/famille/…` : Figma écrit la variable sans `components/`. Provisoire tant que `attend` cite une question de nom. */
  nom: string;
  type: 'COLOR' | 'FLOAT';
  /** Absent tant qu'une question reste ouverte. Le même alias vaut pour tous les modes de `components`. */
  vise: ViseDePreparation | null;
  /** `existe` : la variable existante vise déjà ce choix ; `a-remplacer` : elle diverge et le designer a répondu « remplacer ». */
  statut: 'a-creer' | 'existe' | 'a-remplacer';
  /** Les identifiants des questions ouvertes qui retiennent cette variable. */
  attend: string[];
  concerne: LieuDePreparation[];
}

/** Une taille qu’aucun token de `layout` ne vaut : elle ne devient ni variable ni question et reste en dur. */
export interface TailleSansCible {
  /** Le nom que la variable aurait porté. */
  nom: string;
  /** Le champ Figma du lieu (`width` pour la taille d'une icône). */
  champ: string;
  /** La famille de `layout` où aucun token ne vaut la valeur. */
  famille: 'sizing' | 'radius' | 'stroke' | 'icon';
  valeur: number;
  lieu: LieuDePreparation;
}

/** Une couleur qu'aucun token du thème ne vise : elle ne devient ni variable ni question et reste en dur. */
export interface CouleurSansCible {
  /** Le nom que la variable aurait porté. */
  nom: string;
  /** Le champ Figma du lieu (`fills` ou `strokes`). */
  champ: string;
  /** L'hexadécimal de la peinture, en majuscules. */
  hexa: string;
  lieu: LieuDePreparation;
  /** `absente-du-theme` : la règle vise une variable du thème que le fichier n'a pas ; `sans-regle` : aucune règle ne vise de variable. */
  raison: 'sans-regle' | 'absente-du-theme';
  /** Pour `absente-du-theme` : le nom de la variable visée. */
  cible?: string;
}

/**
 * Un catalogue qui a deux collections reconnues pour un même rôle (`theme`, `layout`, et `components` pour une library lue) : la préparation lit les deux,
 * garde toutes les clés candidates, et ne range ni ne crée tant que la double existe (X4). Pour un fichier sans library, deux `components` restent un choix de destination.
 */
export interface CollectionEnDouble {
  role: Collection;
  /** Le nom de la première collection de ce rôle, dans l'ordre du catalogue. */
  retenue: string;
  /** Le nom d'une autre collection du même rôle. */
  ignoree: string;
}

/** La sorte de pièce (règle Q-M) : une pièce neutre reçoit sa couleur en surcharge, une pièce à couleur propre garde ses tokens dans son maître, le reste est une question. */
export type SorteDePiece = 'neutre' | 'propre' | 'indeterminee';

/**
 * Ce que la Préparation fait d'un emplacement d'instance. `a-lier` : il entre dans une variable. `traite-avec-le-layer` : c'est la peinture du layer d'instance lui-même.
 * `sans-cible` : aucun token du thème ne le vise. `question` : une réponse manque (sorte, axes). `illisible` : sa liaison ne se lit pas. `dans-le-maitre` : le wrapper que l'hôte pose
 * est déclaré propre à l'hôte et son maître porte le même calque : la liaison s'écrit dans le maître, non dans l'instance de l'hôte.
 */
export type VerdictDEmplacement = 'dans-le-maitre' | 'a-lier' | 'sans-cible' | 'deja-lie' | 'liee-ailleurs' | 'garde-dans-le-maitre' | 'question' | 'illisible' | 'traite-avec-le-layer';

/** Une ligne de l'inventaire de Préparation : chaque emplacement de l'index, changé ou non, avec la décision prise. */
export interface EmplacementPrepare {
  variant: string;
  occurrence: string;
  calque: string;
  champ: 'fills' | 'strokes';
  indice: number;
  plage?: { debut: number; fin: number };
  /** Le nom du composant de la pièce que l'occurrence pose. */
  piece: string;
  /** L'état de la peinture au maître de la pièce : changée par l'hôte, inchangée, ou inconnue. Il ne classe pas la pièce. */
  etat: EmplacementDuReleve['etat'];
  sorte: SorteDePiece;
  verdict: VerdictDEmplacement;
  /** La clé du wrapper dont le maître porte l'emplacement (P31, 3.22). Absente pour un emplacement de l'hôte. */
  maitre?: string;
}

/**
 * Ce que la Préparation décide d'un wrapper que l'hôte pose (P31, 3.22). `question` : le designer n'a pas dit si le wrapper appartient seulement à l'hôte, et rien ne s'écrit
 * dans son maître. `propre` : il l'a déclaré. `partage` : il a répondu que d'autres composants le posent. `distant` : le maître vient d'une library, ou la lecture ne dit pas
 * qu'il est local : il ne change jamais, aucune question n'y change rien.
 */
export type VerdictDeMaitre = 'question' | 'propre' | 'partage' | 'distant';

export interface MaitrePrepare {
  /** `cleDuMaitre` du wrapper. */
  cle: string;
  nom: string;
  verdict: VerdictDeMaitre;
}

export interface PreparationDesTokens {
  /** Les couleurs d'abord, puis les tailles. */
  variables: VariableAPreparer[];
  questions: Question[];
  /** Les tailles sans token exact, laissées en dur : Architect ne crée aucun token dans `layout`. Toujours rendu par `preparerLesTokens` ; absent d'un plan fabriqué à la main. */
  sansCible?: TailleSansCible[];
  /** Les couleurs sans token du thème pour cible, laissées en dur pour la même raison. Toujours rendu par `preparerLesTokens`. */
  couleursSansCible?: CouleurSansCible[];
  /** Une entrée par collection en trop d'un même rôle ; non vide, la préparation est bloquée (`preparationDuPlan` rend `null`). Toujours rendu par `preparerLesTokens`. */
  collectionsEnDouble?: CollectionEnDouble[];
  /**
   * Un renommage de calque (`nom-de-calque`) par question `nom:` répondue : le calque porte alors le nom choisi, que lit le segment d'élément du
   * token (`tokenVautPourLeLayer`). `cible.layers` liste tous les calques que la question couvre, un par variant. Toujours rendu par `preparerLesTokens`.
   */
  renommages?: Correction[];
  /** Les réponses `nom:` que `validerUnNomDeCalque` refuse, ou qu'un frère du même parent porte déjà : la question reste ouverte. Toujours rendu par `preparerLesTokens`. */
  nomsRefuses?: NomRefuse[];
  /** Une ligne par emplacement d'instance de l'hôte, y compris ceux que la Préparation ne lie pas. Toujours rendu par `preparerLesTokens`. */
  emplacements?: EmplacementPrepare[];
  /** Un wrapper par maître dont un emplacement peut s'écrire, avec la décision prise. Toujours rendu par `preparerLesTokens`. */
  maitres?: MaitrePrepare[];
  /**
   * Ce que la lecture a couvert des emplacements sous les instances (P31, 3.24) : les instances non lues et leur cause, ou `inconnue` quand le relevé ne porte pas la preuve de
   * lecture. Une préparation `partielle` lie les lignes lues et ne se dit jamais complète. Toujours rendu par `preparerLesTokens`.
   */
  couverture?: CouvertureDesEmplacements;
}

export interface NomRefuse {
  /** L'identifiant de la question `nom:…`. */
  question: string;
  /**
   * `frere` : un autre calque du même parent, dans un variant que la question couvre, porte déjà ce nom ou le reçoit d'une autre question.
   * `regle-icone` : une règle `@icons` cite un calque que la réponse renommerait. `regles-inconnues` : les règles ne sont pas lues, le calque pourrait être cité.
   * `lecture-incomplete` : le relevé n'a pas lu tous les variants (`lectureComplete`), le renommage ne couvrirait qu'une partie des homologues du calque.
   */
  raison: RefusDeNom | 'frere' | 'regle-icone' | 'regles-inconnues' | 'lecture-incomplete';
}

export interface OptionsDeLaPreparation {
  /** Les noms de calque que les règles `@icons` du composant citent, ou `'inconnus'` (`citeParUneRegleDIcone`). Absent : aucune règle. */
  readonly nomsDesIcones?: NomsDesIcones;
}

const TYPES_VECTORIELS = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON', 'LINE']);
const FAMILLES_DE_TAILLE = { sizing: 'sizing', radius: 'radius', stroke: 'stroke', icon: 'icon' } as const;

type Role = 'background' | 'foreground' | 'border' | 'icon';
type Famille = keyof typeof FAMILLES_DE_TAILLE;

/**
 * `nom` : le chemin réel de la variable du catalogue, tel que le fichier l'écrit (casse comprise) ; `cle` : la variable que ce choix désigne ;
 * `collection` : le nom de sa collection. Deux choix de même forme de chemin et de clés différentes sont deux candidats.
 */
interface Choix { nom: string; cle?: string; collection?: string; vise: ViseDePreparation }
/** Ce qu'une entrée a trouvé comme cible : un seul choix exact, plusieurs, ou aucun. */
interface Brouillon {
  nom: string; type: 'COLOR' | 'FLOAT'; choix: Choix[]; attend: string[]; concerne: LieuDePreparation;
  ordre: 'couleur' | 'taille';
  /** Pour une taille : sa mesure, d'où vient le choix. */
  taille?: Omit<TailleSansCible, 'lieu' | 'nom'>;
  /** Pour une couleur : l'hexadécimal de la peinture. */
  hexa?: string;
  /** Pour une couleur : la variable du thème prévue, quand le fichier ne l'a pas. */
  absente?: string;
}

function hexaDe(couleur: PeintureLue['couleur']): string {
  if (!couleur) return '';
  return hexaDeFigma(couleur);
}

function ajouterQuestion(questions: Map<string, Question>, question: Question): void {
  if (!questions.has(question.id)) questions.set(question.id, question);
}

const segmentDe = (texte: string): string => formeReconnue(texte);

function valeurDeVariant(variant: VariantLu, propriete: ProprieteDAxe | undefined): string | undefined {
  return propriete ? variant.valeurs[propriete.nom] : undefined;
}

/** Le chemin d'une variable liée, sa collection en tête, écrit avec `/` : `estUnTokenDuComposantHote` compare ses segments par forme reconnue, sans la casse perdue d'un chemin publié. */
const cheminDeLaLiaison = ({ variable }: LiaisonLue): string => `${variable.collection}/${variable.nom}`;

/** Le nom d'une pièce sans le préfixe qui la déclare interne (`.Label`) : ses tokens s'écrivent sans lui. */
const nomDesTokensDeLaPiece = (nom: string): string => (PREFIXES_DE_PIECE_INTERNE.some((prefixe) => nom.startsWith(prefixe)) ? nom.slice(1) : nom);

/**
 * La sorte de la pièce d'un emplacement, d'après la règle Q-M (P22, 0.15). Neutre : une icône certaine (`estUneIconeCertaine`, P38) ou le tracé
 * d'une icône posée dans une pièce. Propre : la peinture est liée à un token du composant de la pièce. Indéterminée : tout autre cas, que
 * la présence d'un dessin ou l'égalité de deux couleurs ne tranche pas.
 */
export function sorteDeLEmplacement({ occurrence, emplacement }: Pick<EmplacementDuReleve, 'occurrence' | 'emplacement'>): SorteDePiece {
  if (emplacementDUneIcone(occurrence, emplacement)) return 'neutre';
  const { liaison } = emplacement.posee;
  const piece = occurrence.instanceDe;
  if (liaison && !liaison.illisible && piece && estUnTokenDuComposantHote(cheminDeLaLiaison(liaison), nomDesTokensDeLaPiece(piece.nom), DOSSIER_DES_COMPOSANTS_UCM)) return 'propre';
  return 'indeterminee';
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function moinsLeSuffixe(nom: string): string {
  return nom.split('#')[0];
}

function roleDeTheme(role: Role): 'background' | 'foreground' | 'border' {
  return role === 'icon' ? 'foreground' : role;
}

export function preparerLesTokens(
  releve: ReleveDeComposant, catalogue: CatalogueDeReference, reponses: ReponsesDePreparation = {}, options: OptionsDeLaPreparation = {},
): PreparationDesTokens {
  const questions = new Map<string, Question>();
  const brouillons: Brouillon[] = [];
  const sansCible: TailleSansCible[] = [];
  const couleursSansCible: CouleurSansCible[] = [];
  const composant = segmentDe(releve.jeu.nom);
  const collectionsDe = (role: Collection) => catalogue.collections.filter((collection) => collection.role === role);
  const collectionDe = (role: Collection) => collectionsDe(role)[0];
  const layout = collectionDe('layout');
  // Toutes les collections d'un rôle se lisent : une variable ne se choisit jamais par le rang de sa collection.
  const clesDe = (role: Collection): ReadonlySet<string> => new Set(collectionsDe(role).map((collection) => collection.cle));
  const clesDuTheme = clesDe('theme');
  const clesDuLayout = clesDe('layout');
  const clesDesComposants = clesDe('components');
  const enDouble = (role: Collection): CollectionEnDouble[] => {
    const [retenue, ...autres] = collectionsDe(role);
    return autres.map((ignoree) => ({ role, retenue: retenue.nom, ignoree: ignoree.nom }));
  };
  const collectionsEnDouble = [...enDouble('theme'), ...enDouble('layout'), ...(catalogue.library === null ? [] : enDouble('components'))];
  let cheminsLus: string[][] | undefined;
  const cheminsDuTheme = (): string[][] => (cheminsLus ??= catalogue.variables
    .filter((variable) => clesDuTheme.has(variable.collection))
    .map((variable) => cheminDansLaCollection(variable, catalogue)));

  // Axes : ceux que le nommage reconnaît, plus un axe inconnu que le designer a dit vouloir en style.
  const axes: Partial<Record<AxeDuComposant, ProprieteDAxe>> = { ...axesDuReleve(releve, catalogue) };
  const roles = rolesDesProprietes(releve, catalogue);
  for (const propriete of releve.proprietes) {
    if (propriete.type !== 'VARIANT' || roles.get(propriete)) continue;
    const id = `axe:${propriete.nom}`;
    const reponse = reponses[id];
    if (reponse === 'oui' && !axes.style) { axes.style = propriete; continue; }
    if (reponse === 'non') continue;
    ajouterQuestion(questions, {
      id, candidats: [{ nom: 'oui' }, { nom: 'non' }],
      indice: reponse === 'oui' ? `${propriete.nom} : le composant a déjà un axe de style` : `${propriete.nom} : un token par valeur ?`,
    });
  }

  // Palettes : reconnues par le registre, ou nommées par le designer.
  const palettesDuTheme = (): { nom: string }[] => [...new Set(cheminsDuTheme().filter((chemin) => chemin.length > 1).map((chemin) => chemin[0]))].map((nom) => ({ nom }));
  // La palette et l'intensité se lisent sans casse, comme le chemin de la variable que `themesAvec` cherche ensuite (P31, 3.32).
  const intensitesDe = (palette: string): string[] => PROFILS.filter((intensite) =>
    cheminsDuTheme().some((chemin) => chemin.length > 2 && formeReconnue(chemin[0]) === formeReconnue(palette) && formeReconnue(chemin[1]) === formeReconnue(intensite)));

  function paletteDe(valeur: string | undefined): { segment?: string; theme?: string; attend?: string } {
    if (valeur === undefined && !axes.palette) {
      const reponse = reponses['palette:-'];
      if (reponse) return { theme: reponse };
      ajouterQuestion(questions, { id: 'palette:-', candidats: palettesDuTheme(), indice: 'Le composant n’a pas d’axe de palette' });
      return { attend: 'palette:-' };
    }
    const terme = termeReconnu(REGISTRE_PALETTES_COMPOSANT, valeur ?? '');
    if (terme) return { segment: terme.id, theme: terme.id };
    const id = `palette:${valeur}`;
    const segment = segmentDe(valeur ?? '');
    if (reponses[id]) return { segment, theme: reponses[id] };
    ajouterQuestion(questions, { id, candidats: palettesDuTheme(), indice: `${axes.palette?.nom}=${valeur}` });
    return { segment, attend: id };
  }

  // Une intensité exacte par palette si le thème n'en porte qu'une ; sinon une question pour tous les statuts.
  function intensiteDe(palette: string): { intensite?: string; attend?: string } {
    if (!termeReconnu(REGISTRE_STATUTS, palette)) return {};
    const presentes = intensitesDe(palette);
    if (presentes.length === 1) return { intensite: presentes[0] };
    if ((PROFILS as readonly string[]).includes(reponses.intensite)) return { intensite: reponses.intensite };
    ajouterQuestion(questions, { id: 'intensite', candidats: PROFILS.map((nom) => ({ nom })), indice: 'Les statuts : soft ou vivid ?' });
    return { attend: 'intensite' };
  }

  // Relevé des couleurs en dur, par layer.
  interface Trouvaille {
    variant: VariantLu; layer: LayerLu; peinture: PeintureLue; role: Role; unite: string; attend: string[];
    /** La plage du texte qui porte la peinture, quand le calque en a plusieurs. */
    plage?: { debut: number; fin: number };
    /** Un emplacement d'instance : `layer` est son occurrence, `valeurs` les axes de la cible, `liee` la clé de la variable que le calque lie déjà. */
    emplacement?: { source: EmplacementDuReleve; valeurs: Record<string, string>; declaree: boolean; liee?: string };
  }
  const trouvailles: Trouvaille[] = [];
  /** `cible` : la variable que le token de `components` aliase quand le layer lie déjà une variable hors du composant ; `liee` : la clé de cette liaison. */
  const tailles: { variant: VariantLu; layer: LayerLu; champ: string; valeur: number; attend: string[]; cible?: VariableDuCatalogue; liee?: string }[] = [];
  const CHAMPS_DE_TAILLE = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];
  const pieceSeule = estUnePieceInterne(releve);
  // C86 dont le remplaçant de même nom est hors de `components` : le token du composant aliase ce remplaçant, et remplace la variable de l'ancienne library.
  const remplacants = new Map<string, string>();
  const anciennes = pieceSeule ? [] : controlerLesLibrariesAnciennes(releve, catalogue);
  for (const constat of anciennes) {
    if (typeof constat.faits.cleCible === 'string' && typeof constat.faits.cleVariable === 'string') remplacants.set(`${constat.variants[0]}\u0000${constat.layers[0]}\u0000${constat.faits.champ}\u0000${constat.faits.cleVariable}`, constat.faits.cleCible);
  }

  for (const variant of releve.variants) {
    const parId = new Map(variant.layers.map((layer) => [layer.id, layer]));
    const instanceAncetre = (layer: LayerLu): LayerLu | undefined => {
      for (let parent = layer.parent ? parId.get(layer.parent) : undefined; parent; parent = parent.parent ? parId.get(parent.parent) : undefined) {
        if (parent.instanceDe) return parent;
      }
      return undefined;
    };
    for (const layer of variant.layers) {
      const liees = liaisonsPropres(layer).filter((liaison) => !liaison.plage);
      const peinturesNonLiees = layer.peintures.filter((peinture) => !liees.some((liaison) => liaison.champ === peinture.champ && (liaison.indice ?? 0) === peinture.indice)).map((peinture) => ({ peinture, plage: undefined }));
      // Les remplissages d'un texte se lisent par plage ; son contour vaut pour le layer entier.
      const nonLiees = layer.type === 'TEXT'
        ? [...(layer.texte?.plages ?? []).flatMap((plage, _, plages) => plage.peintures
          .filter((peinture) => !plage.liaisons.some((liaison) => liaison.champ === 'fills' && (liaison.indice ?? 0) === peinture.indice))
          .map((peinture) => ({ peinture, plage: plages.length > 1 ? { debut: plage.debut, fin: plage.fin } : undefined }))), ...peinturesNonLiees.filter(({ peinture }) => peinture.champ === 'strokes')]
        : peinturesNonLiees;
      for (const { peinture, plage } of nonLiees) {
        if (!peinture.visible || peinture.type !== 'SOLID') continue;
        let role: Role;
        let unite = layer.id;
        const attend: string[] = [];
        if (peinture.champ === 'strokes') role = 'border';
        else if (layer.type === 'TEXT') role = 'foreground';
        else if (TYPES_VECTORIELS.has(layer.type) && (instanceAncetre(layer) || !FORMES_SIMPLES.has(layer.type))) {
          // Hors d'une instance, une étoile, un polygone ou une ligne est un aplat, comme un rectangle : `rolesAdmisDuLayer` leur refuse « icon ».
          const instance = instanceAncetre(layer);
          if (instance) { role = 'icon'; unite = instance.id; }
          else {
            const id = `icone:${layer.nom}`;
            const reponse = termeReconnu(REGISTRE_ROLES, reponses[id] ?? '')?.id;
            if (reponse === 'icon' || reponse === 'foreground') role = reponse;
            else {
              role = 'foreground';
              attend.push(id);
              ajouterQuestion(questions, { id, candidats: [{ nom: 'icon' }, { nom: 'foreground' }], indice: `Le layer ${layer.nom} : une icône ?` });
            }
          }
        } else role = 'background';
        trouvailles.push({ variant, layer, peinture, plage, role, unite, attend });
      }
      for (const { champ, valeur } of layer.valeursEnDur) {
        if (valeur !== 0 && CHAMPS_DE_TAILLE.includes(champ)) {
          tailles.push({ variant, layer, champ, valeur, attend: [] });
        }
      }
      // Une taille liée hors de `components` (C80) ou à un ancien remplaçant qui en sort (C86) : un token du composant aliase la variable de `layout`.
      for (const liaison of pieceSeule ? [] : layer.liaisons) {
        if (!CHAMPS_DE_TAILLE.includes(liaison.champ) || liaison.plage) continue;
        const hors = liaisonHorsDuComposant(releve, catalogue, layer, liaison);
        const remplacant = remplacants.get(`${variant.id}\u0000${layer.id}\u0000${liaison.champ}\u0000${liaison.variable.cle}`);
        const cible = hors ? (hors.sansEffet || hors.nature !== 'dimension' || hors.variable.type !== 'FLOAT' ? undefined : hors.variable)
          : remplacant === undefined ? undefined : variableDuCatalogue(catalogue, remplacant);
        if (!cible || cible === 'absente' || cible.type !== 'FLOAT') continue;
        const exacte = candidatDeLongueur(catalogue, cible).exacte;
        const rendue = hors ? exacte : longueurDuLayer(layer, liaison);
        // Un remplaçant qui ne vaut pas ce que le layer rend changerait le rendu : aucun token n'est préparé.
        if (exacte === undefined || rendue === undefined || rendue === 0 || Math.abs(exacte - rendue) > EGALITE_EN_PIXELS) continue;
        tailles.push({ variant, layer, champ: liaison.champ, valeur: exacte, attend: [], cible, liee: liaison.variable.cle });
      }
      // Icône : l'instance pilotée par une propriété INSTANCE_SWAP, sinon une question.
      if (layer.instanceDe && layer.valeursEnDur.some(({ champ }) => champ === 'width') && !liaisonsPropres(layer).some(({ champ }) => champ === 'width')) {
        const pilotee = layer.instanceDe.pilotee;
        const parSwap = !!pilotee && releve.proprietes.some((propriete) => propriete.type === 'INSTANCE_SWAP' && moinsLeSuffixe(propriete.nom) === moinsLeSuffixe(pilotee));
        const aDesVecteurs = variant.layers.some((enfant) => TYPES_VECTORIELS.has(enfant.type) && instanceAncetre(enfant)?.id === layer.id);
        const largeur = layer.valeursEnDur.find(({ champ }) => champ === 'width')!.valeur;
        if (parSwap) tailles.push({ variant, layer, champ: 'icon-width', valeur: largeur, attend: [] });
        else if (aDesVecteurs) {
          const id = `icone:${layer.nom}`;
          if (termeReconnu(REGISTRE_ROLES, reponses[id] ?? '')?.id === 'icon') tailles.push({ variant, layer, champ: 'icon-width', valeur: largeur, attend: [] });
          else ajouterQuestion(questions, { id, candidats: [{ nom: 'icon' }, { nom: 'foreground' }], indice: `Le layer ${layer.nom} : une icône ?` });
        }
      }
    }
  }

  const retirees = anciennes.filter((constat) => constat.faits.motif === 'retiree');
  if (retirees.length > 0) {
    const variants = new Map(variantsDuReleve(releve).map((variant) => [variant.id, variant]));
    for (const constat of proposerLesCorrections(releve, catalogue, retirees)) {
      if (constat.code !== 'C86' || constat.correction || constat.question) continue;
      const variant = variants.get(constat.variants[0]);
      const layer = variant?.layers.find((layer) => layer.id === constat.layers[0]);
      const liaison = layer?.liaisons.find((liaison) => liaison.champ === constat.faits.champ && liaison.variable.cle === constat.faits.cleVariable);
      if (!variant || !layer || !liaison || proprietesDeComposantDuChamp(liaison.champ).length === 0) continue;
      const valeur = longueurDuLayer(layer, liaison);
      if (valeur === undefined || valeur === 0) continue;
      tailles.push({ variant, layer, champ: liaison.champ, valeur, attend: [], liee: liaison.variable.cle });
    }
  }

  // Les emplacements d'instance (P31, 3.21). Une couleur ne se prépare que sur un emplacement dont la sorte est établie (Q-M) et dont les axes se lisent.
  const emplacementsDuPlan: EmplacementPrepare[] = [];
  const proprietesDAxe = new Map(Object.values(axes).map((propriete) => [propriete.nom, propriete]));
  // Les wrappers que l'hôte pose (P31, 3.22). Un wrapper se demande seulement si l'un de ses emplacements peut s'écrire ; sans réponse « oui », rien ne s'écrit dans son maître.
  const maitresDuPlan: MaitrePrepare[] = [];
  const maitresPropres = new Set<string>();
  const ecritureEnvisageable = (source: EmplacementDuReleve): boolean => source.calque.id !== source.occurrence.id && source.etat !== 'inconnue' && sorteDeLEmplacement(source) !== 'propre';
  const aDemander = new Map<string, NonNullable<EmplacementDuReleve['maitre']>>();
  for (const source of pieceSeule ? [] : emplacementsDuReleve(releve, 'tous')) {
    if (source.maitre && ecritureEnvisageable(source)) aDemander.set(source.maitre.cle, source.maitre);
  }
  for (const maitre of aDemander.values()) {
    const ajouter = (verdict: VerdictDeMaitre): void => { maitresDuPlan.push({ cle: maitre.cle, nom: maitre.nom, verdict }); };
    if (maitre.distante !== false) { ajouter('distant'); continue; }
    const reponse = reponses[`maitre:${maitre.cle}`];
    if (reponse === 'oui') { maitresPropres.add(maitre.cle); ajouter('propre'); continue; }
    if (reponse === 'non') { ajouter('partage'); continue; }
    ajouterQuestion(questions, { id: `maitre:${maitre.cle}`, candidats: [{ nom: 'oui' }, { nom: 'non' }], indice: maitre.nom });
    ajouter('question');
  }
  const indexDesEmplacements = pieceSeule ? [] : emplacementsDuReleve(releve, maitresPropres);
  // Le calque d'un maître déclaré propre, vu sous l'instance que l'hôte en pose : `I<instance>;<id du calque du maître sans son I>`. Il s'écrit dans le maître.
  const cleDeContrepartie = (maitre: string, champ: string, indice: number, plage: EmplacementDuReleve['plage'], calque: string): string =>
    JSON.stringify([maitre, champ, indice, plage?.debut ?? null, plage?.fin ?? null, calque]);
  const contreparties = new Set(indexDesEmplacements.flatMap((source) => (source.maitre
    ? [cleDeContrepartie(source.maitre.cle, source.champ, source.indice, source.plage, source.calque.id.replace(/^I/, ''))] : [])));
  const estDansLeMaitre = (source: EmplacementDuReleve): boolean => {
    const maitre = source.occurrence.instanceDe?.cle;
    const prefixe = `I${source.occurrence.id};`;
    return source.maitre === undefined && maitre !== undefined && maitresPropres.has(maitre) && source.calque.id.startsWith(prefixe)
      && contreparties.has(cleDeContrepartie(maitre, source.champ, source.indice, source.plage, source.calque.id.slice(prefixe.length)));
  };
  for (const source of indexDesEmplacements) {
    const piece = source.occurrence.instanceDe;
    const ligne = (sorte: SorteDePiece, verdict: VerdictDEmplacement): void => {
      emplacementsDuPlan.push({
        variant: source.variant.id, occurrence: source.occurrence.id, calque: source.calque.id, champ: source.champ, indice: source.indice,
        ...(source.plage ? { plage: source.plage } : {}), piece: piece?.nom ?? source.occurrence.nom, etat: source.etat, sorte, verdict,
        ...(source.maitre ? { maitre: source.maitre.cle } : {}),
      });
    };
    const sorteReconnue = sorteDeLEmplacement(source);
    // Le layer d'instance porte lui-même cette peinture : la lecture des layers de l'hôte la traite.
    if (source.calque.id === source.occurrence.id) { ligne(sorteReconnue, 'traite-avec-le-layer'); continue; }
    if (estDansLeMaitre(source)) { ligne(sorteReconnue, 'dans-le-maitre'); continue; }
    if (source.etat === 'inconnue') { ligne(sorteReconnue, 'illisible'); continue; }
    if (sorteReconnue === 'propre') { ligne('propre', 'garde-dans-le-maitre'); continue; }
    let declaree = false;
    if (sorteReconnue === 'indeterminee') {
      const id = `piece:${piece?.cle ?? source.occurrence.id}`;
      const reponse = reponses[id];
      if (reponse === 'propre') { ligne('indeterminee', 'garde-dans-le-maitre'); continue; }
      if (reponse !== 'neutre') {
        ajouterQuestion(questions, { id, candidats: [{ nom: 'neutre' }, { nom: 'propre' }], indice: piece?.nom ?? source.occurrence.nom });
        ligne('indeterminee', 'question');
        continue;
      }
      declaree = true;
    }
    // Les axes de la cible : une propriété que la pièce partage avec un axe de l'hôte prend la valeur de l'occurrence, si l'hôte la connaît.
    // Un variant de wrapper n'a pas la matrice de l'hôte : seules ses propres valeurs donnent les axes, et un axe de l'hôte qu'il ne porte pas n'a pas de cible.
    const valeurs: Record<string, string> = source.maitre ? {} : { ...source.variant.valeurs };
    let axesSansCible = source.axesIllisibles;
    for (const lues of source.maitre ? [source.variant.valeurs, source.valeursDeLaPiece ?? {}] : [source.valeursDeLaPiece ?? {}]) {
      for (const [nom, valeur] of Object.entries(lues)) {
        const propriete = proprietesDAxe.get(nom);
        if (!propriete) continue;
        if ((propriete.valeurs ?? []).some((connue) => formeReconnue(connue) === formeReconnue(valeur))) valeurs[nom] = valeur;
        else axesSansCible = true;
      }
    }
    const axesDuMaitreAbsents = source.maitre !== undefined && [axes.palette, axes.style, axes.etat].some((propriete) => propriete !== undefined && valeurs[propriete.nom] === undefined);
    if (axesSansCible || axesDuMaitreAbsents) {
      // Un wrapper dit son nom, pas celui de l'instance : le texte du designer n'est pas celui d'une instance de l'hôte.
      ajouterQuestion(questions, source.maitre
        ? { id: `axes-maitre:${source.variant.id}:${source.occurrence.id}`, candidats: [], indice: source.maitre.nom }
        : { id: `axes:${source.variant.id}:${source.occurrence.id}`, candidats: [], indice: source.occurrence.nom });
      ligne(sorteReconnue, 'question');
      continue;
    }
    const { liaison } = source.emplacement.posee;
    let liee: string | undefined;
    if (liaison) {
      if (liaison.illisible) { ligne(sorteReconnue, 'illisible'); continue; }
      const token = cheminDeLaLiaison(liaison);
      if (estUnTokenDuComposantHote(token, releve.jeu.nom, DOSSIER_DES_COMPOSANTS_UCM)) { ligne(sorteReconnue, 'deja-lie'); continue; }
      // Une liaison que le maître porte (inchangée), ou un token de la pièce : l'hôte la remplace par la sienne. Un autre token est le choix de l'hôte, que C88 juge.
      const duMaitre = source.etat === 'inchangee' || (piece !== undefined && estUnTokenDuComposantHote(token, nomDesTokensDeLaPiece(piece.nom), DOSSIER_DES_COMPOSANTS_UCM));
      if (!duMaitre) { ligne(sorteReconnue, 'liee-ailleurs'); continue; }
      liee = liaison.variable.cle;
    }
    const role: Role = sorteReconnue === 'neutre' ? 'icon'
      : source.champ === 'strokes' ? 'border' : source.calque.type === 'TEXT' ? 'foreground' : TYPES_VECTORIELS.has(source.calque.type) ? 'icon' : 'background';
    ligne(sorteReconnue, 'a-lier');
    trouvailles.push({
      variant: source.variant, layer: source.occurrence, peinture: source.emplacement.posee.peinture, role, unite: source.occurrence.id, attend: [],
      emplacement: { source, valeurs, declaree, ...(liee === undefined ? {} : { liee }) },
    });
  }

  // Noms d'élément : un nom par défaut de Figma, ou deux layers de même rôle dans un variant.
  const cleDeLayer = (variant: VariantLu, layer: LayerLu): string => `${variant.id}\u0000${layer.id}`;
  const aNommer = new Set<string>();
  const nomsDupliquesDansUnRole = new Set<string>();
  for (const trouvaille of trouvailles) {
    if (nomParDefautDeFigma(trouvaille.layer.nom, trouvaille.layer.type)) aNommer.add(cleDeLayer(trouvaille.variant, trouvaille.layer));
  }
  for (const variant of releve.variants) {
    const parRole = new Map<Role, Map<string, string>>();
    for (const trouvaille of trouvailles.filter((entree) => entree.variant === variant)) {
      const unites = parRole.get(trouvaille.role) ?? new Map<string, string>();
      unites.set(trouvaille.unite, trouvaille.layer.nom);
      parRole.set(trouvaille.role, unites);
    }
    for (const unites of parRole.values()) if (unites.size > 1) for (const nom of unites.values()) nomsDupliquesDansUnRole.add(nom);
  }
  for (const trouvaille of trouvailles) {
    if (nomsDupliquesDansUnRole.has(trouvaille.layer.nom)) aNommer.add(cleDeLayer(trouvaille.variant, trouvaille.layer));
  }
  const homonymes = new Map<string, Map<string, Set<string>>>();
  for (const trouvaille of trouvailles) {
    const parVariant = homonymes.get(trouvaille.layer.nom) ?? new Map<string, Set<string>>();
    const layers = parVariant.get(trouvaille.variant.id) ?? new Set<string>();
    layers.add(trouvaille.layer.id);
    parVariant.set(trouvaille.variant.id, layers);
    homonymes.set(trouvaille.layer.nom, parVariant);
  }
  const identiteAmbigue = new Set([...homonymes].flatMap(([nom, parVariant]) =>
    [...parVariant.values()].some((layers) => layers.size > 1) ? [nom] : []));
  const idDeNom = (variant: VariantLu, layer: LayerLu): string =>
    (identiteAmbigue.has(layer.nom) ? `nom:${layer.nom}:${variant.id}:${layer.id}` : `nom:${layer.nom}`);
  // Les calques que chaque question de nom couvre : un par variant quand le nom est partagé, un seul quand il est ambigu.
  const couverts = new Map<string, { variant: VariantLu; layer: LayerLu }[]>();
  const vus = new Set<string>();
  for (const { variant, layer } of trouvailles) {
    const cle = cleDeLayer(variant, layer);
    if (!aNommer.has(cle) || vus.has(cle)) continue;
    vus.add(cle);
    const id = idDeNom(variant, layer);
    couverts.set(id, [...(couverts.get(id) ?? []), { variant, layer }]);
  }
  // Une réponse se valide comme une saisie de C89, puis ne doit prendre le nom d'aucun frère : le calque est renommé avant d'être rangé.
  // Un calque ne se renomme que si le nom choisi change sa forme reconnue (`tokenVautPourLeLayer` compare par forme), et jamais s'il est cité par une règle `@icons`.
  const icones: ReadonlySet<string> | 'inconnus' = options.nomsDesIcones === 'inconnus' ? 'inconnus' : new Set(options.nomsDesIcones ?? []);
  const nomsChoisis = new Map<string, string>();
  const renommages: Correction[] = [];
  const nomsRefuses: NomRefuse[] = [];
  const memeNom = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
  const prises = new Set<string>();
  const cleDeFrere = (variant: VariantLu, layer: LayerLu, nom: string): string => `${variant.id} ${layer.parent} ${nom.trim().toLowerCase()}`;
  for (const [id, entrees] of couverts) {
    const saisie = reponses[id];
    if (!saisie) continue;
    const verdicts = entrees.map(({ layer }) => validerUnNomDeCalque(saisie, layer.type));
    const refus = verdicts.find((verdict) => !verdict.valide);
    if (refus && !refus.valide) { nomsRefuses.push({ question: id, raison: refus.raison }); continue; }
    const nom = verdicts[0].valide ? verdicts[0].nom : saisie;
    const aRenommer = entrees.filter(({ layer }) => formeReconnue(layer.nom) !== formeReconnue(nom));
    if (aRenommer.length > 0 && !lectureComplete(releve)) { nomsRefuses.push({ question: id, raison: 'lecture-incomplete' }); continue; }
    if (aRenommer.some(({ layer }) => citeParUneRegleDIcone(layer, icones))) {
      nomsRefuses.push({ question: id, raison: icones === 'inconnus' ? 'regles-inconnues' : 'regle-icone' });
      continue;
    }
    const prisParUnFrere = aRenommer.some(({ variant, layer }) => prises.has(cleDeFrere(variant, layer, nom))
      || variant.layers.some((autre) => autre.id !== layer.id && autre.parent === layer.parent && memeNom(autre.nom, nom)));
    if (prisParUnFrere) { nomsRefuses.push({ question: id, raison: 'frere' }); continue; }
    for (const { variant, layer } of aRenommer) prises.add(cleDeFrere(variant, layer, nom));
    nomsChoisis.set(id, nom);
    if (aRenommer.length === 0) continue;
    const layers = aRenommer.map(({ layer }) => layer.id);
    const avant = aRenommer[0].layer.nom;
    renommages.push({
      id: `preparation:${id}`, sorte: 'nom-de-calque', cible: { layer: layers[0], layers }, avant, apres: { nom },
      aRelire: { regle: 'Le designer a nommé ce calque en répondant à la préparation.', avant },
    });
  }
  const elementDe = (variant: VariantLu, layer: LayerLu): { element?: string; attend?: string } => {
    if (!aNommer.has(cleDeLayer(variant, layer))) return {};
    const id = idDeNom(variant, layer);
    const choisi = nomsChoisis.get(id);
    if (choisi !== undefined) return { element: segmentDe(choisi) };
    const propre = nomParDefautDeFigma(layer.nom, layer.type) ? [] : [{ nom: segmentDe(layer.nom) }];
    ajouterQuestion(questions, { id, candidats: propre, indice: `Le layer ${layer.nom} : quel nom ?` });
    return { element: segmentDe(layer.nom), attend: id };
  };

  const etatDe = (variant: VariantLu): string | undefined => {
    const valeur = valeurDeVariant(variant, axes.etat);
    return valeur === undefined ? undefined : termeReconnu(REGISTRE_ETATS, valeur)?.id ?? segmentDe(valeur);
  };

  // Les valeurs de style posent chacune une question de dossier.
  const valeursDeStyle = axes.style?.valeurs ?? [];
  if (trouvailles.length) {
    for (const valeur of valeursDeStyle.length ? valeursDeStyle : ['-']) {
      const id = `dossier:${valeur}`;
      if (!DOSSIERS.includes(reponses[id] as (typeof DOSSIERS)[number])) {
        ajouterQuestion(questions, {
          id, candidats: DOSSIERS.map((nom) => ({ nom })), indice: valeur === '-' ? 'Quel dossier ?' : `${axes.style!.nom}=${valeur} : quel dossier ?`,
        });
      }
    }
  }

  /** Les variables de couleur du thème qui portent ce chemin, sans égard à la casse : une seule clé est une cible exacte, plusieurs sont des candidates. */
  const themesAvec = (nom: string): VariableDuCatalogue[] => variablesParCheminComplet(catalogue, nom).filter((variable) => clesDuTheme.has(variable.collection) && variable.type === 'COLOR');
  /** Le nom de la collection d'une variable du catalogue, `undefined` quand le catalogue ne la porte pas. */
  const nomDeLaCollection = (variable: VariableDuCatalogue): string | undefined => collectionParCle(catalogue, variable.collection)?.nom;
  /** Le chemin réel d'une variable lue par `variablesParCheminComplet` : sa collection est connue, car l'index ne retient que celles-là. */
  const cheminReel = (variable: VariableDuCatalogue): string => cheminComplet(variable.nom, collectionParCle(catalogue, variable.collection)!);

  for (const { variant, layer, peinture, plage, role, attend, emplacement } of trouvailles) {
    // La cible d'un emplacement d'instance lit les axes de l'occurrence ; les noms d'élément et les lieux gardent le variant de l'hôte.
    const lu: VariantLu = emplacement ? { ...variant, valeurs: emplacement.valeurs } : variant;
    const etat = etatDe(lu);
    const palette = paletteDe(valeurDeVariant(lu, axes.palette));
    const styleValeur = valeurDeVariant(lu, axes.style);
    const element = elementDe(variant, layer);
    const attendus = [...attend, ...(element.attend ? [element.attend] : []), ...(palette.attend ? [palette.attend] : [])];
    const nom = [
      'components', composant, 'color', ...(element.element ? [element.element] : []),
      ...(palette.segment ? [palette.segment] : []),
      ...(styleValeur ? [segmentDe(styleValeur)] : []),
      ...(axes.etat && etat ? [etat] : []),
      role,
    ].join('/');
    // Le calque peint porte le nom : sous une instance, c'est le calque de la pièce, non l'instance.
    const anneau = peinture.champ === 'strokes' && estUnAnneau(emplacement ? emplacement.source.calque : layer);
    let cible: string | undefined;
    let variable: VariableDuTheme | undefined;
    if (etat === 'disabled') {
      variable = `disabled/${roleDeTheme(role)}` as VariableDuTheme;
      cible = `theme/${variable}`;
    } else if (palette.theme) {
      const dossier = reponses[`dossier:${styleValeur ?? '-'}`];
      const intensite = intensiteDe(palette.theme);
      if (intensite.attend) attendus.push(intensite.attend);
      if (anneau) {
        // Le contour d'un anneau vise `ring`, une variable de la palette sans dossier : il n'attend pas la réponse de dossier (P31, 3.33).
        if (!intensite.attend) {
          variable = 'ring';
          cible = `theme/${palette.theme}/${intensite.intensite ? `${intensite.intensite}/` : ''}ring`;
        }
      } else if (!DOSSIERS.includes(dossier as (typeof DOSSIERS)[number])) attendus.push(`dossier:${styleValeur ?? '-'}`);
      else if (!intensite.attend) {
        const roleTheme = roleDeTheme(role);
        // Le fond de Focus est celui de l'état par défaut (`ETAT_DU_FOND.focus`), l'anneau étant un autre emplacement.
        const etatDuFond = etat === 'focus' ? ETAT_DU_FOND.focus.etat : etat;
        const fin = roleTheme === 'background' ? ((ETATS as readonly string[]).includes(etatDuFond ?? 'default') ? (etatDuFond ?? 'default') : undefined) : roleTheme;
        if (fin) {
          variable = `${dossier}/${fin}` as VariableDuTheme;
          cible = `theme/${palette.theme}/${intensite.intensite ? `${intensite.intensite}/` : ''}${variable}`;
        }
      }
    }
    const trouvees = cible !== undefined && VARIABLES_DU_THEME.includes(variable as VariableDuTheme) ? themesAvec(cible) : [];
    const existe = trouvees.length > 0;
    const choix: Choix[] = existe && variable
      ? trouvees.map((trouvee) => {
        // Le plan garde le nom réel de la variable : l'écriture la retrouve par ce nom exact, quelle que soit la casse que les règles écrivent.
        const reel = cheminReel(trouvee);
        return { nom: reel, cle: trouvee.cle, collection: nomDeLaCollection(trouvee), vise: { nom: reel, crans: { light: cranDeLaVariable(variable, 'light', 'normal'), dark: cranDeLaVariable(variable, 'dark', 'normal') } } };
      })
      : [];
    brouillons.push({
      nom, type: 'COLOR', choix, attend: attendus,
      concerne: emplacement
        ? {
          variant: variant.id, layer: emplacement.source.calque.id, champ: emplacement.source.champ, indice: emplacement.source.indice, instance: layer.id,
          ...(emplacement.source.plage ? { plage: emplacement.source.plage } : {}), ...(emplacement.liee === undefined ? {} : { liee: emplacement.liee }),
          ...(emplacement.declaree ? { declaree: true as const } : {}),
          ...(emplacement.source.maitre ? { maitre: emplacement.source.maitre.cle } : {}),
        }
        : { variant: variant.id, layer: layer.id, champ: peinture.champ, indice: peinture.indice, ...(plage ? { plage } : {}) },
      ordre: 'couleur', hexa: hexaDe(peinture.couleur),
      absente: cible !== undefined && !existe && VARIABLES_DU_THEME.includes(variable as VariableDuTheme) ? cible : undefined,
    });
  }

  // Tailles : le champ donne la famille, la valeur donne le seul token qui la vaut.
  const COTES = { paddingLeft: ['padding', 'left', 'paddingRight', 'x'], paddingRight: ['padding', 'right', 'paddingLeft', 'x'], paddingTop: ['padding', 'top', 'paddingBottom', 'y'], paddingBottom: ['padding', 'bottom', 'paddingTop', 'y'] } as const;
  for (const { variant, layer, champ, valeur, cible, liee } of tailles) {
    let propriete: string;
    let famille: Famille;
    if (champ in COTES) {
      const [base, cote, oppose, axe] = COTES[champ as keyof typeof COTES];
      const symetrique = cible
        ? layer.liaisons.some((autre) => autre.champ === oppose && autre.variable.cle === liee)
        : layer.valeursEnDur.some((autre) => autre.champ === oppose && autre.valeur === valeur);
      propriete = symetrique ? `${base}-${axe}` : `${base}-${cote}`;
      famille = 'sizing';
    } else if (champ === 'itemSpacing') { propriete = 'gap'; famille = 'sizing'; }
    else if (proprietesDeComposantDuChamp(champ).includes('radius')) { propriete = 'radius'; famille = 'radius'; }
    else if (champ === 'strokeWeight' || /^stroke(Top|Right|Bottom|Left)Weight$/.test(champ)) { propriete = 'stroke-weight'; famille = 'stroke'; }
    else { propriete = 'icon-size'; famille = 'icon'; }
    // Une liaison à reprendre vise exactement la variable liée : l'alias n'est pas cherché par la valeur.
    const candidats = cible ? [cible] : classerLesCandidats((indexDeLongueurs(catalogue).get(FAMILLES_DE_TAILLE[famille]) ?? []).filter((candidat) => clesDuLayout.has(candidat.variable.collection)), valeur).exacts;
    // Sans token exact, le lieu ne pose aucune question de nom : il reste en dur.
    const element = candidats.length > 0 ? elementDe(variant, layer) : { element: aNommer.has(cleDeLayer(variant, layer)) ? segmentDe(layer.nom) : undefined, attend: undefined };
    const taille = valeurDeVariant(variant, axes.taille);
    const nom = [
      'components', composant, 'size', ...(element.element ? [element.element] : []),
      ...(taille ? [termeReconnu(REGISTRE_TAILLES, taille)?.id ?? segmentDe(taille)] : []), propriete,
    ].join('/');
    const champDuLieu = champ === 'icon-width' ? 'width' : champ;
    const lieu = { variant: variant.id, layer: layer.id, champ: champDuLieu, ...(liee === undefined ? {} : { liee }) };
    if (candidats.length === 0) { sansCible.push({ nom, champ: champDuLieu, famille: FAMILLES_DE_TAILLE[famille], valeur, lieu }); continue; }
    brouillons.push({
      nom, type: 'FLOAT', choix: candidats.map((variable) => {
        const chemin = cheminComplet(variable.nom, collectionParCle(catalogue, variable.collection) ?? layout!);
        return { nom: chemin, cle: variable.cle, collection: nomDeLaCollection(variable), vise: { nom: chemin, valeur } };
      }),
      attend: element.attend ? [element.attend] : [], concerne: lieu,
      ordre: 'taille', taille: { champ: champDuLieu, famille: FAMILLES_DE_TAILLE[famille], valeur },
    });
  }

  // Une variable par nom : ses entrées doivent viser le même choix, exact, sinon une question.
  const variables: VariableAPreparer[] = [];
  const parNom = new Map<string, Brouillon[]>();
  for (const brouillon of brouillons) parNom.set(brouillon.nom, [...(parNom.get(brouillon.nom) ?? []), brouillon]);
  for (const [nom, groupe] of [...parNom.entries()].sort((a, b) => (a[1][0].ordre === b[1][0].ordre ? 0 : a[1][0].ordre === 'couleur' ? -1 : 1))) {
    // Une variable ne vaut qu'une mesure : des lieux de mesures différentes sous un même nom ne la partagent pas, ils restent en dur.
    if (groupe[0].ordre === 'taille' && new Set(groupe.map((brouillon) => brouillon.taille!.valeur)).size > 1) {
      for (const brouillon of groupe) sansCible.push({ nom, ...brouillon.taille!, lieu: brouillon.concerne });
      continue;
    }
    // Une couleur dont aucun token du thème n'est la cible n'a pas de réponse possible : elle reste en dur.
    if (groupe[0].ordre === 'couleur' && groupe.every((brouillon) => brouillon.choix.length === 0 && brouillon.attend.length === 0)) {
      for (const brouillon of groupe) {
        couleursSansCible.push({
          nom, champ: brouillon.concerne.champ, hexa: brouillon.hexa ?? '', lieu: brouillon.concerne,
          raison: brouillon.absente ? 'absente-du-theme' : 'sans-regle', ...(brouillon.absente ? { cible: brouillon.absente } : {}),
        });
      }
      continue;
    }
    const type = groupe[0].type;
    const attend = [...new Set(groupe.flatMap((brouillon) => brouillon.attend))];
    const concerne = groupe.map((brouillon) => brouillon.concerne);
    // Un choix se compte par clé : deux variables de même chemin sont deux candidates, jamais une seule.
    const retenu = new Map(groupe.flatMap((brouillon) => brouillon.choix).map((choix) => [choix.cle ?? choix.nom, choix]));
    const exact = !attend.length && groupe.every((brouillon) => brouillon.choix.length === 1) && retenu.size === 1;
    let vise: ViseDePreparation | null = null;
    let cleVisee: string | undefined;
    if (exact) {
      const [seul] = retenu.values();
      vise = seul.vise;
      cleVisee = seul.cle;
    } else if (!attend.length) {
      const id = `cible:${nom}`;
      const reponse = reponses[id];
      const choix = [...retenu.values()];
      // Une réponse est la clé du candidat, ou son nom quand aucun autre candidat ne le porte exactement.
      const memeNom = choix.filter((candidat) => candidat.nom === reponse);
      const choisi = reponse ? retenu.get(reponse) ?? (memeNom.length === 1 ? memeNom[0] : undefined) : undefined;
      if (choisi) {
        vise = choisi.vise;
        cleVisee = choisi.cle;
      } else {
        // Deux candidats se partagent un chemin quand seule la casse ou la collection les distingue : ils se répondent par leur clé et se montrent par leur collection.
        const partages = new Set(choix.filter((candidat) => choix.some((autre) => autre !== candidat && formeDuChemin(autre.nom) === formeDuChemin(candidat.nom))).map((candidat) => formeDuChemin(candidat.nom)));
        const rangees = partages.size === 0 ? choix : [...choix].sort((a, b) => compare(a.nom, b.nom) || compare(a.cle ?? '', b.cle ?? ''));
        ajouterQuestion(questions, {
          id, candidats: rangees.map((candidat) => ({
            ...(candidat.cle !== undefined && partages.has(formeDuChemin(candidat.nom)) ? { cle: candidat.cle, ...(candidat.collection === undefined ? {} : { collection: candidat.collection }) } : {}),
            nom: candidat.nom,
          })), indice: `${nom} : quel token ?`,
        });
        attend.push(id);
      }
    }
    let statut: VariableAPreparer['statut'] = 'a-creer';
    // Deux variables du composant sous un même chemin : la variable existante se désigne par sa clé, sinon une question.
    const existantes = variablesParCheminComplet(catalogue, nom).filter((variable) => clesDesComposants.has(variable.collection) && !variableRetireeDeLibrary(catalogue.librariesActives, variable));
    let existante: VariableDuCatalogue | undefined = existantes.length === 1 ? existantes[0] : undefined;
    if (existantes.length > 1) {
      const id = `variable:${nom}`;
      existante = existantes.find((candidate) => candidate.cle === reponses[id]);
      if (!existante) {
        const candidats = existantes.map((candidate) => ({ cle: candidate.cle, collection: nomDeLaCollection(candidate), nom: cheminReel(candidate) }))
          .sort((a, b) => compare(a.nom, b.nom) || compare(a.cle, b.cle))
          .map(({ cle, collection, nom: nomReel }) => ({ cle, ...(collection === undefined ? {} : { collection }), nom: nomReel }));
        ajouterQuestion(questions, { id, candidats, indice: nom });
        attend.push(id);
      }
    }
    if (vise && existante) {
      const collectionDeLExistante = collectionParCle(catalogue, existante.collection);
      const modes = collectionDeLExistante?.modes.length ? collectionDeLExistante.modes.map((mode) => mode.id) : Object.keys(existante.valeurs ?? {});
      const egale = existante.type === type && !!existante.valeurs && modes.length > 0 && modes.every((mode) => {
        const entree = existante!.valeurs![mode];
        if (!entree) return false;
        if ('alias' in entree) return entree.alias === vise!.nom || (cleVisee !== undefined && entree.alias === cleVisee);
        return false;
      });
      if (egale) statut = 'existe';
      else {
        const id = `existante:${nom}`;
        if (reponses[id] === 'garder') statut = 'existe';
        else if (reponses[id] === 'remplacer') statut = 'a-remplacer';
        else {
          ajouterQuestion(questions, { id, candidats: [{ nom: 'garder' }, { nom: 'remplacer' }], indice: `${nom} existe déjà et ne vise pas ${vise.nom}` });
          attend.push(id);
        }
      }
    }
    variables.push({ nom, type, vise, statut, attend, concerne });
  }
  // Un emplacement dont aucun token du thème n'est la cible reste en dur, comme toute couleur sans cible.
  const sansCibleParLieu = new Set(couleursSansCible.filter(({ lieu }) => lieu.instance !== undefined).map(({ lieu }) => JSON.stringify([lieu.variant, lieu.instance, lieu.layer, lieu.champ, lieu.indice])));
  for (const ligne of emplacementsDuPlan) {
    if (ligne.verdict === 'a-lier' && sansCibleParLieu.has(JSON.stringify([ligne.variant, ligne.occurrence, ligne.calque, ligne.champ, ligne.indice]))) ligne.verdict = 'sans-cible';
  }
  return { variables, questions: [...questions.values()], sansCible, couleursSansCible, collectionsEnDouble, renommages, nomsRefuses, emplacements: emplacementsDuPlan, maitres: maitresDuPlan, couverture: couvertureDesEmplacements(releve, maitresPropres) };
}
