/**
 * Extraction des tokens de couleur/contour de chaque variant du composant.
 *
 * Résultat : les couleurs et les contours de chaque variant, rangés par clé
 * (`tokensByComponent`, `strokesByComponent`).
 *
 * Les clés se décident sur toute la matrice
 * (`colorKeys.ts`) : lues variant par variant, elles changeraient d'un état à
 * l'autre et plus rien ne serait indexable. Le contrat publié ne prend pas ces
 * clés : `assemblageDesPieces.ts` les décide de nouveau, par propriétaire, sur
 * `feuillesParComposant`, une fois les couleurs des dépendances jointes.
 */
import { clesDesFeuilles, releverLesRoles, rolesParCleVides } from './colorKeys';
import type { VariantEntry, VariantMatrix } from './componentTree';
import type { ComposedInstances } from './exportableNodes';
import { getSlotTokens, observationDeLaFeuille } from './extractSlotTokens';
import type { TokenResolver, VariantColor, VariantStrokeColor, VariantTokenLeaves } from './extractSlotTokens';
import { toRef } from '@ucm-kit/core/format';
import type { SlotStrokes, SlotTokens } from '@ucm-kit/core/format';
import type { Constat } from './localisation';
import {
  declarerLesRacinesDeVariants,
  estUneRacineDeVariant,
  pousserLocalise,
  pousserSansNode,
  reporterLocalisations,
} from './localisation';
export { getSlotTokens } from './extractSlotTokens';
export type { VariantTokenLeaves } from './extractSlotTokens';

/** Feuille de peintures : une référence de token par clé. */
export function paintLeaf(colors: readonly VariantColor[], keys: ReadonlyMap<string, string>): SlotTokens {
  return Object.fromEntries(colors.map((color) => [keys.get(color.token), toRef(color.token)]));
}

/** Feuille de contours : la couleur et la géométrie que le contrat publie. */
export function strokeLeaf(
  colors: readonly VariantStrokeColor[],
  keys: ReadonlyMap<string, string>,
): SlotStrokes {
  return Object.fromEntries(colors.map((color) => [
    keys.get(color.token),
    { color: toRef(color.token), width: color.width, align: color.align, ...(color.inLayout ? { inLayout: true } : {}) },
  ]));
}

/**
 * Le constat d'un token qui peint deux rôles dans un même relevé. Le relevé le pose sur toute la matrice ; l'assemblage le
 * refait sur chaque propriétaire (`pertesDesPieces.ts`), sur ses seules couleurs publiées : une couleur d'aperçu n'en fait pas partie.
 */
export function constatDeConflitDeRole(token: string, connu: string, role: string): Constat {
  return {
    famille: 'variables',
    conflitDeRole: token,
    manque: `il peint un « ${connu} » dans un variant et un « ${role} » dans un autre.`,
    impact: `Le développeur l'utilisera partout comme un « ${connu} ».`,
    action: 'Utilisez une variable différente pour chaque usage, puis réexportez.',
  };
}

/** Cibles Figma internes, converties ensuite en chemins par l'arbre déjà extrait. */
export type VariantPaintNodeIds = {
  fills: Record<string, string[]>;
  strokes: Record<string, string[]>;
};

export function placementNodeIds(
  leaf: { paints: readonly VariantColor[]; strokes: readonly VariantStrokeColor[] },
  keys: ReadonlyMap<string, string>,
): VariantPaintNodeIds {
  return {
    fills: Object.fromEntries(leaf.paints.map((color) => [
      keys.get(color.token) ?? color.token,
      color.nodeIds ?? [],
    ])),
    strokes: Object.fromEntries(leaf.strokes.map((color) => [
      keys.get(color.token) ?? color.token,
      color.nodeIds ?? [],
    ])),
  };
}

/** La notice d'un variant dont aucune couleur publiée n'est reliée à une variable. */
export function noticeSansCouleurLiee(notices: string[], component: ComponentNode): void {
  pousserLocalise(notices, 'Variant', component, {
    famille: 'variables',
    manque: 'aucun fill ni stroke n’est relié à une variable.',
    impact: 'Aucune couleur n’est exportée pour lui.',
    action: 'Reliez ses fills et ses strokes à des variables Figma, puis réexportez.',
  });
}

/**
 * Point d'entrée : relève les tokens de toutes les variantes (tous les axes,
 * toutes les couleurs).
 */
