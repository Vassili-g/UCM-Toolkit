/** La forme des résultats que les contrôles rendent à Architect. */
import type { TypeDAlerte } from '../referentiel/signaux.js';
import type { CodeDeConstat } from './codes.js';
import type { ChampDeStyleEnDur } from './styles.js';

/** Ce qu'une correction `variable` crée : une couleur de `theme`, ou un alias vers `primitives` dans `brands` ou `utility`, un alias par mode, ses scopes. */
export interface CreationDeVariable {
  /** La clé de la collection où la variable naît : `theme`, `brands` ou `utility`. */
  readonly collection: string;
  /** Le nom complet de la variable à créer, sans la collection. */
  readonly nom: string;
  readonly type: 'COLOR';
  readonly scopes: readonly string[];
  /** Par identifiant de mode de la collection : la variable visée. Dans `brands`, un mode de marque que la réponse du designer ne couvre pas peut manquer. */
  readonly alias: Readonly<Record<string, { readonly cle: string; readonly nom: string }>>;
}

/** Une valeur écrite directement dans un mode : une couleur (composantes de 0 à 1), un nombre, un texte ou un booléen. */
export type ValeurSaisie = string | number | boolean | { readonly r: number; readonly g: number; readonly b: number; readonly a?: number };

export interface Correction {
  id: string;
  /** `mot-de-variante` (C32, mot inconnu ; C22 regroupé) : `cible.layer` est le jeu de variantes, `cible.champ` vaut `mots`, `avant` le mot écrit, `apres.cle` la propriété et la valeur choisies (`<propriété>\u0000<valeur>`) ou vide pour « Aucune valeur » de C32. */
  /** `delier` : retire la liaison d'une épaisseur de contour ou d'un rayon qui ne dessine rien (C93). `cible.variable` est la clé de la variable liée, `avant` son nom, `apres.nom` reste vide et `apres.valeur` la valeur à écrire une fois la liaison retirée (0 pour un rayon, absente pour une épaisseur). */
  /** `texte-modifiable` (C104) : `cible.layers` donne les calques de texte homologues, `apres.nom` le nom de la propriété de texte à créer et à leur relier. */
  sorte: 'liaison' | 'nom-de-valeur' | 'regles' | 'scope' | 'alias-de-mode' | 'variable' | 'nom-de-calque' | 'delier' | 'exposition-instance' | 'mot-de-variante' | 'texte-modifiable';
  /** `layers` : pour `nom-de-calque`, les identifiants de tous les calques que la correction renomme (un calque d'un composant existe dans plusieurs variants) ; `layer` vaut le premier. */
  cible: {
    /** C96 : identifiant du style local ; `champ` nomme son champ Figma, `indice` le rang de l'effet à partir de 1. */
    style?: string;
    layer?: string; layers?: readonly string[]; champ?: string; indice?: number; plage?: { debut: number; fin: number }; variable?: string; mode?: string;
  };
  avant: string | null;
  /** `collection` et `valeur` : le nom de la collection du token et sa valeur en pixels, posés par C29 pour que la carte les montre. Un `alias-de-mode` sans `cle` écrit `valeur` en dur dans le mode : un nombre, ou le texte d'une variable STRING (C63, `texte-avec-espace`). */
  apres: { cle?: string; nom: string; collection?: string; valeur?: number | string; valeurDeStyle?: string | number | { unit: 'PIXELS' | 'PERCENT'; value: number } | { unit: 'AUTO' } };
  /** `valeur` : la valeur numérique que l'analyse a lue sur le champ ; l'écriture saute la liaison si le champ en porte une autre. */
  aRelire: {
    valeurDeStyle?: Correction['apres']['valeurDeStyle'];
    /** C67 : chaque instance primaire, son parent, son variant et la clé du composant (ou de son jeu) lus avant l'exposition. */
    expositions?: readonly { layer: string; parent: string | null; variant: string; maitre: string; nom: string }[];
    axes?: Record<string, string>; regle: string; avant: string | null; valeur?: number;
    /** Une peinture sans liaison : la couleur que l'analyse a lue (`couleurARelire`). L'écriture saute la liaison si la peinture en porte une autre. */
    couleur?: { r: number; g: number; b: number };
    /** `alias-de-mode` d'un mode à valeur saisie (5.7-C, ou le retrait d'une espace de C63 `texte-avec-espace`) : la valeur que l'analyse a lue ; l'écriture saute la correction si le mode en porte une autre. */
    valeurSaisie?: ValeurSaisie;
    /** `nom-de-calque` : la référence de propriété (`Label#234:0`) qui pilote chaque calque de la cible, quand la proposition en vient ; l'écriture relit chaque calque avant de le renommer. */
    reference?: string;
    /**
     * Un emplacement d'instance (P31, 3.21) : l'identifiant du variant de l'hôte qui porte le calque. L'écriture relit le variant au-dessus du calque et saute si c'est un autre.
     * Absent : la correction ne vise pas un calque d'instance.
     */
    proprietaire?: string;
    /** Un emplacement d'instance : l'identifiant du layer d'instance de l'hôte sous lequel le calque s'écrit. Un calque qui n'en descend plus, ou le maître lui-même, saute. */
    occurrence?: string;
    /**
     * Le calque est dans le maître local d'un wrapper que le designer a déclaré propre à l'hôte (P31, 3.22) : la préparation qui porte la déclaration, la clé du wrapper
     * et la clé de l'hôte. L'écriture relit cette déclaration dans la préparation rangée, puis vérifie que le maître est local. Absent : le calque n'est pas dans un wrapper.
     */
    maitre?: { preparation: string; cle: string; hote: string };
  };
  /** `variable` : avec `creation`, la variable à créer (`cible` vide et `avant` nul). Sans `creation`, le nom de `cible.variable` passe de `avant` à `apres.nom`. */
  creation?: CreationDeVariable;
}

