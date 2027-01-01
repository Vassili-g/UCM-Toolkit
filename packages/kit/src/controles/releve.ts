import type { SorteDImbrique } from '../referentiel/composition.js';
import type { LayerPourLesDefinitions } from '../referentiel/layers.js';
import { formeReconnue } from '../referentiel/reconnaissance.js';

/** Les faits lus dans Figma avant tout jugement sur un composant. */

export interface PeintureLue {
  champ: 'fills' | 'strokes';
  indice: number;
  type: string;
  visible: boolean;
  opacite: number;
  blendMode: string;
  couleur?: { r: number; g: number; b: number; a: number };
}

export interface LiaisonLue {
  champ: string;
  indice?: number;
  plage?: { debut: number; fin: number };
  porteur: string;
  /** Le layer de l'instance que la surcharge lie, quand ce n'est pas l'instance elle-même : `porteur` reste l'instance, seule lue. */
  surcharge?: {
    id: string; nom: string; type: string;
    /** Les instances entre le layer lu et le calque peint, de la plus externe à la plus interne, sans l'un ni l'autre. Absentes : le relevé ne les a pas lues. */
    instances?: LayerPourLesDefinitions[];
    /** Le rang du calque peint parmi les calques de l'instance qui ont le même chemin (noms des instances entre elle et lui, puis son nom), dans l'ordre du dessin, masqués et non liés compris. Absent : l'instance n'a pas été parcourue. */
    rang?: number;
    /**
     * Les peintures (`fills`, `strokes`) du calque que la surcharge lie : le relevé ne descend pas sous la frontière de l'instance, et
     * C50 comme le contraste jugent ce qui s'y dessine. Absentes : non lues, ce qui ne dit pas « sans peinture ».
     */
    peintures?: PeintureLue[];
    /** L'épaisseur du contour du calque que la surcharge lie. Absente : non lue. */
    strokeWeight?: number;
  };
  /**
   * `composant-principal` : la liaison vient du composant principal de l'instance, sans changement. `instance` : l'hôte la pose ou la change.
   * `style` : le style appliqué au calque (`textStyleId`, `fillStyleId`, `strokeStyleId`) lie ce champ à cette variable ; le calque ne l'a pas liée lui-même.
   * `homologue-introuvable` : le calque cible ne correspond à aucun calque lu dans le composant principal.
   * Absente : l'origine n'est pas lue, la liaison se juge comme celle d'un layer de l'hôte.
   */
  provenance?: 'composant-principal' | 'instance' | 'style' | 'homologue-introuvable';
  /** La variable liée ne s'est pas lue : seul `variable.id` est sûr, `cle`, `nom` et `collection` sont vides. */
  illisible?: true;
  /** Une suppression prouvée conserve les faits lus de la variable ; `introuvable` et `refusee` accompagnent `illisible`. */
  lecture?: 'supprimee' | 'introuvable' | 'refusee';
  variable: {
    id: string; cle: string; nom: string; collection: string; distante: boolean;
    /** La clé publiée de la collection d'une variable distante, tirée de son identifiant. Absente pour une variable locale ou quand l'identifiant n'en porte pas. */
    collectionCle?: string;
  };
}

/** Une peinture et la variable qui la lie ; `liaison` nulle dit que la peinture n'est liée à aucune variable (lu, jamais déduit d'un champ absent). */
export interface PeintureEtLiaison {
  peinture: PeintureLue;
  liaison: LiaisonLue | null;
}

/**
 * Un emplacement d'une instance de pièce ou de dépendance où la peinture posée diffère de celle du calque que le composant placé lui
 * attribue (P22, 8.3 ; F20) : la même place dans le maître, ou le maître du composant échangé. `attendue` nul : le maître n'a pas de
 * peinture à cet indice. Seuls les emplacements que `peintureDInstanceChangee` juge changés s'y trouvent.
 */
export interface PeintureDInstance {
  /** Le calque peint, sous l'instance ou l'instance elle-même. */
  calque: { id: string; nom: string; type: string };
  champ: 'fills' | 'strokes';
  indice: number;
  posee: PeintureEtLiaison;
  attendue: PeintureEtLiaison | null;
  /**
   * Vrai quand l'emplacement garde la peinture du maître : `etatDeLaPeintureDInstance` le dit `inchangee`. Absent : l'emplacement est changé.
   * Seul C92 lit les emplacements inchangés, et seulement ceux d'une icône certaine.
   */
  inchangee?: true;
  /**
   * Le nom du composant de l'icône (le nom du jeu) quand le calque est un tracé sous une icône posée dans une pièce : le relevé le garde pour
   * l'emplacement changé comme pour l'inchangé, et C92 le lit pour reconnaître le token de l'icône après un échange de glyphe.
   */
  icone?: string;
  /** Un texte à plusieurs peintures : la plage que l'emplacement vise. Absente : le calque entier, au champ et à l'indice donnés. */
  plage?: { debut: number; fin: number };
}

