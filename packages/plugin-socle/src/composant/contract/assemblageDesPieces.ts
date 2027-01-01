/**
 * L'assemblage du contrat 15.0 d'un hôte qui pose des pièces (FORME-CONTRAT-15, §2.1 à §2.4, §5.2).
 *
 * L'analyse a relevé chaque propriétaire (l'hôte, puis chaque pièce) et chaque occurrence ; ce module les range dans le contrat :
 * l'hôte à la racine, une entrée de `pieces` par pièce citée, un renvoi par occurrence. Il ne lit pas Figma, sauf pour l'échantillon
 * de chaque variante, qui se relève ici. `publierLeContrat` publie ce contrat, avec ou sans pièce.
 *
 * Trois partages, chacun à une seule source :
 * - les catalogues de vues, les définitions de liaison et les échantillons se rangent dans les mêmes tables pour tous les
 *   propriétaires (`compactVariants.ts`) ; la fin d'identifiant d'une définition se décide sur toutes ses occurrences ;
 * - les clés de couleur appartiennent à une entrée (`colorKeys.ts`) : l'hôte les décide sur ses variantes, une pièce sur ses
 *   variantes et sur tous les renvois qui la citent. Une couleur de l'hôte ne cohabite plus avec celles de la pièce, donc n'allonge
 *   aucune de ses clés ;
 * - un style de texte ou d'effet de même clé et de même définition est un seul style, quel que soit le propriétaire qui l'emploie.
 *
 * Le jugement des couleurs d'une pièce (`jugementDesCouleurs.ts`, D2) passe avant les clés : une couleur d'aperçu n'entre ni dans
 * une entrée ni dans un renvoi, une anomalie s'y publie sans diagnostic.
 *
 * Les icônes suivent leur propriétaire (5.5) : une règle de l'hôte qui nomme l'icône d'une pièce exposée décrit l'icône dans l'entrée de la pièce et
 * donne à l'hôte la prop avec sa `source` (`iconesEn15`) ; une définition dont le calque n'est dans aucune vue du propriétaire reste omise.
 *
 * Les pertes de l'hôte, des pièces et des occurrences se rangent en dernier, une fois le contrat assemblé : le regroupement et les deux
 * pertes d'état lisent ses vues (`pertesDesPieces.ts`, 5.10).
 *
 * Ce que le lot laisse à d'autres : les règles de la pièce (5.6).
 */
import { aplatir, calqueDeLaVariante } from './renvoisDesPieces';
import { toRef } from '@ucm-kit/core/format';
import type {
  Contract,
  ContractMeta,
  ContractSample,
  ContractVariant,
  EffectStyleDefinition,
  EffectStyleUse,
  ExtractedContractVariant,
  IconDefinition,
  PieceEntry,
  PieceReference,
  TextStyleDefinition,
  TextStyleUse,
  VariantIconPlacement,
} from '@ucm-kit/core/format';
import type { ResultatInterne } from '../analyse/resultat';
import type { Annonce } from '../annonce';
import { avancer, etape } from './mesure';
import { iconPaths, mergeVariantDependencies } from '../analyse/resultat';
import { publierLesValeursPreferees } from '../analyse/proprietesEtEtats';
import { buildFigmaVariantLabels } from './componentTree';
import {
  cataloguesDe,
  compacterLesVariants,
  creerLesTables,
  finirLaCompaction,
  internParEtapes,
  rangerUneVue,
  signature,
} from './compactVariants';
import type { TablesDeCompaction } from './compactVariants';
import { clesDesFeuilles, releverLesRoles, rolesParCleVides } from './colorKeys';
import { pertesDuContrat } from './pertesDesPieces';
import type { ProprietaireDePertes } from './pertesDesPieces';
import { CATALOGUES_DE_VUES, elideContractParEtapes, elideNeutralsParEtapes } from './elideNeutrals';
import { avecArretAuxPieces, getAllNodes, sansLArretDe } from './exportableNodes';
import { glypheDuCalque } from './iconesDesDependances';
import { constatDeConflitDeRole, paintLeaf, placementNodeIds, strokeLeaf } from './extractVariantTokens';
import { phraseDe, pointDe } from './localisation';
import { jugerLesCouleursDesPieces } from './jugementDesCouleurs';
import type { OptionsDeJugement } from './jugementDesCouleurs';
import type { VariantTokenLeaves } from './extractVariantTokens';
import { extractVariantSampleParEtapes, textesPortesPar } from './extractSamples';
import { placedDependenciesFromTree } from './extractLayout';
import type { PublishedNodePaths } from './extractLayout';
import { paintPlacementsFromPaths } from './extractStructure';
import { calculerParTranches, respirerSiBesoin } from './porteeDAnalyse';
import type { RenvoiDePiece } from './renvoisDesPieces';
import { renderingSemanticsFor } from './semantics';

