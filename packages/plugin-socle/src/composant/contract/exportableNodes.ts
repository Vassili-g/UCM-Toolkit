/**
 * Parcours des nodes qui peuvent réellement participer au contrat.
 *
 * Un calque masqué reste pertinent si une prop ou une variable peut le rendre
 * visible. À l'inverse, un sous-arbre statiquement masqué est élagué avant
 * toute extraction pour qu'il ne fournisse ni tokens, ni slots, ni wrapper.
 *
 * Deuxième motif d'élagage : les composants unifiés imbriqués. Leurs calques
 * appartiennent à leur contrat, pas à celui du composé qui les embarque
 * (cf. `composedComponents.ts`) ; l'instance elle-même reste visible, car le
 * composé doit pouvoir la décrire comme un de ses slots.
 */
import { variableAliases } from '../variables';
import { getBinding } from './nodeBindings';
import { compter } from './mesure';
import { champDuNoeud, descendantsBruts, memoriserLeParcoursFiltre, parcoursFiltreMemorise } from './porteeDAnalyse';
import type { ComposedDependency } from '@ucm-kit/core/format';
import { noter, phraseDe, pointDe, pousserNote, sujet } from './localisation';
import type { PointACorriger, Sujet } from './localisation';
import { estUnCalqueTexte, type CalqueTexte } from './textRendering';

/** Le parent d'un calque, lu une fois par portée : chaque parcours remonte les mêmes ancêtres. */
const parentDe = (node: BaseNode): BaseNode | null => champDuNoeud<BaseNode | null>(node, 'parent');

/** Vrai si la visibilité peut changer via l'API publique ou un mode de variable. */
function hasDynamicVisibility(node: SceneNode): boolean {
  return Boolean(champDuNoeud<SceneNode['componentPropertyReferences']>(node, 'componentPropertyReferences')?.visible)
    || variableAliases(getBinding(node, 'visible')).length > 0;
}

/**
 * Un node masqué sans liaison de visibilité ne peut être rendu dans cet état.
 *
 * Exporté pour rester l'unique autorité : l'échantillon compare une instance à
 * son maître par position, donc sans passer par `getAllNodes`, et doit taire
 * les mêmes calques que lui, sans quoi la maquette « montrerait » un calque
 * que le contrat déclare invisible.
 */
export function isStaticallyHidden(node: SceneNode): boolean {
  return champDuNoeud(node, 'visible') === false && !hasDynamicVisibility(node);
}

/** Détecte une liaison, y compris dans `boundVariables.componentProperties`. */
function containsVariableAlias(value: unknown): boolean {
  if (variableAliases(value).length > 0) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).some(containsVariableAlias);
}

/**
 * Vrai si une peinture du calque porte elle-même une variable. Figma ne recopie pas ces alias dans
 * `boundVariables.fills` ni `boundVariables.strokes` d'un calque sous style de peinture.
 */
export function porteUnePeintureLiee(node: SceneNode): boolean {
  return (['fills', 'strokes'] as const).some((champ) => {
    const peintures = champDuNoeud<unknown>(node, champ);
    return Array.isArray(peintures)
      && peintures.some((p) => variableAliases((p as { boundVariables?: { color?: unknown } } | null)?.boundVariables?.color).length > 0);
  });
}

function hasVariableBindings(node: SceneNode): boolean {
  return containsVariableAlias(champDuNoeud(node, 'boundVariables')) || porteUnePeintureLiee(node);
}

/**
 * Un point à corriger poussé une seule fois, quel que soit le nombre de calques
 * qui l'ont produit. La déduplication porte sur la phrase, comme partout
 * ailleurs dans le moteur, et chaque calque reste inscrit comme cible du point.
 */
function pousserUneFois(warnings: string[], point: PointACorriger, sujetDuPoint: Sujet): void {
  const message = phraseDe(point);
  if (warnings.includes(message)) {
    noter(warnings, message, sujetDuPoint);
    return;
  }
  pousserNote(warnings, point, sujetDuPoint);
}

