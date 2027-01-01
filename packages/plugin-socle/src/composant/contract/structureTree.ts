/**
 * Qui est un conteneur du contrat, et qui est une feuille : unique autorité.
 *
 * La règle est unique et ne connaît ni profondeur, ni nature de
 * composant : **on descend dans un calque dès qu'un de ses descendants porte
 * une information que la forme feuille ne sait pas exprimer.** Elle n'a pas
 * d'exception, et c'est ce qui la rend tenable : un cadre qui n'enveloppe qu'un
 * libellé est décrit comme un cadre, avec son padding, sa taille et son
 * alignement, puis le libellé dedans. Le pourquoi vit dans `docs/format/FORMAT.md`,
 * section « 6. Structure ».
 *
 * Cette décision vit ici et nulle part ailleurs. `extractLayout` la suit pour
 * publier, `textSlots` pour situer les typographies, les signatures pour
 * comparer les variants : un second calcul finirait par désigner des chemins de
 * slots que `structure.children` ne contient pas.
 */
import { variableAliases } from '../variables';
import { porteDesEffets } from './effectStyles';
import { getAllNodes, getAllNodesParEtapes, porteUnePeintureLiee } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { estUnTrace, getBinding } from './nodeBindings';
import { assignSlots, assignSlotsParEtapes, isIconLayer } from './slotNames';
import type { SlotAssignment } from './slotNames';
import { composedSlotDependencies, composedSlotDependenciesParEtapes } from './slotRelations';
import { pointDe, sujet } from './localisation';
import type { PointACorriger } from './localisation';
import { estUnCalqueTexte } from './textRendering';

/**
 * Profondeur maximale de `structure.children`.
 *
 * Un arbre sans borne suit Figma jusqu'au bout, y compris dans les entrailles
 * d'un dessin importé que personne ne rendra calque par calque. La borne est
 * large (aucun composant de design system raisonnable ne l'atteint) et son
 * dépassement est dit : le contrat ne perd jamais un calque en silence.
 */
export const MAX_STRUCTURE_DEPTH = 12;

/** Champs dont une liaison fait à elle seule un calque « décrit par le contrat ». */
const CONTRACTUAL_BINDINGS = [
  'fills',
  'strokes',
  'itemSpacing',
  'counterAxisSpacing',
  'gridRowGap',
  'gridColumnGap',
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'paddingBottom',
  'cornerRadius',
  'topLeftRadius',
  'topRightRadius',
  'bottomLeftRadius',
  'bottomRightRadius',
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'opacity',
  'strokeWeight',
  'strokeTopWeight',
  'strokeRightWeight',
  'strokeBottomWeight',
  'strokeLeftWeight',
  'visible',
] as const;

/**
 * Vrai si ce calque porte, à lui seul, quelque chose que le contrat sait dire.
 *
 * Un texte, une icône désignée par une règle, un composant unifié, un effet, ou
 * n'importe quelle liaison de variable : ce sont les cinq façons dont un calque cesse
 * d'être un simple dessin. Le reste (un tracé décoratif, un repère, un cadre
 * vide) n'apporte rien qu'un slot supplémentaire ferait connaître.
 */
export function carriesContractInformation(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
): boolean {
  if (composed.has(node.id)) return true;
  if (estUnCalqueTexte(node)) return true;
  if (isIconLayer(node, iconNames)) return true;
  if (porteDesEffets(node)) return true;
  if (porteUnePeintureLiee(node)) return true;
  return CONTRACTUAL_BINDINGS.some((field) => variableAliases(getBinding(node, field)).length > 0);
}

/** Les descendants stricts et rendables qui portent une information contractuelle. */
function informationDescendants(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
): SceneNode[] {
  return getAllNodes(node, [], composed).filter(
    (descendant) => descendant !== node
      && carriesContractInformation(descendant, iconNames, composed),
  );
}

/**
 * Vrai si le contrat doit décrire les enfants de ce calque plutôt que de s'en
 * tenir à une feuille.
 *
 * Trois refus d'emblée : un composant unifié appartient à son propre contrat,
 * un calque texte est une feuille par nature, et une icône est un dessin dont
 * on ne publie pas les tracés.
 *
 * Vient ensuite la règle des cadres de dépendances, inchangée depuis la 5.4 :
 * ils publient tous leurs calques, ou aucun quand aucune branche rendable ne
 * mène à une dépendance, leurs instances sont alors rangées sous un calque
 * masqué, et le contrat se replie sur le seul nom du composant.
 *
 * Pour tout le reste, on descend dès qu'un descendant porte une information.
 */