/**
 * Un emplacement de l'inventaire de Préparation (P31, 3.21) : une peinture unie et visible d'un calque sous l'instance d'une pièce posée,
 * changée ou non, que `etat` dit. `etat` vaut `inconnue` quand la liaison de la peinture ne se lit pas. À la différence de `peinturesDInstance`,
 * seul C88 et C92 lisent celle-ci : cet inventaire ne porte jamais `inchangee`, que C92 réserve aux tracés d'icône.
 */
export interface EmplacementInventorie extends PeintureDInstance {
  etat: 'changee' | 'inchangee' | 'inconnue';
}

/**
 * Pourquoi la comparaison d'une instance à son maître n'a pas lu un calque ou l'instance entière (P31, 3.24). `plafond-instance` : l'instance dépasse 500 calques
 * comparés. `plafond-releve` : le relevé a déjà comparé 10 000 calques sous les instances. `maitre-illisible` : le composant d'une instance imbriquée ne s'est pas
 * lu. `enfants-illisibles` : Figma a refusé la liste des calques d'un nœud. `peinture-illisible` : Figma a refusé une peinture ou sa liaison.
 */
export type CauseDeNonLu = 'plafond-instance' | 'plafond-releve' | 'maitre-illisible' | 'enfants-illisibles' | 'peinture-illisible';

/** Une lecture que la comparaison n'a pas faite sous l'instance d'une pièce posée : sa cause, le motif de Figma ou du plafond, et le calque refusé quand c'en est un. */
export interface NonLuSousInstance {
  cause: CauseDeNonLu;
  /** Le calque que Figma a refusé, de l'instance ou de son maître ; absent quand l'instance entière n'est pas lue. */
  calque?: string;
  motif: string;
}