/**
 * Le diagnostic d'un calque masqué sans liaison de visibilité dont le contenu porte une variable. Une
 * seule fonction l'émet, au premier calcul comme à chaque reprise de la mémoire.
 */
function signalerUnMasque(warnings: string[], hidden: SceneNode): void {
  const sujetDuCalque = sujet('Layer', hidden);
  pousserUneFois(
    warnings,
    pointDe(sujetDuCalque.texte, {
      famille: 'disposition',
      manque: `il est masqué, et aucune propriété booléenne ni variable ne pilote sa `
        + `visibilité.`,
      impact: `Le contrat l'exclut avec tout son contenu : le développeur ne le rendra jamais.`,
      action: `Si le composant doit pouvoir l'afficher, reliez sa visibilité à une boolean `
        + `property ou à une variable, puis réexportez.`,
    }),
    sujetDuCalque,
  );
}

/** Ce que la portée garde d'un parcours rendable : les calques, et les masqués à signaler dans l'ordre. */
type ParcoursFiltre = { readonly nodes: readonly SceneNode[]; readonly masques: readonly SceneNode[] };

/**
 * Les composants unifiés imbriqués d'un sous-arbre : id de l'instance →
 * dépendance complète. Une seule structure sert les deux besoins : élaguer le
 * parcours (`has`) et décrire fidèlement le slot (`get`), visibilité comprise.
 */
export type ComposedInstances = ReadonlyMap<string, ComposedDependency> & {
  /** Les instances de pièces reconnues par leurs maîtres pendant le relevé, avec la clé de la pièce que chaque id d'instance désigne. */
  readonly piecesInternes?: ReadonlyMap<string, string>;
  /** Vrai pour la copie que rend `avecArretAuxPieces` : chaque pièce y est une entrée d'arrêt, sans être une dépendance. */
  readonly arretAuxPieces?: true;
  /** Les `SLOT` dont l'hôte a rempli le contenu, que `avecLeContenuCoupe` retire du parcours de l'occurrence. */
  readonly contenusCoupes?: ReadonlySet<string>;
};

/** Les copies rendues par `avecArretAuxPieces`, par relevé d'origine, avec ses deux tailles : un relevé complété depuis se recopie. */
const relevesAvecArret = new WeakMap<ComposedInstances, { readonly releve: ComposedInstances; readonly pieces: number; readonly entrees: number }>();

/**
 * Le même relevé, où chaque pièce arrête le parcours comme une dépendance : ses descendants sortent du
 * parcours de l'hôte, elle compte comme une information, et elle n'est jamais une dépendance. C'est la
 * forme 15.0 de l'hôte. Sans pièce, le relevé lui-même, inchangé.
 *
 * La copie a sa propre identité de contenu : la mémoire des parcours (`porteeDAnalyse.ts`) ne confond
 * pas ses parcours avec ceux du relevé qui descend dans les pièces. Elle est gardée avec le relevé : chaque
 * étape de l'analyse la demande, et la mémoire des parcours reconnaît la même table sans en comparer le contenu.
 */
export function avecArretAuxPieces(composed: ComposedInstances): ComposedInstances {
  const pieces = composed.piecesInternes;
  if (!pieces || pieces.size === 0) return composed;
  const garde = relevesAvecArret.get(composed);
  if (garde && garde.pieces === pieces.size && garde.entrees === composed.size) return garde.releve;
  const arret = new Map(composed);
  for (const [id, cle] of pieces) arret.set(id, { component: cle, figmaLayer: cle });
  const releve = Object.assign(arret, { piecesInternes: pieces, arretAuxPieces: true as const });
  relevesAvecArret.set(composed, { releve, pieces: pieces.size, entrees: composed.size });
  return releve;
}

/** Vrai si cette instance est une pièce où le relevé `avecArretAuxPieces` arrête le parcours. */
export function estUnePieceDeLArret(composed: ComposedInstances, id: string): boolean {
  return composed.arretAuxPieces === true && composed.piecesInternes?.has(id) === true;
}

