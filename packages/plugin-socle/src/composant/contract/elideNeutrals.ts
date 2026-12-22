/**
 * Élision des valeurs neutres du contrat publié.
 *
 * Une clé qui vaut `null`, `{}` ou `[]` n'apprend rien qu'une absence ne dirait
 * déjà : le type publié déclare ces clés facultatives, si bien que les deux
 * écritures disent exactement la même chose au consommateur. Écrire la valeur
 * vide coûte des tokens à chaque lecture, l'absence n'en coûte aucun.
 *
 * Quatre bornes, et elles portent tout :
 *
 * - seule une clé D'objet disparaît, jamais un élément de tableau. Sous
 *   `paintPlacements`, un chemin vide `[]` désigne la racine du composant :
 *   c'est une donnée, et une liste qui perdrait ses éléments vides changerait
 *   de sens ;
 * - `false`, `0` et la chaîne vide restent. Ce sont des valeurs, pas des
 *   silences, `default: false` n'est pas `default: null` ;
 * - **sous un dictionnaire, la clé est une donnée.** Retirer l'entrée
 *   `stateModel.states.default` parce que l'état par défaut n'a aucun sélecteur
 *   ne retirerait pas un silence : ça retirerait l'état, que `precedence`
 *   continue de citer, et un consommateur refuserait alors une valeur d'axe
 *   parfaitement légitime. Les endroits où une valeur de dictionnaire peut
 *   légitimement être vide sont énumérés dans `ENTREES_PROTEGEES`, et un test
 *   les confronte au JSON Schema pour prouver que la liste est complète ;
 * - un seul passage par sous-arbre, jamais de point fixe. Une valeur qui est
 *   vide n'est pas écrite ; une valeur qui contient du vide est écrite sans lui
 *   et reste. Un second passage rouvrirait le trou que la borne précédente
 *   ferme, cette fois sur un objet vidé en chemin.
 */

/**
 * Entrées et champs dont la valeur vide porte une information.
 * Leur clé déclare un état, une adresse, une entrée citée ou une borne sans limite.
 *
 * `*` remplace un segment quelconque. La liste se lit sur `types.ts` (tout
 * `Record<string, X>` dont `X` peut être vide) et `tests/elideNeutrals.test.ts`
 * la confronte au JSON Schema, pour qu'un `Record` ajouté demain ne puisse pas
 * passer inaperçu.
 */
export const ENTREES_PROTEGEES: readonly string[] = [
  // FORMAT.md, §1 : null dit qu'une borne de SLOT est déclarée sans limite ; l'absence dit qu'elle n'est pas déclarée.
  'props.*.settings.minChildren',
  'props.*.settings.maxChildren',
  'pieces.*.props.*.settings.minChildren',
  'pieces.*.props.*.settings.maxChildren',
  // Un état sans déclencheur (l'état par défaut) vaut `{}`. Le retirer
  // retirerait l'état, que `precedence` cite encore.
  'stateModel.states.*',
  // Une clé de peinture sans cible vaudrait `[]` ; la clé nomme la couleur.
  'viewPaintPlacements.*.fills.*',
  'viewPaintPlacements.*.strokes.*',
  // Le chemin `[]` d'un usage d'effet désigne la racine : c'est une adresse.
  'viewEffects.*.slotPath',
  // L'adresse vide d'une perte regroupée désigne la racine de la vue (FORME-CONTRAT-15, §2.1).
  'meta.diagnostics.slotPath',
  // Les sept suivantes ne sont jamais vides en pratique : `compactVariants`
  // ne catalogue pas une partie vide, et un axe sans valeur n'existe pas. Elles
  // sont protégées quand même : leur clé est citée ailleurs, par
  // `variantViews[].*`, `variants[].sample` ou `structure.variantAxes`, et une
  // entrée retirée laisserait un renvoi qui ne pointe sur rien.
  'viewTypographies.*',
  'viewComposes.*',
  'viewIcons.*',
  'viewPaintPlacements.*',
  'viewEffects.*',
  'samples.*',
  'figmaVariantLabels.values.*',
  // Une entrée de `pieces` a la forme d'un contrat (FORME-CONTRAT-15, §2.2) : mêmes dictionnaires, un niveau plus bas.
  'pieces.*.stateModel.states.*',
  'pieces.*.figmaVariantLabels.values.*',
];

