/**
 * L'empreinte du composant Figma, celle que le sceau de validation compare (P34, décisions 14 et 15).
 * Le socle lit le component set ou le composant autonome dans Figma et construit une `ProjectionDuComposant`, en données pures ;
 * ce fichier dit quelles propriétés il lit (les constantes `CHAMPS_…`), normalise la projection et la hache.
 * Architect et l'Exporter appellent le même parcours puis la même fonction : ils rendent la même empreinte.
 *
 * Chaque règle de normalisation s'écrit ici, une fois : nombres à deux décimales, couleurs en entiers de 0 à 255,
 * valeur liée remplacée par l'identifiant de sa variable, suffixe `#…` retiré des noms de propriétés de composant.
 */
import { versOctet } from '../emplois/couleur.js';
import { sansSuffixeDePropriete } from '../format/names.js';
import { canoniser, sha256 } from './sceau.js';

/** Une valeur de la projection : ce que `JSON.stringify` représente sans perte. */
export type ValeurPure = string | number | boolean | null | readonly ValeurPure[] | { readonly [cle: string]: ValeurPure };

/** Le champ vaut `figma.mixed` (`mixte`) ou sa lecture a levé (`illisible`) : l'état se hache, pas un message. */
export type ChampIllisible = { readonly mixte: true } | { readonly illisible: true };

/**
 * Les variables liées d'un calque, d'un segment, d'une peinture ou d'un effet, par champ lié : l'identifiant de la variable,
 * la liste des identifiants d'un champ de peintures, ou, pour `componentProperties`, un identifiant par propriété de composant.
 */
export interface LiaisonsProjetees {
  readonly [champ: string]: string | readonly string[] | { readonly [propriete: string]: string };
}

/** Une couleur de Figma, de 0 à 1 par canal. */
export interface CouleurProjetee {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a?: number;
}

/**
 * Une peinture. `variables.color` lie la couleur : la couleur de repli que Figma garde et rafraîchit seul sort alors de l'empreinte.
 * Les autres champs d'une peinture (`gradientStops`, `gradientTransform`, `reglages` des images) portent la même convention.
 */
export interface PeintureProjetee {
  readonly type: string;
  readonly visible?: boolean;
  readonly opacity?: number;
  readonly blendMode?: string;
  readonly color?: CouleurProjetee;
  readonly variables?: LiaisonsProjetees;
  readonly gradientStops?: readonly { readonly position: number; readonly color: CouleurProjetee; readonly variables?: LiaisonsProjetees }[];
  readonly gradientTransform?: readonly (readonly number[])[];
  readonly reglages?: { readonly [champ: string]: ValeurPure };
}

export type PeinturesProjetees = readonly PeintureProjetee[] | ChampIllisible;

/** Une plage de texte (`fin` exclue) et ses champs de style. `champs` suit la règle de `CalqueProjete.champs`. */
export interface SegmentProjete {
  readonly debut: number;
  readonly fin: number;
  readonly champs: { readonly [champ: string]: ValeurPure };
  readonly fills?: PeinturesProjetees;
  readonly variables?: LiaisonsProjetees;
}

/** Ce qu'un override direct d'une instance a changé : le calque désigné par son chemin dans l'instance, jamais par son identifiant. */
export interface SurchargeProjetee {
  /** `rang:nom` de chaque calque depuis l'instance, séparés par `/` ; vide pour l'instance elle-même. */
  readonly chemin: string;
  readonly champs: { readonly [champ: string]: ValeurPure };
  readonly references?: { readonly [champ: string]: string };
  readonly fills?: PeinturesProjetees;
  readonly strokes?: PeinturesProjetees;
  readonly variables?: LiaisonsProjetees;
  /** Les plages d'un texte dont un champ surchargé vaut `figma.mixed` : ces champs seuls. Absentes ailleurs. */
  readonly segments?: readonly SegmentProjete[] | ChampIllisible;
}

export interface ProprieteDInstanceProjetee {
  readonly type: string;
  readonly value: ValeurPure;
  readonly variables?: LiaisonsProjetees;
}

/** Une instance imbriquée se projette par son composant principal, ses propriétés et ses overrides directs, jamais par son contenu. */
export interface InstanceProjetee {
  /** La clé du composant principal, `null` quand l'instance n'en a pas ou que sa lecture a levé. */
  readonly principal: string | null;
  /** Par nom de propriété de composant, suffixe `#…` compris : l'empreinte le retire. */
  readonly proprietes: { readonly [nom: string]: ProprieteDInstanceProjetee };
  readonly surcharges: readonly SurchargeProjetee[];
}

