/**
 * Normalisation lossless des vues exactes et des liaisons de variants.
 *
 * Les ids courts sont attribués dans l'ordre de la matrice : deux exports du
 * même document produisent donc le même JSON, sans hash opaque ni héritage.
 */
import { elideNeutralsParEtapes, isNeutral } from './elideNeutrals';
import type {
  ComposedDependency,
  ContractSample,
  ContractVariant,
  ContractVariantView,
  EffectStyleUse,
  ExpandedVariantView,
  ExtractedContractVariant,
  ExtractedPropertyBinding,
  PropertyBindingDefinition,
  TextStyleUse,
  VariantIconPlacement,
  VariantPaintPlacements,
  VariantPropertyBinding,
  VariantStructure,
} from '@ucm-kit/core/format';

export type CompactedVariants = {
  variants: ContractVariant[];
  variantViews: Record<string, ContractVariantView>;
  viewStructures: Record<string, VariantStructure>;
  viewTypographies: Record<string, TextStyleUse[]>;
  viewComposes: Record<string, ComposedDependency[]>;
  viewIcons: Record<string, Record<string, VariantIconPlacement>>;
  viewPaintPlacements: Record<string, VariantPaintPlacements>;
  viewEffects: Record<string, EffectStyleUse[]>;
  propertyBindingDefinitions: Record<string, PropertyBindingDefinition>;
  samples: Record<string, ContractSample>;
};

/**
 * Signature d'égalité d'un bloc : son JSON, clés triées à toute profondeur.
 *
 * L'ordre des clés n'est pas une donnée (deux objets qui portent les mêmes
 * paires disent la même chose) et deux extractions du même arbre peuvent le
 * produire dans un ordre différent : la projection de référence range ses
 * dimensions après ses slots, une vue exacte les range où l'auto layout les a
 * lues. Comparer le texte brut ferait cataloguer deux fois un bloc identique.
 *
 * La règle de partage ne s'en trouve pas relâchée : deux blocs qui diffèrent
 * par une valeur, une clé ou un ordre de tableau gardent des signatures
 * distinctes. Seul l'ordre des clés cesse de compter.
 */
