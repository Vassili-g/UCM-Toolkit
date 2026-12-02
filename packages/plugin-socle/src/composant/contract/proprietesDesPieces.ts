/**
 * Les props des occurrences de pièce (forme 15.0, §2.4 et §2.5), posées une fois toutes les analyses faites.
 *
 * Deux choses dépendent de l'analyse de la pièce, qui suit celle de son propriétaire : les clés publiques de ses props, et les
 * liaisons de ses variantes. Ce module les joint aux renvois relevés.
 *
 * `values` : le booléen ou l'échange que l'API de la pièce porte, posé par l'hôte à l'occurrence, sous la clé publique de la pièce.
 * Une propriété que la pièce tient d'une instance qu'elle expose se lit sur la copie de cette instance dans l'occurrence, dont
 * l'identifiant joint celui du renvoi à celui de l'instance dans la variante.
 *
 * Partage des liaisons : une liaison native dont la prop vient d'une instance exposée vit sous cette instance. La forme 15.0 la
 * range dans la variante de la pièce, qui cite le calque du maître ; l'identifiant exact de la 14.0 se retrouve en joignant celui du
 * renvoi à celui de la variante. Une liaison d'une prop du propriétaire reste à lui, même quand son calque est dans une pièce (F8) :
 * son `figmaPath` dit le chemin complet. Une liaison que la variante citée ne redonne pas exactement reste aussi au propriétaire,
 * jamais perdue.
 *
 * Tout reste interne tant que le contrat publié est la 14.0 : `bindings` publie encore toutes les liaisons.
 */
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import type { ExtractedPropertyBinding } from '@ucm-kit/core/format';
import type { VariantMatrix } from './componentTree';
import type { ContractPropertyModel } from './parsers';
import type { PropExposee } from './propertySurface';
import type { RenvoiDePiece } from './renvoisDesPieces';

/** Une liaison que le propriétaire passe à la variante d'une pièce. */
export type LiaisonDePiece = {
  /** La liaison du propriétaire, telle que la 14.0 la publie. */
  liaison: ExtractedPropertyBinding;
  /** Le renvoi de l'instance exposée qui porte le calque. */
  renvoi: RenvoiDePiece;
  /** La liaison de la variante que le renvoi cite : son `nodeId` est celui du calque dans le maître. */
  liaisonDeLaPiece: ExtractedPropertyBinding;
  /** L'identifiant joint : celui du renvoi, puis celui de la variante. Il égale `liaison.nodeId`. */
  nodeId: string;
};

/** Les liaisons d'un propriétaire en 15.0 : ce qu'il garde, et ce qui passe aux variantes de ses pièces. */
export type LiaisonsDesPieces = {
  restantes: ExtractedPropertyBinding[];
  passees: LiaisonDePiece[];
};

/** Ce que l'analyse d'un propriétaire donne à ce module. */
export type ProprietaireDeProprietes = {
  matrix: VariantMatrix;
  propertyModel: ContractPropertyModel;
  propertyBindings: ExtractedPropertyBinding[];
  liaisonsExposees: ReadonlySet<ExtractedPropertyBinding>;
  proprietesExposees: readonly PropExposee[];
  renvoisDesPieces: ReadonlyMap<ComponentNode, RenvoiDePiece[]>;
  liaisonsDesPieces: LiaisonsDesPieces;
};

const poser = (cible: Record<string, string | boolean>, cle: string, valeur: string | boolean) => {
  Object.defineProperty(cible, cle, { value: valeur, enumerable: true, writable: true, configurable: true });
};

const aplatir = (renvois: readonly RenvoiDePiece[]): RenvoiDePiece[] => renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);