/**
 * Ce que l'assemblage reçoit en plus de l'analyse : le dossier des composants, quand il est désigné (jugement des couleurs, D2), et
 * les rappels de la publication (`annoncer` nomme l'écriture, `verifier` lève si l'analyse est annulée).
 */
export type OptionsDAssemblage = OptionsDeJugement & { annoncer?: Annonce; verifier?: () => void };

type Analyse = ResultatInterne;

/** Les styles de texte ou d'effet de tous les propriétaires, réunis sous des clés qui ne se contredisent pas. */
type Reunion<T> = { entrees: Map<string, T>; signatures: Map<string, string>; utilisees: Set<string> };

const reunionVide = <T>(): Reunion<T> => ({ entrees: new Map(), signatures: new Map(), utilisees: new Set() });

/**
 * Ajoute le catalogue d'un relevé à la réunion et rend la correspondance de ses clés. Une clé déjà prise par la même définition est
 * la même ; une clé prise par une autre définition reçoit le plus petit suffixe libre à partir de 2.
 */
function reunir<T>(reunion: Reunion<T>, catalogue: Readonly<Record<string, T>>): ReadonlyMap<string, string> {
  const correspondance = new Map<string, string>();
  for (const [cle, definition] of Object.entries(catalogue)) {
    const empreinte = signature(definition);
    let finale = cle;
    for (let rang = 2; reunion.signatures.has(finale) && reunion.signatures.get(finale) !== empreinte; rang += 1) finale = `${cle}-${rang}`;
    if (!reunion.signatures.has(finale)) {
      reunion.signatures.set(finale, empreinte);
      reunion.entrees.set(finale, definition);
    }
    correspondance.set(cle, finale);
  }
  return correspondance;
}

/** Les usages d'un relevé sous les clés de la réunion, et la trace de ce qui est employé. */
function remplacerLesStyles<U extends { style: string }>(
  usages: readonly U[],
  correspondance: ReadonlyMap<string, string>,
  reunion: Reunion<unknown>,
): U[] {
  return usages.map((usage) => {
    const style = correspondance.get(usage.style) ?? usage.style;
    reunion.utilisees.add(style);
    return { ...usage, style };
  });
}

/** Un propriétaire : l'hôte (`cle` absente) ou une pièce citée. */
type Proprietaire = {
  cle?: string;
  analyse: Analyse;
  /** Les couleurs de ses variantes et celles des renvois qui le citent, avant la décision des clés. */
  feuilles: VariantTokenLeaves[];
  cles: ReadonlyMap<string, string>;
  roles: ReturnType<typeof rolesParCleVides>;
  /** Les définitions d'icône que ses vues placent, par clé. */
  iconesPlacees: Set<string>;
  /** Les phrases des tokens qui peignent deux rôles dans ses couleurs publiées. */
  conflitsDeRole: { message: string; token: string }[];
};

/**
 * Les icônes du propriétaire, des dépendances et des règles prêtées par l'exposant, avec le calque que chacune désigne (`figmaName`
 * nomme le glyphe affiché, F21) et, pour une définition par glyphe, les variantes où ce glyphe s'affiche.
 */
function iconesDe(analyse: Analyse): {
  definitions: Record<string, IconDefinition>;
  calques: ReadonlyMap<string, string>;
  scindees: ReadonlyMap<string, ReadonlySet<string>>;
} {
  const { icons, suiviDesIcones, iconesEn15 } = analyse.pourLaPublication;
  return {
    definitions: { ...icons, ...iconesEn15.icons },
    calques: new Map([...suiviDesIcones.calques, ...Object.entries(iconesEn15.calques)]),
    scindees: new Map([...suiviDesIcones.scindees, ...iconesEn15.scindees]),
  };
}