export interface LayerLu {
  id: string;
  nom: string;
  type: string;
  parent: string | null;
  visible: boolean;
  opacite: number;
  /** Absents d'un relevé ancien qui ne lisait pas ces propriétés du layer. */
  blendMode?: string;
  flouArrierePlan?: boolean;
  /**
   * Vrai quand le layer porte au moins un effet non masqué (ombre, flou), faux quand `effects` ne contient aucun effet visible. Absent :
   * non lu, donc compté comme un effet. Aucun contrôle ne conclut « sans effet » sur une valeur non lue (C93).
   */
  effetVisible?: boolean;
  /** La valeur de `clipsContent` : le layer découpe ce qui dépasse. Absente : non lue, ce qui compte comme une découpe (C93). */
  decoupe?: boolean;
  dimensions: { x: number; y: number; largeur: number; hauteur: number };
  /**
   * Les rayons des coins, en pixels : haut gauche, haut droit, bas droit, bas gauche, liés ou non à une variable. Absents : le
   * relevé ne les a pas lus ou le layer n'a pas de coin, et la preuve du fond lit des coins droits (D17).
   */
  rayons?: readonly [number, number, number, number];
  /**
   * Vrai quand Figma a refusé la lecture d'un rayon de coin (manquée `cornerRadius` ou d'un coin) : `rayons` est alors absent sans que
   * le layer ait des coins droits. La preuve du fond en fait une couverture `inconnue`, jamais un fond complet (D17).
   */
  rayonsIllisibles?: true;
  peintures: PeintureLue[];
  /**
   * Les modes que le calque pose lui-même (`explicitVariableModes`), par nom de collection comme `modesEffectifs`, ou
   * par identifiant quand deux collections portent ce nom. Absent : le calque
   * n'en pose aucun, ou la lecture a levé ; il suit alors le variant. Un mode posé sur un ancêtre s'hérite : C49 remonte la chaîne
   * des `parent`, sans la racine du variant, dont les modes sont `modesEffectifs` (D18).
   */
  modesExplicites?: Record<string, string>;
  strokeWeight?: number;
  liaisons: LiaisonLue[];
  valeursEnDur: { champ: string; valeur: number }[];
  texte?: {
    style: string | null;
    /** Le texte porte plusieurs text styles : `style` vaut alors `null`, sans que le texte soit sans style. Absent : le lecteur ne l'a pas lu. */
    stylesMixtes?: boolean;
    /** La valeur de `TextNode.autoRename` : vrai quand Figma renomme le calque d'après son texte. Absent : le lecteur ne l'a pas lue. */
    autoRename?: boolean;
    /** Le contenu entier du texte (`TextNode.characters`), que C104 compare d'un variant à l'autre et cite coupé à 200 caractères. Absent quand le lecteur ne l'a pas lu. */
    contenu?: string;
    plages: { debut: number; fin: number; fontSize: number; fontWeight: number; peintures: PeintureLue[]; liaisons: LiaisonLue[] }[];
  };
  /** La copie de `componentPropertyReferences` du calque, références complètes avec leur suffixe `#…`. Absente : non lue, refusée ou vide. */
  references?: { characters?: string; visible?: string; mainComponent?: string };
  /** Vrai quand `layoutMode` vaut autre chose que `NONE`, faux quand il vaut `NONE`. Absent : non lu, ou sans objet pour ce type de calque. */
  autoLayout?: boolean;
  /** Posée sur le layer d'une instance de composant imbriqué ; les liaisons de ses descendants se jugent avec la sorte de l'instance la plus proche. */
  sorte?: SorteDImbrique;
  /**
   * Les emplacements où l'hôte a changé la peinture d'une dépendance ou d'une pièce posée sur ce layer (8.3). Absent : aucun
   * emplacement changé, ou le relevé ne les a pas lus ; la lecture refusée est une manquée.
   */
  peinturesDInstance?: PeintureDInstance[];
  /** Les champs que l'entrée de `overrides` de cette instance cite pour elle-même. Absent : non lu, jamais une liste vide. */
  champsSurcharges?: readonly string[];
  /** Tailles sans liaison citées par les surcharges internes. Absent : non lu. Le dessin du calque porte les gardes de C29. */
  taillesDInstance?: {
    calque: Pick<LayerLu, 'id' | 'nom' | 'type' | 'peintures' | 'effetVisible' | 'decoupe'>;
    champ: string;
    valeur: number;
  }[];
  /**
   * Toutes les peintures unies et visibles sous l'instance d'une pièce posée, ou d'une icône certaine, changées ou non, hors celles d'une
   * dépendance imbriquée qui possède ses couleurs (P31, 3.21). Elle est distincte de `peinturesDInstance` et de `VariantLu.dansInstances` : la Préparation
   * la lit pour dresser l'index des emplacements, sans filtre sur « changé au maître ». Absent : non lue, ou instance sans peinture.
   */
  inventaireDInstance?: EmplacementInventorie[];
  /**
   * Ce que la comparaison de cette instance n'a pas lu (P31, 3.24), seulement pour une instance dont le relevé dresse l'inventaire. Ses peintures lues restent dans
   * `inventaireDInstance` ; ce qui n'a pas été lu n'a pas de ligne et n'est jamais compté comme relié. Absent : tout a été lu, ou le relevé ne dresse pas l'inventaire
   * (voir `lecture.emplacementsLus`).
   */
  nonLuSousInstance?: NonLuSousInstance[];
  instanceDe?: {
    cle: string; nom: string; distante: boolean; pilotee: string | null;
    /** Les valeurs que l'instance donne aux propriétés de variant de son composant (`Size` vaut `Small`). Absentes : le lecteur ne les a pas lues, et aucun contrôle ne les juge. */
    valeurs?: Record<string, string>;
    /** Les deux faits de `LayerPourLesDefinitions.instanceDe` qui font d'une instance une icône sans nom d'icône ; absents, le lecteur ne les a pas lus. */
    dessin?: boolean;
    visibilitePar?: string | null;
    /** `isExposedInstance` du layer : vrai quand le choix de l'icône se fait depuis chaque instance de l'hôte (« Nested instances »). Absent : le lecteur ne l'a pas lu. */
    exposee?: boolean;
    /** Vrai quand le composant de l'instance (son jeu s'il en a un, sinon lui seul) déclare au moins une propriété INSTANCE_SWAP, faux quand il n'en déclare aucune. Absent : le lecteur ne l'a pas lu. */
    declareUnEchange?: boolean;
    /**
     * Les textes que l'hôte écrit dans cette instance par une propriété de texte du composant posé (`Label#9:0` vaut « Fermer ») : valeur différente du défaut,
     * montrée par un texte visible (C104). Lus seulement quand `exposee` vaut faux. Absents : aucun, ou le lecteur ne les a pas lus.
     */
    textesPoses?: readonly { readonly propriete: string; readonly valeur: string }[];
  };
}

export interface VariantLu {
  id: string;
  nom: string;
  valeurs: Record<string, string>;
  layers: LayerLu[];
  /**
   * Les calques que le relevé lit sous les instances du variant (D31) : les textes visibles, les icônes visibles, leurs ancêtres
   * jusqu'au layer de l'instance, et les frères de ces ancêtres qui peuvent peindre dessous. Leur `parent` est le layer d'une instance
   * de `layers` ou un autre de ces calques. Seul C49 les mesure, sur la preuve du fond qui monte jusqu'aux layers de l'hôte ; aucun
   * autre contrôle ne les lit, car leurs liaisons et leurs noms sont ceux d'un composant que l'hôte n'a pas dessiné. Absent : le
   * relevé ne lit pas sous les instances.
   */
  dansInstances?: LayerLu[];
  modesEffectifs: Record<string, string>;
}

/**
 * Le propriétaire d'une pièce que le composant instancie, jeu de variants ou composant seul. Les variants gardent leurs
 * layers sans rejoindre la matrice de l'hôte. Leurs tokens appartiennent à l'hôte.
 */
