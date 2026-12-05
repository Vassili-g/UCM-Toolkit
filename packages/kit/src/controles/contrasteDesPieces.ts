/**
 * Les vues de contraste d'une pièce interne (D22, P41 lot 3.4). Une pièce analysée seule mesure toutes ses variantes, y compris celles
 * que l'hôte ne pose jamais, avec les couleurs que l'hôte lui donne : pour chaque variante, une vue reconstruite porte les couleurs
 * du maître et, par occurrence, les repeints que cette occurrence pose. Le moteur de `accessibilite.ts` mesure ces vues comme des variants,
 * avec ses modes, ses alias, ses opacités et ses limites : ce fichier ne calcule aucun contraste.
 *
 * Une vue ne prête jamais le fond d'une variante voisine. Le fond interne de la pièce se mesure d'abord ; s'il est transparent, les couches
 * de l'hôte sous l'occurrence prennent le relais, par greffe : le maître de la variante remplace l'instance dans le variant de l'hôte, et
 * le moteur remonte la chaîne des fonds comme pour un composant. Sans les couches de l'hôte, ni la page ni la carte du thème ne remplacent
 * le fond (`sansRepli`) : la mesure reste indéterminée.
 *
 * Une couleur que rien ne prouve ne se mesure pas : un aperçu sans repeint prouvé (`apercu-sans-repeint`), une peinture libre que le
 * jugement de l'hôte n'a pas jugée (`couleur-non-jugee`). Le moteur en fait une limite par calque, et la couverture la compte par
 * variante et par cause.
 */
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import type { Cause, VueDeContraste } from './accessibilite.js';
import type { CouleurDePieceJugee } from './couleursDesPieces.js';
import { peintureVisible, type LayerLu, type LiaisonLue, type PeintureLue, type VariantLu } from './releve.js';

/** Ce qu'une occurrence pose à un emplacement du maître : une peinture retirée, libre, liée à une variable du catalogue, ou d'un type que le moteur ne mesure pas. */
export type PoseDeLOccurrence =
  | { readonly genre: 'retiree' }
  | { readonly genre: 'libre'; readonly couleur: { readonly r: number; readonly g: number; readonly b: number }; readonly opacite: number }
  | { readonly genre: 'liee'; readonly variable: string; /** L'opacité de la peinture liée ; absente : 1. */ readonly opacite?: number }
  | { readonly genre: 'autre'; readonly type: string };

/** Un emplacement du maître d'une variante de la pièce, par identifiant de calque, champ et indice, avec la peinture que l'occurrence y pose. */
export interface RepeintDeLOccurrence {
  /** L'identifiant de la variante de la pièce. */
  readonly variante: string;
  readonly calque: string;
  readonly champ: 'fills' | 'strokes';
  readonly indice: number;
  readonly pose: PoseDeLOccurrence;
}

/** Un emplacement dont l'occurrence n'a pas lu le champ : aucune couleur ne s'y prouve. */
export interface EmplacementIncertain {
  readonly variante: string;
  readonly calque: string;
  readonly champ: 'fills' | 'strokes';
  readonly indice: number;
}

/**
 * Le dessin que l'hôte pose autour de l'occurrence : les layers de la variante de l'hôte qui contient l'instance, avec l'instance, et
 * les modes de cette variante. Le fond de la pièce s'y lit, jusqu'à la première couche opaque.
 */
export interface FondDeLOccurrence {
  /** L'identifiant, dans `layers`, du layer de l'instance de la pièce. */
  readonly instance: string;
  readonly layers: readonly LayerLu[];
  readonly modesEffectifs: Readonly<Record<string, string>>;
}

/** Une instance de la pièce dans l'hôte, avec ce qu'elle repeint dans les variantes qu'elle peut montrer. */
export interface OccurrenceDeContraste {
  /** L'identifiant de l'instance posée. */
  readonly instance: string;
  /** Les identifiants des variantes de la pièce que l'occurrence peut montrer (celle qu'elle cite, et celles que ses axes atteignent). */
  readonly atteintes: readonly string[];
  readonly repeints: readonly RepeintDeLOccurrence[];
  readonly incertains: readonly EmplacementIncertain[];
  /** Absent : l'analyse n'a pas lu l'hôte autour de l'occurrence, et un fond interne transparent reste indéterminé. */
  readonly fond?: FondDeLOccurrence;
}