/**
 * Les emplacements d'icône d'une vue : une définition se place quand un seul calque publié porte son nom. Une définition par glyphe
 * se place seulement dans les vues de la variante `nodeId` où ce glyphe s'affiche : le calque porte le même nom dans toutes.
 */
async function placerLesIcones(
  analyse: Analyse,
  structure: ExtractedContractVariant['structure'],
  placees: Set<string>,
  nodeId: string,
): Promise<Record<string, VariantIconPlacement>> {
  const { definitions, calques, scindees } = iconesDe(analyse);
  const icones: Record<string, VariantIconPlacement> = {};
  for (const [cle, definition] of Object.entries(definitions)) {
    if (scindees.get(cle)?.has(nodeId) === false) continue;
    // Une icône se retrouve par le nom de son calque : `figmaName` nomme le glyphe qu'elle affiche (§2.8).
    const chemins = await iconPaths(structure.children ?? [], calques.get(cle) ?? definition.figmaName);
    if (chemins.length !== 1) continue;
    Object.defineProperty(icones, cle, { value: { figmaName: definition.figmaName, slotPath: chemins[0] }, enumerable: true, writable: true, configurable: true });
    placees.add(cle);
  }
  return icones;
}

type Contexte = {
  tables: TablesDeCompaction;
  textes: Reunion<TextStyleDefinition>;
  effets: Reunion<EffectStyleDefinition>;
  proprietaireDe: ReadonlyMap<string, Proprietaire>;
  /** Les feuilles des variantes de chaque pièce, sans leurs couleurs d'aperçu. */
  feuillesJugees: ReadonlyMap<ComponentNode, VariantTokenLeaves>;
  /** Lève si l'analyse est annulée. */
  verifier: () => void;
};

/**
 * Les icônes d'une occurrence, au glyphe qu'elle affiche. L'hôte peut échanger le glyphe d'une icône que la définition de la pièce nomme :
 * la vue place alors la définition du même calque à ce glyphe, sinon la même définition avec ce glyphe pour `figmaName`. Une définition
 * qui garde le nom de son calque ne change pas.
 */
async function iconesDeLOccurrence(renvoi: RenvoiDePiece, poseur: Analyse, cible: Proprietaire): Promise<Record<string, VariantIconPlacement>> {
  const placees = new Set<string>();
  const icones = await placerLesIcones(cible.analyse, renvoi.structure, placees, renvoi.variant);
  const { matrix, composed, mainByInstanceId } = cible.analyse.pourLaPublication;
  const citee = matrix.variants.find(({ component }) => component.id === renvoi.variant)?.component;
  const { definitions, calques } = iconesDe(cible.analyse);
  const calquesParChemin = new Map<string, SceneNode>();
  if (citee && placees.size > 0) {
    const arret = sansLArretDe(avecArretAuxPieces(poseur.pourLaPublication.composed), renvoi.instance.id);
    for (const noeud of getAllNodes(renvoi.instance, [], arret)) {
      const chemin = renvoi.chemins.get(noeud.id);
      if (chemin && noeud.type === 'INSTANCE') calquesParChemin.set(JSON.stringify(chemin), noeud);
    }
  }
  const rendues: Record<string, VariantIconPlacement> = {};
  for (const [cle, placement] of Object.entries(icones)) {
    const calque = calquesParChemin.get(JSON.stringify(placement.slotPath));
    const affiche = calque && await glypheDuCalque(calque, poseur.pourLaPublication.composed, poseur.pourLaPublication.mainByInstanceId);
    let [clePlacee, figmaName] = [cle, placement.figmaName];
    if (citee && calque && affiche && affiche !== figmaName) {
      const original = await calqueDeLaVariante(renvoi.instance, citee, calque);
      if (original && await glypheDuCalque(original, composed, mainByInstanceId) === figmaName) {
        figmaName = affiche;
        clePlacee = Object.keys(definitions).find((autre) => definitions[autre].figmaName === affiche && calques.get(autre) === calques.get(cle)) ?? cle;
      }
    }
    Object.defineProperty(rendues, clePlacee, { value: { figmaName, slotPath: placement.slotPath }, enumerable: true, writable: true, configurable: true });
    cible.iconesPlacees.add(clePlacee);
  }
  return rendues;
}