export interface WrapperLu {
  id: string;
  cle: string;
  nom: string;
  proprietes: ReleveDeComposant['proprietes'];
  /**
   * Vrai quand l'instance du wrapper a `isExposedInstance` dans au moins un variant de l'hôte : ses propriétés se choisissent depuis l'hôte.
   * Faux quand toutes les lectures disent faux. `'inconnu'` quand une lecture lève ou ne rend pas de booléen, sans lecture qui dise vrai.
   * Absent : le relevé ne l'a pas lu, comme `'inconnu'`. Le relevé d'Architect le remplit toujours.
   */
  expose?: boolean | 'inconnu';
  /**
   * Vrai quand le composant du wrapper vient d'une library (`remote`), faux quand il est local au fichier. Absent : la lecture ne l'a pas donné, et le wrapper
   * ne vaut pas pour un maître local (P31, 3.22) : une écriture dans un maître ne s'appuie que sur un fait lu.
   */
  distante?: boolean;
  variants: {
    id: string; nom: string; valeurs: Record<string, string>; liaisons: LiaisonLue[];
    /** Absents d'un ancien relevé qui gardait seulement les liaisons de la pièce. */
    layers?: LayerLu[];
    modesEffectifs?: Record<string, string>;
    dansInstances?: LayerLu[];
  }[];
}

