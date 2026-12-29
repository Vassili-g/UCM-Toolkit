/**
 * Ce qu'un layer désigne : une icône, un anneau de focus, un séparateur. Les contrôles de mapping (C17), d'accessibilité (C49, C50)
 * et de typographie (C66, C67) et la colonne du mode Composant lisent ces définitions ; aucun ne reconnaît un layer par une
 * expression à lui (Q-F6-3, Q-F3-4, Q-F6-4, Q-F7-9, Q-F3-3).
 *
 * Un mot d'icône est un mot entier du nom : `Silicone`, `Lexicon` et `Icons` n'en contiennent pas, `ChevronIcon` et `leading-icon` oui.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */
import { sansAccent } from '../format/names.js';
import { FRONTIERE_D_UN_SIGLE } from './termes-connus.js';

/** Les mots qui disent « icône » dans un nom de layer, de propriété ou de composant. */
export const MOTS_D_ICONE = ['icon', 'icône', 'glyph', 'pictogram', 'symbol'] as const;

/** Les rôles de token qui désignent un layer précis ; `background`, `foreground`, `text` et `border` colorent n'importe quel layer. */
export const ROLES_QUI_DESIGNENT_UN_LAYER = ['divider', 'ring', 'icon'] as const;
export type RoleDeLayer = (typeof ROLES_QUI_DESIGNENT_UN_LAYER)[number];

/** Ce que les définitions lisent d'un layer : le relevé du kit (`LayerLu`) et la lecture d'Architect s'y conforment. */
export interface LayerPourLesDefinitions {
  readonly nom: string;
  readonly type: string;
  /**
   * Le composant que l'instance pose, et la propriété d'échange d'instance qui la pilote (`Icon#1:2`).
   * `dessin` : le composant principal n'a pour descendants visibles que des tracés (`VECTOR`, `BOOLEAN_OPERATION`), ou des groupes et des
   * cadres qui n'en contiennent que. `visibilitePar` : le nom brut de la propriété booléenne qui pilote la visibilité de l'instance
   * (`Icon-Left#1261:147`). `exposee` : `isExposedInstance` de l'instance ; `declareUnEchange` : le composant posé déclare une propriété
   * INSTANCE_SWAP. C67 lit ces deux derniers, aucune définition de layer ne les lit. Un champ absent ne dit rien.
   */
  readonly instanceDe?: {
    readonly nom: string; readonly pilotee: string | null; readonly dessin?: boolean; readonly visibilitePar?: string | null;
    readonly exposee?: boolean; readonly declareUnEchange?: boolean;
  };
}

/**
 * Les noms que Figma donne à un calque neuf, par type, en anglais seulement (décision Q1 de P37). Un type absent de la table (`TEXT`,
 * `INSTANCE`, `COMPONENT`) n'a aucun mot : son nom suit son contenu ou son composant, et seul un nom vide est par défaut.
 */
export const MOTS_PAR_DEFAUT_DE_FIGMA: Readonly<Record<string, readonly string[]>> = {
  FRAME: ['Frame'],
  GROUP: ['Group'],
  SECTION: ['Section'],
  SLOT: ['Slot'],
  RECTANGLE: ['Rectangle', 'Image'],
  ELLIPSE: ['Ellipse'],
  LINE: ['Line', 'Arrow'],
  POLYGON: ['Polygon'],
  STAR: ['Star'],
  VECTOR: ['Vector', 'Arrow'],
  BOOLEAN_OPERATION: ['Union', 'Subtract', 'Intersect', 'Exclude', 'Boolean'],
};

/** Le nom est vide, ou égal à un mot de Figma pour ce type, suivi ou non d'un nombre entier ; la casse et les espaces de bord ne comptent pas. */
export function nomParDefautDeFigma(nom: string, type: string): boolean {
  const propre = nom.trim().toLowerCase();
  if (propre === '') return true;
  return (MOTS_PAR_DEFAUT_DE_FIGMA[type] ?? []).some((mot) => {
    const debut = mot.toLowerCase();
    return propre.startsWith(debut) && /^\s*\d*$/.test(propre.slice(debut.length));
  });
}

/** Ce que la lecture d'un dessin demande d'un layer : le relevé (`LayerLu`) le donne. L'auto layout se passe à part : `LayerLu.autoLayout` le porte. */
export interface LayerPourLeDessin {
  readonly id: string;
  readonly type: string;
  readonly parent: string | null;
  readonly visible: boolean;
}

const TRACES = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON', 'LINE', 'ELLIPSE']);