/**
 * Un calque de la variante. L'ordre de `enfants` est significatif : le rang d'un calque fait partie de son chemin.
 * `champs` porte les valeurs lues (nombres, textes, booléens, listes d'effets, de grilles, de tracés). Quand `variables`
 * lie un champ scalaire de `champs`, la valeur résolue sort de l'empreinte et l'identifiant de la variable la remplace.
 */
export interface CalqueProjete {
  readonly type: string;
  readonly nom: string;
  readonly champs: { readonly [champ: string]: ValeurPure };
  readonly variables?: LiaisonsProjetees;
  /** `componentPropertyReferences` : le nom de la propriété de composant qui pilote `visible`, `characters` ou `mainComponent`. */
  readonly references?: { readonly [champ: string]: string };
  readonly fills?: PeinturesProjetees;
  readonly strokes?: PeinturesProjetees;
  readonly segments?: readonly SegmentProjete[] | ChampIllisible;
  readonly instance?: InstanceProjetee;
  readonly enfants?: readonly CalqueProjete[];
}

/** Les propriétés qu'un component set déclare : `type`, `defaultValue`, `variantOptions`. Le nom porte le suffixe `#…`, que l'empreinte retire. */
export interface DefinitionDeProprieteProjetee {
  readonly type: string;
  readonly defaultValue?: ValeurPure;
  readonly variantOptions?: readonly string[];
}

export interface JeuProjete {
  readonly nom: string;
  readonly proprietes: { readonly [nom: string]: DefinitionDeProprieteProjetee };
  /** Le nom de la variante par défaut. */
  readonly varianteParDefaut?: string;
}

/** Un component set (`jeu` et ses variantes dans leur ordre) ou un composant autonome (une seule variante ; son `jeu` porte son nom et ses propriétés). */
export interface CorpsDeComposant {
  readonly jeu?: JeuProjete;
  readonly variantes: readonly CalqueProjete[];
}

export interface ProjectionDuComposant extends CorpsDeComposant {
  /** Les pièces internes que le composant pose, par clé de leur propriétaire : une retouche d'une pièce change l'empreinte de l'hôte. */
  readonly pieces?: { readonly [cle: string]: CorpsDeComposant };
}

// La liste fermée des propriétés lues. Une propriété hors de ces listes ne compte pas : une nouvelle propriété de l'API Figma
// ne change aucune empreinte. Le socle lit exactement ces champs.

/** Les scalaires de tout calque. */
export const CHAMPS_SCALAIRES_DE_TOUT_CALQUE = [
  'visible', 'opacity', 'blendMode', 'isMask', 'rotation', 'effectStyleId',
  'layoutSizingHorizontal', 'layoutSizingVertical', 'layoutAlign', 'layoutGrow', 'layoutPositioning',
  'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
] as const;

/** Les champs objet de tout calque, lus tels que Figma les rend. */
export const CHAMPS_OBJETS_DE_TOUT_CALQUE = ['effects', 'explicitVariableModes', 'constraints'] as const;

/** Lus seulement hors auto layout ou sous `layoutPositioning` `ABSOLUTE` : Figma recalcule la place d'un enfant d'auto layout. */
export const CHAMPS_DE_POSITION = ['x', 'y'] as const;

/** Lus seulement quand la taille est fixe : un calque `HUG` ou `FILL`, ou un texte en taille automatique, la tient de son contenu. */
export const CHAMPS_DE_TAILLE = ['width', 'height'] as const;

/** Les vingt champs de disposition, de rayon et de contour de `CHAMPS_DE_MISE_EN_PAGE` du socle, qu'un test compare. */
export const CHAMPS_DE_MISE_EN_PAGE_HACHES = [
  'layoutMode', 'layoutWrap', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'counterAxisSpacing', 'itemSpacing',
  'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom',
  'cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius',
  'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight',
] as const;

/** Un cadre : disposition et contour, plus ses remplissages et contours (`PEINTURES_HACHEES`). */
export const CHAMPS_SCALAIRES_DU_CADRE = [...CHAMPS_DE_MISE_EN_PAGE_HACHES, 'clipsContent', 'strokeAlign'] as const;
export const CHAMPS_OBJETS_DU_CADRE = ['dashPattern', 'layoutGrids'] as const;

export const CHAMPS_SCALAIRES_DU_TEXTE = [
  'characters', 'textAlignHorizontal', 'textAlignVertical', 'textAutoResize', 'textTruncation', 'textStyleId',
  'strokeWeight', 'strokeAlign', 'strokeJoin',
] as const;
export const CHAMPS_OBJETS_DU_TEXTE = ['dashPattern'] as const;

