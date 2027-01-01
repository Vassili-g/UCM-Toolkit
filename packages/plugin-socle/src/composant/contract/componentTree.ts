/**
 * Lecture de la structure d'un Component Set : ses axes de variantes, ses
 * variants, et les faits qui classent une instance imbriquée.
 *
 * Tout est dynamique : aucun nom d'axe ni de composant n'est codé en dur.
 */
import { normalizePropKey, normalizePropValue } from './parsers';
import { nomFigmaReconstruit, sansSuffixeDePropriete } from '@ucm-kit/core/format';
import type { FigmaVariantLabels } from '@ucm-kit/core/format';
import { VARIANTES_MONTREES_AVANT_LE_RESTE } from '@ucm-kit/core/referentiel';
import type { FaitsDImbrique } from '@ucm-kit/core/referentiel';
import { champDuNoeud, maitreDe } from './porteeDAnalyse';
import { pousserSansNode } from './localisation';
import type { Constat } from './localisation';
import type { ComposedInstances } from './exportableNodes';

function epuiser<T>(calcul: Generator<void, T>): T {
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Un variant du set : ses valeurs indexées par clés publiques + le node Figma. */
export type VariantEntry = {
  /** Ex. { color: 'primary', variant: 'contained', state: 'default' }. */
  values: Record<string, string>;
  component: ComponentNode;
};

/** La matrice complète des variants d'un Component Set. */
export type VariantMatrix = {
  /** Les clés publiques des axes, dans l'ordre de déclaration Figma. */
  axes: string[];
  variants: VariantEntry[];
};

/** Diagnostic compact d'un Component Set dont certains mélanges n'existent pas. */
export type MissingVariantSummary = {
  axes: Array<{ name: string; values: string[] }>;
  expected: number;
  found: number;
  missing: number;
  /** Cinq variants réellement présents au plus, écrits comme dans Figma. */
  presentExamples: string[];
  /** Cinq exemples au plus, écrits avec les noms et valeurs visibles dans Figma. */
  examples: string[];
};

/**
 * Le constat d'un Component Set dont des combinaisons n'ont pas de variant. Il nomme les combinaisons comme Figma les affiche
 * (`Size=Large, Selected=true`), entre « » : le nom d'une propriété écrite par le designer ne doit pas se lire comme un mot du
 * constat. Il en cite trois au plus, puis le nombre des autres.
 */
export function constatDesCombinaisonsManquantes(manquantes: MissingVariantSummary): Constat {
  const plusieurs = manquantes.missing > 1;
  const citees = manquantes.examples.slice(0, VARIANTES_MONTREES_AVANT_LE_RESTE).map((combinaison) => `« ${combinaison} »`);
  const restantes = manquantes.missing - citees.length;
  const liste = restantes > 0
    ? `, dont ${citees.join(', ')} et ${restantes} ${restantes > 1 ? 'autres' : 'autre'}.`
    : ` : ${citees.length > 1 ? `${citees.slice(0, -1).join(', ')} et ${citees[citees.length - 1]}` : citees[0]}.`;
  return {
    famille: 'proprietes',
    // « n'a pas de variant » et « n'ont pas de variant » : UCM Architect reconnaît C34 à ces mots (`constatsDuMoteur.ts`).
    manque: plusieurs
      ? `${manquantes.missing} combinaisons de valeurs de ses propriétés de variante n'ont pas de variant${liste}`
      : `une combinaison de valeurs de ses propriétés de variante n'a pas de variant${liste}`,
    impact: plusieurs
      ? 'Le développeur ne pourra pas afficher ces combinaisons.'
      : 'Le développeur ne pourra pas afficher cette combinaison.',
    action: `${plusieurs ? 'Si ces combinaisons doivent exister, ajoutez-les'
      : 'Si cette combinaison doit exister, ajoutez-la'} dans Figma, puis réexportez.`,
  };
}

/** Le wrapper de dimensions trouvé dans un variant : l'instance + son set maître. */
export type WrapperReference = {
  instance: InstanceNode;
  componentSet: ComponentSetNode | null;
};

/**
 * Décode le nom d'un variant Figma (« Color=Primary, State=Hover ») en
 * paires clé/valeur normalisées.
 */
function* parseVariantName(name: string): Generator<void, Record<string, string>> {
  const variants: Record<string, string> = {};
  for (const entry of name.split(',')) {
    yield;
    const separator = entry.indexOf('=');
    if (separator === -1) continue;
    const key = normalizePropKey(entry.slice(0, separator));
    Object.defineProperty(variants, key, {
      value: normalizePropValue(entry.slice(separator + 1)),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return variants;
}

/**
 * Valeurs d'axes d'un variant. On lit d'abord le nom (toujours présent),
 * puis `variantProperties` (plus fiable) écrase en cas de différence.
 */
export function getVariantValues(component: ComponentNode): Record<string, string> {
  return epuiser(getVariantValuesParEtapes(component));
}

function* getVariantValuesParEtapes(component: ComponentNode): Generator<void, Record<string, string>> {
  const source = champDuNoeud<ComponentNode['variantProperties']>(component, 'variantProperties') ?? {};
  const variants = yield* parseVariantName(champDuNoeud<string>(component, 'name'));

  for (const propertyName of Object.keys(source)) {
    yield;
    const value = source[propertyName];
    const key = normalizePropKey(propertyName);
    Object.defineProperty(variants, key, {
      value: normalizePropValue(value),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  return variants;
}

/** Les axes variant du set (clés normalisées), dans l'ordre de déclaration. */
export function getVariantAxes(componentSet: ComponentSetNode): string[] {
  return epuiser(getVariantAxesParEtapes(componentSet));
}

function* getVariantAxesParEtapes(componentSet: ComponentSetNode): Generator<void, string[]> {
  const axes: string[] = [];
  const definitions = componentSet.componentPropertyDefinitions;
  for (const name of Object.keys(definitions)) {
    yield;
    if (definitions[name].type === 'VARIANT') axes.push(normalizePropKey(name));
  }
  return axes;
}

/** Remplace les clés Figma par les clés publiques décidées lors de l'extraction des props. */
function* remapVariantValues(
  values: Record<string, string>,
  publicKeyByRawKey: ReadonlyMap<string, string>,
): Generator<void, Record<string, string>> {
  const remapped: Record<string, string> = {};
  for (const rawKey of Object.keys(values)) {
    yield;
    const value = values[rawKey];
    Object.defineProperty(remapped, publicKeyByRawKey.get(rawKey) ?? rawKey, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return remapped;
}

/**
 * Construit la matrice complète : chaque variant du set avec ses valeurs
 * d'axes. La table optionnelle applique les mêmes renommages sémantiques que
 * les props. Aucune hypothèse sur les noms d'axes : un Button a
 * Color/Variant/State, un autre composant aura les siens.
 */
export function groupComponentsByVariant(componentSet: ComponentSetNode): {
  matrix: VariantMatrix;
  warnings: string[];
};
export function groupComponentsByVariant(
  componentSet: ComponentSetNode,
  publicKeyByRawKey: ReadonlyMap<string, string>,
): {
  matrix: VariantMatrix;
  warnings: string[];
};
export function groupComponentsByVariant(
  componentSet: ComponentSetNode,
  publicKeyByRawKey: ReadonlyMap<string, string> = new Map(),
): {
  matrix: VariantMatrix;
  warnings: string[];
} {
  return epuiser(groupComponentsByVariantParEtapes(componentSet, publicKeyByRawKey));
}

function* groupComponentsByVariantParEtapes(componentSet: ComponentSetNode, publicKeyByRawKey: ReadonlyMap<string, string>): Generator<void, { matrix: VariantMatrix; warnings: string[] }> {
  const warnings: string[] = [];
  const components: ComponentNode[] = [];
  for (const node of componentSet.children) {
    yield;
    if (node.type === 'COMPONENT') components.push(node);
  }
  const rawAxes = yield* getVariantAxesParEtapes(componentSet);
  const axes: string[] = [];
  for (const rawKey of rawAxes) {
    yield;
    axes.push(publicKeyByRawKey.get(rawKey) ?? rawKey);
  }
  const variants: VariantEntry[] = [];
  for (const component of components) {
    yield;
    const values = yield* getVariantValuesParEtapes(component);
    variants.push({ values: yield* remapVariantValues(values, publicKeyByRawKey), component });
  }

  // Cas limite : si le set n'expose pas ses axes, on les découvre sur les
  // variants eux-mêmes pour ne jamais perdre d'information.
  if (axes.length === 0 && variants.length > 0) {
    const discovered = new Set<string>();
    for (const entry of variants) {
      yield;
      for (const key of Object.keys(entry.values)) { yield; discovered.add(key); }
    }
    for (const key of discovered) { yield; axes.push(key); }
  }

  if (components.length === 0) {
    pousserSansNode(warnings, 'Component Set sélectionné', {
      famille: 'proprietes',
      manque: 'il ne contient aucun variant.',
      impact: 'Le contrat ne décrira ni ses propriétés de variante, ni ses variants.',
      action: 'Ajoutez au moins un variant dans Figma, puis réexportez.',
    });
  }

  return { matrix: { axes, variants }, warnings };
}

/**
 * Matrice d'un export, qu'il parte d'un Component Set ou d'un Component seul.
 * Un composant simple possède une combinaison exacte sans axe ; les arbres de
 * variantes utilisent ensuite leur clé de repli historique, tandis que
 * `Contract.variants` conserve correctement `values: {}`.
 */
export function buildVariantMatrix(
  component: ComponentNode | ComponentSetNode,
  publicKeyByRawKey: ReadonlyMap<string, string> = new Map(),
): { matrix: VariantMatrix; warnings: string[] } {
  return epuiser(buildVariantMatrixParEtapes(component, publicKeyByRawKey));
}

/** Même matrice ordonnée, interruptible dans les variants et les valeurs d'axes. */
export function* buildVariantMatrixParEtapes(component: ComponentNode | ComponentSetNode, publicKeyByRawKey: ReadonlyMap<string, string> = new Map()): Generator<void, { matrix: VariantMatrix; warnings: string[] }> {
  if (component.type === 'COMPONENT_SET') {
    return yield* groupComponentsByVariantParEtapes(component, publicKeyByRawKey);
  }
  return {
    matrix: { axes: [], variants: [{ values: {}, component }] },
    warnings: [],
  };
}

/**
 * Vérifie que les valeurs des axes sont combinables comme des props
 * indépendantes. Le nombre manquant se calcule sans parcourir tout le produit ;
 * la recherche s'arrête dès que cinq exemples ont été trouvés. Le coût reste
 * donc proportionnel au nombre de variants réellement présents.
 */
export function findMissingVariantCombinations(
  componentSet: ComponentSetNode,
  exampleLimit = 5,
): MissingVariantSummary | null {
  return epuiser(findMissingVariantCombinationsParEtapes(componentSet, exampleLimit));
}

/** Même compte et mêmes exemples, interruptibles pendant la lecture et le produit. */
export function* findMissingVariantCombinationsParEtapes(componentSet: ComponentSetNode, exampleLimit = 5): Generator<void, MissingVariantSummary | null> {
  const rawVariants: Record<string, string>[] = [];
  for (const component of componentSet.children) {
    yield;
    if (component.type === 'COMPONENT') rawVariants.push(yield* getVariantValuesParEtapes(component));
  }
  const axes: Array<{ key: string; name: string; valuesByKey: Map<string, string> }> = [];
  const definitions = componentSet.componentPropertyDefinitions;
  for (const figmaName of Object.keys(definitions)) {
    yield;
    const definition = definitions[figmaName];
    if (definition.type !== 'VARIANT') continue;
    const key = normalizePropKey(figmaName);
    const valuesByKey = new Map<string, string>();
    for (const value of definition.variantOptions ?? []) {
      yield;
      const normalized = normalizePropValue(value);
      if (!valuesByKey.has(normalized)) valuesByKey.set(normalized, value.trim());
    }
    for (const variant of rawVariants) {
      yield;
      const normalized = variant[key];
      if (normalized && !valuesByKey.has(normalized)) valuesByKey.set(normalized, normalized);
    }
    axes.push({ key, name: sansSuffixeDePropriete(figmaName).trim(), valuesByKey });
  }

  if (axes.length < 2 || axes.some((axis) => axis.valuesByKey.size === 0)) return null;

  const signature = (values: readonly string[]) => values.join('\u0000');
  const existing = new Set<string>();
  const presentExamples: string[] = [];
  for (const variant of rawVariants) {
    yield;
    const values: string[] = [];
    for (const axis of axes) { yield; values.push(variant[axis.key]); }
    if (values.every((value, index) => axes[index].valuesByKey.has(value))) {
      const key = signature(values);
      if (!existing.has(key) && presentExamples.length < exampleLimit) {
        presentExamples.push(
          axes
            .map((axis, index) => `${axis.name}=${axis.valuesByKey.get(values[index])}`)
            .join(', '),
        );
      }
      existing.add(key);
    }
  }

  const expected = axes.reduce((total, axis) => total * axis.valuesByKey.size, 1);
  const found = existing.size;
  const missing = expected - found;
  if (missing <= 0) return null;

  const examples: string[] = [];
  const current: string[] = [];
  const visit = function* (axisIndex: number): Generator<void, boolean> {
    yield;
    if (axisIndex === axes.length) {
      if (!existing.has(signature(current))) {
        examples.push(
          axes
            .map((axis, index) => `${axis.name}=${axis.valuesByKey.get(current[index])}`)
            .join(', '),
        );
      }
      return examples.length >= exampleLimit;
    }
    for (const value of axes[axisIndex].valuesByKey.keys()) {
      yield;
      current[axisIndex] = value;
      if (yield* visit(axisIndex + 1)) return true;
    }
    return false;
  };
  yield* visit(0);

  return {
    axes: axes.map((axis) => ({ name: axis.name, values: [...axis.valuesByKey.values()] })),
    expected,
    found,
    missing,
    presentExamples,
    examples,
  };
}

/** Les faits d'une instance imbriquée, avec ce que leur relevé a lu en chemin. */
export type ReleveDeFaits = {
  faits: FaitsDImbrique;
  /** Composant principal de l'instance ; null s'il est illisible. */
  maitre: ComponentNode | null;
  /** Component Set du maître, quand il en a un. */
  componentSet: ComponentSetNode | null;
};

/** Relève le nom du propriétaire et ses règles, sans utiliser les dimensions ni l'exposition. */
export async function releverLesFaitsDUnImbrique(
  instance: InstanceNode,
  composed: ComposedInstances,
): Promise<ReleveDeFaits> {
  const maitre = await maitreDe(instance);
  let nom = composed.get(instance.id)?.component ?? '';
  let componentSet: ComponentSetNode | null = null;
  try {
    const parent = maitre?.parent;
    componentSet = parent?.type === 'COMPONENT_SET' ? parent : null;
    // Sans maître lisible, le nom que la composition a relevé vaut mieux que celui du calque.
    nom = componentSet?.name ?? maitre?.name ?? (nom || instance.name);
  } catch {
    // Le relevé de composition reste probant quand Figma ne sert plus le maître.
    if (!nom) {
      try { nom = instance.name; } catch { /* Aucun nom lisible. */ }
    }
  }
  return {
    faits: {
      nom,
      reglesTrouvees: composed.has(instance.id),
    },
    maitre,
    componentSet,
  };
}

/**
 * Étiquettes Figma des axes et de leurs valeurs, lues à la source.
 *
 * Le nom Figma d'un variant (« Color=Primary, State=Hover ») redit ses
 * `values` avec les majuscules de Figma, autant de fois qu'il y a de
 * combinaisons ; une table par axe et par valeur le dit une fois.
 *
 * Les deux moitiés viennent de l'API, pas d'une relecture du nom publié :
 * `componentPropertyDefinitions` donne le nom d'un axe, `variantProperties`
 * donne la valeur brute. Une table déduite du nom lui-même ne prouverait rien,
 * l'appariement axe ↔ étiquette pouvant être permuté sans qu'aucun nom
 * reconstruit ne change.
 *
 * Rend `null` (et chaque variant garde alors son `figmaName`) dès qu'une
 * seule chose ne se vérifie pas : aucun axe, une valeur normalisée qui
 * correspondrait à deux valeurs Figma, ou un seul nom qui ne se reconstruit pas
 * à l'identique. Tout ou rien : une table partielle obligerait le consommateur
 * à savoir laquelle des deux sources fait foi.
 */
export function buildFigmaVariantLabels(
  componentSet: ComponentSetNode | ComponentNode,
  matrix: VariantMatrix,
  publicVariantKeyByRawKey: ReadonlyMap<string, string>,
): FigmaVariantLabels | null {
  if (matrix.axes.length === 0) return null;

  const axes: Record<string, string> = {};
  for (const [figmaName, definition] of Object.entries(componentSet.componentPropertyDefinitions)) {
    if (definition.type !== 'VARIANT') continue;
    const rawKey = normalizePropKey(figmaName);
    const publicKey = publicVariantKeyByRawKey.get(rawKey) ?? rawKey;
    Object.defineProperty(axes, publicKey, {
      value: figmaName, enumerable: true, writable: true, configurable: true,
    });
  }
  if (matrix.axes.some((axis) => axes[axis] === undefined)) return null;

  const values: Record<string, Record<string, string>> = {};
  for (const axis of matrix.axes) {
    Object.defineProperty(values, axis, {
      value: {}, enumerable: true, writable: true, configurable: true,
    });
  }
  for (const entry of matrix.variants) {
    for (const [figmaName, rawValue] of Object.entries(entry.component.variantProperties ?? {})) {
      const rawKey = normalizePropKey(figmaName);
      const publicKey = publicVariantKeyByRawKey.get(rawKey) ?? rawKey;
      const table = values[publicKey];
      if (!table) return null;
      const normalized = normalizePropValue(rawValue);
      const known = Object.prototype.hasOwnProperty.call(table, normalized) ? table[normalized] : undefined;
      // Deux valeurs Figma pour une même valeur normalisée : la table ne peut
      // plus répondre, et choisir la première serait choisir au hasard.
      if (known !== undefined && known !== rawValue) return null;
      Object.defineProperty(table, normalized, {
        value: rawValue, enumerable: true, writable: true, configurable: true,
      });
    }
  }

  // Dernier contrôle, celui qui porte : la table doit rendre chaque nom Figma
  // à l'identique, sur tous les variants.
  for (const entry of matrix.variants) {
    const rebuilt = nomFigmaReconstruit(matrix.axes, { axes, values }, entry.values);
    if (rebuilt !== entry.component.name) return null;
  }

  return { axes, values };
}