/** Vrai pour un type de tracé (`VECTOR`, `BOOLEAN_OPERATION`, `STAR`, `POLYGON`, `LINE`, `ELLIPSE`) ; un `RECTANGLE` n'en est jamais un. */
export const estUnTypeDeTrace = (type: string): boolean => TRACES.has(type);

/** Un dessin : un groupe, une opération booléenne ou un cadre sans auto layout, dont les descendants visibles sont des tracés ou ces mêmes conteneurs. */
function estUnDessin<T extends LayerPourLeDessin>(
  conteneur: T,
  enfantsDe: ReadonlyMap<string, readonly T[]>,
  avecAutoLayout: (layer: T) => boolean,
): boolean {
  const ouvre = conteneur.type === 'GROUP' || conteneur.type === 'BOOLEAN_OPERATION' || (conteneur.type === 'FRAME' && !avecAutoLayout(conteneur));
  if (!ouvre) return false;
  return (enfantsDe.get(conteneur.id) ?? []).filter((enfant) => enfant.visible)
    .every((enfant) => TRACES.has(enfant.type) || estUnDessin(enfant, enfantsDe, avecAutoLayout));
}

interface ArbreDesLayers<T> {
  readonly nombre: number;
  readonly parId: ReadonlyMap<string, T>;
  readonly enfantsDe: ReadonlyMap<string, readonly T[]>;
  /** Le verdict de `estUnDessin` par lecture d'auto layout et par conteneur : les tracés d'un même dessin le partagent. */
  readonly dessins: WeakMap<(layer: T) => boolean, Map<string, boolean>>;
}

const arbresMemorises = new WeakMap<readonly LayerPourLeDessin[], ArbreDesLayers<LayerPourLeDessin>>();

/** Les layers d'un propriétaire par identifiant et par parent, rangés une fois par liste : chaque tracé d'un dessin relit les mêmes. */
function arbreDe<T extends LayerPourLeDessin>(layers: readonly T[]): ArbreDesLayers<T> {
  const connu = arbresMemorises.get(layers) as ArbreDesLayers<T> | undefined;
  if (connu?.nombre === layers.length) return connu;
  const enfantsDe = new Map<string, T[]>();
  for (const layer of layers) {
    if (layer.parent === null) continue;
    const freres = enfantsDe.get(layer.parent);
    if (freres) freres.push(layer); else enfantsDe.set(layer.parent, [layer]);
  }
  const arbre = { nombre: layers.length, parId: new Map(layers.map((layer) => [layer.id, layer])), enfantsDe, dessins: new WeakMap<(layer: T) => boolean, Map<string, boolean>>() };
  arbresMemorises.set(layers, arbre);
  return arbre;
}

/**
 * Un tracé (`VECTOR`, `BOOLEAN_OPERATION`, `STAR`, `POLYGON`, `LINE`, `ELLIPSE`) est dans un dessin quand l'un de ses ancêtres en est un.
 * `layers` est le propriétaire entier : l'ancêtre sans parent dans la liste est le calque de l'hôte, exclu. Un `RECTANGLE` n'est jamais un tracé.
 */
export function estUnTraceDeDessin<T extends LayerPourLeDessin>(
  layer: T,
  layers: readonly T[],
  avecAutoLayout: (layer: T) => boolean,
): boolean {
  if (!TRACES.has(layer.type)) return false;
  const { parId, enfantsDe, dessins } = arbreDe(layers);
  const juges = dessins.get(avecAutoLayout) ?? new Map<string, boolean>();
  dessins.set(avecAutoLayout, juges);
  const vus = new Set<string>();
  for (let ancetre = layer.parent === null ? undefined : parId.get(layer.parent); ancetre !== undefined && !vus.has(ancetre.id); ancetre = ancetre.parent === null ? undefined : parId.get(ancetre.parent)) {
    vus.add(ancetre.id);
    if (ancetre.parent === null || !parId.has(ancetre.parent)) break;
    const dessin = juges.get(ancetre.id) ?? estUnDessin(ancetre, enfantsDe, avecAutoLayout);
    juges.set(ancetre.id, dessin);
    if (dessin) return true;
  }
  return false;
}

/**
 * Un variant dont tous les descendants visibles de la racine sont des tracés, ou des groupes et des cadres sans auto layout qui n'en
 * contiennent que, est un dessin entier : un composant d'icône. C89 ne juge pas ses tracés (`estUnTypeDeTrace`), que la racine seule ne
 * couvre pas (`estUnTraceDeDessin` exclut la racine) ; les autres calques du variant, masqués compris, restent jugés. `layers` est le
 * variant entier, racine comprise ; sans tracé visible à l'écran, ce n'est pas un dessin.
 */