/** Pose `values` sur un renvoi, d'après l'analyse du propriétaire de la variante citée. */
function poserLesValeurs(renvoi: RenvoiDePiece, piece: ProprietaireDeProprietes): void {
  const valeurs: Record<string, string | boolean> = {};
  for (const [nomFigma, valeur] of Object.entries(renvoi.proprietes.get(renvoi.nodeId) ?? {})) {
    const cle = piece.propertyModel.publicPropertyKeyByFigmaName.get(nomFigma);
    if (cle !== undefined) poser(valeurs, cle, valeur);
  }
  for (const exposee of piece.proprietesExposees) {
    if (exposee.variantId !== renvoi.variant) continue;
    const valeur = renvoi.proprietes.get(joindreNodeIds(renvoi.nodeId, exposee.instanceDeValeurId ?? exposee.instanceId))?.[exposee.figmaName];
    if (valeur !== undefined) poser(valeurs, exposee.cle, valeur);
  }
  if (Object.keys(valeurs).length > 0) renvoi.values = valeurs;
}

/**
 * Le renvoi de l'instance exposée qui porte le calque d'une liaison : celui dont l'identifiant est celui d'une instance qui expose la
 * prop de la liaison, dans le variant de la liaison, et dont le calque est dessous.
 */
function renvoiDeLaLiaison(liaison: ExtractedPropertyBinding, proprietaire: ProprietaireDeProprietes): RenvoiDePiece | undefined {
  const instances = new Set(
    proprietaire.proprietesExposees
      .filter(({ cle, variantId }) => cle === liaison.prop && variantId === liaison.variantNodeId)
      .map(({ instanceId }) => instanceId),
  );
  const variant = proprietaire.matrix.variants.find(({ component }) => component.id === liaison.variantNodeId)?.component;
  const renvois = variant ? aplatir(proprietaire.renvoisDesPieces.get(variant) ?? []) : [];
  return renvois.find((renvoi) => instances.has(renvoi.nodeId) && liaison.nodeId.startsWith(joindreNodeIds(renvoi.nodeId, '')));
}

function partagerLesLiaisons(proprietaire: ProprietaireDeProprietes, parVariante: ReadonlyMap<string, ProprietaireDeProprietes>): LiaisonsDesPieces {
  const partage: LiaisonsDesPieces = { restantes: [], passees: [] };
  for (const liaison of proprietaire.propertyBindings) {
    const renvoi = proprietaire.liaisonsExposees.has(liaison) ? renvoiDeLaLiaison(liaison, proprietaire) : undefined;
    const piece = renvoi && parVariante.get(renvoi.variant);
    const liaisonDeLaPiece = renvoi && piece?.propertyBindings.find((candidate) => candidate.variantNodeId === renvoi.variant
      && candidate.figmaPropName === liaison.figmaPropName
      && candidate.target === liaison.target
      && joindreNodeIds(renvoi.nodeId, candidate.nodeId) === liaison.nodeId);
    if (renvoi && liaisonDeLaPiece) partage.passees.push({ liaison, renvoi, liaisonDeLaPiece, nodeId: joindreNodeIds(renvoi.nodeId, liaisonDeLaPiece.nodeId) });
    else partage.restantes.push(liaison);
  }
  return partage;
}

/**
 * Pose `values` sur chaque renvoi de chaque propriétaire, et partage les liaisons de chacun entre lui et les variantes de ses
 * pièces. Un renvoi dont la variante citée n'est dans aucune analyse (budget atteint) n'a pas de `values`.
 */
export function poserLesProprietesDesPieces(proprietaires: readonly ProprietaireDeProprietes[]): void {
  const parVariante = new Map<string, ProprietaireDeProprietes>();
  for (const proprietaire of proprietaires) {
    for (const { component } of proprietaire.matrix.variants) parVariante.set(component.id, proprietaire);
  }
  for (const proprietaire of proprietaires) {
    for (const renvoi of aplatir([...proprietaire.renvoisDesPieces.values()].flat())) {
      const piece = parVariante.get(renvoi.variant);
      if (piece) poserLesValeurs(renvoi, piece);
    }
    proprietaire.liaisonsDesPieces = partagerLesLiaisons(proprietaire, parVariante);
  }
}
