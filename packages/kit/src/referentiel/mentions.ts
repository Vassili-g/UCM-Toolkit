/**
 * Les mentions : la façon unique de citer une variante, un layer, une pièce, une dépendance, un mode ou un objet de Figma ou du dépôt
 * (champ, rôle, token, variable, collection, scope, valeur en dur, palette, fichier) dans un texte destiné au designer.
 *
 * Ce fichier est la seule source de la règle. `creerMention` du socle dessine ce qu'il rend (rôle, segments, signe du kit par son
 * identifiant, survol, liste dépliable) et ne recalcule rien ; aucun plugin ne met en forme un variant, un layer ou un mode en chaîne.
 * Un séparateur entre deux segments (« › ») et la coupure de ligne entre eux sont l'affaire du rendu, pas des données.
 *
 * Les valeurs d'une variante suivent l'ordre des propriétés de variant du jeu. Le nom d'une propriété précède une valeur quand cette
 * valeur existe dans deux propriétés du jeu (`Type=Default`, `Size=Default`) : la règle se calcule sur le jeu entier, jamais sur les
 * variantes citées, pour qu'une valeur s'écrive pareil dans toutes les cartes.
 *
 * Les porteurs d'un layer se lisent en remontant ses `parent` dans le variant qui le contient. Seule une instance porte : un cadre ou un
 * groupe n'est pas un porteur. Un wrapper (la pièce que l'hôte instancie, `WrapperLu`) porte tous les layers de ses variants.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */
import type { LayerLu, ReleveDeComposant } from '../controles/releve.js';
import { contraste, type Rgb8 } from '../emplois/contraste.js';
import { hexaDeFigma } from '../emplois/couleur.js';
import { SEUILS_PAR_USAGE } from './contraste.js';
import type { Collection } from './architecture.js';
import { collectionUcmReconnue } from './normalisation.js';
import { sorteDeLImbrique, type SorteDImbrique } from './composition.js';

/**
 * L'encre de la mention : le sujet de l'analyse, une pièce interne, une dépendance, un layer, un mode, puis un rôle par objet que la
 * carte de constat cite (champ de Figma, rôle de token, token, variable, collection, scope, valeur en dur, palette, fichier).
 */
export type RoleDeMention =
  | 'sujet' | 'piece' | 'dependance' | 'layer' | 'mode'
  | 'champ' | 'role' | 'token' | 'variable' | 'collection' | 'scope' | 'en-dur' | 'palette' | 'fichier';

export type SorteDeMention =
  | 'composant' | 'variante' | 'variantes' | 'piece' | 'dependance' | 'layer' | 'mode'
  | 'champ' | 'role' | 'token' | 'variable' | 'collection' | 'scope' | 'en-dur' | 'palette' | 'fichier';

/**
 * Sept genres. `nom` est le nom du composant, du layer, d'un champ, d'une palette, d'un scope ou d'un fichier, `valeur` une valeur de
 * variante, un mode, une intensité ou une valeur en dur, `compte` le segment « 18 variantes » qui déplie la liste, `porteur` une pièce ou
 * une dépendance qui porte le layer, `ellipse` le « … » des porteurs du milieu, `collection` le nom d'une collection citée devant ce
 * qu'elle contient, `chemin` le chemin d'un token ou d'une variable, que `parties` découpe.
 */
export type GenreDeSegment = 'nom' | 'valeur' | 'compte' | 'porteur' | 'ellipse' | 'collection' | 'chemin';

/** Ce que la carte dit d'un segment de chemin : écrit à retirer, écrit à garder, ou segment que le constat met en cause. */
export type MarqueDeSegment = 'retire' | 'retenu' | 'cause';

export interface PartieDeChemin {
  texte: string;
  marque?: MarqueDeSegment;
}