export function signature(value: unknown): string {
  const calcul = signatureParEtapes(value);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Signature identique à `signature`, avec une étape par valeur parcourue. */
export function* signatureParEtapes(value: unknown): Generator<void, string> {
  yield;
  if (Array.isArray(value)) {
    const items: string[] = new Array(value.length);
    for (let rang = 0; rang < value.length; rang += 1) {
      yield;
      if (rang in value) items[rang] = yield* signatureParEtapes(value[rang]);
    }
    return `[${items.join(',')}]`;
  }
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  const cles = Object.keys(value as object).sort();
  const items: string[] = [];
  for (const key of cles) {
    yield;
    items.push(`${JSON.stringify(key)}:${yield* signatureParEtapes((value as Record<string, unknown>)[key])}`);
  }
  return `{${items.join(',')}}`;
}

/** Catalogue une valeur JSON exacte et retourne sa clé courte et déterministe. */
export function intern<T>(
  value: T,
  prefix: string,
  idsBySignature: Map<string, string>,
  catalog: Record<string, T>,
): string {
  const calcul = internParEtapes(value, prefix, idsBySignature, catalog);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Catalogue la même valeur exacte en cédant pendant sa signature. */
export function* internParEtapes<T>(value: T, prefix: string, idsBySignature: Map<string, string>, catalog: Record<string, T>): Generator<void, string> {
  const key = yield* signatureParEtapes(value);
  const known = idsBySignature.get(key);
  if (known) return known;
  const id = `${prefix}${idsBySignature.size + 1}`;
  idsBySignature.set(key, id);
  Object.defineProperty(catalog, id, {
    value, enumerable: true, writable: true, configurable: true,
  });
  return id;
}

/** Un catalogue et sa table de signatures, pour une partie de vue. */
export type Catalogue<T> = {
  prefix: string;
  /**
   * Où cette partie vivra dans le contrat publié.
   *
   * `elideNeutrals` en a besoin : c'est ce chemin qui lui dit si une valeur vide
   * est un silence à retirer ou une entrée de dictionnaire à garder. Le `*`
   * tient la place de la clé, qui n'est pas encore attribuée.
   */
  chemin: string;
  ids: Map<string, string>;
  entries: Record<string, T>;
};

function catalogue<T>(prefix: string, chemin: string): Catalogue<T> {
  return { prefix, chemin, ids: new Map(), entries: {} };
}

/**
 * Range une partie de vue dans son catalogue et rend son renvoi.
 *
 * La valeur est d'abord débarrassée de ses neutres : la passe finale qui
 * nettoie le contrat entier ne doit jamais pouvoir vider une entrée déjà
 * référencée. Une partie qui n'est que du vide n'est pas cataloguée du tout :
 * son renvoi reste absent, à la règle commune.
 */
function* ranger<T>(cat: Catalogue<T>, value: T | undefined): Generator<void, string | undefined> {
  if (value === undefined) return undefined;
  const propre = yield* elideNeutralsParEtapes(value, cat.chemin);
  if (isNeutral(propre)) return undefined;
  return yield* internParEtapes(propre, cat.prefix, cat.ids, cat.entries);
}

/**
 * Fin d'identifiant qui appartient à la définition et non au variant.
 *
 * Figma écrit l'identifiant d'un calque atteint dans une instance
 * « I<chaîne d'instances>;<id du calque dans le maître> ». Seul le segment qui
 * suit le dernier point-virgule est l'id dans le maître : il ne dépend que de
 * la définition. Deux bornes le prouvent avant de le hisser, au moins deux
 * occurrences, et la même fin sur toutes. Une définition qui ne vise pas un
 * calque d'instance n'en a pas, et ses `nodeId` restent écrits en entier.
 */
function* finCommune(nodeIds: readonly string[]): Generator<void, string | undefined> {
  if (nodeIds.length < 2) return undefined;
  let commune: string | undefined;
  for (const nodeId of nodeIds) {
    yield;
    const separator = nodeId.lastIndexOf(';');
    if (separator === -1) return undefined;
    const fin = nodeId.slice(separator);
    if (commune === undefined) commune = fin;
    else if (commune !== fin) return undefined;
  }
  return commune;
}

/**
 * Les catalogues, les tables de signatures et les liaisons qu'une compaction remplit. Une seule table sert l'hôte et toutes ses
 * pièces (FORME-CONTRAT-15, §2.1) : une vue ou une définition de liaison que deux propriétaires ont en commun garde la même clé.
 */
export type TablesDeCompaction = {
  structures: Catalogue<VariantStructure>;
  typographies: Catalogue<TextStyleUse[]>;
  composes: Catalogue<ComposedDependency[]>;
  icons: Catalogue<Record<string, VariantIconPlacement>>;
  paintPlacements: Catalogue<VariantPaintPlacements>;
  effets: Catalogue<EffectStyleUse[]>;
  variantViews: Record<string, ContractVariantView>;
  propertyBindingDefinitions: Record<string, PropertyBindingDefinition>;
  samples: Record<string, ContractSample>;
  viewIds: Map<string, string>;
  bindingIds: Map<string, string>;
  /**
   * Chaque catalogue a sa table de signatures : `intern` numérote sur la taille de celle qu'on lui passe, et une table commune
   * donnerait des identifiants troués (« s3 » sans « s1 ») selon l'ordre des appels.
   */
  sampleIds: Map<string, string>;
  nodeIdsByDefinition: Map<string, string[]>;
  /** Les placements écrits dans les variants, que `finirLaCompaction` raccourcit sur place. */
  placements: VariantPropertyBinding[];
};

/** Des tables vides : un export les remplit propriétaire après propriétaire, puis les clôt par `finirLaCompaction`. */
export function creerLesTables(): TablesDeCompaction {
  return {
    structures: catalogue<VariantStructure>('st', 'viewStructures.*'),
    typographies: catalogue<TextStyleUse[]>('ty', 'viewTypographies.*'),
    composes: catalogue<ComposedDependency[]>('cp', 'viewComposes.*'),
    icons: catalogue<Record<string, VariantIconPlacement>>('ic', 'viewIcons.*'),
    paintPlacements: catalogue<VariantPaintPlacements>('pp', 'viewPaintPlacements.*'),
    effets: catalogue<EffectStyleUse[]>('ef', 'viewEffects.*'),
    variantViews: {},
    propertyBindingDefinitions: {},
    samples: {},
    viewIds: new Map(),
    bindingIds: new Map(),
    sampleIds: new Map(),
    nodeIdsByDefinition: new Map(),
    placements: [],
  };
}

/**
 * Range une vue exacte dans les catalogues et rend la clé de `variantViews`. Chaque partie est cataloguée séparément ; une partie
 * qui n'est que du vide n'a pas de renvoi.
 */
export function* rangerUneVue(tables: TablesDeCompaction, parts: ExpandedVariantView): Generator<void, string> {
  const vue: ContractVariantView = { structure: '' };
  vue.structure = (yield* ranger(tables.structures, parts.structure)) ?? '';
  vue.typography = yield* ranger(tables.typographies, parts.typography);
  vue.composes = yield* ranger(tables.composes, parts.composes);
  vue.icons = yield* ranger(tables.icons, parts.icons);
  vue.paintPlacements = yield* ranger(tables.paintPlacements, parts.paintPlacements);
  vue.effects = yield* ranger(tables.effets, parts.effects);
  // La vue reste dédupliquée elle aussi : deux variants qui rendent la même
  // chose partagent un jeu de renvois identique, donc une seule entrée.
  const vuePropre = yield* elideNeutralsParEtapes(vue);
  return yield* internParEtapes(vuePropre, 'v', tables.viewIds, tables.variantViews);
}

/** Range un échantillon dans le catalogue des échantillons et rend sa clé, ou `null` quand il est vide. */
export function* rangerUnEchantillon(tables: TablesDeCompaction, sample: ContractSample | undefined): Generator<void, string | null> {
  return sample && Object.keys(sample).length > 0
    ? yield* internParEtapes(sample, 's', tables.sampleIds, tables.samples)
    : null;
}

/**
 * Range les variants d'un propriétaire et leurs liaisons. Les `nodeId` des liaisons restent entiers : `finirLaCompaction` hisse la fin
 * commune à toutes les occurrences d'une définition, celles de tous les propriétaires.
 */
export function* compacterLesVariants(
  tables: TablesDeCompaction,
  expandedVariants: readonly ExtractedContractVariant[],
  expandedBindings: readonly ExtractedPropertyBinding[],
): Generator<void, ContractVariant[]> {
  const bindingsByVariant = new Map<string, VariantPropertyBinding[]>();

  for (const binding of expandedBindings) {
    yield;
    const { nodeId, variantNodeId, ...definition } = binding;
    const definitionId = yield* internParEtapes(
      definition,
      'b',
      tables.bindingIds,
      tables.propertyBindingDefinitions,
    );
    const placements = bindingsByVariant.get(variantNodeId) ?? [];
    placements.push({ definition: definitionId, nodeId });
    bindingsByVariant.set(variantNodeId, placements);
    const seen = tables.nodeIdsByDefinition.get(definitionId) ?? [];
    seen.push(nodeId);
    tables.nodeIdsByDefinition.set(definitionId, seen);
  }

  const variants: ContractVariant[] = [];
  for (const variant of expandedVariants) {
    yield;
    const {
      structure, typography, composes: composed, icons: iconPlacements, paintPlacements: paints,
      effects, sample, tokens, strokes, ...identity
    } = variant;
    const view = yield* rangerUneVue(tables, {
      structure, typography, composes: composed, icons: iconPlacements, paintPlacements: paints, effects,
    });
    // `sample` est déstructuré à part et catalogué à part : le laisser dans la
    // vue ferait diverger deux variants au rendu identique dès que leur contenu
    // de maquette diffère, et le laisser dans le reste le recopierait en clair
    // sur chaque variant.
    const bindings = bindingsByVariant.get(variant.nodeId);
    const sampleId = yield* rangerUnEchantillon(tables, sample);
    tables.placements.push(...(bindings ?? []));
    variants.push({
      ...identity,
      ...(tokens && Object.keys(tokens).length > 0 ? { tokens } : {}),
      ...(strokes && Object.keys(strokes).length > 0 ? { strokes } : {}),
      view,
      ...(bindings && bindings.length > 0 ? { bindings } : {}),
      ...(sampleId ? { sample: sampleId } : {}),
    });
  }
  return variants;
}

/**
 * Clôt la compaction : la part du maître, hissée.
 *
 * La forme reste un tableau : `extractPropertyBindings` pousse une liaison par NODE et `figmaPath` se construit sur les noms de
 * calques, si bien que deux calques homonymes liés à la même prop partagent leur définition dans un même variant. Un dictionnaire
 * indexé par définition n'en garderait qu'une, et le calque perdu resterait visible.
 *
 * La fin d'identifiant se décide sur toutes les occurrences de la définition, hôte et pièces ensemble : une fin hissée sur les
 * seules occurrences d'un propriétaire ferait lire un `nodeId` faux à l'autre.
 */
export function* finirLaCompaction(tables: TablesDeCompaction): Generator<void, void> {
  const suffixByDefinition = new Map<string, string>();
  for (const [definitionId, nodeIds] of tables.nodeIdsByDefinition) {
    yield;
    const fin = yield* finCommune(nodeIds);
    if (!fin) continue;
    suffixByDefinition.set(definitionId, fin);
    tables.propertyBindingDefinitions[definitionId].nodeSuffix = fin;
  }
  for (const placement of tables.placements) {
    yield;
    const fin = suffixByDefinition.get(placement.definition);
    if (fin) placement.nodeId = placement.nodeId.slice(0, placement.nodeId.length - fin.length);
  }
}

/** Les catalogues d'une compaction terminée. */
export function cataloguesDe(tables: TablesDeCompaction): Omit<CompactedVariants, 'variants'> {
  return {
    variantViews: tables.variantViews,
    viewStructures: tables.structures.entries,
    viewTypographies: tables.typographies.entries,
    viewComposes: tables.composes.entries,
    viewIcons: tables.icons.entries,
    viewPaintPlacements: tables.paintPlacements.entries,
    viewEffects: tables.effets.entries,
    propertyBindingDefinitions: tables.propertyBindingDefinitions,
    samples: tables.samples,
  };
}

/**
 * Déduplique chaque partie de vue séparément.
 *
 * La règle de partage ne change pas (égalité stricte du bloc JSON, aucun
 * merge, aucun défaut, aucun héritage) seule sa granularité change. Résoudre
 * les six renvois d'une vue redonne la vue exacte, au bit près ; deux vues qui
 * ne diffèrent que par leurs peintures cessent simplement de republier tout leur
 * arbre de slots, et leur divergence se lit sur le renvoi qui diffère.
 */
export function compactVariants(
  expandedVariants: readonly ExtractedContractVariant[],
  expandedBindings: readonly ExtractedPropertyBinding[],
): CompactedVariants {
  const calcul = compactVariantsParEtapes(expandedVariants, expandedBindings);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Mêmes catalogues et ids que `compactVariants`, interruptibles dans chaque bloc. */
export function* compactVariantsParEtapes(expandedVariants: readonly ExtractedContractVariant[], expandedBindings: readonly ExtractedPropertyBinding[]): Generator<void, CompactedVariants> {
  const tables = creerLesTables();
  const variants = yield* compacterLesVariants(tables, expandedVariants, expandedBindings);
  yield* finirLaCompaction(tables);
  return { variants, ...cataloguesDe(tables) };
}