export function estUnVariantDeDessin<T extends LayerPourLeDessin>(layers: readonly T[], avecAutoLayout: (layer: T) => boolean): boolean {
  const { enfantsDe } = arbreDe(layers);
  const racine = layers.find((autre) => autre.parent === null);
  if (racine === undefined) return false;
  const visibles = (enfantsDe.get(racine.id) ?? []).filter((enfant) => enfant.visible);
  const montreUnTrace = (layer: T): boolean => layer.visible && (TRACES.has(layer.type) || (enfantsDe.get(layer.id) ?? []).some(montreUnTrace));
  return visibles.some(montreUnTrace) && visibles.every((enfant) => TRACES.has(enfant.type) || estUnDessin(enfant, enfantsDe, avecAutoLayout));
}

const NOMS_MEMORISES_MAX = 20_000;
const MOTS = new Set(MOTS_D_ICONE.map((mot) => sansAccent(mot)));
const memoire = new Map<string, boolean>();

/** Les mots d'un nom : séparateurs, chiffres, passage de la minuscule à la majuscule et fin d'un sigle (`PDFIcon`) les coupent. */
const motsDuNom = (nom: string): string[] => sansAccent(nom)
  .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(FRONTIERE_D_UN_SIGLE, '$1 $2').match(/\p{L}+/gu) ?? [];

/** Un mot d'icône entier dans le nom, tel que `motsDuNom` le coupe. */
export function motDIconeDansLeNom(nom: string): boolean {
  const connu = memoire.get(nom);
  if (connu !== undefined) return connu;
  const trouve = motsDuNom(nom).some((mot) => MOTS.has(mot.toLowerCase()));
  if (memoire.size >= NOMS_MEMORISES_MAX) memoire.clear();
  memoire.set(nom, trouve);
  return trouve;
}

/** Le dernier mot du segment est un mot d'icône : `Icon`, `ChevronIcon`, mais pas `Icon Button`. */
function finitParUnMotDIcone(segment: string): boolean {
  const mots = motsDuNom(segment);
  const final = mots[mots.length - 1];
  return final !== undefined && MOTS.has(final.toLowerCase());
}

/**
 * La seule fonction qui décide de la position du mot d'icône dans le nom d'un composant (D29). Le mot est certain s'il est le dernier
 * mot du nom (`ChevronIcon`, `Icon`) ou le dernier mot d'un dossier du chemin, un segment avant le dernier `/` (`Icon/Close`). Il ne
 * l'est pas ailleurs : `IconButton` et `.sizeWrapperIconButton` posent un bouton, et `Icon Button/Primary` aussi, pas une icône.
 */
export function motDIconeCertainDansLeNom(nom: string): boolean {
  const segments = nom.split('/');
  const dernier = segments.pop() ?? '';
  return segments.some(finitParUnMotDIcone) || finitParUnMotDIcone(dernier);
}

/** Cas 1, icône probable : le nom du composant ou de son jeu contient un mot d'icône entier, où qu'il soit. */
export function estUneInstanceDIcone(layer: LayerPourLesDefinitions): boolean {
  return layer.instanceDe !== undefined && motDIconeDansLeNom(layer.instanceDe.nom);
}

/** Cas 1, icône certaine : le mot d'icône est en position certaine dans le nom du composant (`motDIconeCertainDansLeNom`). */
export function estUneInstanceDIconeCertaine(layer: LayerPourLesDefinitions): boolean {
  return layer.instanceDe !== undefined && motDIconeCertainDansLeNom(layer.instanceDe.nom);
}

/** Cas 2 : une instance qu'une propriété d'échange d'instance pilote, sous un nom de propriété ou de layer qui dit icône (Q-F6-4). */
function estUneInstancePilotee(layer: LayerPourLesDefinitions): boolean {
  const pilotee = layer.instanceDe?.pilotee ?? null;
  return pilotee !== null && (motDIconeDansLeNom(pilotee.split('#')[0]) || motDIconeDansLeNom(layer.nom));
}

/** Cas 3 : un tracé dont le nom contient un mot d'icône. */
function estUnTraceNomme(layer: LayerPourLesDefinitions): boolean {
  return (layer.type === 'VECTOR' || layer.type === 'BOOLEAN_OPERATION') && motDIconeDansLeNom(layer.nom);
}