export interface SegmentDeMention {
  genre: GenreDeSegment;
  texte: string;
  /** Le rôle dont le segment prend l'encre : celui de la mention, sauf pour un porteur, qui garde le sien. */
  role: RoleDeMention;
  /** L'identifiant d'un signe de `SIGNES`, posé devant le texte. Absent : aucun signe. */
  signe?: string;
  /** Un segment de genre `chemin` : ses niveaux, séparés par « / » à l'écriture, avec leur marque. `texte` est le chemin entier. */
  parties?: readonly PartieDeChemin[];
}

/**
 * Les couleurs d'une mention de palette : le point du cran 500, le fond (ce cran à 20 % sur le fond de carte) et l'encre (le cran le plus
 * foncé des rangs 4 à 0 qui tient 4,5:1 sur ce fond, sinon blanc). Hexadécimal minuscule `#rrggbb`.
 */
export interface CouleursDeMention {
  point: string;
  fond: string;
  encre: string;
}

/** Les variantes d'une mention de plusieurs variantes : les premières, puis le reste que « Voir les N autres » découvre. */
export interface ListeDeMentions {
  visibles: readonly Mention[];
  autres: readonly Mention[];
}

export interface Mention {
  sorte: SorteDeMention;
  role: RoleDeMention;
  segments: readonly SegmentDeMention[];
  /**
   * Le texte du survol. Une variante : la paire Figma complète (`Color=Primary, Variant=Contained`). Un layer aux porteurs abrégés :
   * le chemin complet. Un mode : la collection. Absent : rien à dire de plus.
   */
  survol?: string;
  /** Présente seulement pour plusieurs variantes dont la mention ne dit pas « toutes les variantes ». Une variante seule ne se déplie pas. */
  liste?: ListeDeMentions;
  /** Un rôle de token que la ligne dit attendu : le rendu le tient pour la bonne réponse. */
  attendu?: boolean;
  /** Une palette dont la rampe est connue : ses couleurs. Absent : la mention reste neutre. */
  couleurs?: CouleursDeMention;
}

/** Combien de variantes la liste montre avant « Voir les N autres ». */
export const VARIANTES_MONTREES_AVANT_LE_RESTE = 3;

const ELLIPSE = '…';
const SEPARATEUR_DE_CHEMIN = ' › ';

type ProprieteDeJeu = ReleveDeComposant['proprietes'][number];

/** Ce que la mention lit d'un jeu : un `ReleveDeComposant` s'y conforme tel quel. `variants` est la liste complète du jeu, pas la citation. */
export interface JeuDeMention {
  jeu: { nom: string };
  proprietes: readonly ProprieteDeJeu[];
  variants: readonly VariantDeMention[];
}

export interface VariantDeMention {
  valeurs: Readonly<Record<string, string>>;
}

const proprietesDeVariant = (proprietes: readonly ProprieteDeJeu[]): ProprieteDeJeu[] => proprietes.filter((p) => p.type === 'VARIANT');

/** Les valeurs qui s'écrivent avec le nom de leur propriété : celles qu'au moins deux propriétés de variant du jeu portent. */
export function valeursAPrefixer(proprietes: readonly ProprieteDeJeu[]): Set<string> {
  const proprietaires = new Map<string, number>();
  for (const propriete of proprietesDeVariant(proprietes)) {
    const valeurs = new Set<string>(propriete.valeurs ?? []);
    if (typeof propriete.defaut === 'string') valeurs.add(propriete.defaut);
    for (const valeur of valeurs) proprietaires.set(valeur, (proprietaires.get(valeur) ?? 0) + 1);
  }
  return new Set([...proprietaires].filter(([, n]) => n >= 2).map(([valeur]) => valeur));
}

const segment = (genre: GenreDeSegment, texte: string, role: RoleDeMention, signe?: string): SegmentDeMention =>
  signe === undefined ? { genre, texte, role } : { genre, texte, role, signe };

/** `sansComposant` : les valeurs seules, pour une variante citée sous une ligne Où qui nomme déjà le composant. */
export interface OptionsDeVariantes {
  sansComposant?: boolean;
}

/**
 * Cite des variantes d'un jeu, ou le composant seul quand aucune n'est citée.
 *
 * Une variante : ses valeurs, la paire Figma au survol. Plusieurs : les valeurs communes à toutes, puis leur nombre, avec la liste à
 * déplier. Sans valeur commune, « toutes les variantes » quand la citation couvre le jeu entier (rien à déplier), sinon le nombre seul.
 */