export async function extractVariantTokens(
  matrix: VariantMatrix,
  resolver: TokenResolver,
  warnings: string[],
  composed: ComposedInstances = new Map(),
  iconNames: ReadonlySet<string> = new Set(),
  notices: string[] = warnings,
  /**
   * Quand l'appelant lit les couleurs des dépendances, il juge lui-même si le variant sans couleur liée en exporte une : la notice
   * « aucune couleur n'est exportée » ne se pose pas ici, le variant rejoint cet ensemble.
   */
  candidatsSansCouleur?: Set<ComponentNode>,
): Promise<{
  /** Feuille exacte de chaque node, y compris lorsque ses coordonnées sont dupliquées. */
  tokensByComponent: Map<ComponentNode, SlotTokens>;
  /** Strokes exacts de chaque node, avec la même garantie que `tokensByComponent`. */
  strokesByComponent: Map<ComponentNode, SlotStrokes>;
  /** Cibles internes de chaque clé, converties en chemins de slots par `extractStructure`. */
  paintNodeIdsByComponent: Map<ComponentNode, VariantPaintNodeIds>;
  /** Rôle de rendu relevé pour chaque clé, un côté par arbre, sur toute la matrice. */
  discoveredRoles: { fills: Map<string, string>; strokes: Map<string, string> };
  /** Les couleurs de chaque node avant la décision des clés : l'assemblage 15.0 les décide de nouveau, par entrée. */
  feuillesParComposant: Map<ComponentNode, VariantTokenLeaves>;
}> {
  const tokensByComponent = new Map<ComponentNode, SlotTokens>();
  const strokesByComponent = new Map<ComponentNode, SlotStrokes>();
  const paintNodeIdsByComponent = new Map<ComponentNode, VariantPaintNodeIds>();
  const feuillesParComposant = new Map<ComponentNode, VariantTokenLeaves>();
  // Un côté par arbre publié. `colorKeys` décide sur des feuilles séparées : la
  // clé courte `background` peut désigner deux tokens différents, l'un en
  // peinture, l'autre en contour. Une table unique en perdrait un, et le
  // consommateur peindrait le mauvais côté sans un mot.
  const discoveredRoles = rolesParCleVides();
  const reportedRoleConflicts = new Set<string>();

  // Les appels à l'API Figma restent parallèles, mais rien n'est écrit ici :
  // chaque variant collecte même ses propres avertissements. L'ordre où les
  // promesses se règlent ne doit décider ni de l'ordre des clés, ni de quel
  // variant gagne un conflit : sinon deux exports d'un design inchangé
  // donneraient des JSON différents, donc une pull request pour rien.
  // Chaque canal de variant reprend les racines que `warnings` a déclarées :
  // une seconde règle de déclaration pourrait regrouper ce que la première
  // laisse au nom de son calque.
  const racines = matrix.variants
    .map(({ component }) => component)
    .filter((component) => estUneRacineDeVariant(warnings, component));
  const collected = await Promise.all(
    matrix.variants.map(async (entry: VariantEntry) => {
      const variantWarnings: string[] = [];
      declarerLesRacinesDeVariants(variantWarnings, racines);
      const leaf = await getSlotTokens(
        entry.component,
        resolver,
        variantWarnings,
        composed,
        iconNames,
      );
      return { entry, leaf, variantWarnings };
    }),
  );

  // Première passe, séquentielle : c'est la matrice qui fixe l'ordre des clés,
  // celui des avertissements et le sens de « premier conservé » dans les seuls
  // arbres historiques. Aucun variant réel n'est écarté de la vue exacte.
  const exact: Array<{
    entry: VariantEntry;
    leaf: (typeof collected)[number]['leaf'];
  }> = [];
  for (const { entry, leaf, variantWarnings } of collected) {
    warnings.push(...variantWarnings);
    reporterLocalisations(variantWarnings, warnings);
    // Une seule cause, un seul point : une peinture visible non reliée a déjà son message (`warnPeinturesLibres`), une liaison
    // illisible a celui du résolveur ou l'abstention du relevé, et un variant sans aucune peinture visible n'a rien à relier.
    const vu = observationDeLaFeuille(leaf);
    if (leaf.paints.length === 0 && leaf.strokes.length === 0 && vu.visibles > 0 && vu.libres === 0 && vu.nonLues === 0) {
      if (candidatsSansCouleur) candidatsSansCouleur.add(entry.component);
      else noticeSansCouleurLiee(notices, entry.component);
    }
    exact.push({ entry, leaf });
  }

  // Deuxième passe : les clés se décident sur toutes les feuilles exactes. Un
  // doublon de coordonnées reste un variant publié ; ses couleurs doivent donc
  // participer à la clé stable de toute la matrice.
  const keys = clesDesFeuilles(exact.map(({ leaf }) => leaf));

  // Troisième passe : les feuilles exactes et les rôles, toujours dans l'ordre
  // de la matrice. Les maps sont internes à l'orchestrateur et ne sont jamais
  // sérialisées telles quelles.
  for (const { entry, leaf } of exact) {
    tokensByComponent.set(entry.component, paintLeaf(leaf.paints, keys));
    strokesByComponent.set(entry.component, strokeLeaf(leaf.strokes, keys));
    paintNodeIdsByComponent.set(entry.component, placementNodeIds(leaf, keys));
    feuillesParComposant.set(entry.component, leaf);
    // Le rôle d'une clé est relevé sur toute la matrice, de son côté (`releverLesRoles`). Le même token posé sur des calques de
    // natures différentes dans le même arbre (une surface ici, un texte là) ne peut recevoir qu'un rendu : on garde le premier et
    // on le dit, plutôt que de laisser l'ordre des promesses trancher en silence.
    releverLesRoles(leaf, keys, discoveredRoles, (cote, cle, couleur, connu) => {
      // Un seul message par clé : le même calque revient dans chaque variant, et un Button en a 30.
      const conflit = `${cote}.${cle}`;
      if (reportedRoleConflicts.has(conflit)) return;
      reportedRoleConflicts.add(conflit);
      pousserSansNode(warnings, `Token ${toRef(couleur.token)}`, constatDeConflitDeRole(couleur.token, connu, couleur.role));
    });
  }

  return {
    tokensByComponent,
    strokesByComponent,
    paintNodeIdsByComponent,
    discoveredRoles,
    feuillesParComposant,
  };
}