/** Le renvoi d'une occurrence tel que le contrat le publie : sa vue rangée dans les catalogues, ses couleurs aux clés de la pièce. */
async function publierUnRenvoi(renvoi: RenvoiDePiece, poseur: Analyse, contexte: Contexte): Promise<PieceReference | null> {
  const cible = contexte.proprietaireDe.get(renvoi.variant);
  if (!cible?.cle) return null;
  const feuille = renvoi.feuille;
  const tokens = paintLeaf(feuille.paints, cible.cles);
  const strokes = strokeLeaf(feuille.strokes, cible.cles);
  const icones = await iconesDeLOccurrence(renvoi, poseur, cible);
  const textes = reunir(contexte.textes, renvoi.stylesDeTexte);
  const effets = reunir(contexte.effets, renvoi.stylesDEffet);
  const view = await calculerParTranches(rangerUneVue(contexte.tables, {
    structure: renvoi.structure,
    typography: remplacerLesStyles(renvoi.typographie, textes, contexte.textes),
    composes: renvoi.composes,
    icons: icones,
    paintPlacements: paintPlacementsFromPaths(placementNodeIds(feuille, cible.cles), renvoi.chemins),
    effects: remplacerLesStyles(renvoi.effets, effets, contexte.effets),
  }));
  const interieurs: PieceReference[] = [];
  for (const interieur of renvoi.pieces) {
    const publie = await publierUnRenvoi(interieur, poseur, contexte);
    if (publie) interieurs.push(publie);
  }
  return {
    slotPath: [...renvoi.slotPath],
    nodeId: renvoi.nodeId,
    variant: renvoi.variant,
    ...(renvoi.values ? { values: renvoi.values } : {}),
    view,
    ...(Object.keys(tokens).length > 0 ? { tokens } : {}),
    ...(Object.keys(strokes).length > 0 ? { strokes } : {}),
    ...(interieurs.length > 0 ? { pieces: interieurs } : {}),
  };
}

/** L'échantillon d'une variante sur le parcours du propriétaire, avec les écarts de ses occurrences. */
async function echantillonDeLaVariante(
  analyse: Analyse,
  component: ComponentNode,
  renvois: readonly RenvoiDePiece[],
): Promise<ContractSample | undefined> {
  const { extracted, appliedByVariant, composed, mainByInstanceId, swapDefaults, propertySurfaces, propertyBindings } = analyse.pourLaPublication;
  const sample = await calculerParTranches(extractVariantSampleParEtapes(
    { component, paths: extracted.cheminsParVariant.get(component) ?? new Map(), textesPortes: textesPortesPar(propertyBindings) },
    appliedByVariant.get(component.id),
    extracted.targetedLayers,
    avecArretAuxPieces(composed),
    mainByInstanceId,
    swapDefaults,
    propertySurfaces,
  ));
  const ecarts = renvois.flatMap(({ echantillon }) => (echantillon ? [echantillon] : []));
  const complet: ContractSample = { ...sample, ...(ecarts.length > 0 ? { pieces: ecarts } : {}) };
  return Object.keys(complet).length > 0 ? complet : undefined;
}