/** Ce que le jugement de l'hôte établit des couleurs de la pièce : les verdicts de ses variantes et ses occurrences. */
export interface CouleursDeLaPiece {
  readonly verdicts: readonly CouleurDePieceJugee[];
  readonly occurrences: readonly OccurrenceDeContraste[];
}

type Champ = 'fills' | 'strokes';
const cleDe = (calque: string, champ: Champ, indice: number): string => `${calque}|${champ}|${indice}`;

/** Les calques d'une variante : les siens et ceux que le relevé a lus sous ses instances, que le contraste mesure aussi (icônes). */
const calquesDeLaVariante = (variant: VariantLu): readonly LayerLu[] => (variant.dansInstances ? [...variant.layers, ...variant.dansInstances] : variant.layers);

/** Les verdicts des peintures d'une variante, par calque, champ et indice. Une liaison se retrouve par son token et, quand le verdict porte `indice`, par son rang : deux peintures du même token ne se confondent pas, comme pour C87 et C92. */
function verdictsDeLaVariante(variant: VariantLu, verdicts: readonly CouleurDePieceJugee[]): Map<string, CouleurDePieceJugee['verdict']> {
  const rendus = new Map<string, CouleurDePieceJugee['verdict']>();
  const calques = new Map(calquesDeLaVariante(variant).map((layer) => [layer.id, layer]));
  for (const couleur of verdicts) {
    if (couleur.variant !== variant.id) continue;
    for (const noeud of couleur.noeuds) {
      const layer = calques.get(noeud);
      if (!layer) continue;
      if (couleur.enDur) {
        if (couleur.indice !== undefined) rendus.set(cleDe(noeud, couleur.champ, couleur.indice), couleur.verdict);
        continue;
      }
      for (const liaison of [...layer.liaisons, ...(layer.texte?.plages ?? []).flatMap((plage) => plage.liaisons)]) {
        if (liaison.surcharge || liaison.champ !== couleur.champ || liaison.illisible) continue;
        if (couleur.indice !== undefined && (liaison.indice ?? 0) !== couleur.indice) continue;
        if (joinTokenPath(liaison.variable.collection, liaison.variable.nom) === couleur.token) rendus.set(cleDe(noeud, couleur.champ, liaison.indice ?? 0), couleur.verdict);
      }
    }
  }
  return rendus;
}