/** Un calque à renommer, avec ses homologues des autres variants qu'un même nom couvre. */
export interface CibleDeSaisie {
  /** Les identifiants des calques que la saisie renomme ensemble. */
  layers: readonly string[];
  variants: readonly string[];
  type: string;
  /** Les noms que ces calques portent, sans doublon, dans l'ordre des calques. */
  noms: readonly string[];
  /** Ceux de `noms` qui ne sont pas des noms par défaut de Figma. */
  presents: readonly string[];
  /** Un nom que la règle suggère sans l'établir (le nom de la propriété d'un texte piloté par une propriété partagée) ; jamais retenu avant la réponse du designer. */
  propose?: string;
  /** La référence de propriété qui pilote ces calques (C91) : l'écriture la relit avant de renommer. Le rang de la cible ne la retrouve pas, une cible retirée décale les suivantes. */
  reference?: string;
}

export interface Question {
  id: string;
  /**
   * `valeur` : la valeur en pixels d'un candidat dont la valeur n'est pas celle lue (C29 proche). `collection` : le nom de la collection d'un
   * candidat que plusieurs variables de même chemin partagent (P31, 3.32) ; avec `cle`, il le distingue des autres. `recommande` : le kit
   * recommande ce candidat (C32 : la valeur `true` d'une propriété que le mot nomme) ; la carte le coche d'avance.
   * Pour un alias attendu, `raison` distingue la valeur exacte de l'indice des autres modes, et `valeur` donne sa valeur dans le mode jugé.
   */
  candidats: { cle?: string; collection?: string; nom: string; recommande?: true; valeur?: string | number | boolean; raison?: 'meme-valeur' | 'autres-modes' }[];
  indice?: string;
  /**
   * Une question à champ libre : le designer écrit un nom pour chaque cible, que `validerUnNomDeCalque` contrôle ; `candidats` reste vide.
   * Aucune cible n'arrive avec une réponse retenue.
   */
  saisie?: { cibles: CibleDeSaisie[] };
}

export interface Constat {
  id: string;
  code: CodeDeConstat;
  type: TypeDAlerte;
  famille: 'liaisons' | 'tailles' | 'tokens' | 'variants' | 'contraste' | 'typographie' | 'regles' | 'visibilite' | 'export';
  variants: string[];
  layers: string[];
  faits: Record<string, string | number>;
  correction?: Correction;
  /**
   * Les corrections d'un constat qui porte plusieurs cibles (C89, C90) : une par cible dont la règle donne un seul nom, de sorte
   * `nom-de-calque`. Les autres cibles sont dans `question.saisie`. `correction` reste vide pour ces constats.
   */
  corrections?: Correction[];
  question?: Question;
  /** C95 : les champs en dur d'un style local, chacun avec les variables de même valeur. Aucune correction ni question : la liaison se fait dans Figma. */
  champsDeStyle?: readonly ChampDeStyleEnDur[];
  limite?: true;
  /**
   * Le constat devine une intention : l'état relevé peut être un oubli ou un choix voulu, et le designer peut dire qu'il le garde (« Garder »,
   * sans justification). Pour une couleur de pièce (C87, C88, C92), il demande une couleur liée à un token : une peinture libre n'entre
   * jamais dans le contrat (FORMAT.md, « Couleurs d'une pièce »). Architect le pose aussi sur le C42 du moteur « « X » n'est que dans N
   * variants sur M », sur les pertes de pièce et le mode forcé (C97 à C102), sur un texte sans propriété (C104) et sur C105 ; en structure
   * libre, il le pose sur les écarts C63 et C95 que le designer garde.
   */
  gardable?: true;
}

/** Vrai quand le constat porte une proposition : une correction, des corrections de renommage ou une question. « Ne plus proposer » n'a d'objet que pour lui. */
export const constatPorteUneProposition = (constat: Constat): boolean => constat.correction !== undefined || (constat.corrections?.length ?? 0) > 0 || constat.question !== undefined;

/** Le constat sans sa proposition (`correction`, `corrections` et `question`), tel que « Ne plus proposer » le laisse : il reste à faire dans Figma. */
export const sansLaProposition = (constat: Constat): Constat => ({ ...constat, correction: undefined, corrections: undefined, question: undefined });

/**
 * Plusieurs noms dans un seul fait. Un nom Figma peut contenir `, ` : les noms se séparent alors par un retour à la ligne, que Figma
 * n'admet pas dans un nom. Un nom seul se relit entier par le fait voisin qui compte les noms.
 */
export const ecrireLesNoms = (noms: readonly string[]): string => noms.join(noms.some((nom) => nom.includes(', ')) ? '\n' : ', ');

/** Les noms qu'`ecrireLesNoms` a rangés, dans leur ordre ; `nombre` est le fait qui les compte. */
export function lireLesNoms(fait: string | number | undefined, nombre?: string | number): string[] {
  if (typeof fait !== 'string' || fait === '') return [];
  if (nombre === 1) return [fait];
  return fait.split(fait.includes('\n') ? '\n' : ', ').filter(Boolean);
}

const COMPTE_DES_MODES = { modes: 'nombreDeModes', modesAilleurs: 'nombreAilleurs', ordreDesModes: 'nombreDeModesDeLaCollection' } as const;

/** Les noms de modes qu'un constat d'alias porte sous ce fait, entiers même quand un nom contient `, `. */
export function lireLesModesDAlias({ faits }: Constat, cle: keyof typeof COMPTE_DES_MODES): readonly string[] {
  return lireLesNoms(faits[cle], faits[COMPTE_DES_MODES[cle]]);
}