/** Cas 4 : l'instance d'un composant qui n'est qu'un dessin ; le critère ne lit aucun nom. */
function estUneInstanceDeDessin(layer: LayerPourLesDefinitions): boolean {
  return layer.instanceDe?.dessin === true;
}

/** Cas 5 : une instance dont la visibilité est pilotée par une propriété dont le nom dit icône (`Icon-Left#1261:147`). */
function estUneInstanceMontreeParUneIcone(layer: LayerPourLesDefinitions): boolean {
  const propriete = layer.instanceDe?.visibilitePar;
  return typeof propriete === 'string' && motDIconeDansLeNom(propriete.split('#')[0]);
}

/**
 * Les noms de calque que les règles `@icons` du composant citent. `'inconnus'` : les règles ne sont pas lues (lecture refusée, moteur
 * partiel), tout calque qu'une règle pourrait viser est alors traité comme cité. Une liste vide dit qu'aucune règle ne cite de calque.
 */
export type NomsDesIcones = readonly string[] | 'inconnus';

/**
 * Le nom sous lequel une règle `@icons` et son calque se comparent, sans les espaces du début et de la fin : Figma les garde dans un nom
 * de calque, et rien à l'écran ne les montre au designer. Chaque lecteur qui rapproche un calque d'une règle passe par ici.
 */
export const nomDIcone = (nom: string): string => nom.trim();

/**
 * Le calque qu'une règle `@icons` cite : son nom est un nom de la règle (`nomDIcone`), et un texte ou un composant ne peut pas l'être, car la règle
 * désigne le dessin à rendre. Seule définition du kit, lue par C89, C90, C91, la Préparation et `isIconLayer` du socle : un calque cité
 * ne se renomme pas, l'export perdrait l'icône. Avec `'inconnus'`, tout calque d'un type que la règle peut viser est cité.
 */
export function citeParUneRegleDIcone(layer: Pick<LayerPourLesDefinitions, 'nom' | 'type'>, noms: ReadonlySet<string> | 'inconnus'): boolean {
  if (layer.type === 'TEXT' || layer.type === 'COMPONENT' || layer.type === 'COMPONENT_SET') return false;
  return noms === 'inconnus' || noms.has(nomDIcone(layer.nom));
}

/**
 * La définition d'une icône, la seule du kit : un FRAME ou un TEXT n'en est jamais une, quel que soit son nom. Les cinq cas : le nom
 * du composant, la propriété d'échange d'instance, le nom d'un tracé, le composant qui n'est qu'un dessin, la propriété de visibilité.
 */
export function estUneIcone(layer: LayerPourLesDefinitions): boolean {
  if (layer.type === 'FRAME' || layer.type === 'TEXT') return false;
  return estUneIconeCertaine(layer) || estUneInstanceDIcone(layer) || estUneInstanceDeDessin(layer);
}

/**
 * Juger une icône (C66, C67, et l'accusation de C17) : une icône que son nom ou ses propriétés désignent, certaine. Tous les cas sauf le
 * dessin seul et le mot d'icône hors position certaine (`IconButton`) : le dessin seul ne lit aucun nom et prend aussi une pointe de
 * Tooltip ou un logo, qui ne reçoivent ni C66 ni C67 (D1).
 */
export function estUneIconeCertaine(layer: LayerPourLesDefinitions): boolean {
  if (layer.type === 'FRAME' || layer.type === 'TEXT') return false;
  return estUneInstanceDIconeCertaine(layer) || estUneInstancePilotee(layer) || estUnTraceNomme(layer) || estUneInstanceMontreeParUneIcone(layer);
}

/**
 * Mesurer une icône (le contraste de C49, les calques que le relevé visite sous une instance, le seuil d'icône de `gardeLeDessin`) : une
 * icône certaine, ou l'instance d'un composant fait d'un seul dessin. Mesurer un dessin visible n'accuse rien, alors qu'une icône probable
 * par son seul nom (`IconButton`, un bouton) n'est pas mesurée comme une icône. C66 et C67 jugent `estUneIconeCertaine`, jamais celle-ci.
 */
export function estUneIconeMesuree(layer: LayerPourLesDefinitions): boolean {
  return estUneIconeCertaine(layer) || (layer.type !== 'FRAME' && layer.type !== 'TEXT' && estUneInstanceDeDessin(layer));
}

