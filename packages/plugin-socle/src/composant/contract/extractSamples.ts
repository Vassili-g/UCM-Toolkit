/**
 * Ce que la maquette Figma montre : l'échantillon, unique autorité.
 *
 * Le contrat décrit ce qu'un composant peut rendre ; il ne disait pas ce que le
 * designer y a réellement écrit. Cette information existait déjà, mais par
 * accident : Figma nomme un calque texte d'après son contenu tant que personne
 * ne l'a renommé, si bien que `figmaLayer` répondait tantôt « quel calque »,
 * tantôt « quel texte », sans qu'on puisse distinguer les deux. Ce module démêle
 * l'identité du contenu et rend le second fiable.
 *
 * Trois règles le tiennent, et elles valent pour tout ce qui suit :
 *
 * 1. **Rien que des valeurs de props.** Du texte, un booléen, une valeur d'enum,
 *    un nom de composant : jamais un token, une couleur, une dimension. Une
 *    donnée de rendu qui manquerait ici manque au contrat normatif, et c'est là
 *    qu'il faut la corriger.
 * 2. **Aucun geste demandé.** L'échantillon n'avertit de rien et ne dégrade
 *    jamais la couverture : ce qu'il ne sait pas lire, il l'omet. Il donne du
 *    contexte, il n'engage personne.
 * 3. **On lit ce qu'une instance expose, jamais ce qu'elle contient.** Les
 *    calques d'une dépendance appartiennent à son contrat. Seules ses props et
 *    ce que ce parent y a changé remontent ici : les surcharges que
 *    `InstanceNode.overrides` rapporte, et les remplacements d'instance qu'il ne
 *    rapporte pas, lus en comparant l'instance à son maître.
 */
import { ownerComponentName } from './composedComponents';
import type {
  DependencyPropertySurface,
  DependencyPropertySurfaces,
  MasterInstanceDefaults,
  PropDeDependanceExposee,
  SwapDefaults,
} from './composedComponents';
import { componentOwner } from './composedComponents';
import { estUnContenuCoupe, estUnePieceDeLArret } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import type { PublishedNodePaths } from './extractLayout';
import { champDuNoeud } from './porteeDAnalyse';
import { textSlotsParEtapes } from './extractVariantTypography';
import {
  isStateProperty,
  normalizePropKey,
  normalizePropValue,
} from './parsers';
import type { ContractPropertyModel } from './parsers';
import { proprietesDeLInstance } from './proprietesDeLInstance';
import type { ProprietesPosees } from './proprietesDeLInstance';
import { figmaPath } from './slotRelations';
import { estUneValeurDesactivee } from '@ucm-kit/core/format';
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import type {
  ComposedDependency,
  ContractSample,
  SampleInstance,
  SampleOverride,
  SampleSwap,
  SampleText,
} from '@ucm-kit/core/format';

/** Ce que le module a besoin de savoir d'un variant pour l'échantillonner. */
export type SampleSource = {
  /** Un variant, ou l'instance d'une occurrence de pièce : sa racine borne la visibilité et le parcours. */
  component: ComponentNode | InstanceNode;
  /** Chemins de l'arbre exact, collectés pendant l'extraction de sa vue. */
  paths: PublishedNodePaths;
  /**
   * Les calques texte que `args` porte, par `nodeId` : ceux dont la TEXT property est publiée. Un texte lié à une propriété que le
   * contrat ne publie pas (celle d'un détail décrit à plat) n'est dans aucun `args` et reste à `text`. Absent, tout texte lié est
   * tenu pour porté, ce que fait l'occurrence d'une pièce, dont `args` vient des propriétés de la pièce.
   */
  textesPortes?: ReadonlySet<string>;
};

/** Les calques texte que publient ces liaisons, à passer en `textesPortes`. */
export function textesPortesPar(liaisons: readonly { target: string; nodeId: string }[]): ReadonlySet<string> {
  return new Set(liaisons.filter(({ target }) => target === 'characters').map(({ nodeId }) => nodeId));
}

