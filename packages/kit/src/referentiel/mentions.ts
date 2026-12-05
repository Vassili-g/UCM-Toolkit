/**
 * Les mentions : la façon unique de citer une variante, un layer, une pièce, une dépendance ou un mode dans un texte destiné au designer.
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
import { sorteDeLImbrique, type SorteDImbrique } from './composition.js';

/** L'encre de la mention : le sujet de l'analyse, une pièce interne, une dépendance, un layer, un mode. */
export type RoleDeMention = 'sujet' | 'piece' | 'dependance' | 'layer' | 'mode';

export type SorteDeMention = 'composant' | 'variante' | 'variantes' | 'piece' | 'dependance' | 'layer' | 'mode';

/**
 * Cinq genres. `nom` est le nom du composant ou du layer, `valeur` une valeur de variante ou un mode, `compte` le segment « 18 variantes »
 * qui déplie la liste, `porteur` une pièce ou une dépendance qui porte le layer, `ellipse` le « … » des porteurs du milieu.
 */
export type GenreDeSegment = 'nom' | 'valeur' | 'compte' | 'porteur' | 'ellipse';

export interface SegmentDeMention {
  genre: GenreDeSegment;
  texte: string;
  /** Le rôle dont le segment prend l'encre : celui de la mention, sauf pour un porteur, qui garde le sien. */
  role: RoleDeMention;
  /** L'identifiant d'un signe de `SIGNES`, posé devant le texte. Absent : aucun signe. */
  signe?: string;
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

/**
 * Cite des variantes d'un jeu, ou le composant seul quand aucune n'est citée.
 *
 * Une variante : ses valeurs, la paire Figma au survol. Plusieurs : les valeurs communes à toutes, puis leur nombre, avec la liste à
 * déplier. Sans valeur commune, « toutes les variantes » quand la citation couvre le jeu entier (rien à déplier), sinon le nombre seul.
 */
export function mentionDeVariantes(jeu: JeuDeMention, variants: readonly VariantDeMention[]): Mention {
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
  if (citees.length === 1) {
    return { sorte: 'variante', role: 'sujet', segments: [nom, ...valeursDe(citees[0]!)], survol: paireDe(citees[0]!) };
  }

  const communes = noms.flatMap((n) => {
    const valeur = citees[0]!.valeurs[n];
    if (valeur === undefined || !citees.every((v) => v.valeurs[n] === valeur)) return [];
    return [segment('valeur', prefixees.has(valeur) ? `${n}=${valeur}` : valeur, 'sujet')];
  });
  const toutLeJeu = distinctes(jeu.variants).length > 0 && citees.length >= distinctes(jeu.variants).length;
  if (communes.length === 0 && toutLeJeu) {
    return { sorte: 'variantes', role: 'sujet', segments: [nom, segment('nom', 'toutes les variantes', 'sujet')] };
  }
  const entrees = citees.map(entree);
  return {
    sorte: 'variantes',
    role: 'sujet',
    segments: [nom, ...communes, segment('compte', `${citees.length} variantes`, 'sujet')],
    liste: { visibles: entrees.slice(0, VARIANTES_MONTREES_AVANT_LE_RESTE), autres: entrees.slice(VARIANTES_MONTREES_AVANT_LE_RESTE) },
  };
}

/**
 * Le signe du kit de chaque type de layer Figma. Les formes simples (rectangle, ellipse, étoile, ligne) prennent `vector` : le kit n'a pas
 * de signe à elles.
 */
export const SIGNES_DES_TYPES_DE_LAYER: Readonly<Record<string, string>> = {
  TEXT: 'text',
  FRAME: 'frame',
  SECTION: 'frame',
  GROUP: 'group',
  INSTANCE: 'instance',
  COMPONENT: 'component',
  COMPONENT_SET: 'component-set',
  SLOT: 'slot',
  VECTOR: 'vector',
  BOOLEAN_OPERATION: 'vector',
  LINE: 'vector',
  ELLIPSE: 'vector',
  RECTANGLE: 'vector',
  POLYGON: 'vector',
  STAR: 'vector',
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
 * Cite les modes d'une combinaison, sans la collection à un seul mode ni celle dont le mode ne change pas le résultat. Rend `null`
 * quand aucun mode ne reste : le texte n'a alors rien à citer. Les collections gardées se lisent au survol.
 */
export function mentionDeMode(combinaison: readonly ModeDeCombinaison[]): Mention | null {
  const gardes = combinaison.filter((m) => m.modesDeLaCollection > 1 && m.changeLeResultat);
  if (gardes.length === 0) return null;
  const collections = gardes.map((m) => m.collection);
  return {
    sorte: 'mode',
    role: 'mode',
    segments: gardes.map((m, i) => segment('valeur', m.mode, 'mode', i === 0 ? 'mode' : undefined)),
    survol: gardes.length === 1 ? `Collection ${collections[0]}` : `Collections ${collections.join(', ')}`,
  };
}