/** Vrai pour les trois écritures du vide : `null`, `{}`, `[]`. */
export function isNeutral(value: unknown): boolean {
  if (value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'object' && value !== undefined
    && Object.keys(value as object).length === 0;
}

/** Les motifs découpés une fois, puisqu'ils ne changent pas d'un appel à l'autre. */
const MOTIFS_PROTEGES = ENTREES_PROTEGEES.map((motif) => motif.split('.'));

/**
 * Découpe un chemin écrit en toutes lettres. Réservé aux chemins que ce module
 * écrit lui-même : une clé venue de Figma se passe déjà découpée.
 */
function segmentsDe(path: string | readonly string[]): string[] {
  if (typeof path !== 'string') return [...path];
  return path === '' ? [] : path.split('.');
}

/** Vrai si ce chemin porte une donnée que l'élision doit conserver, même vide. */
export function estProtege(path: string | readonly string[]): boolean {
  const segments = segmentsDe(path);
  return MOTIFS_PROTEGES.some((attendus) => (
    attendus.length === segments.length
    && attendus.every((attendu, index) => attendu === '*' || attendu === segments[index])
  ));
}

/**
 * Retire les clés dont la valeur est vide, et descend dans ce qui reste.
 *
 * L'ordre compte : la neutralité se décide sur la valeur telle qu'elle arrive,
 * avant d'en retirer quoi que ce soit. Un objet devenu vide sous nos mains
 * reste donc écrit, `{}`, et sa clé survit.
 *
 * `path` situe la valeur dans le contrat. Les index de tableau n'y entrent pas :
 * un élément de tableau n'est jamais retiré, seul son contenu est élidé, et les
 * motifs protégés n'en citent aucun.
 *
 * Le chemin se transporte en segments, et une clé rencontrée en descendant en
 * occupe exactement un. Une clé de couleur porte un point dès que deux couleurs
 * se disputent leur dernier segment (`colorKeys.ts`) : recomposer le chemin en
 * une chaîne rendrait `base.border` indistinct de deux niveaux, et son
 * placement vide sortirait du motif qui le protège.
 */
export function elideNeutrals<T>(value: T, path: string | readonly string[] = ''): T {
  const calcul = elideNeutralsParEtapes(value, path);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même élision en un passage, interruptible entre les valeurs du contrat. */
export function* elideNeutralsParEtapes<T>(value: T, path: string | readonly string[] = ''): Generator<void, T> {
  return yield* elider(value, segmentsDe(path));
}

/** Vrai pour une valeur sans contenu à élider : tout sauf un objet ou un tableau. */
const estSimple = (value: unknown): boolean => value === null || typeof value !== 'object';

/**
 * Une étape par objet ou tableau. Une valeur simple se recopie sans générateur ni chemin : un contrat en porte des dizaines de milliers,
 * et le moteur du sandbox interprète chaque appel.
 */
function* elider<T>(value: T, segments: readonly string[]): Generator<void, T> {
  yield;
  if (estSimple(value)) return value;
  if (Array.isArray(value)) {
    const result = new Array(value.length);
    for (let rang = 0; rang < value.length; rang += 1) {
      if (rang in value) result[rang] = estSimple(value[rang]) ? value[rang] : yield* elider(value[rang], segments);
    }
    return result as T;
  }
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value as object)) {
    const item = (value as Record<string, unknown>)[key];
    if (isNeutral(item) && !estProtege([...segments, key])) continue;
    Object.defineProperty(result, key, {
      value: estSimple(item) ? item : yield* elider(item, [...segments, key]),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return result as unknown as T;
}

/**
 * Élide le contrat en n'appliquant le passage qu'une fois à chaque sous-arbre.
 *
 * Les catalogues de vues sont déjà élidés quand ils arrivent ici :
 * `compactVariants` a dû le faire pour décider s'il avait quelque chose à
 * ranger. Les repasser retirerait un objet vidé au premier passage
 * (`padding: {}`) c'est-à-dire le point fixe que ce module refuse. Ils
 * traversent donc tels quels ; seule leur clé de premier niveau tombe si le
 * catalogue lui-même est vide.
 */
export function elideContract<T extends object>(contract: T, dejaElides: readonly string[]): T {
  const calcul = elideContractParEtapes(contract, dejaElides);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Élide le contrat sans repasser ses catalogues, avec une cession par valeur. */
export function* elideContractParEtapes<T extends object>(contract: T, dejaElides: readonly string[]): Generator<void, T> {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(contract)) {
    yield;
    const value = (contract as Record<string, unknown>)[key];
    if (isNeutral(value)) continue;
    Object.defineProperty(result, key, {
      value: dejaElides.includes(key) ? value : yield* elideNeutralsParEtapes(value, key),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return result as T;
}

/** Les champs que `compactVariants` a déjà élidés, partie par partie. */
export const CATALOGUES_DE_VUES = [
  'viewStructures', 'viewTypographies', 'viewComposes', 'viewIcons', 'viewPaintPlacements',
  'viewEffects',
] as const;

export default elideNeutrals;