export interface ReleveDeComposant {
  version: 1;
  jeu: { cle: string; id: string; nom: string };
  proprietes: { nom: string; type: 'VARIANT' | 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP'; valeurs?: string[]; defaut: string | boolean }[];
  variants: VariantLu[];
  /** Absent d'un relevé qui ne lit pas les wrappers : il reste lisible, sans leurs liaisons. */
  wrappers?: WrapperLu[];
  lecture: {
    layersLus: number;
    layersNonLus: number | 'inconnu';
    variantsNonLus: string[];
    manquees: { layer?: string; champ?: string; motif: string }[];
    /**
     * Vrai quand le lecteur a dressé l'inventaire des peintures sous chaque instance de pièce posée et consigné dans `nonLuSousInstance` celles qu'il n'a pas lues
     * (P31, 3.24). Absent d'un relevé ancien : la couverture des emplacements est alors inconnue, jamais complète.
     */
    emplacementsLus?: true;
  };
  espaceDeCouleur: 'srgb' | 'display-p3';
}

/** Les layers de l'hôte puis des pièces, avec les calques lus sous leurs instances, sans mêler leurs matrices. */
export function* calquesDuReleve(releve: ReleveDeComposant): Generator<LayerLu> {
  for (const variants of [releve.variants, ...(releve.wrappers ?? []).map((piece) => piece.variants)]) {
    for (const variant of variants) {
      yield* variant.layers ?? [];
      yield* variant.dansInstances ?? [];
    }
  }
}

/** Un propriétaire de calques, l'hôte ou le maître local d'une pièce, avec les calques que ses variants dessinent eux-mêmes. */
export interface CalquesPropres {
  /** Le nom du composant hôte, ou celui de la pièce. Deux pièces distinctes peuvent le partager : `identifiant` les distingue. */
  proprietaire: string;
  /**
   * La clé du propriétaire dans l'identifiant de ses constats : le nom de l'hôte, l'identifiant du maître de la pièce. Deux propriétaires n'en
   * partagent pas : le nom de l'hôte qui serait l'identifiant d'une pièce reçoit le préfixe `hote:`.
   */
  identifiant: string;
  /** L'identifiant du maître de la pièce (`WrapperLu.id`) ; absent pour l'hôte. C'est la clé des lectures par pièce, que `identifiant` ne porte pas toujours seul. */
  idDeLaPiece?: string;
  variants: { id: string; nom: string; layers: LayerLu[]; tous: LayerLu[] }[];
}

/**
 * La portée commune des contrôles de calques (P37) : par propriétaire, l'hôte puis chaque pièce, les calques de ses variants, masqués
 * compris, sans la racine du variant, sans `dansInstances` et sans ce qui est posé sous une instance, qui reste un calque propre.
 * Un maître de pièce présent plusieurs fois dans `wrappers` rend un seul propriétaire. `tous` garde le variant entier, racine comprise.
 */
export function calquesPropresDuReleve(releve: ReleveDeComposant): CalquesPropres[] {
  const propres = (layers: readonly LayerLu[]): LayerLu[] => {
    const parId = new Map(layers.map((l) => [l.id, l]));
    const sousUneInstance = (layer: LayerLu): boolean => {
      const vus = new Set<string>();
      for (let a = layer.parent === null ? undefined : parId.get(layer.parent); a !== undefined && !vus.has(a.id); a = a.parent === null ? undefined : parId.get(a.parent)) {
        if (a.type === 'INSTANCE') return true;
        vus.add(a.id);
      }
      return false;
    };
    return layers.filter((l) => l.parent !== null && !sousUneInstance(l));
  };
  const lire = (variants: readonly { id: string; nom: string; layers?: LayerLu[] }[]): CalquesPropres['variants'] =>
    variants.map((v) => ({ id: v.id, nom: v.nom, layers: propres(v.layers ?? []), tous: v.layers ?? [] }));
  // Le nom d'un composant est libre, l'identifiant d'une pièce vient de Figma : un hôte nommé comme une pièce prend un préfixe jusqu'à ne plus la rencontrer.
  const idsDesPieces = new Set((releve.wrappers ?? []).map((piece) => piece.id));
  let identifiantDeLHote = releve.jeu.nom;
  while (idsDesPieces.has(identifiantDeLHote)) identifiantDeLHote = `hote:${identifiantDeLHote}`;
  const proprietaires: CalquesPropres[] = [{ proprietaire: releve.jeu.nom, identifiant: identifiantDeLHote, variants: lire(releve.variants) }];
  const vues = new Set<string>();
  for (const piece of releve.wrappers ?? []) {
    if (vues.has(piece.id)) continue;
    vues.add(piece.id);
    proprietaires.push({ proprietaire: piece.nom, identifiant: piece.id, idDeLaPiece: piece.id, variants: lire(piece.variants) });
  }
  return proprietaires;
}

/** Une peinture se voit quand elle n'est pas masquée et que son opacité n'est pas nulle. */
export function peintureVisible(p: { readonly visible?: boolean; readonly opacity?: number; readonly opacite?: number }): boolean {
  return p.visible !== false && (p.opacity ?? p.opacite ?? 1) > 0;
}

/** Les liaisons que le layer porte sur ses propres champs : sans celles qu'une surcharge pose dans son instance. */
export function liaisonsPropres(layer: Pick<LayerLu, 'liaisons'>): LiaisonLue[] {
  return layer.liaisons.filter((liaison) => !liaison.surcharge);
}

/**
 * Le relevé a lu tous les variants et tous les calques du jeu. Un relevé borné (`variantsNonLus` ou `layersNonLus` non vides) ne décrit qu'une
 * partie du composant : un contrôle qui juge un calque par ses homologues d'autres variants, ou qui écrit sur eux, ne peut pas conclure. Seule
 * définition du kit, lue par les oublis, le nommage des calques et la Préparation.
 */
export function lectureComplete(releve: Pick<ReleveDeComposant, 'lecture'>): boolean {
  return releve.lecture.variantsNonLus.length === 0 && releve.lecture.layersNonLus === 0;
}

/** Une lecture a échoué sur ce champ de ce layer : ce qu'il porte dans le relevé n'est pas un fait. */
export function lectureManquee(releve: Pick<ReleveDeComposant, 'lecture'>, layerId: string, champ: string): boolean {
  return releve.lecture.manquees.some((manquee) => manquee.layer === layerId && manquee.champ === champ);
}

/**
 * Les layers que le designer voit : le layer et tous ses ancêtres sont visibles.
 * `LayerLu.visible` ne porte que la visibilité propre ; un layer sous un parent
 * masqué reste donc `visible: true` dans le relevé. Tout contrôle qui juge ce
 * que le designer voit (accessibilité, typographie, et les lecteurs qui
 * suivront) passe par cette règle. Un parent absent du variant ne masque pas ;
 * un cycle de `parent` s'arrête au premier layer déjà rencontré.
 */
export function layersVisiblesDuVariant(variant: VariantLu): LayerLu[] {
  const parId = new Map(variant.layers.map((l) => [l.id, l]));
  const verdicts = new Map<string, boolean>();
  const estVisible = (layer: LayerLu): boolean => {
    const chaine: LayerLu[] = [];
    const vus = new Set<string>();
    let courant: LayerLu | undefined = layer;
    let resultat = true;
    while (courant) {
      const connu = verdicts.get(courant.id);
      if (connu !== undefined) { resultat = connu; break; }
      if (vus.has(courant.id)) break;
      vus.add(courant.id);
      chaine.push(courant);
      if (!courant.visible) { resultat = false; break; }
      courant = courant.parent === null ? undefined : parId.get(courant.parent);
    }
    // Un verdict masqué vaut pour toute la chaîne parcourue : chaque layer qu'elle contient est le masqué ou l'un de ses descendants.
    for (const l of chaine) verdicts.set(l.id, resultat);
    return resultat;
  };
  return variant.layers.filter(estVisible);
}

/**
 * `chemin` : les noms depuis la racine du variant (racine exclue), sous leur forme reconnue. `noms` : les mêmes niveaux, tels que Figma les
 * écrit, pour les dire au designer. `rang` : celui du calque parmi ses homonymes de même parent. `cle` : le chemin avec le rang de chaque
 * niveau, donc la place exacte du calque.
 */
export interface IdentiteDeCalque { chemin: readonly string[]; noms: readonly string[]; rang: number; cle: string }

const identites = new WeakMap<VariantLu, { layers: readonly LayerLu[]; taille: number; parId: Map<string, IdentiteDeCalque> }>();

/**
 * L'identité d'un calque dans son variant (D16) : les noms depuis la racine du variant, racine exclue, puis son rang parmi ses
 * homonymes de même parent. Deux calques de deux variants occupent la même place quand leur `cle` est égale : C21 et C64 les disent
 * homologues par `cle`, la propagation (C24, C81) par `chemin`, parce qu'elle pose une question quand deux homonymes partagent un chemin.
 * Le rang se compte sur tous les enfants lus, masqués ou non : masquer un autre calque ne change pas cette identité. Les noms se
 * comparent par `formeReconnue`. Un calque sans parent est lui-même la racine : il garde son nom dans son identité. Un parent absent du
 * variant, ou un cycle de parents, arrête le chemin.
 */
export function identiteDuCalque(variant: VariantLu, layer: LayerLu): IdentiteDeCalque {
  let lu = identites.get(variant);
  if (!lu || lu.layers !== variant.layers || lu.taille !== variant.layers.length) {
    lu = { layers: variant.layers, taille: variant.layers.length, parId: identitesDuVariant(variant) };
    identites.set(variant, lu);
  }
  return lu.parId.get(layer.id) ?? { chemin: [formeReconnue(layer.nom)], noms: [layer.nom], rang: 0, cle: JSON.stringify([[formeReconnue(layer.nom), 0]]) };
}

function identitesDuVariant(variant: VariantLu): Map<string, IdentiteDeCalque> {
  const parId = new Map(variant.layers.map((l) => [l.id, l]));
  const rangs = new Map<string, number>();
  const rangDe = new Map<string, number>();
  for (const layer of variant.layers) {
    const frere = JSON.stringify([layer.parent, formeReconnue(layer.nom)]);
    const rang = rangs.get(frere) ?? 0;
    rangs.set(frere, rang + 1);
    rangDe.set(layer.id, rang);
  }
  const niveau = (layer: LayerLu): [string, number, string] => [formeReconnue(layer.nom), rangDe.get(layer.id) ?? 0, layer.nom];
  const resultat = new Map<string, IdentiteDeCalque>();
  for (const layer of variant.layers) {
    const niveaux = [niveau(layer)];
    const vus = new Set([layer.id]);
    let parent = layer.parent === null ? undefined : parId.get(layer.parent);
    // La racine du variant (calque sans parent) n'entre pas dans le chemin de ses descendants.
    while (parent && parent.parent !== null && !vus.has(parent.id)) {
      vus.add(parent.id);
      niveaux.unshift(niveau(parent));
      parent = parId.get(parent.parent);
    }
    resultat.set(layer.id, {
      chemin: niveaux.map(([nom]) => nom), noms: niveaux.map(([, , ecrit]) => ecrit), rang: niveaux[niveaux.length - 1][1],
      cle: JSON.stringify(niveaux.map(([nom, rang]) => [nom, rang])),
    });
  }
  return resultat;
}

/** Où `Appliquer` écrit un emplacement : le calque d'instance lui-même, jamais le composant principal que l'instance reprend. */
export interface DestinationDEcriture {
  /** L'identifiant Figma du calque d'instance (`I<instance>;<calque>`), qui garde la chaîne des instances. */
  layer: string;
  champ: 'fills' | 'strokes';
  indice: number;
  plage?: { debut: number; fin: number };
}

/**
 * Un emplacement peint sous une instance de l'hôte (P31, 3.21) : le propriétaire, le variant hôte, l'occurrence, le calque peint, le champ, l'indice
 * ou la plage, les valeurs d'axes et la destination d'écriture. La Préparation, le retour de préparation et l'appariement le lisent ; aucun ne
 * relit les layers.
 */
export interface EmplacementDuReleve {
  /** `CalquesPropres.identifiant` : le nom de l'hôte, ou l'identifiant du wrapper quand `maitre` est posé. */
  proprietaire: string;
  /** Le wrapper dont le maître local porte le calque (P31, 3.22). Absent pour un emplacement de l'hôte. */
  maitre?: MaitreDeLEmplacement;
  variant: VariantLu;
  /** Le layer de l'hôte qui pose la pièce. Les instances plus profondes sont dans l'identifiant du calque. */
  occurrence: LayerLu;
  /** L'emplacement tel que le relevé le garde. */
  emplacement: EmplacementInventorie;
  calque: PeintureDInstance['calque'];
  champ: 'fills' | 'strokes';
  indice: number;
  plage?: { debut: number; fin: number };
  /** Les valeurs d'axes de la cible : celles du variant hôte, complétées par celles que l'occurrence cite pour la pièce (`instanceDe.valeurs`), qui priment. */
  valeurs: Readonly<Record<string, string>>;
  /** Ce que l'occurrence cite seule pour la pièce. Absent quand la pièce n'a pas de variant, ou quand la lecture a échoué (`axesIllisibles`). */
  valeursDeLaPiece?: Readonly<Record<string, string>>;
  /** La lecture des propriétés de variant de l'occurrence a échoué : ses axes ne sont pas un fait. */
  axesIllisibles: boolean;
  etat: EmplacementInventorie['etat'];
  destination: DestinationDEcriture;
  /** La place structurelle de l'occurrence dans son variant (`identiteDuCalque`), que deux variants partagent. */
  occurrenceStructurelle: string;
  /** Unique dans le relevé : variant, occurrence, calque, champ, indice et plage. */
  cle: string;
}

/** Le wrapper dont le maître local porte un emplacement : sa clé (`cleDuMaitre`), son nom, et ce que la lecture dit de son origine. */
export interface MaitreDeLEmplacement {
  /** `WrapperLu.id` : le maître dans le fichier ouvert. */
  id: string;
  cle: string;
  nom: string;
  /** `WrapperLu.distante` : absent quand la lecture ne l'a pas donné. */
  distante: boolean | undefined;
}

/**
 * La clé d'un wrapper dans les réponses et les déclarations de la Préparation : la clé publiée du composant, sinon son identifiant dans le fichier.
 * Seule définition : la Préparation, le retour de préparation et l'écriture lisent `MaitreDeLEmplacement.cle`, jamais le wrapper.
 */
const cleDuMaitre = (maitre: Pick<WrapperLu, 'id' | 'cle'>): string => (maitre.cle === '' ? maitre.id : maitre.cle);

/** Les variants d'un wrapper tels que l'index les lit : les mêmes objets d'un appel à l'autre ne sont pas promis, `identiteDuCalque` les mémorise par objet. */
const variantsDuMaitre = (maitre: WrapperLu): VariantLu[] => maitre.variants.map((variant) => ({
  id: variant.id, nom: variant.nom, valeurs: variant.valeurs, layers: variant.layers ?? [], modesEffectifs: variant.modesEffectifs ?? {},
  ...(variant.dansInstances ? { dansInstances: variant.dansInstances } : {}),
}));

/** Les variants de l'hôte puis de chaque maître de pièce, une fois par identifiant de variant. */
export function variantsDuReleve(releve: ReleveDeComposant): VariantLu[] {
  const variants = new Map(releve.variants.map((variant) => [variant.id, variant]));
  for (const piece of releve.wrappers ?? []) {
    for (const variant of variantsDuMaitre(piece)) {
      if (!variants.has(variant.id)) variants.set(variant.id, variant);
    }
  }
  return [...variants.values()];
}

/** Un propriétaire que l'index lit : l'hôte, ou le maître local d'un wrapper déclaré propre à l'hôte, avec ses variants. */
interface ProprietaireDeLIndex {
  proprietaire: string;
  maitre?: MaitreDeLEmplacement;
  variants: readonly VariantLu[];
}

/**
 * Les propriétaires que l'index des emplacements lit, dans l'ordre : l'hôte, puis les wrappers dont `maitresPropres` donne la clé (`'tous'` les prend tous).
 * Un wrapper que la lecture ne dit pas local (`distante` autre que faux) n'y est jamais, déclaré ou non ; un wrapper lu deux fois compte une fois. Seule définition
 * du périmètre de l'index : les emplacements lus et les instances non lues le parcourent.
 */
function proprietairesDeLIndex(releve: ReleveDeComposant, maitresPropres: ReadonlySet<string> | 'tous'): ProprietaireDeLIndex[] {
  const [hote] = calquesPropresDuReleve(releve);
  const trouves: ProprietaireDeLIndex[] = [{ proprietaire: hote.identifiant, variants: releve.variants }];
  const vus = new Set<string>();
  for (const piece of maitresPropres === 'tous' || maitresPropres.size > 0 ? releve.wrappers ?? [] : []) {
    if (vus.has(piece.id)) continue;
    vus.add(piece.id);
    const cle = cleDuMaitre(piece);
    if (maitresPropres !== 'tous' && !maitresPropres.has(cle)) continue;
    if (maitresPropres !== 'tous' && piece.distante !== false) continue;
    trouves.push({ proprietaire: piece.id, maitre: { id: piece.id, cle, nom: piece.nom, distante: piece.distante }, variants: variantsDuMaitre(piece) });
  }
  return trouves;
}

/**
 * L'index des emplacements de l'hôte (P31, 3.21) : une entrée par peinture de `inventaireDInstance`, dans l'ordre des variants, des layers puis du
 * relevé, sans filtre sur « changé au maître » (Z1). Les peintures hors icône, sans texte ni icône, y entrent comme les autres (W2). Un relevé qui
 * ne lit pas l'inventaire rend une liste vide.
 *
 * Les wrappers n'y entrent que déclarés propres à l'hôte (P31, 3.22) : `maitresPropres` donne leurs clés (`cleDuMaitre`), `'tous'` les prend tous pour que la
 * Préparation sache lesquels demander. Un wrapper que la lecture ne dit pas local (`distante` autre que faux) ne s'y lit jamais, déclaré ou non : son maître ne change
 * pas. Les emplacements d'un wrapper suivent ceux de l'hôte, variant par variant, sans entrer dans sa matrice ; un wrapper lu deux fois compte une fois.
 */
export function emplacementsDuReleve(releve: ReleveDeComposant, maitresPropres: ReadonlySet<string> | 'tous' = new Set()): EmplacementDuReleve[] {
  const trouves: EmplacementDuReleve[] = [];
  for (const { proprietaire, maitre, variants } of proprietairesDeLIndex(releve, maitresPropres)) {
    for (const variant of variants) {
      for (const occurrence of variant.layers) {
        for (const emplacement of occurrence.inventaireDInstance ?? []) {
          const axesIllisibles = lectureManquee(releve, occurrence.id, 'variantProperties');
          const deLaPiece = axesIllisibles ? undefined : occurrence.instanceDe?.valeurs;
          const destination: DestinationDEcriture = {
            layer: emplacement.calque.id, champ: emplacement.champ, indice: emplacement.indice, ...(emplacement.plage ? { plage: emplacement.plage } : {}),
          };
          trouves.push({
            proprietaire, ...(maitre ? { maitre } : {}), variant, occurrence, emplacement, calque: emplacement.calque, champ: emplacement.champ, indice: emplacement.indice,
            ...(emplacement.plage ? { plage: emplacement.plage } : {}),
            valeurs: { ...variant.valeurs, ...(deLaPiece ?? {}) }, ...(deLaPiece ? { valeursDeLaPiece: deLaPiece } : {}), axesIllisibles,
            etat: emplacement.etat, destination, occurrenceStructurelle: identiteDuCalque(variant, occurrence).cle,
            cle: JSON.stringify([maitre?.id ?? null, variant.id, occurrence.id, emplacement.calque.id, emplacement.champ, emplacement.indice, emplacement.plage?.debut ?? null, emplacement.plage?.fin ?? null]),
          });
        }
      }
    }
  }
  return trouves;
}

/** Une instance de l'index dont la lecture est incomplète (P31, 3.24) : où elle se pose, ce qu'elle est, et pourquoi la lecture s'est arrêtée. */
export interface InstanceNonLue {
  /** L'identifiant du variant qui porte l'instance : un variant de l'hôte, ou d'un wrapper déclaré propre. */
  variant: string;
  /** L'identifiant du layer d'instance. */
  occurrence: string;
  nom: string;
  /** Le nom du composant que l'instance pose. */
  piece: string;
  /** La clé du wrapper dont le maître porte l'instance. Absente pour une instance de l'hôte. */
  maitre?: string;
  causes: NonLuSousInstance[];
}

/**
 * `complete` : le lecteur a dressé l'inventaire sous chaque instance, n'en a laissé aucune non lue et a lu tous les variants. `partielle` : une instance ou un variant
 * n'a pas été lu en entier. `inconnue` : le relevé ne porte pas la preuve de lecture, ce qui ne dit rien de ce qu'il n'a pas lu.
 */
export type EtatDeCouverture = 'complete' | 'partielle' | 'inconnue';

export interface CouvertureDesEmplacements {
  etat: EtatDeCouverture;
  /** Les instances non lues, dans l'ordre de l'index. Vide pour `complete` et `inconnue`, et pour une lecture bornée dont aucune instance n'est nommée. */
  nonLues: InstanceNonLue[];
}

/**
 * La couverture de l'index des emplacements (P31, 3.24), sur les mêmes propriétaires que `emplacementsDuReleve(releve, maitresPropres)`. Une instance non lue ou
 * un relevé borné (`lectureComplete`) donnent `partielle` ; un relevé sans `lecture.emplacementsLus` donne `inconnue`, jamais `complete`. Les lignes lues restent
 * dans l'index ; un emplacement non lu n'a pas de ligne, donc ne s'écrit jamais.
 */
export function couvertureDesEmplacements(releve: ReleveDeComposant, maitresPropres: ReadonlySet<string> | 'tous' = new Set()): CouvertureDesEmplacements {
  if (releve.lecture.emplacementsLus !== true) return { etat: 'inconnue', nonLues: [] };
  const nonLues: InstanceNonLue[] = [];
  for (const { maitre, variants } of proprietairesDeLIndex(releve, maitresPropres)) {
    for (const variant of variants) {
      for (const occurrence of variant.layers) {
        if (occurrence.nonLuSousInstance === undefined || occurrence.nonLuSousInstance.length === 0) continue;
        nonLues.push({
          variant: variant.id, occurrence: occurrence.id, nom: occurrence.nom, piece: occurrence.instanceDe?.nom ?? occurrence.nom,
          ...(maitre ? { maitre: maitre.cle } : {}), causes: occurrence.nonLuSousInstance,
        });
      }
    }
  }
  return { etat: nonLues.length > 0 || !lectureComplete(releve) ? 'partielle' : 'complete', nonLues };
}

/** La couleur d'une peinture lue, telle que `aRelire.couleur` la porte ; rien quand le relevé ne l'a pas. */
export function couleurAGarder(peinture: PeintureLue | null | undefined): { couleur?: { r: number; g: number; b: number } } {
  if (!peinture?.couleur) return {};
  const { r, g, b } = peinture.couleur;
  return { couleur: { r, g, b } };
}

/** `couleurAGarder` pour la peinture d'un layer ou d'une plage de son texte. Rien pour un champ qui n'est pas une peinture. */
export function couleurARelire(layer: LayerLu, champ: string, indice: number | undefined, plage?: { debut: number; fin: number }): ReturnType<typeof couleurAGarder> {
  const peintures = plage ? layer.texte?.plages.find(({ debut, fin }) => debut === plage.debut && fin === plage.fin)?.peintures : layer.peintures;
  return couleurAGarder(peintures?.find((peinture) => peinture.champ === champ && peinture.indice === (indice ?? 0)));
}