/**
 * Visibilité effective d'un node dans l'instantané courant, `owner` inclus.
 *
 * Contrairement à `isStaticallyHidden`, une liaison dynamique ne transforme
 * pas `false` en « potentiellement visible » : l'échantillon décrit ce que la
 * maquette affiche maintenant.
 *
 * Ce que cette lecture filtre est le relevé positionnel nu, et jamais `args` ;
 * la frontière est la racine du composant exporté, jamais l'instance de
 * dépendance. La règle et son pourquoi vivent dans `docs/format/FORMAT.md`, section
 * « 9. Échantillon de maquette ». La composition (`node` visible jusqu'à son
 * instance, puis l'instance visible jusqu'à la racine) garde au passage la
 * garde de confinement de la remontée.
 */
export function isVisibleInSample(node: SceneNode, owner: SceneNode): boolean {
  const calcul = visibleParEtapes(node, owner);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

function* visibleParEtapes(node: SceneNode, owner: SceneNode): Generator<void, boolean> {
  let current: BaseNode | null | undefined = node;
  while (current) {
    yield;
    if ('visible' in current && champDuNoeud(current, 'visible') === false) return false;
    if (current === owner) return true;
    current = champDuNoeud<BaseNode | null>(current, 'parent');
  }
  return false;
}

/**
 * Le calque que chaque liaison `mainComponent` de cette instance désigne.
 *
 * Le relevé s'arrête sur une dépendance de la dépendance : ses calques sont
 * liés à ses propriétés, et un nom technique homonyme y volerait la réponse.
 * Il ne descend pas non plus sous un calque déjà lié : une INSTANCE_SWAP place
 * un composant entier, dont les liaisons internes appartiennent à celui-ci.
 *
 * Un `slot`, en revanche, ne coupe rien ici : cette borne appartient aux
 * comparaisons positionnelles, quand cette lecture-ci est nominale et joint
 * `componentPropertyReferences` à une propriété déclarée. Couper sur un `slot`
 * retirerait la clé d'`args` et la cible de `viaProps` sans que `swaps`
 * reprenne la main.
 */
function* swapTargets(
  scope: InstanceNode,
  composed: ComposedInstances,
): Generator<void, Map<string, InstanceNode>> {
  const cibles = new Map<string, InstanceNode>();
  const stack: SceneNode[] = [scope];
  while (stack.length > 0) {
    yield;
    const node = stack.pop();
    if (!node) break;
    if (node !== scope) {
      if (composed.has(node.id)) continue;
      const reference = swapReferenceOf(node);
      if (reference && node.type === 'INSTANCE') {
        // L'ordre du document tranche : Figma interdit deux calques liés à la
        // même INSTANCE_SWAP, mais la lecture ne doit pas en dépendre.
        if (!cibles.has(reference)) cibles.set(reference, node);
        continue;
      }
    }
    const children = 'children' in node ? champDuNoeud<readonly SceneNode[]>(node, 'children') : [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      yield;
      stack.push(children[index]);
    }
  }
  return cibles;
}

/** La propriété INSTANCE_SWAP dont ce calque tient son composant, si Figma en déclare une. */
function swapReferenceOf(node: SceneNode): string | undefined {
  try {
    return node.componentPropertyReferences?.mainComponent ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Traduit les propriétés appliquées d'une instance dans les clés publiques du
 * contrat de son composant.
 *
 * Le modèle vient de `extractContractPropertyModel`, la fonction pure qui
 * produit précisément ces clés lors de l'export de la dépendance : les noms
 * publiés ici sont donc les siens, renommage sémantique compris. Ses
 * avertissements sont jetés : ils appartiennent à cet export-là, pas à
 * celui-ci.
 *
 * `resolveSwap` existe parce que `componentProperties` rend, pour une
 * INSTANCE_SWAP, l'identifiant du node placé (« 1:1 ») et jamais son nom, que
 * la règle 1 refuse. `propertyBindings.appliedValue` porte la même règle pour
 * le composant exporté.
 */
function* argumentsOf(
  properties: ProprietesPosees,
  model: ContractPropertyModel,
  args: Record<string, string | boolean>,
  resolveSwap: (figmaName: string) => Generator<void, InstanceNode | undefined>,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  viaProps: Set<string>,
): Generator<void, void> {
  for (const figmaName of Object.keys(properties)) {
    yield;
    const property = properties[figmaName];
    const brute = normalizePropKey(figmaName);
    // Une variant property est indexée sans son « #id », les autres avec.
    const key = model.publicPropertyKeyByFigmaName.get(figmaName)
      ?? model.publicVariantKeyByRawKey.get(brute);
    // Une propriété rejetée du modèle public ne doit jamais réapparaître sous
    // sa clé brute.
    if (!key) continue;

    let value: string | boolean | undefined;
    let cible: InstanceNode | undefined;
    if (property.type === 'VARIANT' && typeof property.value === 'string') {
      value = normalizePropValue(property.value);
    } else if (property.type === 'BOOLEAN' && typeof property.value === 'boolean') {
      value = property.value;
    } else if (property.type === 'TEXT' && typeof property.value === 'string') {
      value = property.value;
    } else if (property.type === 'INSTANCE_SWAP') {
      cible = yield* resolveSwap(figmaName);
      const main = cible ? mainByInstanceId.get(cible.id) : undefined;
      // Un remplacement qu'on ne sait pas nommer est omis, jamais deviné : la
      // règle 2 interdit de dégrader, et `swaps` reste alors le seul relevé.
      value = main ? ownerComponentName(main) : undefined;
    }

    // L'axe d'états n'est pas une prop : le contrat de la dépendance le publie
    // dans `stateModel`. Sa valeur reste néanmoins publiée sous la clé de
    // l'axe : c'est elle qui permet de rapprocher cet échantillon d'un
    // `variants[].values` de ce contrat-là. Sa valeur « Disable » porte en plus
    // la prop publique que le contrat en tire.
    if (isStateProperty(key) && estUneValeurDesactivee(property.value)) {
      Object.defineProperty(args, 'disabled', {
        value: true, enumerable: true, writable: true, configurable: true,
      });
    }
    if (value === undefined) continue;
    if (Object.prototype.hasOwnProperty.call(args, key)) continue;
    Object.defineProperty(args, key, {
      value, enumerable: true, writable: true, configurable: true,
    });
    // Ce calque a désormais son propriétaire dans `args` : `swaps` ne doit plus
    // le rapporter. Cf. `swapsOf`.
    if (cible) viaProps.add(cible.id);
  }
}

/**
 * La surface publique du composant qu'une instance pose.
 *
 * `propertySurfaces` est l'unique autorité sur la surface publique d'une
 * dépendance : elle est construite du même geste que l'export
 * autonome de cette dépendance. Un owner absent de l'index laisse donc la
 * dépendance sans `args`, plutôt qu'une surface fabriquée ici.
 */
function surfaceDeLInstance(
  instance: InstanceNode,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  propertySurfaces: DependencyPropertySurfaces,
): DependencyPropertySurface | null {
  const main = mainByInstanceId.get(instance.id);
  if (!main) return null;
  const parent = champDuNoeud<BaseNode | null>(main, 'parent');
  const owner = parent?.type === 'COMPONENT_SET' ? parent : main;
  return propertySurfaces.get(owner.id) ?? null;
}

/** Ce qu'une instance applique, et les calques dont `args` répond déjà. */
type InstanceArguments = {
  args: Record<string, string | boolean>;
  /** Ids des calques qu'une INSTANCE_SWAP publiée a déjà nommés. Cf. `swapsOf`. */
  viaProps: Set<string>;
};

/** Les instances d'identifiants `cherches` sous `instance`, masquées et pièces comprises. */
function* calquesSous(instance: InstanceNode, cherches: ReadonlySet<string>): Generator<void, Map<string, InstanceNode>> {
  const trouves = new Map<string, InstanceNode>();
  const pile: SceneNode[] = [instance];
  while (pile.length > 0 && trouves.size < cherches.size) {
    yield;
    const node = pile.pop() as SceneNode;
    if (node.type === 'INSTANCE' && cherches.has(node.id)) trouves.set(node.id, node);
    let enfants: readonly SceneNode[] = [];
    try { enfants = 'children' in node ? champDuNoeud<readonly SceneNode[]>(node, 'children') : []; } catch { enfants = []; }
    for (let index = enfants.length - 1; index >= 0; index -= 1) pile.push(enfants[index]);
  }
  return trouves;
}

/**
 * Les valeurs que l'instance porte pour les props que son composant tient d'instances exposées, sous les clés de la surface.
 * Une clé sans calque, avec deux calques, ou dont le calque pose un autre composant que celui attendu, s'omet.
 */
function* argumentsExposes(
  instance: InstanceNode,
  exposees: readonly PropDeDependanceExposee[],
  args: Record<string, string | boolean>,
  resolveurPour: (scope: InstanceNode) => (figmaName: string) => Generator<void, InstanceNode | undefined>,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  viaProps: Set<string>,
): Generator<void, void> {
  const parCle = new Map<string, Array<{ id: string; exposee: PropDeDependanceExposee }>>();
  const cherches = new Set<string>();
  for (const exposee of exposees) {
    yield;
    const id = joindreNodeIds(instance.id, exposee.instanceDeValeurId ?? exposee.instanceId);
    cherches.add(id);
    const candidats = parCle.get(exposee.cle) ?? [];
    candidats.push({ id, exposee });
    parCle.set(exposee.cle, candidats);
  }
  const calques = yield* calquesSous(instance, cherches);
  const resolveurs = new Map<string, ReturnType<typeof resolveurPour>>();
  for (const [cle, candidats] of parCle) {
    yield;
    const lus = candidats.flatMap(({ id, exposee }) => {
      const calque = calques.get(id);
      const main = mainByInstanceId.get(id);
      return calque && main && componentOwner(main)?.id === exposee.proprietaire ? [{ calque, figmaName: exposee.figmaName }] : [];
    });
    if (lus.length !== 1) continue;
    const { calque, figmaName } = lus[0];
    const property = proprietesDeLInstance(calque, mainByInstanceId.get(calque.id))[figmaName];
    if (!property) continue;
    let resolveur = resolveurs.get(calque.id);
    if (!resolveur) resolveurs.set(calque.id, resolveur = resolveurPour(calque));
    yield* argumentsOf(
      { [figmaName]: property },
      { props: {}, publicVariantKeyByRawKey: new Map(), publicPropertyKeyByFigmaName: new Map([[figmaName, cle]]) },
      args, resolveur, mainByInstanceId, viaProps,
    );
  }
}

/**
 * Les valeurs appliquées d'une instance : ses propres props publiques, puis celles que son composant tient de ses instances
 * exposées, dans l'ordre et sous les clés de sa surface.
 *
 * Le relevé des cibles d'INSTANCE_SWAP est paresseux : un composé dont aucune
 * dépendance n'expose de remplacement natif ne parcourt aucun sous-arbre de
 * plus qu'avant.
 */
function* instanceArguments(
  instance: InstanceNode,
  surface: DependencyPropertySurface,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
): Generator<void, InstanceArguments> {
  const args: Record<string, string | boolean> = {};
  const viaProps = new Set<string>();
  const resolveurPour = (scope: InstanceNode) => {
    let cibles: Map<string, InstanceNode> | null = null;
    return function* (figmaName: string): Generator<void, InstanceNode | undefined> {
      cibles ??= yield* swapTargets(scope, composed);
      return cibles.get(figmaName);
    };
  };

  yield* argumentsOf(
    proprietesDeLInstance(instance, mainByInstanceId.get(instance.id)), surface.direct, args,
    resolveurPour(instance), mainByInstanceId, viaProps,
  );
  const main = mainByInstanceId.get(instance.id);
  const exposees = main ? surface.exposees?.get(main.id) : undefined;
  if (exposees) yield* argumentsExposes(instance, exposees, args, resolveurPour, mainByInstanceId, viaProps);

  return { args, viaProps };
}

/**
 * Le réglage d'une instance : le nom de son composant propriétaire et ses valeurs appliquées, aux clés publiques du contrat de ce
 * composant, avec la lecture exacte d'`args` (`instanceArguments`). Rien sans maître lu ni surface indexée : le réglage ne se
 * fabrique pas depuis `componentProperties` seul.
 */
export function* reglageDeLInstance(
  instance: InstanceNode,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  propertySurfaces: DependencyPropertySurfaces,
): Generator<void, { composant: string; args: Record<string, string | boolean> } | undefined> {
  const main = mainByInstanceId.get(instance.id);
  const surface = surfaceDeLInstance(instance, mainByInstanceId, propertySurfaces);
  if (!main || !surface) return undefined;
  const { args } = yield* instanceArguments(instance, surface, composed, mainByInstanceId);
  return { composant: ownerComponentName(main), args };
}

/**
 * Ce que ce parent a changé dans une instance, indexé par le node touché.
 *
 * `instance.overrides` ne rend que les surcharges directes : ce que le composant
 * de la dépendance fournit lui-même n'y figure pas, et c'est exactement la
 * frontière recherchée. La lecture est défensive de bout en bout, un
 * identifiant qu'on ne sait pas résoudre, un champ hors des deux retenus, un
 * runtime qui n'expose pas le tableau : rien de tout cela ne doit interrompre un
 * export dont ce champ n'est qu'un complément.
 */
function* overridesOf(
  instance: InstanceNode,
  root: SceneNode,
  nodesById: ReadonlyMap<string, SceneNode>,
): Generator<void, Array<{ node: SceneNode; override: SampleOverride }>> {
  // Une instance que la maquette ne montre pas n'affiche aucun de ses textes.
  // Le calcul se fait une fois pour tout le relevé, pas par surcharge.
  const instanceVisible = yield* visibleParEtapes(instance, root);
  let releves: readonly { id: string; overriddenFields: NodeChangeProperty[] }[] = [];
  try {
    releves = instance.overrides ?? [];
  } catch {
    return [];
  }

  // Deux champs seulement. `NodeChangeProperty` en compte des dizaines, mais
  // toutes les autres décrivent du rendu (remplissage, rayon, dimension) que
  // la règle 1 écarte. `mainComponent` n'y figure pas du tout : Figma ne
  // l'expose pas dans ce relevé, et une icône substituée sans propriété reste
  // donc hors de portée. Le geste attendu est d'exposer un INSTANCE_SWAP, et le
  // cas rejoint alors `args`.
  const resultats: Array<{ node: SceneNode; override: SampleOverride }> = [];
  for (const releve of releves) {
    yield;
    const node = nodesById.get(releve.id);
    if (!node || node === instance) continue;
    const champs = new Set<string>(releve.overriddenFields ?? []);
    const override: SampleOverride = { figmaPath: [] };
    let porte = false;
    if (
      champs.has('characters')
      && node.type === 'TEXT'
      && instanceVisible
      && (yield* visibleParEtapes(node, instance))
    ) {
      override.text = node.characters;
      porte = true;
    }
    if (champs.has('visible')) {
      override.visible = node.visible !== false;
      porte = true;
    }
    if (porte) resultats.push({ node, override });
  }
  return resultats;
}

/**
 * L'échantillon d'un variant : ce qu'il applique, ce qu'il écrit, ce qu'il
 * embarque.
 *
 * `applied` vient de `extractPropertyBindings`, seul module qui sache quel
 * calque porte quelle prop dans quel variant ; `paths` vient de l'extraction de
 * la vue exacte, seule autorité sur les chemins de slots. Ce module n'en
 * recalcule aucun : deux calculs finiraient par désigner des slots que la vue ne
 * contient pas.
 */
export function extractVariantSample(
  source: SampleSource,
  applied: Record<string, string | boolean> | undefined,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  swapDefaults: SwapDefaults = new Map(),
  propertySurfaces: DependencyPropertySurfaces = new Map(),
): ContractSample {
  const calcul = extractVariantSampleParEtapes(source, applied, iconNames, composed, mainByInstanceId, swapDefaults, propertySurfaces);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même échantillon complet, interruptible dans les textes et les dépendances. */
export function* extractVariantSampleParEtapes(
  source: SampleSource,
  applied: Record<string, string | boolean> | undefined,
  iconNames: ReadonlySet<string>,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  swapDefaults: SwapDefaults = new Map(),
  propertySurfaces: DependencyPropertySurfaces = new Map(),
): Generator<void, ContractSample> {
  const sample: ContractSample = {};

  if (applied && Object.keys(applied).length > 0) {
    const args: Record<string, string | boolean> = {};
    for (const cle of Object.keys(applied)) { yield; Object.defineProperty(args, cle, { value: applied[cle], enumerable: true, writable: true, configurable: true }); }
    sample.args = args;
  }

  // Un texte que porte une TEXT property publiée est déjà dans `args` : le republier
  // ici donnerait deux propriétaires au même fait.
  const texts: SampleText[] = [];
  const slots = yield* textSlotsParEtapes(source.component, iconNames, composed);
  for (const { slotPath, textNode, leaf } of slots) {
    yield;
    if (textNode.componentPropertyReferences?.characters && (!source.textesPortes || source.textesPortes.has(textNode.id))) continue;
    if (!(yield* visibleParEtapes(textNode, source.component))) continue;
    // `figmaLayer` qui vaut le texte lui-même est le cas ordinaire : Figma nomme
    // un calque texte d'après ce qu'il dit tant que personne ne l'a renommé. Le
    // signal reste entier sans être écrit deux fois : son absence dit « jamais
    // renommé », exactement ce que la redondance disait.
    const texte = textNode.characters;
    texts.push({
      slotPath,
      ...(leaf.name === texte ? {} : { figmaLayer: leaf.name }),
      value: texte,
    });
  }
  if (texts.length > 0) sample.text = texts;

  const composes = yield* dependencySamples(
    source,
    composed,
    mainByInstanceId,
    swapDefaults,
    propertySurfaces,
  );
  if (composes.length > 0) sample.composes = composes;

  return sample;
}

/**
 * Les instances que ce parent a remplacées dans une dépendance.
 *
 * Figma ne rapporte pas un remplacement : `NodeChangeProperty` ne contient pas
 * `mainComponent`, et `InstanceNode.overrides` reste donc muet. Il se lit par
 * comparaison avec le composant maître, position par position : la structure
 * d'une instance est isomorphe à celle de son maître hors contenu libre d'un
 * SLOT.
 *
 * Deux bornes, qui sont la frontière de composition elle-même :
 *
 * 1. On ne descend pas dans une dépendance de la dépendance : ce qu'elle
 *    contient appartient à son contrat, et elle a son propre échantillon.
 * 2. On ne descend ni dans le contenu libre d'un slot, ni sous un calque déjà
 *    déclaré remplacé : son contenu vient d'un autre composant, et plus aucune
 *    position n'y correspond au maître.
 *
 * Le relevé suit la visibilité effective, racine du composant exportée
 * comprise, et la comparaison porte sur le composant propriétaire, jamais sur
 * la variante.
 *
 * Troisième borne, et elle vient d'ailleurs : ce qu'`args` a déjà nommé n'est
 * pas republié. Quand la dépendance expose une INSTANCE_SWAP sur ce calque,
 * `mergeIconRules` y pose `runtimeProp` plutôt qu'une prop de synthèse, et ce
 * relevé-ci ne rouvre pas le choix que celui-là a fermé.
 */
function* swapsOf(
  instance: InstanceNode,
  root: SceneNode,
  defaults: MasterInstanceDefaults,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  viaProps: ReadonlySet<string>,
): Generator<void, SampleSwap[]> {
  const swaps: SampleSwap[] = [];
  const stack: Array<{
    node: SceneNode;
    indexes: readonly number[];
    visible: boolean;
  }> = [{ node: instance, indexes: [], visible: yield* visibleParEtapes(instance, root) }];
  while (stack.length > 0) {
    yield;
    const current = stack.pop();
    if (!current) break;
    if (
      !current.visible
      || (current.node !== instance && composed.has(current.node.id))
    ) continue;

    if (current.node !== instance && current.node.type === 'INSTANCE') {
      // `args` répond déjà pour ce calque : le contenu vient d'ailleurs, et
      // plus aucune position n'y correspond au maître, comme après un swap.
      if (viaProps.has(current.node.id)) continue;
      const defaut = defaults.get(current.indexes.join('.'));
      const main = mainByInstanceId.get(current.node.id);
      if (defaut && main) {
        const component = ownerComponentName(main);
        if (component !== defaut.component) {
          swaps.push({ masterPath: defaut.masterPath, component });
          continue;
        }
      }
    }

    if (current.node.type === 'SLOT') continue;
    const children = 'children' in current.node ? champDuNoeud<readonly SceneNode[]>(current.node, 'children') : [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      yield;
      const child = children[index];
      stack.push({
        node: child,
        indexes: [...current.indexes, index],
        // La visibilité héritée voyage avec le parcours : chaque calque est
        // lu une seule fois, même sur un arbre très profond.
        visible: current.visible && champDuNoeud(child, 'visible') !== false,
      });
    }
  }
  return swaps;
}

/**
 * Les dépendances d'un variant, dans l'ordre du document et rangées comme
 * l'arbre les imbrique.
 *
 * Le relevé de composition a déjà reconnu toutes les instances contractées, y
 * compris celles imbriquées dans une autre : la récursion ne coûte donc aucune
 * reconnaissance supplémentaire, seulement de rattacher chacune à son plus
 * proche ancêtre contracté.
 */
function* dependencySamples(
  source: SampleSource,
  composed: ComposedInstances,
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
  swapDefaults: SwapDefaults,
  propertySurfaces: DependencyPropertySurfaces,
): Generator<void, SampleInstance[]> {
  const index = yield* indexSampleDependencies(source.component, composed);
  if (index.entries.length === 0) return [];

  const surfaceOf = (instance: InstanceNode) => surfaceDeLInstance(instance, mainByInstanceId, propertySurfaces);

  const echantillons = new Map<string, SampleInstance>();
  const racines: SampleInstance[] = [];
  const enfantsPar = new Map<string, SampleInstance[]>();

  for (const { instance, dependency, parent } of index.entries) {
    yield;
    const echantillon: SampleInstance = {
      figmaLayer: instance.name,
      component: dependency.component,
    };
    const surface = surfaceOf(instance);
    const { args, viaProps } = surface
      ? yield* instanceArguments(instance, surface, composed, mainByInstanceId)
      : { args: {}, viaProps: new Set<string>() };
    if (Object.keys(args).length > 0) echantillon.args = args;

    const main = mainByInstanceId.get(instance.id);
    const defauts = main ? swapDefaults.get(main.id) : undefined;
    const swaps = defauts
      ? yield* swapsOf(instance, source.component, defauts, composed, mainByInstanceId, viaProps)
      : [];
    if (swaps.length > 0) echantillon.swaps = swaps;

    echantillons.set(instance.id, echantillon);
    if (!parent) {
      // Une dépendance que l'arbre publié ne situe pas est déjà signalée
      // ailleurs, et absente de `composes` : la publier sans chemin ferait
      // passer une racine non placée pour une dépendance imbriquée.
      if (!source.paths.has(instance.id)) continue;
      echantillon.slotPath = source.paths.get(instance.id);
      racines.push(echantillon);
      continue;
    }
    const fratrie = enfantsPar.get(parent.id) ?? [];
    fratrie.push(echantillon);
    enfantsPar.set(parent.id, fratrie);
  }

  const instances: InstanceNode[] = [];
  for (const entree of index.entries) { yield; instances.push(entree.instance); }
  yield* attribuerSurcharges(
    instances,
    source.component,
    echantillons,
    index.nodesById,
    index.ownerByNodeId,
  );

  for (const [id, enfants] of enfantsPar) {
    yield;
    const parent = echantillons.get(id);
    if (parent && enfants.length > 0) parent.composes = enfants;
  }
  return racines;
}

type IndexedSampleDependency = {
  instance: InstanceNode;
  dependency: ComposedDependency;
  /** Dépendance propriétaire immédiate, absente pour une racine. */
  parent: InstanceNode | null;
};

/**
 * Indexe en une passe les dépendances et le propriétaire de chaque node.
 *
 * Transporter le propriétaire pendant la descente évite de remonter les parents
 * pour chaque dépendance et chaque surcharge. L'ordre reste celui du document.
 *
 * Une pièce posée par le composant exporté, et tout ce qu'elle contient, sortent de l'index : elle a son propre échantillon. Une
 * pièce sous une dépendance y reste, parce que les textes que ce parent y écrit ne sont publiés nulle part ailleurs ; ses
 * calques appartiennent à la dépendance, et aucune entrée ne s'ouvre en dessous.
 */
function* indexSampleDependencies(
  root: SceneNode,
  composed: ComposedInstances,
): Generator<void, {
  entries: IndexedSampleDependency[];
  nodesById: Map<string, SceneNode>;
  ownerByNodeId: Map<string, InstanceNode>;
}> {
  const entries: IndexedSampleDependency[] = [];
  const nodesById = new Map<string, SceneNode>();
  const ownerByNodeId = new Map<string, InstanceNode>();

  const stack: Array<{ node: SceneNode; owner: InstanceNode | null; sousPiece: boolean }> = [
    { node: root, owner: null, sousPiece: false },
  ];
  while (stack.length > 0) {
    yield;
    const current = stack.pop();
    if (!current) break;
    const { node, owner } = current;
    nodesById.set(node.id, node);
    // Le node qui est une dépendance appartient encore à son parent ; ses
    // descendants, eux, lui appartiennent. C'est la sémantique exacte de
    // `nearestAncestorIn`, sans une remontée par trouvaille.
    if (owner) ownerByNodeId.set(node.id, owner);

    // La racine n'est jamais un arrêt, même quand elle est l'instance d'une occurrence.
    const piece = node !== root && estUnePieceDeLArret(composed, node.id);
    if (node !== root && (estUnContenuCoupe(composed, node.id) || (piece && !owner))) continue;
    const sousPiece = current.sousPiece || piece;

    let childOwner = owner;
    const dependency = sousPiece ? undefined : composed.get(node.id);
    if (dependency && node.type === 'INSTANCE') {
      entries.push({ instance: node, dependency, parent: owner });
      childOwner = node;
    }

    const children = 'children' in node ? champDuNoeud<readonly SceneNode[]>(node, 'children') : [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      yield;
      stack.push({ node: children[index], owner: childOwner, sousPiece });
    }
  }
  return { entries, nodesById, ownerByNodeId };
}

/**
 * Range chaque surcharge sous la dépendance qui la contient au plus près.
 *
 * Le relevé est fait sur toutes les instances, et chaque trouvaille est routée
 * vers son propriétaire réel plutôt que rattachée à l'instance qui l'a
 * rapportée. Figma documente `overrides` comme « directes, héritées exclues »
 * sans dire à quel niveau apparaît la surcharge d'une instance imbriquée ;
 * router plutôt que présumer rend la lecture juste dans les deux cas, et le
 * dédoublonnage par node absorbe une éventuelle double déclaration.
 */
function* attribuerSurcharges(
  instances: readonly InstanceNode[],
  root: SceneNode,
  echantillons: ReadonlyMap<string, SampleInstance>,
  nodesById: ReadonlyMap<string, SceneNode>,
  ownerByNodeId: ReadonlyMap<string, InstanceNode>,
): Generator<void, void> {
  const vues = new Set<string>();

  for (const instance of instances) {
    yield;
    const surcharges = yield* overridesOf(instance, root, nodesById);
    for (const { node, override } of surcharges) {
      yield;
      if (vues.has(node.id)) continue;
      vues.add(node.id);
      const proprietaire = ownerByNodeId.get(node.id);
      if (!proprietaire) continue;
      const echantillon = echantillons.get(proprietaire.id);
      if (!echantillon) continue;
      override.figmaPath = figmaPath(node, proprietaire);
      (echantillon.overrides ??= []).push(override);
    }
  }
}
