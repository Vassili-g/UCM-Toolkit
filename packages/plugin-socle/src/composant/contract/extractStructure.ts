/**
 * Assemblage de la « structure » du contrat : layout de référence,
 * dimensions par taille, slots enfants et arbre des tokens de variantes.
 * C'est l'orchestrateur des extractions de la Partie 1.
 */
import { VariableNameResolver } from '../variables';
import type { TokenResolver } from '../variables';
import type { VariantMatrix, WrapperReference } from './componentTree';
import { avecArretAuxPieces } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { extractIconLayers } from './extractIconLayers';
import type { IconLayerSummary } from './extractIconLayers';
import {
  extractLayout,
  placedDependenciesFromTree,
} from './extractLayout';
import type { PlacedDependencies } from './extractLayout';
import type { PublishedNodePaths } from './extractLayout';
import { findSizeRepresentatives } from './extractSizes';
import { extractVariantTokens } from './extractVariantTokens';
import { couleursDesDependances, joindreLesCouleursDesDependances } from './extractSlotTokens';
import type { PerteDePeinture } from './extractSlotTokens';
import type { VariantPaintNodeIds, VariantTokenLeaves } from './extractVariantTokens';
import { extractVariantTypography, textSlots } from './extractVariantTypography';
import { extractEffectStyles } from './effectStyles';
import type { EffectCarrier } from './effectStyles';
import { electVariantLayoutNodes } from './layoutNodes';
import { declarerLesImbriquesSansRegles } from './imbriques';
import type { ReleveDesImbriques } from './imbriques';
import { declarerLesRacinesDeVariants, pousserSansNode } from './localisation';
import { avancer, etape } from './mesure';
import { releverLesRenvois } from './renvoisDesPieces';
import type { RenvoiDePiece } from './renvoisDesPieces';
import { respirerSiBesoin } from './porteeDAnalyse';
import type { DiscoveredRoles } from './semantics';
import type { Annonce } from '../annonce';
import type {
  ComposedDependency,
  ContractStructure,
  EffectStyleDefinition,
  EffectStyleUse,
  ExtractedContractVariant,
  TextStyleDefinition,
  TextStyleUse,
  VariantPaintPlacements,
} from '@ucm-kit/core/format';

/**
 * Ce que le contrat lit d'une variante en plus de sa structure (`structuresParVariant`, `cheminsParVariant`) : ses couleurs avant la
 * décision des clés, les dépendances que sa vue place, sa typographie et ses effets.
 */
export type VueDeVariante = {
  feuille: VariantTokenLeaves;
  placed: PlacedDependencies;
  typographie: TextStyleUse[];
  effets: EffectStyleUse[];
  /** Les couleurs posées dans une dépendance que la feuille ne peut pas publier (5.5, D3) ; vide sans dépendance. */
  pertesDePeinture: PerteDePeinture[];
};

/**
 * Structure de référence que le moteur manipule : les trois arbres par
 * variante (`variantTokens`, `variantStrokes`, `variantTypography`) ne sont plus
 * bâtis, aucune publication ne les lit.
 */
export type StructureDeReference = Omit<
  ContractStructure,
  'variantTokens' | 'variantStrokes' | 'variantTypography'
>;

/**
 * Situe chaque clé de couleur par les chemins de l'arbre publié.
 *
 * Le chemin d'une peinture est celui du calque publié qui la porte : une couleur
 * posée sous une feuille appartient à cette feuille. C'est ce que le rendu
 * applique de toute façon, `color` et `fill` cascadant du slot vers le dessin.
 *
 * Aucun avertissement n'est produit ici, et il n'y a rien à y remettre : la vue
 * exacte part de la vraie racine du variant, la même que celle où `getSlotTokens`
 * relève les couleurs. Tout calque peint reçoit donc un chemin. Réclamer au
 * designer de « rendre publiable » un tracé d'icône lui demandait un geste que le
 * moteur refuse par principe d'honorer : le genre d'avertissement qu'on cesse de
 * lire, et qui laissait `paintPlacements` sans aucune cible pour cette clé.
 */