export function mentionDeVariantes(jeu: JeuDeMention, variants: readonly VariantDeMention[], options: OptionsDeVariantes = {}): Mention {
  const noms = proprietesDeVariant(jeu.proprietes).map((p) => p.nom);
  const prefixees = valeursAPrefixer(jeu.proprietes);
  const cle = (variant: VariantDeMention): string => noms.map((nom) => variant.valeurs[nom] ?? '').join('\u0000');
  const distinctes = (liste: readonly VariantDeMention[]): VariantDeMention[] => {
    const vues = new Set<string>();
    return liste.filter((v) => !vues.has(cle(v)) && vues.add(cle(v)));
  };
  const valeursDe = (variant: VariantDeMention): SegmentDeMention[] =>
    noms.flatMap((nom) => {
      const valeur = variant.valeurs[nom];
      if (valeur === undefined) return [];
      return [segment('valeur', prefixees.has(valeur) ? `${nom}=${valeur}` : valeur, 'sujet')];
    });
  const paireDe = (variant: VariantDeMention): string =>
    noms.flatMap((nom) => (variant.valeurs[nom] === undefined ? [] : [`${nom}=${variant.valeurs[nom]}`])).join(', ');
  const entree = (variant: VariantDeMention): Mention => {
    const valeurs = valeursDe(variant);
    const signees = valeurs.length > 0 ? [{ ...valeurs[0]!, signe: 'variant' }, ...valeurs.slice(1)] : valeurs;
    return { sorte: 'variante', role: 'sujet', segments: signees, survol: paireDe(variant) };
  };

  const citees = distinctes(variants);
  if (citees.length === 0) {
    return { sorte: 'composant', role: 'sujet', segments: [segment('nom', jeu.jeu.nom, 'sujet', 'component')] };
  }
  const nom = segment('nom', jeu.jeu.nom, 'sujet', 'variant');
  const enTete = (segments: SegmentDeMention[]): SegmentDeMention[] =>
    options.sansComposant ? [{ ...segments[0]!, signe: 'variant' }, ...segments.slice(1)] : [nom, ...segments];
  if (citees.length === 1) {
    return { sorte: 'variante', role: 'sujet', segments: enTete(valeursDe(citees[0]!)), survol: paireDe(citees[0]!) };
  }

  const communes = noms.flatMap((n) => {
    const valeur = citees[0]!.valeurs[n];
    if (valeur === undefined || !citees.every((v) => v.valeurs[n] === valeur)) return [];
    return [segment('valeur', prefixees.has(valeur) ? `${n}=${valeur}` : valeur, 'sujet')];
  });
  const toutLeJeu = distinctes(jeu.variants).length > 0 && citees.length >= distinctes(jeu.variants).length;
  if (communes.length === 0 && toutLeJeu) {
    return { sorte: 'variantes', role: 'sujet', segments: enTete([segment('nom', 'toutes les variantes', 'sujet')]) };
  }
  const entrees = citees.map(entree);
  return {
    sorte: 'variantes',
    role: 'sujet',
    segments: enTete([...communes, segment('compte', `${citees.length} variantes`, 'sujet')]),
    liste: { visibles: entrees.slice(0, VARIANTES_MONTREES_AVANT_LE_RESTE), autres: entrees.slice(VARIANTES_MONTREES_AVANT_LE_RESTE) },
  };
}

/** Le signe du kit de chaque type de layer Figma : un signe par type, les sept formes simples et la section comprises. */
export const SIGNES_DES_TYPES_DE_LAYER: Readonly<Record<string, string>> = {
  TEXT: 'text',
  FRAME: 'frame',
  SECTION: 'section',
  GROUP: 'group',
  INSTANCE: 'instance',
  COMPONENT: 'component',
  COMPONENT_SET: 'component-set',
  SLOT: 'slot',
  VECTOR: 'vector',
  BOOLEAN_OPERATION: 'boolean',
  LINE: 'line',
  ELLIPSE: 'ellipse',
  RECTANGLE: 'rectangle',
  POLYGON: 'polygon',
  STAR: 'star',
};