/** Lus par plage de texte, avec `fills` et `boundVariables`. */
export const CHAMPS_DE_SEGMENT_HACHES = [
  'fontName', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textCase', 'textDecoration', 'textStyleId',
] as const;

/** Vecteur, forme et opération booléenne : un contour et un tracé, plus les rayons d'un rectangle. */
export const CHAMPS_SCALAIRES_DE_LA_FORME = [
  ...CHAMPS_DE_MISE_EN_PAGE_HACHES, 'strokeAlign', 'strokeCap', 'strokeJoin', 'booleanOperation',
] as const;
export const CHAMPS_OBJETS_DE_LA_FORME = ['dashPattern', 'vectorPaths'] as const;

export const PEINTURES_HACHEES = ['fills', 'strokes'] as const;
/** Le remplissage d'un texte se lit par plage (`SegmentProjete.fills`) ; son contour vaut pour tout le calque. */
export const PEINTURES_DU_TEXTE = ['strokes'] as const;

export type FamilleDeCalque = 'cadre' | 'instance' | 'texte' | 'forme' | 'groupe' | 'autre';

const FAMILLES: Readonly<Record<string, FamilleDeCalque>> = {
  FRAME: 'cadre', COMPONENT: 'cadre', COMPONENT_SET: 'cadre', SECTION: 'cadre',
  INSTANCE: 'instance',
  TEXT: 'texte',
  VECTOR: 'forme', BOOLEAN_OPERATION: 'forme', STAR: 'forme', LINE: 'forme', ELLIPSE: 'forme', POLYGON: 'forme', RECTANGLE: 'forme',
  GROUP: 'groupe',
};

/** Une instance se lit comme un cadre (ses overrides portent ses réglages) ; un type inconnu ne porte que les champs de tout calque. */
export function familleDeCalque(type: string): FamilleDeCalque {
  return Object.prototype.hasOwnProperty.call(FAMILLES, type) ? FAMILLES[type] : 'autre';
}

/** Les champs et les peintures que `familleDeCalque` ajoute à ceux de tout calque, hors segments. */
export function champsDeLaFamille(famille: FamilleDeCalque): { readonly scalaires: readonly string[]; readonly objets: readonly string[]; readonly peintures: readonly (typeof PEINTURES_HACHEES)[number][] } {
  switch (famille) {
    case 'cadre': case 'instance': return { scalaires: CHAMPS_SCALAIRES_DU_CADRE, objets: CHAMPS_OBJETS_DU_CADRE, peintures: PEINTURES_HACHEES };
    case 'texte': return { scalaires: CHAMPS_SCALAIRES_DU_TEXTE, objets: CHAMPS_OBJETS_DU_TEXTE, peintures: PEINTURES_DU_TEXTE };
    case 'forme': return { scalaires: CHAMPS_SCALAIRES_DE_LA_FORME, objets: CHAMPS_OBJETS_DE_LA_FORME, peintures: PEINTURES_HACHEES };
    default: return { scalaires: [], objets: [], peintures: [] };
  }
}

// Normalisation.

/** Un nombre à deux décimales : Figma rend un entier saisi sous la forme `1296.999755859375`. */
export function arrondirLeNombre(nombre: number): number {
  const arrondi = Math.round(nombre * 100) / 100;
  return Object.is(arrondi, -0) ? 0 : arrondi;
}


const CLES_A_NOMS_DE_PROPRIETES: ReadonlySet<string> = new Set(['proprietes', 'componentProperties']);

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

function estUneCouleur(valeur: unknown): valeur is { r: number; g: number; b: number; a?: unknown } {
  return estUnObjet(valeur) && typeof valeur.r === 'number' && typeof valeur.g === 'number' && typeof valeur.b === 'number';
}

function normaliserLaCouleur(couleur: { r: number; g: number; b: number; a?: unknown }): Record<string, number> {
  const normalisee: Record<string, number> = { r: versOctet(couleur.r), g: versOctet(couleur.g), b: versOctet(couleur.b) };
  if (typeof couleur.a === 'number') normalisee.a = versOctet(couleur.a);
  return normalisee;
}

/** Les nombres d'un tracé vectoriel (`M 0 0 L 12.000001 4`) à deux décimales. */
function arrondirLesNombresDuTexte(texte: string): string {
  return texte.replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi, (nombre) => String(arrondirLeNombre(Number(nombre))));
}

