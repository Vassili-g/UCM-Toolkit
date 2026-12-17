/**
 * Relations structurelles à l'intérieur d'un slot direct.
 *
 * Un slot peut envelopper un composant unifié ou porter une visibilité plus
 * profondément que son premier calque. Ces deux relations sont analysées ici
 * sans extraire de token ni connaître le nom du composant concerné.
 */
import { estUnArret, estUnContenuCoupe, getAllNodes, nearestAncestorInParEtapes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { normalizePropKey } from './parsers';
import { champDuNoeud } from './porteeDAnalyse';
import type { ComposedDependency, VisibilityTarget } from '@ucm-kit/core/format';

/**
 * Dépendances directes d'un slot, que le slot soit lui-même l'instance ou
 * qu'il l'enveloppe. Les dépendances d'une dépendance sont exclues.
 */
export function composedSlotDependencies(
  child: SceneNode,
  composed: ComposedInstances,
): ComposedDependency[] {
  const calcul = composedSlotDependenciesParEtapes(child, composed);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * Les dépendances déjà calculées, par relevé puis par slot. Un relevé est en lecture seule, et chaque forme dérivée
 * (`avecArretAuxPieces`, `avecLeContenuCoupe`) est un objet neuf : la mémoire ne survit pas au relevé. Sans elle, une analyse
 * relançait un `findAll` pour le même slot à chaque lecteur (2 367 fois pour un bouton de 170 variantes, P46 5.13).
 */
const DEPENDANCES_CALCULEES = new WeakMap<ComposedInstances, Map<string, readonly ComposedDependency[]>>();

/** Mêmes dépendances directes, interruptibles dans les ancêtres. */
export function* composedSlotDependenciesParEtapes(child: SceneNode, composed: ComposedInstances): Generator<void, ComposedDependency[]> {
  // Le contenu d'un `SLOT` rempli sort de la vue : ses dépendances ne sont pas celles du slot.
  if (estUnContenuCoupe(composed, child.id)) return [];
  const direct = composed.get(child.id);
  // Une pièce, ou un `SLOT` rempli, arrête le parcours sans être une dépendance : il ne se compte pas ici.
  if (direct && !estUnArret(composed, child.id)) return [direct];
  if (composed.size === 0 || !('findAll' in child)) return [];
  const memoire = DEPENDANCES_CALCULEES.get(composed) ?? new Map<string, readonly ComposedDependency[]>();
  DEPENDANCES_CALCULEES.set(composed, memoire);
  const connues = memoire.get(child.id);
  // Une copie : l'appelant reçoit un tableau neuf, comme avant la mémoire.
  if (connues) return [...connues];
  const resultat: ComposedDependency[] = [];
  for (const node of child.findAll((node) => composed.has(node.id))) {
    yield;
    if (estUnArret(composed, node.id) || (yield* nearestAncestorInParEtapes(node, child, composed))) continue;
    const dependency = composed.get(node.id);
    if (dependency) resultat.push(dependency);
  }
  memoire.set(child.id, [...resultat]);
  return resultat;
}

/**
 * Chemin de calques Figma relatif à une racine, cible comprise.
 *
 * Unique autorité : `visibilityTargets` s'en sert pour situer une visibilité
 * imbriquée, l'échantillon pour situer une surcharge dans une dépendance. Deux
 * constructions finiraient par différer d'un segment, et le consommateur
 * joindrait sur des chemins qui ne se correspondent plus.
 */
export function figmaPath(node: SceneNode, root: SceneNode): string[] {
  const path: string[] = [];
  let current: BaseNode | null | undefined = node;
  while (current && current !== root) {
    if ('name' in current) path.unshift(champDuNoeud<string>(current, 'name'));
    current = champDuNoeud<BaseNode | null>(current, 'parent');
  }
  return path;
}

/**
 * Décrit les visibilités imbriquées sans élargir leur portée.
 *
 * Une liaison masque son calque, jamais son enveloppe, qui garde sa place dans
 * le flux (FORMAT.md, §1). Les enfants publiés portent déjà leurs liaisons ;
 * seules les cibles sans slot propre restent dans `visibilityTargets`.
 */
export function nestedSlotVisibility(
  child: SceneNode,
  composed: ComposedInstances,
  _slotIsOptional = false,
  representedTargets: ReadonlySet<string> = new Set(),
): { visibilityProp?: string; visibilityTargets?: VisibilityTarget[] } {
  const nodes = getAllNodes(child, [], composed);
  const targets = nodes.filter(
    (node) =>
      node !== child
      && !composed.has(node.id)
      && Boolean(champDuNoeud<SceneNode['componentPropertyReferences']>(node, 'componentPropertyReferences')?.visible),
  );
  if (targets.length === 0) return {};

  // Les cibles qu'un enfant publié porte déjà à sa place exacte sortent d'ici.
  const restantes = targets.filter((target) => !representedTargets.has(target.id));
  if (restantes.length === 0) return {};
  return {
    visibilityTargets: restantes.map((target) => ({
      visibilityProp: normalizePropKey(champDuNoeud<SceneNode['componentPropertyReferences']>(target, 'componentPropertyReferences')!.visible!),
      figmaPath: figmaPath(target, child),
    })),
  };
}