/** Le signe d'un type de layer, ou `undefined` pour un type que la table ignore : la mention n'a alors aucun signe. */
export function signeDuTypeDeLayer(type: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(SIGNES_DES_TYPES_DE_LAYER, type) ? SIGNES_DES_TYPES_DE_LAYER[type] : undefined;
}

/**
 * Un composant imbriqué cité seul : une pièce interne prend le rôle `piece`, une dépendance le rôle `dependance`. Un détail, qui n'est
 * ni l'un ni l'autre, prend l'encre de la dépendance.
 */
export function mentionDeComposantImbrique(nom: string, sorte: SorteDImbrique): Mention {
  const role: RoleDeMention = sorte === 'piece-interne' ? 'piece' : 'dependance';
  return { sorte: role, role, segments: [segment('nom', nom, role, 'instance')] };
}

/** Ce que `mentionDeLayer` lit du relevé : les variants de l'hôte et ceux des pièces qu'il instancie. */
export type ReleveDeMention = Pick<ReleveDeComposant, 'variants' | 'wrappers'>;

interface Porteur { nom: string; role: 'piece' | 'dependance' }

const roleDeLaSorte = (sorte: SorteDImbrique): 'piece' | 'dependance' => (sorte === 'piece-interne' ? 'piece' : 'dependance');

/** Les calques du variant ou de la pièce qui contient le layer, et le nom de la pièce quand ce variant est celui d'un wrapper. */
function contexteDuLayer(releve: ReleveDeMention, layer: LayerLu): { calques: Map<string, LayerLu>; wrapper?: string } {
  const groupes = [
    ...releve.variants.map((v) => ({ liste: [...v.layers, ...(v.dansInstances ?? [])], wrapper: undefined as string | undefined })),
    ...(releve.wrappers ?? []).flatMap((w) => w.variants.map((v) => ({ liste: [...(v.layers ?? []), ...(v.dansInstances ?? [])], wrapper: w.nom as string | undefined }))),
  ];
  const groupe = groupes.find((g) => g.liste.some((l) => l === layer || l.id === layer.id));
  return { calques: new Map((groupe?.liste ?? []).map((l) => [l.id, l])), wrapper: groupe?.wrapper };
}

/**
 * Cite un layer : son signe et son nom, précédés de ses porteurs, du plus extérieur au plus proche. Le wrapper qui contient le layer est
 * le premier porteur. Un layer du composant analysé n'a aucun porteur. Au-delà de deux porteurs, la mention garde le premier, « … » et
 * le dernier, et le chemin complet passe au survol.
 */
export function mentionDeLayer(releve: ReleveDeMention, layer: LayerLu): Mention {
  const { calques, wrapper } = contexteDuLayer(releve, layer);
  const porteurs: Porteur[] = [];
  const vus = new Set<string>([layer.id]);
  for (let courant = layer; courant.parent !== null;) {
    const parent = calques.get(courant.parent);
    if (!parent || vus.has(parent.id)) break;
    vus.add(parent.id);
    if (parent.type === 'INSTANCE') {
      const nom = parent.instanceDe?.nom ?? parent.nom;
      porteurs.unshift({ nom, role: roleDeLaSorte(parent.sorte ?? sorteDeLImbrique({ nom, reglesTrouvees: false })) });
    }
    courant = parent;
  }
  if (wrapper !== undefined) porteurs.unshift({ nom: wrapper, role: roleDeLaSorte(sorteDeLImbrique({ nom: wrapper, reglesTrouvees: false })) });

  const segmentDe = (p: Porteur): SegmentDeMention => segment('porteur', p.nom, p.role, 'instance');
  const abrege = porteurs.length > 2;
  const montres = abrege
    ? [segmentDe(porteurs[0]!), segment('ellipse', ELLIPSE, 'layer'), segmentDe(porteurs[porteurs.length - 1]!)]
    : porteurs.map(segmentDe);
  const fin = segment('nom', layer.nom, 'layer', signeDuTypeDeLayer(layer.type));
  const mention: Mention = { sorte: 'layer', role: 'layer', segments: [...montres, fin] };
  return abrege ? { ...mention, survol: [...porteurs.map((p) => p.nom), layer.nom].join(SEPARATEUR_DE_CHEMIN) } : mention;
}