function normaliserLesNomsDePropriete(valeur: unknown): unknown {
  if (!estUnObjet(valeur)) return normaliser(valeur);
  return Object.fromEntries(Object.entries(valeur).filter(([, contenu]) => contenu !== undefined)
    .map(([nom, contenu]) => [sansSuffixeDePropriete(nom), normaliser(contenu)]));
}

/** Une mesure de texte de Figma (`{ unit, value }`), la valeur résolue de `lineHeight` ou de `letterSpacing`. */
const estUneMesure = (valeur: unknown): boolean => estUnObjet(valeur) && typeof valeur.unit === 'string';

/** Les champs de `champs` sans la valeur résolue de ceux que `liees` nomme. */
function sansLesValeursLiees(champs: Record<string, unknown>, liees: readonly string[]): Record<string, unknown> {
  // Une graisse et un style de police se tiennent : lier l'un fait suivre l'autre.
  const styleLie = liees.includes('fontStyle') || liees.includes('fontWeight');
  return Object.fromEntries(Object.entries(champs).flatMap(([champ, valeur]): [string, unknown][] => {
    if (champ === 'fontName' && estUnObjet(valeur)) {
      return [[champ, Object.fromEntries(Object.entries(valeur).filter(([partie]) => !(partie === 'family' && liees.includes('fontFamily')) && !(partie === 'style' && styleLie)))]];
    }
    const liee = liees.includes(champ) || (champ === 'fontWeight' && styleLie);
    return liee && (valeur === null || typeof valeur !== 'object' || estUneMesure(valeur)) ? [] : [[champ, valeur]];
  }));
}

/**
 * Une valeur liée se hache par l'identifiant de sa variable : `variables` nomme les champs liés, et la valeur résolue ou de
 * repli de chacun sort. Dans un calque ou un segment, la valeur vit dans `champs` : un scalaire, une mesure de texte et la famille
 * ou le style d'une police sortent (une liste d'effets ne porte pas la valeur d'un champ lié) ; dans une peinture, un arrêt de dégradé ou un effet, elle est un champ voisin.
 * Le décalage d'une ombre se lie par `offsetX` et `offsetY`, et sa valeur vit dans `offset.x` et `offset.y`.
 */
function normaliserUnObjet(objet: Record<string, unknown>): Record<string, unknown> {
  const liees = estUnObjet(objet.variables) ? Object.keys(objet.variables) : [];
  const duCalque = estUnObjet(objet.champs);
  const sortie: Record<string, unknown> = {};
  for (const [cle, contenu] of Object.entries(objet)) {
    if (contenu === undefined) continue;
    if (!duCalque && liees.includes(cle)) continue;
    if (cle === 'offset' && estUnObjet(contenu)) {
      sortie[cle] = normaliser(Object.fromEntries(Object.entries(contenu).filter(([axe]) => !liees.includes(`offset${axe.toUpperCase()}`))));
      continue;
    }
    if (cle === 'champs' && duCalque) {
      sortie[cle] = normaliser(sansLesValeursLiees(contenu as Record<string, unknown>, liees));
    } else if (cle === 'color' && estUneCouleur(contenu)) sortie[cle] = normaliserLaCouleur(contenu);
    else if (CLES_A_NOMS_DE_PROPRIETES.has(cle)) sortie[cle] = normaliserLesNomsDePropriete(contenu);
    else if (cle === 'references' && estUnObjet(contenu)) {
      sortie[cle] = Object.fromEntries(Object.entries(contenu).filter(([, nom]) => nom !== undefined)
        .map(([champ, nom]) => [champ, typeof nom === 'string' ? sansSuffixeDePropriete(nom) : normaliser(nom)]));
    } else if (cle === 'donnees' && typeof contenu === 'string') sortie[cle] = arrondirLesNombresDuTexte(contenu);
    else sortie[cle] = normaliser(contenu);
  }
  return sortie;
}

function normaliser(valeur: unknown): unknown {
  if (typeof valeur === 'number') return arrondirLeNombre(valeur);
  if (Array.isArray(valeur)) return valeur.map(normaliser);
  return estUnObjet(valeur) ? normaliserUnObjet(valeur) : valeur;
}

/** La projection normalisée, en texte canonique : clés triées, ordre des listes conservé. Sert à comparer deux lectures. */
export function projectionCanoniqueDuComposant(projection: ProjectionDuComposant): string {
  return canoniser(normaliser(projection))!;
}

/** Hache la projection d'un composant : toute retouche que la liste ci-dessus couvre change l'empreinte, et rien d'autre. */
export function empreinteDuComposant(projection: ProjectionDuComposant): string {
  return sha256(projectionCanoniqueDuComposant(projection));
}