export function publishesChildren(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
  depth = 0,
): boolean {
  const calcul = publishesChildrenParEtapes(node, iconNames, composed, depth);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même décision de descente, interruptible dans les descendants et les slots. */
export function* publishesChildrenParEtapes(node: SceneNode, iconNames: ReadonlySet<string>, composed: ComposedInstances, depth = 0): Generator<void, boolean> {
  if (composed.has(node.id) || estUnCalqueTexte(node) || isIconLayer(node, iconNames) || depth >= MAX_STRUCTURE_DEPTH) return false;
  const assignments = yield* assignSlotsParEtapes(node, iconNames, [], composed);
  if (assignments.length === 0) return false;
  if ((yield* composedSlotDependenciesParEtapes(node, composed)).length > 0) {
    for (const { child } of assignments) {
      yield;
      if ((yield* composedSlotDependenciesParEtapes(child, composed)).length > 0) return true;
    }
    return false;
  }
  const descendants = yield* getAllNodesParEtapes(node, [], composed);
  for (const descendant of descendants) {
    yield;
    if (descendant !== node && carriesContractInformation(descendant, iconNames, composed)) return true;
  }
  return false;
}

/**
 * Les enfants qu'un conteneur publie : tous ses calques rendables.
 *
 * C'est la règle que la 5.4 avait déjà tranchée pour un cadre de dépendances
 * (« ce qu'il range à côté de ses dépendances lui appartient tout autant ») et
 * elle vaut pour n'importe quel conteneur : un tag, un texte, un dessin sont
 * des calques de ce contrat-ci. N'en publier qu'une partie les ferait
 * disparaître avec leur slot, leur typographie et leur visibilité, alors que
 * leurs couleurs entrent bien dans `variantTokens`.
 */
export function publishedSlots(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
  warnings: string[] = [],
): SlotAssignment[] {
  return assignSlots(node, iconNames, warnings, composed);
}

/**
 * Vrai si ce calque et tout ce qu'il contient ne sont que du dessin.
 *
 * Le contrat ne sait pas écrire un tracé : il n'exporte aucun chemin de Bézier,
 * et le seul moyen de dire « dessine ceci » est une règle `@icons`, qui nomme
 * l'icône à rendre. Un calque dont le sous-arbre ne porte ni texte, ni
 * dépendance, ni icône déclarée, mais bien un tracé, est donc un dessin que
 * personne ne rendra.
 *
 * Un tracé est exigé : un cadre vide ou une simple surface colorée se décrit
 * très bien par ses tokens, et n'a rien à déclarer.
 */
export function estUnDessinNonDeclare(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
): boolean {
  if (composed.has(node.id)) return false;
  const contenu = getAllNodes(node, [], composed);
  if (contenu.some((n) => estUnCalqueTexte(n) || isIconLayer(n, iconNames) || composed.has(n.id))) {
    return false;
  }
  return contenu.some(estUnTrace);
}

/**
 * Le calque à nommer dans le message, quand un dessin n'est déclaré nulle part.
 *
 * Le plus profond qui contienne encore tout le dessin : c'est celui que le
 * designer déclarerait. Un cadre « Badge » qui n'enveloppe qu'une instance
 * « skull » n'est pas l'icône ; « skull » l'est. La descente s'arrête dès que le
 * calque range plusieurs branches, ou dès qu'il ne reste que des tracés : un
 * « Vector » nommé par Figma ne dit rien à personne, et son parent porte le nom
 * que le designer a choisi.
 */
export function calqueDeDessinANommer(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
): SceneNode {
  let courant = node;
  for (let profondeur = 0; profondeur < MAX_STRUCTURE_DEPTH; profondeur += 1) {
    const branches = assignSlots(courant, iconNames, [], composed)
      .map(({ child }) => child);
    if (branches.length !== 1 || estUnTrace(branches[0])) return courant;
    [courant] = branches;
  }
  return courant;
}

/**
 * Avertit lorsque la borne de profondeur coupe un sous-arbre réellement
 * porteur. Un calque coupé alors qu'il ne contenait qu'un dessin ne manque à
 * personne et ne dit rien.
 */
export function depthLimitWarning(
  node: SceneNode,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
  depth: number,
): PointACorriger | null {
  if (depth < MAX_STRUCTURE_DEPTH) return null;
  if (informationDescendants(node, iconNames, composed).length === 0) return null;
  return pointDe(sujet('Layer', node).texte, {
    famille: 'disposition',
    manque: `il est imbriqué au-delà de ${MAX_STRUCTURE_DEPTH} niveaux, la profondeur `
      + `maximale que le contrat décrit.`,
    impact: `Le contenu de ce layer sera absent du contrat.`,
    action: `Remontez ce layer ou découpez le composant, puis réexportez.`,
  });
}
