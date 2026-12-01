/**
 * Les renvois des occurrences de pièce (forme 15.0, §2.4), relevés sur le dessin.
 *
 * Un propriétaire (l'hôte ou une pièce) a un renvoi par slot `piece` de la structure 15.0 de chacun de ses variants. Le renvoi dit
 * quelle instance pose la pièce, quelle variante elle montre (`variant`, le `nodeId` du maître de l'instance), et décrit
 * l'occurrence entière : sa vue, sa feuille de couleurs et les renvois des pièces qu'elle contient. Il ne reprend rien de la
 * variante citée.
 *
 * Tout se lit sur l'instance, jamais sur son maître : un échange d'instance, une surcharge ou une propriété posée par l'hôte
 * changent ce que l'instance montre. Un renvoi imbriqué cite donc la variante que l'instance imbriquée montre dans cette
 * occurrence, et le maître intermédiaire, qui pose la sienne dans son propre variant, a ses propres renvois : l'écart des deux
 * est ce que la résolution du kit lit (§2.12, étape 5).
 *
 * Ces renvois restent internes tant que le contrat publié est la 14.0. L'assemblage de `pieces`, les clés de couleur de la
 * pièce et la vue publiée de l'occurrence viennent avec le lot 5.3 ; la typographie, les effets et les icônes de la vue ne
 * sont pas relevés ici.
 */
import type { ChildStructure, ComposedDependency, ExtractedContractVariant } from '@ucm-kit/core/format';
import type { TokenResolver } from '../variables';
import { avecArretAuxPieces, getAllNodes, sansLArretDe } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { extractLayout, placedDependenciesFromTree } from './extractLayout';
import type { PublishedNodePaths } from './extractLayout';
import { getSlotTokens } from './extractVariantTokens';
import type { VariantTokenLeaves } from './extractVariantTokens';
import { respirerSiBesoin } from './porteeDAnalyse';

/** Le renvoi d'une occurrence, tel que le moteur le relève avant l'assemblage de `pieces`. */
export type RenvoiDePiece = {
  /** Chemin du slot `piece` dans la structure 15.0 du composant qui pose, ou relatif à la racine de l'occurrence parente. */
  slotPath: string[];
  /** Identifiant de l'instance posée. Celui d'une instance imbriquée enchaîne ceux de ses parents. */
  nodeId: string;
  /** Clé de l'entrée de `pieces` que le slot nomme. */
  piece: string;
  /** `nodeId` de la variante que l'instance montre : le maître effectif, échange compris. */
  variant: string;
  /** La vue exacte de l'occurrence, arrêtée aux pièces qu'elle contient. Ses chemins sont relatifs à sa racine. */
  structure: ExtractedContractVariant['structure'];
  /** Le chemin de chaque node publié par `structure`. */
  chemins: PublishedNodePaths;
  /** Les couleurs que l'occurrence peint, dont aucune ne vient d'une pièce qu'elle contient. Les clés ne sont pas décidées. */
  feuille: VariantTokenLeaves;
  /** Les dépendances que la vue de l'occurrence place. */
  composes: ComposedDependency[];
  /** Un renvoi par slot `piece` de la vue, complet comme le renvoi parent. */
  pieces: RenvoiDePiece[];
};

type Contexte = {
  /** Le relevé qui arrête le parcours aux pièces. */
  arret: ComposedInstances;
  maitres: ReadonlyMap<string, ComponentNode>;
  resolver: TokenResolver;
  iconNames: ReadonlySet<string>;
};

/** Les slots `piece` d'une structure 15.0 avec leur chemin, dans l'ordre de l'arbre. */
function slotsDePiece(
  enfants: readonly ChildStructure[],
  parent: readonly string[] = [],
): Array<{ chemin: string[]; piece: string }> {
  return enfants.flatMap((slot) => {
    const chemin = [...parent, slot.slot];
    return [
      ...(slot.piece === undefined ? [] : [{ chemin, piece: slot.piece }]),
      ...slotsDePiece(slot.children ?? [], chemin),
    ];
  });
}

/**
 * Les renvois des slots `piece` d'une structure. L'instance d'un slot se retrouve par son chemin : le parcours rend celui de
 * chaque node publié, et l'identifiant d'une pièce porte celui de son slot.
 */