/** Les variants d'un propriétaire en forme 15.0, avant leur rangement dans les catalogues. */
async function variantsEn15(proprietaire: Proprietaire, contexte: Contexte): Promise<ExtractedContractVariant[]> {
  const { analyse, cles } = proprietaire;
  const { matrix, extracted, renvoisDesPieces } = analyse.pourLaPublication;
  const textes = reunir(contexte.textes, extracted.textStyles);
  const effets = reunir(contexte.effets, extracted.effectStyles);
  const variants: ExtractedContractVariant[] = [];
  for (const [rang, variant] of extracted.variants.entries()) {
    contexte.verifier();
    avancer(rang, extracted.variants.length);
    await respirerSiBesoin();
    const component = matrix.variants.find((entree) => entree.component.id === variant.nodeId)?.component;
    const vue = component && extracted.vuesParVariant.get(component);
    const structure = component && extracted.structuresParVariant.get(component);
    if (!component || !vue || !structure) throw new Error(`variante ${variant.nodeId} sans vue 15.0 (rang ${rang})`);
    const sample = await echantillonDeLaVariante(analyse, component, renvoisDesPieces.get(component) ?? []);
    const feuille = contexte.feuillesJugees.get(component) ?? vue.feuille;
    variants.push({
      nodeId: variant.nodeId,
      figmaName: variant.figmaName,
      values: variant.values,
      structure,
      tokens: paintLeaf(feuille.paints, cles),
      strokes: strokeLeaf(feuille.strokes, cles),
      typography: remplacerLesStyles(vue.typographie, textes, contexte.textes),
      composes: placedDependenciesFromTree(structure.children ?? [], vue.placed),
      icons: await placerLesIcones(analyse, structure, proprietaire.iconesPlacees, variant.nodeId),
      paintPlacements: paintPlacementsFromPaths(
        placementNodeIds(feuille, cles),
        extracted.cheminsParVariant.get(component) as PublishedNodePaths,
      ),
      effects: remplacerLesStyles(vue.effets, effets, contexte.effets),
      ...(sample ? { sample } : {}),
    });
  }
  return variants;
}

/** Le variant de référence : celui que l'analyse a retenu, sinon le premier. */
function variantDeReference(analyse: Analyse): ComponentNode {
  const { componentSet, matrix } = analyse.pourLaPublication;
  const defaut = componentSet.type === 'COMPONENT_SET' ? componentSet.defaultVariant : componentSet;
  return matrix.variants.find(({ component }) => component === defaut)?.component ?? matrix.variants[0].component;
}

/** Les champs qu'un propriétaire écrit de la même façon, hôte ou pièce : l'entrée d'une pièce reprend ceux d'un contrat. */
async function champsDuProprietaire(
  proprietaire: Proprietaire,
  etendus: readonly ExtractedContractVariant[],
  variants: ContractVariant[],
  contexte: Contexte,
) {
  const { analyse } = proprietaire;
  const { componentSet, matrix, propertyModel, extracted, intent, iconesEn15 } = analyse.pourLaPublication;
  const { definitions: icons } = iconesDe(analyse);
  const reference = extracted.structuresParVariant.get(variantDeReference(analyse));
  if (!reference) throw new Error('structure 15.0 de référence absente');
  const referencePropre = await calculerParTranches(elideNeutralsParEtapes(reference, 'viewStructures.*'));
  const view = await calculerParTranches(internParEtapes(referencePropre, 'st', contexte.tables.structures.ids, contexte.tables.structures.entries));
  const libelles = buildFigmaVariantLabels(componentSet, matrix, propertyModel.publicVariantKeyByRawKey);
  return {
    props: { ...analyse.props, ...iconesEn15.props },
    ...(libelles ? { figmaVariantLabels: libelles } : {}),
    variants: libelles ? variants.map(({ figmaName: _figmaName, ...reste }) => reste) : variants,
    structure: { view, variantAxes: matrix.axes },
    ...(analyse.stateModel ? { stateModel: analyse.stateModel } : {}),
    icons: Object.fromEntries(Object.entries(icons).filter(([cle]) => proprietaire.iconesPlacees.has(cle))),
    composes: await mergeVariantDependencies(etendus),
    ...(intent ? { intent } : {}),
  };
}

/**
 * Assemble le contrat 15.0 de l'hôte et de toutes les pièces que ses variants posent. `meta` est l'identité de l'export, comme
 * `buildMeta` la rend.
 *
 * Précondition : l'analyse est complète. Une analyse partielle (budget atteint) n'a pas de contrat 15.0 : un renvoi citerait une
 * variante hors de toute analyse, le kit le refuserait, et la perte n'a pas de place dans la forme. `exporterLeComposant` la refuse
 * avant de publier (`PublicationPartielleRefusee`) ; un appelant qui assemble lui-même ne passe aucun budget.
 */