function peintureRepeinte(ancienne: PeintureLue | undefined, champ: Champ, indice: number, pose: PoseDeLOccurrence): PeintureLue {
  const base: PeintureLue = ancienne ?? { champ, indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' };
  switch (pose.genre) {
    case 'retiree': return { ...base, visible: false };
    case 'libre': return { ...base, type: 'SOLID', visible: true, opacite: pose.opacite, blendMode: 'NORMAL', couleur: { ...pose.couleur, a: 1 } };
    case 'liee': return { champ, indice, type: 'SOLID', visible: true, opacite: pose.opacite ?? 1, blendMode: 'NORMAL' };
    case 'autre': return { champ, indice, type: pose.type, visible: true, opacite: 1, blendMode: 'NORMAL' };
  }
}

/** Les peintures et les liaisons d'une liste (celle d'un layer, ou d'une plage de texte) où chaque emplacement repeint est remplacé. */
function repeindre(
  peintures: readonly PeintureLue[], liaisons: readonly LiaisonLue[], porteur: string, poses: ReadonlyMap<string, PoseDeLOccurrence>, calque: string,
): { peintures: PeintureLue[]; liaisons: LiaisonLue[] } {
  const rendues = new Map<string, PeintureLue>(peintures.map((peinture) => [`${peinture.champ}|${peinture.indice}`, peinture]));
  let sortantes = liaisons.filter(() => true);
  for (const [cle, pose] of poses) {
    const [id, champ, indice] = cle.split('|');
    if (id !== calque) continue;
    const rang = Number(indice);
    rendues.set(`${champ}|${rang}`, peintureRepeinte(rendues.get(`${champ}|${rang}`), champ as Champ, rang, pose));
    sortantes = sortantes.filter((liaison) => liaison.surcharge || liaison.champ !== champ || (liaison.indice ?? 0) !== rang);
    if (pose.genre === 'liee') {
      sortantes.push({ champ, indice: rang, porteur, variable: { id: pose.variable, cle: pose.variable, nom: '', collection: '', distante: false } });
    }
  }
  const ordonnees = [...rendues.values()].sort((a, b) => (a.champ === b.champ ? a.indice - b.indice : a.champ < b.champ ? -1 : 1));
  return { peintures: ordonnees, liaisons: sortantes };
}

/** Le layer, avec les emplacements que l'occurrence repeint ; le même objet quand elle n'en repeint aucun. */
function layerRepeint(layer: LayerLu, poses: ReadonlyMap<string, PoseDeLOccurrence>): LayerLu {
  if (![...poses.keys()].some((cle) => cle.startsWith(`${layer.id}|`))) return layer;
  // Les peintures d'un texte sont celles de ses plages : le layer n'en reçoit pas.
  const propres = layer.texte && layer.peintures.length === 0 ? { peintures: layer.peintures, liaisons: layer.liaisons } : repeindre(layer.peintures, layer.liaisons, layer.id, poses, layer.id);
  const plages = layer.texte?.plages.map((plage) => {
    const rendue = repeindre(plage.peintures, plage.liaisons, layer.id, poses, layer.id);
    return { ...plage, peintures: rendue.peintures, liaisons: rendue.liaisons };
  });
  return { ...layer, peintures: propres.peintures, liaisons: propres.liaisons, ...(layer.texte && plages ? { texte: { ...layer.texte, plages } } : {}) };
}

/**
 * Les causes qui interdisent de mesurer un layer de la vue : une peinture visible dont rien ne prouve la couleur affichée. `fonds` ne garde
 * que les layers dont ce sont les remplissages qui sont inconnus : ils peuvent faire fond à un autre layer, et la preuve du fond s'arrête
 * sur eux tant qu'aucune couche opaque prouvée ne les couvre.
 */
function limitesDeLaVue(
  variant: VariantLu, verdicts: ReadonlyMap<string, CouleurDePieceJugee['verdict']>, poses: ReadonlyMap<string, PoseDeLOccurrence>, incertains: ReadonlySet<string>,
): { limites: Map<string, Cause>; fonds: Map<string, Cause> } {
  const limites = new Map<string, Cause>();
  const fonds = new Map<string, Cause>();
  for (const layer of calquesDeLaVariante(variant)) {
    for (const champ of ['fills', 'strokes'] as const) {
      if (!incertains.has(`${layer.id}|${champ}`)) continue;
      limites.set(layer.id, 'apercu-sans-repeint');
      if (champ === 'fills') fonds.set(layer.id, 'apercu-sans-repeint');
    }
    const dejaLimite = limites.has(layer.id);
    const listes = layer.texte ? layer.texte.plages.map((plage) => ({ peintures: plage.peintures, liaisons: plage.liaisons, propre: false })) : [];
    listes.push({ peintures: layer.peintures, liaisons: layer.liaisons, propre: true });
    for (const { peintures, liaisons, propre } of listes) {
      for (const peinture of peintures) {
        if (!peintureVisible(peinture) || poses.has(cleDe(layer.id, peinture.champ, peinture.indice))) continue;
        const verdict = verdicts.get(cleDe(layer.id, peinture.champ, peinture.indice));
        const lie = liaisons.some((liaison) => !liaison.surcharge && liaison.champ === peinture.champ && (liaison.indice ?? 0) === peinture.indice);
        const cause: Cause | null = verdict === 'apercu' ? 'apercu-sans-repeint' : verdict === undefined && !lie ? 'couleur-non-jugee' : null;
        if (!cause) continue;
        if (!dejaLimite) limites.set(layer.id, cause);
        if (propre && peinture.champ === 'fills' && !fonds.has(layer.id)) fonds.set(layer.id, cause);
      }
    }
  }
  return { limites, fonds };
}

/** Deux tailles d'une même occurrence et de son maître se confondent à cette tolérance ; elle est celle des boîtes du moteur (`accessibilite.ts`). */
const TOLERANCE_DE_TAILLE = 0.01;

/**
 * La variante de la pièce greffée dans le variant de l'hôte, au lieu de l'instance. `null` quand l'instance ou la racine de la variante manque,
 * ou quand rien ne prouve où l'occurrence pose les calques du maître : une boîte non lue, ou une occurrence d'une autre taille que son maître,
 * dont les contraintes déplacent les descendants.
 *
 * Les boîtes du relevé sont absolues sur la page du variant : les descendants du maître passent du repère de sa page à celui de l'occurrence,
 * par la translation qui amène la racine du maître sur l'instance. L'instance est la racine greffée : son opacité et sa visibilité sont celles
 * que Figma rend, déjà reprises du maître ou surchargées, et ne se composent pas avec celles du maître. Les modes explicites de l'instance l'emportent sur ceux du maître : Figma rend l'occurrence dans les modes de l'instance, qu'elle hérite du maître ou les surcharge.
 */
function greffer(vue: VariantLu, fond: FondDeLOccurrence): { variant: VariantLu; layers: Set<string> } | null {
  const instance = fond.layers.find((layer) => layer.id === fond.instance);
  const racine = vue.layers.find((layer) => layer.parent === null);
  if (!instance || !racine) return null;
  const maitre = racine.dimensions;
  const posee = instance.dimensions;
  if (![maitre.x, maitre.y, maitre.largeur, maitre.hauteur, posee.x, posee.y, posee.largeur, posee.hauteur].every(Number.isFinite)) return null;
  if (Math.abs(maitre.largeur - posee.largeur) > TOLERANCE_DE_TAILLE || Math.abs(maitre.hauteur - posee.hauteur) > TOLERANCE_DE_TAILLE) return null;
  const dx = posee.x - maitre.x;
  const dy = posee.y - maitre.y;
  const deplacer = (layer: LayerLu): LayerLu => (dx === 0 && dy === 0 ? layer : { ...layer, dimensions: { ...layer.dimensions, x: layer.dimensions.x + dx, y: layer.dimensions.y + dy } });
  const greffe: LayerLu = {
    ...racine, parent: instance.parent, dimensions: { ...maitre, x: posee.x, y: posee.y },
    opacite: instance.opacite, visible: instance.visible,
    ...(instance.modesExplicites || racine.modesExplicites ? { modesExplicites: { ...racine.modesExplicites, ...instance.modesExplicites } } : {}),
  };
  const descendants = vue.layers.filter((propre) => propre !== racine).map(deplacer);
  const layers = fond.layers.flatMap((layer) => (layer.id === instance.id ? [greffe, ...descendants] : [layer]));
  const ids = new Set([...vue.layers, ...(vue.dansInstances ?? [])].map((layer) => layer.id));
  return { variant: { ...vue, layers, ...(vue.dansInstances ? { dansInstances: vue.dansInstances.map(deplacer) } : {}), modesEffectifs: { ...fond.modesEffectifs } }, layers: ids };
}

/**
 * Les vues à mesurer pour `variants` : une par occurrence qui peut montrer la variante, une seule quand aucune ne le peut. Deux occurrences
 * qui donnent la même vue n'en font qu'une. Cède à chaque variante.
 */
export function* vuesDeLaPiece(variants: readonly VariantLu[], couleurs: CouleursDeLaPiece): Generator<void, VueDeContraste[]> {
  const vues: VueDeContraste[] = [];
  for (const variant of variants) {
    yield;
    const verdicts = verdictsDeLaVariante(variant, couleurs.verdicts);
    const montrent = couleurs.occurrences.filter(({ atteintes }) => atteintes.includes(variant.id));
    const parSignature = new Map<string, VueDeContraste>();
    for (const occurrence of montrent.length > 0 ? montrent : [null]) {
      const poses = new Map<string, PoseDeLOccurrence>();
      const incertains = new Set<string>();
      for (const repeint of occurrence?.repeints ?? []) if (repeint.variante === variant.id) poses.set(cleDe(repeint.calque, repeint.champ, repeint.indice), repeint.pose);
      for (const incertain of occurrence?.incertains ?? []) if (incertain.variante === variant.id) incertains.add(`${incertain.calque}|${incertain.champ}`);
      const reposees: VariantLu = poses.size === 0
        ? variant
        : { ...variant, layers: variant.layers.map((layer) => layerRepeint(layer, poses)), ...(variant.dansInstances ? { dansInstances: variant.dansInstances.map((layer) => layerRepeint(layer, poses)) } : {}) };
      const { limites, fonds } = limitesDeLaVue(reposees, verdicts, poses, incertains);
      const greffe = occurrence?.fond ? greffer(reposees, occurrence.fond) : null;
      const vue: VueDeContraste = {
        variant: greffe?.variant ?? reposees,
        ...(greffe ? { layers: greffe.layers } : {}),
        ...(greffe ? {} : { sansRepli: true, sansFondExterne: true }),
        ...(limites.size > 0 ? { limites } : {}),
        ...(fonds.size > 0 ? { fondsInconnus: fonds } : {}),
        ...(occurrence ? { occurrence: occurrence.instance } : {}),
      };
      const signature = JSON.stringify([[...poses], [...limites], [...fonds], greffe ? occurrence?.instance : null]);
      if (!parSignature.has(signature)) parSignature.set(signature, vue);
    }
    vues.push(...parSignature.values());
  }
  return vues;
}