export function paintPlacementsFromPaths(
  nodeIds: VariantPaintNodeIds | undefined,
  paths: PublishedNodePaths,
): VariantPaintPlacements {
  const field = (entries: Record<string, string[]> = {}): Record<string, string[][]> => (
    Object.fromEntries(Object.entries(entries).map(([key, ids]) => {
      // Deux tracés d'une même icône partagent le calque qui les publie : leur
      // chemin est le même, et le publier deux fois ferait compter au
      // consommateur deux cibles là où il n'en peindra jamais qu'une. Les
      // segments d'un slot ne contiennent pas de « / » (`normalizeName`), la
      // jointure identifie donc un chemin sans ambiguïté.
      const seen = new Set<string>();
      const placements: string[][] = [];
      for (const id of ids) {
        const path = paths.get(id);
        if (!path || seen.has(path.join('/'))) continue;
        seen.add(path.join('/'));
        placements.push(path);
      }
      return [key, placements];
    }))
  );
  return {
    fills: field(nodeIds?.fills),
    strokes: field(nodeIds?.strokes),
  };
}

/**
 * Sets susceptibles de porter l'axe de tailles, dans l'ordre où on les
 * interroge.
 *
 * L'axe vit d'ordinaire sur le wrapper de dimensions, mais rien ne l'y oblige :
 * il peut rester sur le set sélectionné pendant que le wrapper porte ses
 * propres axes. On retient donc les deux propriétaires possibles et on garde le
 * premier qui rend des dimensions. Élire le propriétaire sur le type du node
 * ferait disparaître les dimensions en silence dès que le wrapper n'a pas d'axe de
 * tailles, alors que `props.size` continuerait d'annoncer ses valeurs au
 * consommateur.
 */
function proprietairesDAxeDeTailles(
  wrapper: WrapperReference | null,
  referenceComponent: ComponentNode | null,
): ComponentSetNode[] {
  const ownSet = referenceComponent?.parent;
  return [
    wrapper?.componentSet,
    ownSet?.type === 'COMPONENT_SET' ? ownSet : null,
  ].filter((owner): owner is ComponentSetNode => Boolean(owner));
}