/**
 * Ancien nom de `estUneIconeMesuree`, que le relevé d'Architect lit encore pour choisir les calques à visiter sous une instance. Il ne
 * désigne pas l'icône que C66 et C67 jugent : ceux-ci lisent `estUneIconeCertaine`.
 */
export const estUneIconeJugee = estUneIconeMesuree;

type SurchargePourLesDefinitions = LayerPourLesDefinitions & { readonly instances?: readonly LayerPourLesDefinitions[] };

function parSurcharge(critere: (layer: LayerPourLesDefinitions) => boolean, layer: LayerPourLesDefinitions, surcharge?: SurchargePourLesDefinitions): boolean {
  return critere(layer) || (!!surcharge && (critere(surcharge) || !!surcharge.instances?.some(critere)));
}

/**
 * Le calque qu'une liaison peint est dans une icône certaine : le layer lu, le calque que la surcharge peint, ou l'une des instances
 * entre les deux (`instances`, de la plus externe à la plus interne). Sans surcharge, c'est `estUneIconeCertaine(layer)`.
 */
export function estUneIconeCertaineParSurcharge(layer: LayerPourLesDefinitions, surcharge?: SurchargePourLesDefinitions): boolean {
  return parSurcharge(estUneIconeCertaine, layer, surcharge);
}

/** Le même parcours que `estUneIconeCertaineParSurcharge`, pour mesurer : `estUneIconeMesuree` à la place de l'icône certaine. */
export function estUneIconeMesureeParSurcharge(layer: LayerPourLesDefinitions, surcharge?: SurchargePourLesDefinitions): boolean {
  return parSurcharge(estUneIconeMesuree, layer, surcharge);
}

/**
 * Un tracé peint dans une icône mesurée : le `Vector` d'une instance `arrow-left-long`. Le relevé et C49 le disent icône sans lire son nom,
 * car l'icône est l'instance qui le porte. `dansUneIcone` : un ancêtre du tracé, jusqu'au layer de l'hôte, est une icône mesurée.
 */
export function estUnTraceDeLIcone(layer: Pick<LayerPourLesDefinitions, 'type'>, dansUneIcone: boolean): boolean {
  return dansUneIcone && (layer.type === 'VECTOR' || layer.type === 'BOOLEAN_OPERATION');
}

/**
 * `Ring`, `Focus ring` ou `focus-ring` ; un point ou un tiret bas en tête, la marque Figma d'un layer privé (`.Ring`), ne change pas le nom.
 * Les espaces de bord non plus : Figma les garde, et rien ne les montre au designer.
 */
const NOM_D_ANNEAU = /^[._]?(focus[-_ ]?)?ring$/i;
const NOM_DE_SEPARATEUR = /^[._]?(divider|separator)$/i;

export function estUnNomDAnneau(nom: string): boolean {
  return NOM_D_ANNEAU.test(nom.trim());
}

export function estUnNomDeSeparateur(nom: string): boolean {
  return NOM_DE_SEPARATEUR.test(nom.trim());
}

/**
 * La définition d'un anneau de focus : un layer lié à un token de rôle `ring`, ou nommé `Ring` ou `Focus ring`. `rolesLies` donne le rôle
 * de chaque token que le layer lie, que l'appelant lit dans son catalogue ; sans lui, seul le nom décide.
 */
export function estUnAnneau(layer: Pick<LayerPourLesDefinitions, 'nom'>, rolesLies: readonly string[] = []): boolean {
  return estUnNomDAnneau(layer.nom) || rolesLies.includes('ring');
}

/** Vrai pour `divider`, `ring` et `icon` ; faux pour tout autre rôle, dont le token colore n'importe quel layer. */
export function leNomDuLayerDitLeRole(role: string): boolean {
  return (ROLES_QUI_DESIGNENT_UN_LAYER as readonly string[]).includes(role);
}

/**
 * Le rôle que le layer désigne : `divider` par le nom `Divider` ou `Separator`, `ring` par `Ring` ou `Focus ring`, `icon` par l'instance
 * d'un composant Icon. Un autre layer n'en désigne aucun. Les contrôles de liaison comparent ce rôle à celui du token (Q-F3-3).
 */
export function roleQueLeLayerDesigne(layer: LayerPourLesDefinitions): RoleDeLayer | undefined {
  if (estUnNomDeSeparateur(layer.nom)) return 'divider';
  if (estUnNomDAnneau(layer.nom)) return 'ring';
  if (layer.type !== 'FRAME' && layer.type !== 'TEXT' && estUneInstanceDIconeCertaine(layer)) return 'icon';
  return undefined;
}