/**
 * Le même relevé, où le contenu de ces `SLOT` sort du parcours (forme 15.0, §2.9) : l'hôte l'a rempli, et le contrat ne le décrit
 * pas. Le `SLOT` reste un calque de la vue, sans enfant ; il n'est pas une dépendance. Sans `SLOT`, le relevé lui-même, inchangé.
 *
 * Le parcours coupe comme pour une dépendance, par `composed.has` : les entrées ajoutées ne servent que cela, et
 * `estUnContenuCoupe` les distingue des vraies dépendances. La copie a sa propre identité de contenu.
 */
export function avecLeContenuCoupe(composed: ComposedInstances, slots: ReadonlyMap<string, string>): ComposedInstances {
  if (slots.size === 0) return composed;
  const coupe = new Map(composed);
  for (const [id, nom] of slots) coupe.set(id, { component: 'SLOT', figmaLayer: nom });
  return Object.assign(coupe, {
    piecesInternes: composed.piecesInternes,
    ...(composed.arretAuxPieces ? { arretAuxPieces: true as const } : {}),
    contenusCoupes: new Set([...(composed.contenusCoupes ?? []), ...slots.keys()]),
  });
}

/** Vrai si ce `SLOT` est un contenu que `avecLeContenuCoupe` a retiré du parcours. */
export function estUnContenuCoupe(composed: ComposedInstances, id: string): boolean {
  return composed.contenusCoupes?.has(id) === true;
}

/** Vrai si ce calque arrête le parcours sans être une dépendance : une pièce du relevé 15.0, ou un `SLOT` rempli. */
export function estUnArret(composed: ComposedInstances, id: string): boolean {
  return estUnePieceDeLArret(composed, id) || estUnContenuCoupe(composed, id);
}

/**
 * Le relevé de `avecArretAuxPieces`, sans l'arrêt de cette instance : c'est le relevé qui décrit l'occurrence d'une pièce depuis
 * sa propre racine. `getAllNodes` rend la seule racine quand elle est composée, et la vue d'une occurrence est justement son
 * contenu. Les pièces qu'elle contient restent des arrêts. Un relevé sans arrêt aux pièces est rendu tel quel.
 */
export function sansLArretDe(composed: ComposedInstances, id: string): ComposedInstances {
  if (composed.arretAuxPieces !== true || !composed.has(id)) return composed;
  const sans = new Map(composed);
  sans.delete(id);
  return Object.assign(sans, {
    piecesInternes: composed.piecesInternes,
    arretAuxPieces: true as const,
    ...(composed.contenusCoupes ? { contenusCoupes: composed.contenusCoupes } : {}),
  });
}

/**
 * Vrai si un ancêtre strict du node, sous la racine, est une instance composée.
 *
 * La remontée d'ancêtres vit ici, avec les autres règles de parcours, pour
 * n'exister qu'une fois : `getAllNodes` s'en sert pour élaguer, et
 * `composedComponents` pour ne déclarer que ses dépendances directes.
 */
export function hasAncestorIn(
  node: SceneNode,
  root: SceneNode,
  composed: ComposedInstances,
): boolean {
  return nearestAncestorIn(node, root, composed) !== null;
}

/**
 * Le plus proche ancêtre strict du node qui est une instance composée, ou null.
 *
 * Même remontée que `hasAncestorIn`, dont elle est devenue l'implémentation :
 * répondre « lequel » plutôt que « y en a-t-il un » suffit à rattacher chaque
 * dépendance imbriquée à celle qui la contient, sans qu'une seconde remontée
 * d'ancêtres existe ailleurs.
 *
 * Strictement ancêtre, comme son aînée : inclure le node lui-même ferait
 * élaguer l'instance de dépendance par `getAllNodes`, et le composé perdrait le
 * slot qui la rend.
 */