export async function extractStructure(
  matrix: VariantMatrix,
  matrixWarnings: string[],
  wrapper: WrapperReference | null,
  referenceComponent: ComponentNode | null,
  // Injectable pour que l'extraction soit vérifiable hors du runtime Figma ;
  // en production, l'appelant laisse le résolveur mis en cache par défaut.
  resolver: TokenResolver = new VariableNameResolver(),
  // Instances des composants unifiés embarqués, et le nom de chacun. Le parcours s'arrête à chaque pièce posée.
  composedComplet: ComposedInstances = new Map(),
  // Calques désignés par les règles `@icons`, relevés avant les slots : c'est
  // leur inventaire qui donne son rôle `icon` au slot correspondant.
  iconNames: readonly string[] = [],
  // Les imbriqués sans règles : leurs dessins internes se taisent.
  imbriques?: ReleveDesImbriques,
  annoncer: Annonce = () => {},
  // Le maître effectif de chaque instance lue, pour juger la couleur d'une dépendance contre son maître (forme 15.0, D3).
  maitres: ReadonlyMap<string, ComponentNode> = new Map(),
  // Les noms d'icône que les règles de chaque pièce posée déclarent, pour lire ses occurrences.
  nomsPropres: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
): Promise<{
  structure: StructureDeReference;
  textStyles: Record<string, TextStyleDefinition>;
  effectStyles: Record<string, EffectStyleDefinition>;
  iconLayers: IconLayerSummary[];
  /** Rôle de rendu déduit des clés de couleur qui n'en nomment aucun. */
  discoveredRoles: DiscoveredRoles;
  /**
   * Dépendances que `structure.children` place réellement, indexées par le slot
   * qui les rend. C'est d'elles que `composes` se dérive, dans l'ordre de
   * l'arbre : le scan dit ce que Figma contient, l'arbre dit ce que le contrat
   * décrit, et seul le second engage le développeur.
   */
  placedComposes: PlacedDependencies;
  warnings: string[];
  /** Compatibilité historique ou documentation, sans perte dans la vue exacte. */
  notices: string[];
  /** Une structure portable par combinaison réellement présente. */
  variants: ExtractedContractVariant[];
  /**
   * La structure de chaque variant : l'hôte s'arrête à chaque pièce et la publie comme un slot `piece` (placement seul).
   * C'est celle que `variants` porte pour chaque combinaison.
   */
  structuresParVariant: Map<ComponentNode, ExtractedContractVariant['structure']>;
  /**
   * Chemins de slots de chaque node publié, par variant.
   *
   * Ils sont collectés pendant l'unique descente de l'arbre exact ; les rendre évite qu'un autre module recalcule des chemins, et
   * donc qu'il finisse par en désigner que la vue ne contient pas. L'identifiant d'une instance de pièce y porte le chemin de son
   * slot `piece`.
   */
  cheminsParVariant: Map<ComponentNode, PublishedNodePaths>;
  /** Le reste de la vue de chaque variant : couleurs, dépendances placées, typographie et effets. */
  vuesParVariant: Map<ComponentNode, VueDeVariante>;
  /** Les renvois de chaque variant, un par slot `piece` de sa structure ; leurs constats sont dans `warnings`. */
  renvoisDesPieces: Map<ComponentNode, RenvoiDePiece[]>;
  /**
   * Les calques que les règles `@icons` désignent réellement dans la matrice.
   *
   * C'est cet ensemble (et non l'inventaire brut des règles) que suivent
   * l'extraction, les signatures et la typographie. Un lecteur qui voudrait
   * retrouver les mêmes slots doit partir de là.
   */
  targetedLayers: Set<string>;
}> {
  await annoncer('Lecture des couleurs…');
  etape('structure.couleurs');
  // Un hôte qui pose une pièce s'arrête à elle : sa vue ne descend pas dans la pièce, dont l'analyse porte les diagnostics.
  // Sans pièce posée, c'est le relevé lui-même.
  const composed = avecArretAuxPieces(composedComplet);
  const warnings = [...matrixWarnings];
  if (imbriques) declarerLesImbriquesSansRegles(warnings, imbriques);
  // Un set d'un seul variant garde le nom de sa racine : rien n'y est à regrouper.
  if (matrix.variants.length > 1) {
    declarerLesRacinesDeVariants(warnings, matrix.variants.map(({ component }) => component));
  }
  const notices: string[] = [];
  const placedComposes: PlacedDependencies = new Map();
  // Les règles `@icons` sont relevées avant toute extraction : c'est leur
  // inventaire qui distingue l'encre d'une icône de la surface d'un cadre.
  const iconTargets = new Set(iconNames);
  const {
    tokensByComponent,
    strokesByComponent,
    paintNodeIdsByComponent,
    discoveredRoles,
    feuillesParComposant,
  } = await extractVariantTokens(
    matrix,
    resolver,
    warnings,
    composed,
    iconTargets,
    notices,
  );

  // Le node de layout de chaque variant est élu ici, une fois. `findLayoutNode`
  // élit au score, et le score dépend de la racine : relancer l'élection depuis
  // une autre racine (le variant plutôt que son wrapper) désigne parfois un
  // autre node, et les slots des icônes comme les chemins de la typographie
  // cesseraient alors de décrire ceux du contrat.
  await annoncer('Lecture de la mise en page…');
  etape('structure.election');
  const layoutNodes = await electVariantLayoutNodes(
    matrix.variants.map((entry) => entry.component),
    referenceComponent ? { component: referenceComponent, wrapper } : null,
    warnings,
    composedComplet,
  );
  // La carte couvre toute la matrice ; le repli n'existe que pour le typage.
  const layoutNodeOf = (component: ComponentNode): SceneNode =>
    layoutNodes.get(component) ?? component;
  const referenceLayout = referenceComponent
    ? { component: referenceComponent, layoutNode: layoutNodeOf(referenceComponent) }
    : null;

  // L'inventaire des icônes précède les slots : il couvre toute la matrice, là où le layout ne décrit que le variant de référence.
  // C'est lui qui relève les icônes que ce variant ne contient pas, et qui nomme leur slot. Il s'arrête aux pièces : leurs calques
  // se lisent dans l'analyse de leur propriétaire, avec les règles que l'exposant lui prête.
  etape('structure.icones');
  const iconLayers = await extractIconLayers(
    matrix,
    layoutNodes,
    iconNames,
    resolver,
    warnings,
    composed,
  );
  const targetedLayers = new Set(iconLayers.map((layer) => layer.figmaLayer));

  // « Où vivent les dimensions » se décide avant de les relever, et une seule
  // fois : c'est cette réponse que suivent à la fois l'extraction du layout de
  // référence et le choix final de `dimensions`. La décider après coup ferait
  // relever (donc avertir sur) des valeurs aussitôt jetées.
  etape('structure.reference');
  const sizeAxisOwners = proprietairesDAxeDeTailles(wrapper, referenceComponent);
  const aUnAxeDeTailles = sizeAxisOwners.some((owner) => findSizeRepresentatives(owner) !== null);

  const layout = referenceLayout
    ? await extractLayout(
      referenceLayout.layoutNode,
      resolver,
      warnings,
      composed,
      targetedLayers,
      referenceLayout.component,
      !aUnAxeDeTailles,
      placedComposes,
      new Set(),
    )
    // Sans composant à interroger, le contrat retient le comportement par
    // défaut plutôt que d'inventer un hug que rien ne montre.
    : {
      layout: 'flex-row' as const,
      sizing: { width: 'stretch' as const, height: 'stretch' as const },
      children: [],
    };

  if (!referenceLayout) {
    pousserSansNode(warnings, 'Composant exporté', {
      famille: 'disposition',
      manque: 'aucun auto layout frame n’y a été trouvé.',
      impact: 'Ni gap, ni padding, ni corner radius ne sont exportés.',
      action: 'Appliquez un auto layout au composant ou à son cadre, puis réexportez.',
    });
  }

  // Vue fidèle de chaque combinaison : elle part de la vraie racine du variant
  // et conserve donc les wrappers que l'ancienne projection de référence
  // écartait par élection. `structure` reste la projection de référence ; les
  // vues exactes sont l'autorité depuis la 8.0.
  const exactLayouts: Array<{
    entry: VariantMatrix['variants'][number];
    structure: ExtractedContractVariant['structure'];
    placed: PlacedDependencies;
    paths: PublishedNodePaths;
  }> = [];
  // Seules les vues exactes collectent les calques à effets : la projection de
  // référence n'a pas de vue où situer un usage.
  const effectCarriers = new Map<ComponentNode, EffectCarrier[]>();
  await annoncer('Lecture de chaque variant…');
  etape('structure.vues');
  for (const [rang, entry] of matrix.variants.entries()) {
    avancer(rang, matrix.variants.length);
    await respirerSiBesoin();
    const exactPlaced: PlacedDependencies = new Map();
    const exactPaths: PublishedNodePaths = new Map();
    const exactEffects: EffectCarrier[] = [];
    const exactStructure = await extractLayout(
      entry.component,
      resolver,
      warnings,
      composed,
      targetedLayers,
      entry.component,
      true,
      exactPlaced,
      aUnAxeDeTailles ? new Set([layoutNodeOf(entry.component).id]) : new Set(),
      exactPaths,
      exactEffects,
    );
    exactLayouts.push({ entry, structure: exactStructure, placed: exactPlaced, paths: exactPaths });
    effectCarriers.set(entry.component, exactEffects);
  }
  const structuresParVariant = new Map(
    exactLayouts.map(({ entry, structure }) => [entry.component, structure] as const),
  );
  const cheminsParVariant = new Map(
    exactLayouts.map(({ entry, paths }) => [entry.component, paths] as const),
  );
  // L'hôte ne descend pas dans une pièce : la lecture de chaque occurrence dit, dans le canal de l'hôte, les constats de ses calques.
  const renvoisDesPieces = await releverLesRenvois({
    canal: warnings,
    variants: matrix.variants.map((entry) => entry.component),
    structures: structuresParVariant,
    chemins: cheminsParVariant,
    composed: composedComplet,
    maitres,
    resolver,
    iconNames: iconTargets,
    nomsPropres,
  });
  etape('structure.effets');
  const effects = await extractEffectStyles(effectCarriers, resolver, warnings);

  await annoncer('Lecture de la typographie…');
  etape('structure.typographie');
  const referenceTextSlotPaths = new Set(
    referenceLayout
      ? textSlots(referenceLayout.layoutNode, targetedLayers, composed)
        .map(({ slotPath }) => JSON.stringify(slotPath))
      : [],
  );
  const typography = await extractVariantTypography(
    matrix,
    layoutNodes,
    resolver,
    warnings,
    composed,
    targetedLayers,
    referenceTextSlotPaths,
    undefined,
    notices,
  );
  etape('structure.typographie-exacte');
  const exactTypography = await extractVariantTypography(
    matrix,
    new Map(matrix.variants.map((entry) => [entry.component, entry.component])),
    resolver,
    warnings,
    composed,
    targetedLayers,
  );
  const vuesParVariant = new Map<ComponentNode, VueDeVariante>();
  for (const { entry, placed } of exactLayouts) {
    await respirerSiBesoin();
    const dependances = await couleursDesDependances(entry.component, resolver, composed, maitres);
    vuesParVariant.set(entry.component, {
      feuille: joindreLesCouleursDesDependances(feuillesParComposant.get(entry.component) ?? { paints: [], strokes: [] }, dependances.feuille),
      placed,
      typographie: exactTypography.typographyByComponent.get(entry.component) ?? [],
      effets: effects.usesByComponent.get(entry.component) ?? [],
      pertesDePeinture: dependances.pertes,
    });
  }
  const variants: ExtractedContractVariant[] = exactLayouts.map(({
    entry, structure: exactStructure, placed, paths,
  }) => (
    {
      nodeId: entry.component.id,
      figmaName: entry.component.name,
      values: { ...entry.values },
      structure: exactStructure,
      tokens: tokensByComponent.get(entry.component) ?? {},
      strokes: strokesByComponent.get(entry.component) ?? {},
      typography: exactTypography.typographyByComponent.get(entry.component) ?? [],
      composes: placedDependenciesFromTree(exactStructure.children ?? [], placed),
      icons: {},
      paintPlacements: paintPlacementsFromPaths(
        paintNodeIdsByComponent.get(entry.component),
        paths,
      ),
      effects: effects.usesByComponent.get(entry.component) ?? [],
    }
  ));

  // Les dimensions de chaque taille se lisent dans la vue exacte de ses variantes (15.0, §2.6) : aucune
  // lecture par taille n'est refaite ici. La typographie a son propre catalogue et son arbre complet de variants.
  const { gap, rowGap, columnGap, padding, radius, ...slots } = layout;
  const structure: StructureDeReference = {
    ...slots,
    ...(gap ? { gap } : {}),
    ...(rowGap ? { rowGap } : {}),
    ...(columnGap ? { columnGap } : {}),
    ...(padding ? { padding } : {}),
    ...(radius ? { radius } : {}),
    variantAxes: matrix.axes,
  };

  return {
    structure,
    textStyles: { ...typography.textStyles, ...exactTypography.textStyles },
    effectStyles: effects.effectStyles,
    iconLayers,
    discoveredRoles,
    placedComposes,
    warnings,
    notices,
    variants,
    structuresParVariant,
    cheminsParVariant,
    vuesParVariant,
    renvoisDesPieces,
    targetedLayers,
  };
}