/**
 * Le mode d'une collection dans une combinaison de modes. `modesDeLaCollection` : combien de modes la collection compte ;
 * `changeLeResultat` : le mode choisi change la valeur que le calcul lit, ce que l'appelant sait et que la mention ne devine pas.
 */
export interface ModeDeCombinaison {
  collection: string;
  mode: string;
  modesDeLaCollection: number;
  changeLeResultat: boolean;
}

/**
 * `collectionsNommees` : les collections que la ligne Où de la carte nomme déjà. Sa présence, même vide, choisit la forme de la carte :
 * un mode d'une collection autre que Theme ouvre sa mention par sa collection, sauf si la ligne la nomme. Sans l'option, la mention garde
 * sa forme de P42 (valeurs seules, collections au survol).
 */
export interface OptionsDeMode {
  collectionsNommees?: readonly string[];
}

const COLLECTION_DU_THEME: Collection = 'theme';
const memeCollection = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * Cite les modes d'une combinaison, sans la collection à un seul mode ni celle dont le mode ne change pas le résultat. Rend `null`
 * quand aucun mode ne reste : le texte n'a alors rien à citer. Les collections gardées se lisent au survol.
 */
export function mentionDeMode(combinaison: readonly ModeDeCombinaison[], options: OptionsDeMode = {}): Mention | null {
  const gardes = combinaison.filter((m) => m.modesDeLaCollection > 1 && m.changeLeResultat);
  if (gardes.length === 0) return null;
  const collections = gardes.map((m) => m.collection).filter((collection) => collection !== '');
  const nommees = options.collectionsNommees;
  const segments = gardes.flatMap((m) => {
    const valeur = segment('valeur', m.mode, 'mode');
    const ouvreParLaCollection =
      nommees !== undefined && !memeCollection(m.collection, COLLECTION_DU_THEME) && !nommees.some((n) => memeCollection(n, m.collection));
    return ouvreParLaCollection ? [segment('collection', m.collection, 'mode'), valeur] : [valeur];
  });
  const mention: Mention = {
    sorte: 'mode',
    role: 'mode',
    segments: [{ ...segments[0]!, signe: 'mode' }, ...segments.slice(1)],
  };
  return collections.length === 0 ? mention : { ...mention, survol: collections.length === 1 ? `Collection ${collections[0]}` : `Collections ${collections.join(', ')}` };
}

/** Le champ de Figma et le signe de sa propriété, comme le panneau de Figma la dessine. `fill` et `stroke` prennent un pictogramme, car `usage-fill` et `usage-stroke` laissent leur lecteur peindre la couleur lue. */
export const SIGNES_DES_CHAMPS = {
  fill: 'champ-fill',
  stroke: 'champ-stroke',
  radius: 'radius',
  height: 'height',
  width: 'width',
  padding: 'padding',
  'padding-x': 'padding-x',
  gap: 'gap',
  opacity: 'opacity',
  'couleur du texte': 'usage-texte',
  'couleur de l’icône': 'usage-icone',
  effet: 'usage-effet',
  'épaisseur du stroke': 'stroke-weight',
  'font size': 'font-size',
} as const satisfies Readonly<Record<string, string>>;

export type ChampDeFigma = keyof typeof SIGNES_DES_CHAMPS;