export async function assemblerEn15(
  hote: Analyse,
  meta: Omit<ContractMeta, 'diagnostics' | 'coverage'>,
  options: OptionsDAssemblage = {},
): Promise<Contract> {
  const pieces = hote.pourLaPublication.pieces;
  const analyses = [hote, ...pieces.values()];
  const analyseDeLaVariante = new Map<string, Analyse>();
  for (const analyse of analyses) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) analyseDeLaVariante.set(component.id, analyse);
  }

  // Les pièces citées, dans l'ordre de première rencontre, et la clé que chaque renvoi leur donne.
  const cleDe = new Map<Analyse, string>();
  const renvoisParCle = new Map<string, RenvoiDePiece[]>();
  for (const analyse of analyses) {
    for (const renvoi of aplatir([...analyse.pourLaPublication.renvoisDesPieces.values()].flat())) {
      const cible = analyseDeLaVariante.get(renvoi.variant);
      if (!cible || cible === hote) continue;
      cleDe.set(cible, renvoi.piece);
      renvoisParCle.set(renvoi.piece, [...(renvoisParCle.get(renvoi.piece) ?? []), renvoi]);
    }
  }

  // Une couleur d'aperçu ne se publie nulle part : les clés se décident sur les feuilles jugées (D2, §2.7).
  const { feuilles: feuillesJugees, couleurs: couleursJugees, apercusEnDur } = jugerLesCouleursDesPieces(hote, options);
  const tokensDApercu = new Map<string, Set<string>>();
  for (const { piece, token, verdict, enDur } of couleursJugees) {
    if (verdict === 'apercu' && !enDur) tokensDApercu.set(piece, (tokensDApercu.get(piece) ?? new Set()).add(token));
  }
  const proprietaires: Proprietaire[] = [];
  for (const analyse of analyses) {
    const cle = analyse === hote ? undefined : cleDe.get(analyse);
    if (analyse !== hote && cle === undefined) continue;
    const { matrix, extracted } = analyse.pourLaPublication;
    const feuilles = matrix.variants.map(({ component }) => feuillesJugees.get(component) ?? extracted.vuesParVariant.get(component)?.feuille ?? { paints: [], strokes: [] });
    for (const renvoi of cle === undefined ? [] : renvoisParCle.get(cle) ?? []) feuilles.push(renvoi.feuille);
    // Les clés d'une entrée se décident sur ses feuilles seules : une couleur de l'hôte n'en fait pas partie (§2.4).
    const cles = clesDesFeuilles(feuilles);
    const roles = rolesParCleVides();
    // Un token qui peint deux rôles se dit une fois par propriétaire, sur ses seules couleurs publiées.
    const conflitsDeRole: Proprietaire['conflitsDeRole'] = [];
    const dits = new Set<string>();
    for (const feuille of feuilles) {
      releverLesRoles(feuille, cles, roles, (cote, cleDeLaCouleur, couleur, connu) => {
        if (dits.has(`${cote}.${cleDeLaCouleur}`)) return;
        dits.add(`${cote}.${cleDeLaCouleur}`);
        conflitsDeRole.push({ message: phraseDe(pointDe(`Token ${toRef(couleur.token)}`, constatDeConflitDeRole(couleur.token, connu, couleur.role))), token: couleur.token });
      });
    }
    proprietaires.push({ cle, analyse, feuilles, cles, roles, iconesPlacees: new Set(), conflitsDeRole });
  }
  const proprietaireDe = new Map<string, Proprietaire>();
  for (const proprietaire of proprietaires) {
    for (const { component } of proprietaire.analyse.pourLaPublication.matrix.variants) proprietaireDe.set(component.id, proprietaire);
  }

  const contexte: Contexte = {
    tables: creerLesTables(),
    textes: reunionVide(),
    effets: reunionVide(),
    proprietaireDe,
    feuillesJugees,
    verifier: options.verifier ?? (() => {}),
  };
  etape('echantillons');

  // Un propriétaire à la fois : les renvois de ses variants se rangent avec leurs vues, puis ses variants et ses liaisons.
  const rangees = new Map<Proprietaire, { etendus: ExtractedContractVariant[]; variants: ContractVariant[] }>();
  for (const proprietaire of proprietaires) {
    const { matrix, renvoisDesPieces, liaisonsDesPieces } = proprietaire.analyse.pourLaPublication;
    const etendus = await variantsEn15(proprietaire, contexte);
    const rangs = await calculerParTranches(compacterLesVariants(contexte.tables, etendus, liaisonsDesPieces.restantes));
    for (const [rang, variant] of etendus.entries()) {
      const component = matrix.variants.find((entree) => entree.component.id === variant.nodeId)?.component as ComponentNode;
      const renvois: PieceReference[] = [];
      for (const renvoi of renvoisDesPieces.get(component) ?? []) {
        const publie = await publierUnRenvoi(renvoi, proprietaire.analyse, contexte);
        if (publie) renvois.push(publie);
      }
      if (renvois.length > 0) rangs[rang].pieces = renvois;
    }
    rangees.set(proprietaire, { etendus, variants: rangs });
  }
  await options.annoncer?.('Écriture du contrat…');
  contexte.verifier();
  etape('compaction');
  await calculerParTranches(finirLaCompaction(contexte.tables));
  // Sous-étapes mesurées : la trace d'un Button de 90 variantes y montrait 81 s sans les situer (P48).
  etape('compaction.champs');

  const racine = proprietaires[0];
  const champsDeLHote = await champsDuProprietaire(racine, rangees.get(racine)!.etendus, rangees.get(racine)!.variants, contexte);
  const entrees: Record<string, PieceEntry> = {};
  for (const proprietaire of proprietaires.slice(1)) {
    const { componentSet } = proprietaire.analyse.pourLaPublication;
    const champs = await champsDuProprietaire(proprietaire, rangees.get(proprietaire)!.etendus, rangees.get(proprietaire)!.variants, contexte);
    const { keyRoles } = renderingSemanticsFor(proprietaire.roles);
    entrees[proprietaire.cle as string] = {
      name: componentSet.name,
      nodeId: componentSet.id,
      ...champs,
      ...(keyRoles ? { rendering: { keyRoles } } : {}),
    };
  }

  etape('compaction.elision');
  const gardes = <T>(reunion: Reunion<T>): Record<string, T> => Object.fromEntries([...reunion.entrees].filter(([cle]) => reunion.utilisees.has(cle)));
  const { componentSet } = hote.pourLaPublication;
  const contrat = await calculerParTranches(elideContractParEtapes<Contract>({
    name: componentSet.name || 'Component',
    meta: {
      ...meta,
      coverage: { portable: 'complete' },
    },
    ...champsDeLHote,
    ...cataloguesDe(contexte.tables),
    rendering: renderingSemanticsFor(racine.roles),
    textStyles: gardes(contexte.textes),
    effectStyles: gardes(contexte.effets),
    ...(Object.keys(entrees).length > 0 ? { pieces: entrees } : {}),
  } as Contract, CATALOGUES_DE_VUES));
  // Les pertes se décident sur le contrat assemblé : le regroupement lit ses vues, et les pertes d'état attendent le verdict du kit.
  etape('compaction.pertes');
  const sources: ProprietaireDePertes[] = proprietaires.map(({ cle, analyse, conflitsDeRole }) => ({ ...(cle === undefined ? {} : { cle }), analyse, conflitsDeRole }));
  const { diagnostics, partiel, points } = pertesDuContrat({ contrat, proprietaires: sources, tokensDApercu, apercusEnDur });
  if (hote.pourLaPublication.pieces.size > 0) hote.pertesDesPieces = points;
  if (diagnostics.length > 0) contrat.meta.diagnostics = diagnostics;
  contrat.meta.coverage = { portable: partiel ? 'partial' : 'complete' };
  // Le tri des valeurs préférées vient après les pertes : A04b juge la liste entière que Figma déclare (12.3).
  if (contrat.props) contrat.props = publierLesValeursPreferees(contrat.props);
  for (const entree of Object.values(contrat.pieces ?? {})) {
    if (entree.props) entree.props = publierLesValeursPreferees(entree.props);
  }
  return contrat;
}