export function nearestAncestorIn(
  node: SceneNode,
  root: SceneNode,
  composed: ComposedInstances,
): ComposedDependency | null {
  const calcul = nearestAncestorInParEtapes(node, root, composed);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même ancêtre strict, avec une étape par parent. */
export function* nearestAncestorInParEtapes(node: SceneNode, root: SceneNode, composed: ComposedInstances): Generator<void, ComposedDependency | null> {
  if (composed.size === 0) return null;

  let current: BaseNode | null | undefined = parentDe(node);
  while (current && current !== root) {
    yield;
    const dependency = composed.get(current.id);
    if (dependency) return dependency;
    current = parentDe(current);
  }
  return null;
}

/**
 * Renvoie la racine et les descendants qui peuvent être rendus.
 *
 * La racine contractée reste toujours lisible : sa visibilité sur le canvas
 * Figma ne décide pas si le composant lui-même existe. Pour les descendants,
 * un parent statiquement masqué élague tout son sous-arbre. Un seul warning
 * est produit si ce sous-arbre portait des variables ; un simple repère de
 * travail masqué est ignoré sans bruit.
 *
 * `composed` élague de la même façon les composants unifiés imbriqués, mais
 * sans avertir : leurs calques ne sont pas perdus, ils sont décrits par leur
 * propre contrat et l'instance reste listée dans `composes`.
 */
export function getAllNodes(
  root: SceneNode,
  warnings: string[] = [],
  composed: ComposedInstances = new Map(),
): SceneNode[] {
  const calcul = getAllNodesParEtapes(root, warnings, composed);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même parcours rendable, interruptible après le relevé natif de Figma. */
export function* getAllNodesParEtapes(
  root: SceneNode,
  warnings: string[] = [],
  composed: ComposedInstances = new Map(),
): Generator<void, SceneNode[]> {
  const calcul = releverLesNodesParEtapes(root, warnings, composed);
  try {
    while (true) {
      const debut = Date.now();
      let etape: IteratorResult<void, SceneNode[]>;
      try { etape = calcul.next(); }
      finally { compter('msGetAllNodes', Date.now() - debut); }
      if (etape.done) return etape.value;
      yield;
    }
  } finally { calcul.return([]); }
}

function* releverLesNodesParEtapes(root: SceneNode, warnings: string[], composed: ComposedInstances): Generator<void, SceneNode[]> {
  // Une reprise rend une copie des calques et rejoue, dans le canal de l'appelant, les diagnostics du
  // calcul d'origine, dans le même ordre. Elle ne compte pas dans `appelsGetAllNodes`, qui compte les
  // filtres calculés.
  const connu = parcoursFiltreMemorise<ParcoursFiltre>(root, composed);
  if (connu) {
    for (const masque of connu.masques) signalerUnMasque(warnings, masque);
    return connu.nodes.slice();
  }
  // La racine elle-même peut être un composant unifié : c'est la forme d'un
  // slot qui rend directement sa dépendance. `hasAncestorIn` ne teste que les
  // ancêtres stricts et ne la couvre donc pas ; sans cette ligne, le parent
  // décrirait les calques, les visibilités et les icônes d'un contrat voisin.
  compter('appelsGetAllNodes');
  if (composed.has(root.id)) return [root];

  const descendants = descendantsBruts(root);
  if (composed.size === 0) {
    let tousVisibles = true;
    const visibles = [root];
    for (const node of descendants) {
      yield;
      if (isStaticallyHidden(node)) {
        tousVisibles = false;
        break;
      }
      visibles.push(node);
    }
    if (tousVisibles) {
      memoriserLeParcoursFiltre(root, composed, { nodes: visibles.slice(), masques: [] } satisfies ParcoursFiltre);
      return visibles;
    }
  }
  const ignoredBindings = new Map<SceneNode, boolean>();
  const exportable: SceneNode[] = [root];
  type Etat = { hidden: SceneNode | null; composed: boolean };
  const visible: Etat = { hidden: null, composed: false };
  const etats = new Map<BaseNode, Etat>([[root, visible]]);

  // Un ancêtre se lit une fois par parcours. La pile accepte aussi un relevé
  // dont les descendants précèdent leurs parents, sans récursion profonde.
  const etatDe = function* (node: BaseNode | null): Generator<void, Etat> {
    const chemin: BaseNode[] = [];
    let parent = node;
    while (parent && !etats.has(parent)) {
      yield;
      chemin.push(parent);
      parent = parentDe(parent);
    }
    let etat = parent ? etats.get(parent)! : visible;
    while (chemin.length > 0) {
      yield;
      const courant = chemin.pop()!;
      etat = {
        hidden: etat.hidden ?? ('visible' in courant && isStaticallyHidden(courant as SceneNode)
          ? courant as SceneNode : null),
        composed: etat.composed || composed.has(courant.id),
      };
      etats.set(courant, etat);
    }
    return etat;
  };

  for (const node of descendants) {
    yield;
    // L'instance composée elle-même n'est pas élaguée : seul son contenu l'est.
    if ((yield* etatDe(parentDe(node))).composed) continue;

    const hidden = (yield* etatDe(node)).hidden;
    if (!hidden) {
      exportable.push(node);
      continue;
    }
    ignoredBindings.set(hidden, (ignoredBindings.get(hidden) ?? false) || hasVariableBindings(node));
  }

  const masques: SceneNode[] = [];
  for (const [hidden, hasBindings] of ignoredBindings) {
    yield;
    if (!hasBindings) continue;
    masques.push(hidden);
    signalerUnMasque(warnings, hidden);
  }
  memoriserLeParcoursFiltre(root, composed, { nodes: exportable.slice(), masques } satisfies ParcoursFiltre);

  return exportable;
}

/**
 * Vrai si la racine porte une instance que le contrat peut rendre : aucun
 * calque statiquement masqué entre elle et la racine, elle comprise.
 *
 * C'est `getAllNodes(racine).some(…)` sur le type `INSTANCE`, sans relever
 * tout l'arbre : le filtre natif ne rend que les instances, et chacune ne
 * remonte que ses ancêtres. Le repli sur `findAll` garde les runtimes qui ne
 * servent pas `findAllWithCriteria`.
 */
export function contientUneInstanceRendue(racine: SceneNode): boolean {
  const calcul = contientUneInstanceRendueParEtapes(racine);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même détection, interruptible entre instances et ancêtres après le filtre natif. */
export function* contientUneInstanceRendueParEtapes(racine: SceneNode): Generator<void, boolean> {
  if (!('findAll' in racine)) return false;
  const parCriteres = (racine as Partial<ChildrenMixin>).findAllWithCriteria;
  if (typeof parCriteres === 'function') compter('appelsFindAllWithCriteria');
  const instances = typeof parCriteres === 'function'
    ? (parCriteres.call(racine, { types: ['INSTANCE'] }) as SceneNode[])
    : racine.findAll((node) => node.type === 'INSTANCE');
  for (const instance of instances) {
    yield;
    let masque = false;
    let courant: BaseNode | null = instance;
    while (courant && courant !== racine) {
      yield;
      if (isStaticallyHidden(courant as SceneNode)) { masque = true; break; }
      courant = parentDe(courant);
    }
    if (!masque) return true;
  }
  return false;
}

/**
 * Renvoie tous les calques texte d'un sous-arbre, dans l'ordre du document.
 * Le libellé d'un composant embarqué n'en est pas un : sans l'élagage, une
 * Alert emprunterait la typographie du bouton qu'elle contient.
 *
 * Le compte importe autant que le premier élément : un calque qui en contient
 * plusieurs porte plusieurs typographies, et n'en retenir qu'une appliquerait
 * celle du titre à la description. Les deux besoins partagent donc ce parcours,
 * plutôt qu'un « premier texte » et un « compte des textes » libres de diverger.
 */
export function textNodes(
  node: SceneNode,
  warnings: string[] = [],
  composed: ComposedInstances = new Map(),
): CalqueTexte[] {
  if (estUnCalqueTexte(node)) return [node];
  return getAllNodes(node, warnings, composed).filter(
    (child): child is CalqueTexte => estUnCalqueTexte(child),
  );
}