/** Le signe de la propriété qu'ouvre chaque scope, nommé comme Figma l'écrit. « Show in all » garde `scope`, un scope inconnu aussi. */
export const SIGNES_DES_SCOPES: Readonly<Record<string, string>> = {
  'Show in all': 'scope',
  'All fills': SIGNES_DES_CHAMPS.fill,
  'Frame fill': SIGNES_DES_CHAMPS.fill,
  'Shape fill': SIGNES_DES_CHAMPS.fill,
  'Text fill': SIGNES_DES_CHAMPS['couleur du texte'],
  Stroke: SIGNES_DES_CHAMPS.stroke,
  Effects: SIGNES_DES_CHAMPS.effet,
  'Corner radius': SIGNES_DES_CHAMPS.radius,
  'Width and height': SIGNES_DES_CHAMPS.width,
  Gap: SIGNES_DES_CHAMPS.gap,
  'Stroke weight': SIGNES_DES_CHAMPS['épaisseur du stroke'],
  Opacity: SIGNES_DES_CHAMPS.opacity,
  'Font size': SIGNES_DES_CHAMPS['font size'],
};

/** Le signe de couche de chaque collection, lue par `collectionUcmReconnue` (casse, séparateurs, noms anciens). Une collection inconnue prend celui du thème. */
const SIGNES_DES_COLLECTIONS: Readonly<Record<Collection, string>> = {
  primitives: 'couche-primitives',
  brands: 'couche-layout',
  layout: 'couche-layout',
  typography: 'couche-layout',
  utility: 'couche-layout',
  theme: 'couche-theme',
  components: 'couche-components',
};

const signeDeLaCollection = (nom: string): string => SIGNES_DES_COLLECTIONS[collectionUcmReconnue(nom) ?? 'theme'];

/** Un champ de Figma : le signe de sa propriété, puis son nom. */
export function mentionDeChamp(champ: ChampDeFigma): Mention {
  return { sorte: 'champ', role: 'champ', segments: [segment('nom', champ, 'champ', SIGNES_DES_CHAMPS[champ])] };
}

/** Le rôle d'un token : le dernier segment de ce qu'on lui passe (`Button/Primary/background` donne `background`). `attendu` : la ligne le donne pour la bonne réponse. */
export function mentionDeRole(chemin: string, options: { attendu?: boolean } = {}): Mention {
  const mention: Mention = { sorte: 'role', role: 'role', segments: [segment('nom', chemin.split('/').pop() ?? chemin, 'role')] };
  return options.attendu ? { ...mention, attendu: true } : mention;
}

/**
 * Marque un seul niveau du chemin, par son rang ou par son texte. Un texte écrit à plusieurs niveaux désigne le dernier, celui du rôle.
 * Sans marque, le chemin est écrit tel quel.
 */
export type MarquesDeChemin = Partial<Record<MarqueDeSegment, string | number>>;

function segmentDeChemin(chemin: string, role: RoleDeMention, signe: string | undefined, marques: MarquesDeChemin): SegmentDeMention {
  const textes = chemin.split('/');
  const rangMarque = (marque: string | number | undefined): number => (typeof marque === 'number' ? marque : marque === undefined ? -1 : textes.lastIndexOf(marque));
  const parties = textes.map((texte, rang): PartieDeChemin => {
    const marque = (['retire', 'retenu', 'cause'] as const).find((m) => rangMarque(marques[m]) === rang);
    return marque === undefined ? { texte } : { texte, marque };
  });
  return { ...segment('chemin', chemin, role, signe), parties };
}

/** Un token du composant : le signe de Components, puis le chemin entier, qui commence par le composant. */
export function mentionDeToken(chemin: string, marques: MarquesDeChemin = {}): Mention {
  return { sorte: 'token', role: 'token', segments: [segmentDeChemin(chemin, 'token', 'couche-components', marques)] };
}

/**
 * Une variable : sa collection (signe de sa couche), puis son chemin. `sansCollection` quand la ligne Où nomme déjà la collection : le
 * chemin seul garde alors le signe de la couche.
 */
export function mentionDeVariable(collection: string, chemin: string, options: { sansCollection?: boolean; marque?: MarquesDeChemin } = {}): Mention {
  const marques = options.marque ?? {};
  const signe = signeDeLaCollection(collection);
  const segments = options.sansCollection
    ? [segmentDeChemin(chemin, 'variable', signe, marques)]
    : [segment('collection', collection, 'variable', signe), segmentDeChemin(chemin, 'variable', undefined, marques)];
  return { sorte: 'variable', role: 'variable', segments };
}