async function releverLesSlots(
  racine: SceneNode,
  structure: ExtractedContractVariant['structure'],
  chemins: PublishedNodePaths,
  contexte: Contexte,
): Promise<RenvoiDePiece[]> {
  const slots = slotsDePiece(structure.children ?? []);
  if (slots.length === 0) return [];
  const idsDePieces = contexte.arret.piecesInternes;
  const instances = new Map<string, SceneNode>();
  for (const noeud of getAllNodes(racine, [], contexte.arret)) {
    if (noeud !== racine && idsDePieces?.has(noeud.id)) instances.set(noeud.id, noeud);
  }
  const idParChemin = new Map<string, string>();
  for (const [id, chemin] of chemins) {
    if (instances.has(id)) idParChemin.set(JSON.stringify(chemin), id);
  }

  const renvois: RenvoiDePiece[] = [];
  for (const { chemin, piece } of slots) {
    await respirerSiBesoin();
    const id = idParChemin.get(JSON.stringify(chemin));
    const instance = id === undefined ? undefined : instances.get(id);
    const maitre = id === undefined ? undefined : contexte.maitres.get(id);
    // Un slot sans instance ou sans maître lu n'a pas de variante à citer : le relevé de composition en a déjà fait un
    // diagnostic, et le renvoi ne l'invente pas.
    if (!instance || !maitre || idsDePieces?.get(instance.id) !== piece) continue;
    renvois.push(await releverUneOccurrence(instance, maitre, chemin, piece, contexte));
  }
  return renvois;
}

/** Le renvoi d'une instance : sa vue, ses couleurs et ses pièces, lues sur elle, dans un relevé où sa racine ne s'arrête pas. */
async function releverUneOccurrence(
  instance: SceneNode,
  maitre: ComponentNode,
  slotPath: string[],
  piece: string,
  contexte: Contexte,
): Promise<RenvoiDePiece> {
  const composed = sansLArretDe(contexte.arret, instance.id);
  const placed = new Map<ChildStructure, ComposedDependency>();
  const chemins: PublishedNodePaths = new Map();
  // Les constats de ces lectures sont ceux que le parcours 14.0 de l'hôte a déjà émis sur les mêmes calques.
  const structure = await extractLayout(
    instance, contexte.resolver, [], composed, contexte.iconNames, instance, true, placed, new Set(), chemins,
  );
  const feuille = await getSlotTokens(instance, contexte.resolver, [], composed, contexte.iconNames);
  const pieces = await releverLesSlots(instance, structure, chemins, { ...contexte, arret: composed });
  return {
    slotPath,
    nodeId: instance.id,
    piece,
    variant: maitre.id,
    structure,
    chemins,
    feuille,
    composes: placedDependenciesFromTree(structure.children ?? [], placed),
    pieces,
  };
}

/**
 * Les renvois de chaque variant d'un propriétaire qui pose au moins une pièce ; la table est vide sinon. Un variant sans slot
 * `piece`, parce qu'il ne pose rien ou que sa pièce est masquée sans prop, a une liste vide.
 *
 * Le relevé `composed` est celui de la 14.0 ; `structures` et `chemins` viennent du parcours 15.0 qui s'arrête aux pièces.
 */
export async function releverLesRenvois(entrees: {
  variants: readonly ComponentNode[];
  structures: ReadonlyMap<ComponentNode, ExtractedContractVariant['structure']>;
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>;
  composed: ComposedInstances;
  maitres: ReadonlyMap<string, ComponentNode>;
  resolver: TokenResolver;
  iconNames: ReadonlySet<string>;
}): Promise<Map<ComponentNode, RenvoiDePiece[]>> {
  const renvois = new Map<ComponentNode, RenvoiDePiece[]>();
  const arret = avecArretAuxPieces(entrees.composed);
  if (arret === entrees.composed) return renvois;
  const contexte: Contexte = { arret, maitres: entrees.maitres, resolver: entrees.resolver, iconNames: entrees.iconNames };
  for (const variant of entrees.variants) {
    await respirerSiBesoin();
    const structure = entrees.structures.get(variant);
    const chemins = entrees.chemins.get(variant);
    renvois.set(variant, structure && chemins ? await releverLesSlots(variant, structure, chemins, contexte) : []);
  }
  return renvois;
}