/** Une collection : le signe de sa couche, puis son nom. */
export function mentionDeCollection(nom: string): Mention {
  return { sorte: 'collection', role: 'collection', segments: [segment('nom', nom, 'collection', signeDeLaCollection(nom))] };
}

/** Un scope de variable : le signe de la propriété qu'il ouvre, puis son nom. */
export function mentionDeScope(nom: string): Mention {
  return { sorte: 'scope', role: 'scope', segments: [segment('nom', nom, 'scope', SIGNES_DES_SCOPES[nom] ?? 'scope')] };
}

/** Une valeur écrite dans le layer, sans variable : le signe `en-dur`, puis la valeur. */
export function mentionDeValeurEnDur(valeur: string): Mention {
  return { sorte: 'en-dur', role: 'en-dur', segments: [segment('valeur', valeur, 'en-dur', 'en-dur')] };
}

/** Un fichier du dépôt, par son chemin (`ucm.config.json`, un contrat). */
export function mentionDeFichier(chemin: string): Mention {
  return { sorte: 'fichier', role: 'fichier', segments: [segment('nom', chemin, 'fichier', 'fichier')] };
}

/** Le fond d'une carte de constat, sur lequel l'encre d'une palette se mesure. Le socle le pose dans `--surface-carte`. */
export const FOND_DE_CARTE = '#2c2c2c';
/** Part du cran 500 dans le fond d'une mention de palette. */
const PART_DU_CRAN_DANS_LE_FOND = 0.2;
const RANG_DU_CRAN_500 = 5;
const BLANC = '#ffffff';

const rgb8DeHexa = (hexa: string): Rgb8 => [1, 3, 5].map((debut) => parseInt(hexa.slice(debut, debut + 2), 16)) as unknown as Rgb8;
const hexaDeRgb8 = (couleur: Rgb8): string => hexaDeFigma({ r: couleur[0] / 255, g: couleur[1] / 255, b: couleur[2] / 255 });

/** Les couleurs d'une palette citée, d'après sa rampe (hexadécimal, du plus clair au plus foncé, cran 500 au rang 5). `undefined` sans rampe complète. */
function couleursDeLaPalette(rampe: readonly string[] | undefined): CouleursDeMention | undefined {
  if (rampe === undefined || rampe.length <= RANG_DU_CRAN_500) return undefined;
  const point = rampe[RANG_DU_CRAN_500]!;
  const base = rgb8DeHexa(FOND_DE_CARTE);
  const cran = rgb8DeHexa(point);
  const fond = hexaDeRgb8(base.map((canal, i) => Math.round(cran[i]! * PART_DU_CRAN_DANS_LE_FOND + canal * (1 - PART_DU_CRAN_DANS_LE_FOND))) as unknown as Rgb8);
  const surLeFond = rgb8DeHexa(fond);
  const encre = [4, 3, 2, 1, 0].map((rang) => rampe[rang]).find((c) => c !== undefined && contraste(rgb8DeHexa(c), surLeFond) >= SEUILS_PAR_USAGE.texte) ?? BLANC;
  return { point, fond, encre };
}

/** Les deux intensités d'une palette de la structure UCM. */
export type IntensiteDePalette = 'Soft' | 'Vivid';

/** Une palette : son nom, et son intensité en second segment quand elle compte. Avec la rampe, les couleurs de la mention. */
export function mentionDePalette(nom: string, options: { rampe?: readonly string[]; intensite?: IntensiteDePalette } = {}): Mention {
  const segments = [segment('nom', nom, 'palette'), ...(options.intensite === undefined ? [] : [segment('valeur', options.intensite, 'palette')])];
  const couleurs = couleursDeLaPalette(options.rampe);
  return couleurs === undefined ? { sorte: 'palette', role: 'palette', segments } : { sorte: 'palette', role: 'palette', segments, couleurs };
}
