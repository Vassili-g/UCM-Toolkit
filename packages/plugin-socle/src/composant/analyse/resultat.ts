/**
 * Le résultat interne d'une analyse de composant : ce que les diagnostics, les
 * règles et la publication lisent, avant que l'exporteur n'écrive son contrat.
 *
 * `calculerLAnalyse` exécute les étapes `regles` à `structure.typographie-exacte`, puis
 * joint les canaux de messages. Les échantillons, la compaction et la
 * sérialisation n'émettent aucun message et ne lisent que `pourLaPublication` :
 * `exportComponent.ts` les exécute après ce calcul. Le résultat ne dépend
 * d'aucune génération d'interface.
 */
import {
  buildVariantMatrixParEtapes,
  findMissingVariantCombinationsParEtapes,
} from '../contract/componentTree';
import type { VariantMatrix } from '../contract/componentTree';
import { componentOwner, indexContractedNames, pageDe, scanComposedMatrix } from '../contract/composedComponents';
import type { ComposedMatrixScan, OptionsDeLIndex } from '../contract/composedComponents';
import { extractRules } from '../contract/extractRules';
import type { ExtractedRules } from '../contract/extractRules';
import { avecArretAuxPieces, contientUneInstanceRendueParEtapes, getAllNodes } from '../contract/exportableNodes';
import { etape } from '../contract/mesure';
import { calculerParTranches, champDuNoeud, respirerSiBesoin, ressourcesDesVariables, verifierLAnnulation } from '../contract/porteeDAnalyse';
import type { JetonDAnnulation } from '../contract/porteeDAnalyse';
import { bilanDuBudget, bornerLesVariantsParTranches, creerBudgetDeLayers } from '../contract/budget';
import type { BilanDeBudget, BudgetDeLayers } from '../contract/budget';
import { estUnePieceInterne, pousserLaPieceSansRegles, pousserLesImbriques, releverLesImbriques } from '../contract/imbriques';
import type { ReleveDesImbriques } from '../contract/imbriques';
import { TAGS_D_INTENTION } from '../contract/rulesModel';
import { extractStructure } from '../contract/extractStructure';
import { poserLesEchantillonsDesPieces } from '../contract/echantillonsDesPieces';
import { poserLesModesForces } from '../contract/modesForces';
import { poserLesProprietesDesPieces } from '../contract/proprietesDesPieces';
import type { LiaisonsDesPieces } from '../contract/proprietesDesPieces';
import type { RenvoiDePiece } from '../contract/renvoisDesPieces';
import { collidingVariantAxes, extractContractPropertyModel } from '../contract/parsers';
import type { ContractPropertyModel } from './proprietesEtEtats';
import {
  buildContractPropertySurface,
  finirLesSurfaces,
  modeleDeLaSurface,
  cleDeLOccurrence,
  lireLesExpositions,
  poserLesProprietesExposees,
  reecrireLesCles,
} from '../contract/propertySurface';
import type { ModeleDeSurface, PropExposee, SurfaceEnAttente } from '../contract/propertySurface';
import { mergeBooleanDescriptions } from '../contract/mergeBooleanDescriptions';
import { mergeEnumDefaults } from '../contract/mergeEnumDefaults';
import { extractPropertyBindingsParEtapes } from '../contract/propertyBindings';
import type { AppliedPropertyValues, PropertyBindingScan } from '../contract/propertyBindings';
import { mergeIconRules } from '../contract/mergeIconRules';
import { releverLesIconesEn15, sansIcones } from '../contract/iconesDesDependances';
import type { IconesEn15 } from '../contract/iconesDesDependances';
import type { IconRule } from '../contract/rulesModel';
import { mergePropDescriptions } from '../contract/mergePropDescriptions';
import { buildStateModel } from '../contract/semantics';
import { indexVariablesParEtapes, VariableNameResolver } from '../variables';
import type { VariableIndex } from '../variables';
import { creerInventairesDeLaDemande, type InventairesDeLaDemande } from './inventaires';
import type { Annonce } from '../annonce';
import type {
  ChildStructure,
  ComposedDependency,
  ContractProp,
  ExtractedContractVariant,
  StateModel,
} from '@ucm-kit/core/format';
import {
  localisationsDe,
  partiesDe,
  pousserLocalise,
  pousserSansNode,
  raisonsSansNode,
  reporterLocalisations,
  sujetSansNode,
} from '../contract/localisation';
import type { PointACorriger } from '../contract/localisation';

/** Erreur « métier » : son message est affiché tel quel à l'utilisateur. */
export class ComponentExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ComponentExportError';
  }
}

/**
 * Ce que l'analyse a lu : tous les variants, ou le préfixe que le budget de
 * layers a admis. `lus` et `nonLus` comptent des layers.
 */
export type CouvertureDeLAnalyse =
  | { etat: 'complete' }
  | { etat: 'partielle'; lus: number; nonLus: number | 'inconnu' };

/** Sans bilan de budget, tous les variants ont été lus. */
export function couvertureDe(bilan: BilanDeBudget | null | undefined): CouvertureDeLAnalyse {
  return bilan ? { etat: 'partielle', lus: bilan.lus, nonLus: bilan.nonLus } : { etat: 'complete' };
}

/**
 * Les entrées dont la seule publication du contrat a besoin. Les échantillons,
 * la compaction et la sérialisation les lisent ; aucun diagnostic ni modèle de
 * règles ne les lit.
 */
export type PourLaPublication = {
  /** Analyses des pièces par id de propriétaire, dans l'ordre de première rencontre ; elles restent internes. */
  pieces: Map<string, ResultatInterne>;
  componentSet: ComponentNode | ComponentSetNode;
  matrix: VariantMatrix;
  extracted: Awaited<ReturnType<typeof extractStructure>>;
  /**
   * Les renvois de chaque variant de ce propriétaire, un par slot `piece` de sa structure ; vide sans pièce posée.
   */
  renvoisDesPieces: Map<ComponentNode, RenvoiDePiece[]>;
  propertyModel: ContractPropertyModel;
  propertyBindings: PropertyBindingScan['bindings'];
  /** Celles de `propertyBindings` dont la prop vient d'une instance exposée. */
  liaisonsExposees: PropertyBindingScan['exposees'];
  /** Les props exposées et l'instance qui les porte dans chaque variant (§2.5). */
  proprietesExposees: PropExposee[];
  /**
   * Les liaisons publiées : celles que ce propriétaire garde, et celles qui passent à la variante d'une pièce. Avant la fin de
   * `calculerLAnalyse`, aucune ne passe.
   */
  liaisonsDesPieces: LiaisonsDesPieces;
  appliedByVariant: AppliedPropertyValues;
  composed: ComposedMatrixScan['composed'];
  mainByInstanceId: ComposedMatrixScan['mainByInstanceId'];
  swapDefaults: ComposedMatrixScan['swapDefaults'];
  propertySurfaces: ComposedMatrixScan['propertySurfaces'];
  icons: ReturnType<typeof mergeIconRules>;
  composesPlacees: ComposedDependency[];
  intent: ExtractedRules['intent'];
  /**
   * Les icônes et les props que la forme 15.0 ajoute à `icons` et à `props` : règles qui nomment une dépendance, règles que
   * l'exposant prête à une pièce exposée, puis props de l'exposant sourcées vers elle. La 14.0 ne les lit pas (§2.8, §2.5).
   */
  iconesEn15: IconesEn15;
};

/** Ce que les diagnostics, les règles et la couverture lisent d'une analyse. */
export type ResultatInterne = {
  /** Messages dédoublonnés, dans l'ordre : bloquants des imbriqués, canal principal, structure. */
  warnings: string[];
  parties: ReadonlyMap<string, PointACorriger>;
  localisations: ReadonlyMap<string, readonly string[]>;
  localisationsDeclarees: ReadonlyMap<string, string>;
  /** Les messages qui dégradent `meta.coverage.portable` et qui prennent le code `UCM_PORTABLE_PROJECTION_WARNING`. */
  projectionWarnings: ReadonlySet<string>;
  /** Les props au terme des fusions de documentation et d'icônes. */
  props: Record<string, ContractProp>;
  stateModel: StateModel | null;
  imbriques: ReleveDesImbriques;
  /** Les règles telles que l'étape `regles` les a lues. */
  rules: ExtractedRules;
  couverture: CouvertureDeLAnalyse;
  pourLaPublication: PourLaPublication;
};

/** Ce que la jonction des canaux rend. */
export type JonctionDesCanaux = Pick<
  ResultatInterne,
  'warnings' | 'parties' | 'localisations' | 'localisationsDeclarees' | 'projectionWarnings'
>;

/**
 * Joint les canaux de messages : les points bloquants des imbriqués en tête
 * (la demande de fusion coupe sa liste par la fin), puis `warnings`, puis
 * `avertissementsDeStructure`, chaque phrase gardée à sa première occurrence.
 * Les registres de localisation suivent le canal d'origine. Les bloquants
 * rejoignent `projectionWarnings`, qui est modifié.
 *
 * Le relevé de localisation ne va pas plus loin que la frontière sandbox ↔ UI :
 * le contrat n'en voit rien, et une loi de `lois.ts` le refuse.
 */
export function joindreLesCanaux(entrees: {
  composant: ComponentNode | ComponentSetNode;
  imbriques: ReleveDesImbriques;
  warnings: readonly string[];
  avertissementsDeStructure: readonly string[];
  projectionWarnings: string[];
}): JonctionDesCanaux {
  const { warnings, avertissementsDeStructure, projectionWarnings } = entrees;
  const bloquants: string[] = [];
  pousserLesImbriques(bloquants, entrees.composant, entrees.imbriques);
  projectionWarnings.push(...bloquants);
  const allWarnings = Array.from(new Set([...bloquants, ...warnings, ...avertissementsDeStructure]));
  reporterLocalisations(bloquants, allWarnings);
  reporterLocalisations(warnings, allWarnings);
  reporterLocalisations(avertissementsDeStructure, allWarnings);
  return {
    warnings: allWarnings,
    localisations: localisationsDe(allWarnings),
    parties: partiesDe(allWarnings),
    localisationsDeclarees: raisonsSansNode(allWarnings),
    projectionWarnings: new Set(projectionWarnings),
  };
}

/** Union ordonnée des dépendances exactes, avec leur cardinalité maximale. */
export async function mergeVariantDependencies(
  variants: ReadonlyArray<ExtractedContractVariant>,
): Promise<ComposedDependency[]> {
  const result: ComposedDependency[] = [];
  const maximumBySignature = new Map<string, number>();
  for (const variant of variants) {
    await respirerSiBesoin();
    const occurrences = new Map<string, number>();
    for (const dependency of variant.composes) {
      await respirerSiBesoin();
      const signature = JSON.stringify([
        dependency.component,
        dependency.figmaLayer,
        dependency.visibilityProp ?? null,
      ]);
      const occurrence = (occurrences.get(signature) ?? 0) + 1;
      occurrences.set(signature, occurrence);
      if (occurrence > (maximumBySignature.get(signature) ?? 0)) {
        maximumBySignature.set(signature, occurrence);
        result.push(dependency);
      }
    }
  }
  return result;
}

export async function iconPaths(children: readonly ChildStructure[], figmaName: string): Promise<string[][]> {
  const paths: string[][] = [];
  const visit = async (entries: readonly ChildStructure[], parent: string[]) => {
    for (const entry of entries) {
      await respirerSiBesoin();
      const path = [...parent, entry.slot];
      if (entry.figmaLayer === figmaName || (!entry.figmaLayer && entry.slot === figmaName)) {
        paths.push(path);
      }
      if (entry.children) await visit(entry.children, path);
    }
  };
  await visit(children, []);
  return paths;
}

/** Les chemins d'une icône dans la vue d'un variant et dans celle de chaque occurrence de pièce qu'il pose, imbriquées comprises. */
async function iconPathsAvecLesPieces(
  children: readonly ChildStructure[],
  renvois: readonly RenvoiDePiece[],
  figmaName: string,
  prefixe: readonly string[] = [],
): Promise<string[][]> {
  const chemins = (await iconPaths(children, figmaName)).map((chemin) => [...prefixe, ...chemin]);
  for (const renvoi of renvois) {
    chemins.push(...await iconPathsAvecLesPieces(renvoi.structure.children ?? [], renvoi.pieces, figmaName, [...prefixe, ...renvoi.slotPath]));
  }
  return chemins;
}

/**
 * Le nom de chaque composant que désigne le `defaultValue` d'une INSTANCE_SWAP :
 * celui de son component set, ou le sien s'il n'en a pas (règle de
 * `appliedValue`). Un identifiant qui ne se résout pas reste absent.
 */
export async function nomsDesDefautsDInstanceSwap(
  definitions: ComponentSetNode['componentPropertyDefinitions'],
): Promise<Map<string, string>> {
  const noms = new Map<string, string>();
  for (const definition of Object.values(definitions ?? {})) {
    const id = definition.type === 'INSTANCE_SWAP' ? definition.defaultValue : undefined;
    if (typeof id !== 'string' || noms.has(id)) continue;
    const noeud = await figma.getNodeByIdAsync(id).catch(() => null);
    if (noeud?.type === 'COMPONENT') {
      noms.set(id, noeud.parent?.type === 'COMPONENT_SET' ? noeud.parent.name : noeud.name);
    } else if (noeud?.type === 'COMPONENT_SET') {
      noms.set(id, noeud.name);
    }
  }
  return noms;
}

/**
 * Exécute les étapes `regles` à `structure.typographie-exacte` et rend leur résultat
 * interne. `annoncer` nomme les étapes ; un jeton levé lève `AnalyseAnnulee`.
 */
export async function calculerLAnalyse(
  annoncer: Annonce,
  componentSet: ComponentNode | ComponentSetNode,
  page: PageNode,
  budgetDeLayers?: number,
  jeton?: JetonDAnnulation,
  inventaires?: InventairesDeLaDemande,
): Promise<ResultatInterne> {
  const contexte: ContexteDesProprietaires = {
    inventaires: inventaires ?? creerInventairesDeLaDemande(),
    budget: budgetDeLayers === undefined ? undefined : creerBudgetDeLayers(budgetDeLayers),
    pages: inventaires?.pagesDeLaDemande ?? new Map(),
    contractes: new Set(),
    maitres: new Map(),
    empruntees: new Map(),
    surfacesEnAttente: new Map(),
    surfaces: new Map(),
  };
  const exposants = new Map<string, ResultatInterne>();
  const pieces = new Map<string, ResultatInterne>();
  const rencontres = new Set([componentSet.id]);
  const file: Array<{ composant: ComponentNode | ComponentSetNode; page: PageNode }> = [{ composant: componentSet, page }];
  let hote: ResultatInterne | undefined;
  for (let rang = 0; rang < file.length; rang += 1) {
    verifierLAnnulation(jeton);
    const proprietaire = file[rang];
    const resultat = await calculerUnProprietaire(annoncer, proprietaire.composant, proprietaire.page, contexte, jeton);
    if (!resultat) continue;
    if (rang === 0) hote = resultat;
    else pieces.set(proprietaire.composant.id, resultat);
    const { matrix, composed, mainByInstanceId } = resultat.pourLaPublication;
    for (const { component } of matrix.variants) {
      for (const noeud of getAllNodes(component, [], composed)) {
        await respirerSiBesoin();
        if (noeud.type !== 'INSTANCE') continue;
        const maitre = mainByInstanceId.get(noeud.id);
        const composant = maitre && componentOwner(maitre);
        if (!composant || rencontres.has(composant.id) || !estUnePieceInterne(composant.name)) continue;
        rencontres.add(composant.id);
        const pageDeLaPiece = pageDe(composant);
        if (pageDeLaPiece) file.push({ composant, page: pageDeLaPiece });
        // Une pièce que son propriétaire expose reçoit les règles `@icons` de celui-ci (§2.5) ; une pièce non exposée ne lit que son
        // bloc. L'instance d'une copie dans une autre instance n'est pas celle du propriétaire : elle n'emprunte rien.
        let exposee = false;
        try { exposee = champDuNoeud<boolean | undefined>(noeud, 'isExposedInstance') === true && !noeud.id.includes(';'); } catch { exposee = false; }
        if (exposee) {
          contexte.empruntees.set(composant.id, [...resultat.rules.iconRules, ...(contexte.empruntees.get(proprietaire.composant.id) ?? [])]);
          exposants.set(composant.id, resultat);
        }
      }
    }
  }
  if (!hote) throw new Error('analyse sans variant de référence');
  hote.pourLaPublication.pieces = pieces;
  await finirLesSurfaces(contexte.surfacesEnAttente, contexte.surfaces);
  poserLesProprietesDesPieces([hote, ...pieces.values()].map((analyse) => analyse.pourLaPublication));
  routerLesIcones(exposants, pieces);
  await poserLesModesForces(hote, pieces);
  await poserLesEchantillonsDesPieces([hote, ...pieces.values()]);
  const instancesDesPieces = new Map<string, Set<string>>();
  for (const analyse of [hote, ...pieces.values()]) {
    const { matrix, composed, mainByInstanceId } = analyse.pourLaPublication;
    for (const { component } of matrix.variants) {
      for (const noeud of getAllNodes(component, [], avecArretAuxPieces(composed))) {
        if (noeud.type !== 'INSTANCE') continue;
        const maitre = mainByInstanceId.get(noeud.id);
        const proprietaire = maitre && componentOwner(maitre);
        if (!proprietaire || !pieces.has(proprietaire.id)) continue;
        const ids = instancesDesPieces.get(proprietaire.id) ?? new Set<string>();
        ids.add(noeud.id);
        instancesDesPieces.set(proprietaire.id, ids);
      }
    }
  }
  const pointsDesPieces: string[] = [];
  for (const [id, piece] of pieces) {
    pousserLaPieceSansRegles(pointsDesPieces, componentSet, piece.pourLaPublication.componentSet,
      piece.rules.sectionFound, [...(instancesDesPieces.get(id) ?? [])]);
  }
  const premiereNote = hote.warnings.findIndex((message) => hote!.parties.get(message)?.severite !== 'danger');
  hote.warnings.splice(premiereNote < 0 ? hote.warnings.length : premiereNote, 0, ...pointsDesPieces);
  hote.parties = new Map([...hote.parties, ...partiesDe(pointsDesPieces)]);
  hote.localisations = new Map([...hote.localisations, ...localisationsDe(pointsDesPieces)]);
  hote.localisationsDeclarees = new Map([...hote.localisationsDeclarees, ...raisonsSansNode(pointsDesPieces)]);
  hote.couverture = couvertureDe(contexte.budget && bilanDuBudget(contexte.budget));
  return hote;
}

type ContexteDesProprietaires = {
  inventaires: InventairesDeLaDemande;
  budget?: BudgetDeLayers;
  pages: NonNullable<OptionsDeLIndex['pagesDeLaDemande']>;
  contractes: Set<string>;
  maitres: Map<string, ComponentNode>;
  /** Les règles `@icons` que chaque pièce exposée reçoit de son exposant, par identifiant de son propriétaire. */
  empruntees: Map<string, IconRule[]>;
  surfacesEnAttente: Map<string, SurfaceEnAttente>;
  /** Surface terminée de chaque propriétaire, que lisent les expositions de ses contenants. */
  surfaces: Map<string, ModeleDeSurface>;
  index?: Promise<VariableIndex>;
};

/**
 * Pose dans chaque exposant la prop d'icône que sa pièce exposée a reçue de ses règles (§2.5) : la même prop que celle de la pièce,
 * avec la clé de visibilité de l'exposant et une `source` vers la pièce. Une prop de la 14.0 de même clé, qui nommait le calque
 * par descente dans la pièce, est remplacée dans l'ajout 15.0 sans changer `props`.
 */
function routerLesIcones(exposants: ReadonlyMap<string, ResultatInterne>, pieces: ReadonlyMap<string, ResultatInterne>): void {
  for (const [id, exposant] of [...exposants].reverse()) {
    const piece = pieces.get(id);
    if (!piece) continue;
    const { iconesEn15: recues, matrix: matricePiece } = piece.pourLaPublication;
    const variants = new Set(matricePiece.variants.map(({ component }) => component.id));
    const renvoi = [...exposant.pourLaPublication.renvoisDesPieces.values()].flat().find((candidat) => variants.has(candidat.variant));
    if (!renvoi || recues.empruntees.length === 0) continue;
    const { slotPath } = renvoi;
    const hote = exposant.pourLaPublication;
    for (const cle of recues.empruntees) {
      const definition = recues.icons[cle];
      const cleDeLaPiece = definition?.runtimeProp;
      const propDeLaPiece = cleDeLaPiece ? recues.props[cleDeLaPiece] ?? piece.props[cleDeLaPiece] : undefined;
      if (!definition || !cleDeLaPiece || !propDeLaPiece || propDeLaPiece.type !== 'icon') continue;
      const visibilite = definition.visibilityProp
        ? Object.entries(exposant.props).find(([, prop]) => (prop as { source?: { prop: string; slotPath: string[] } }).source?.prop === definition.visibilityProp
          && JSON.stringify((prop as { source?: { slotPath: string[] } }).source?.slotPath) === JSON.stringify(slotPath))?.[0]
        : undefined;
      // La clé de l'hôte est celle que la 14.0 lui donnait quand elle trouvait le calque, sinon celle de la pièce.
      const cleDeLHote = hote.icons[cle]?.runtimeProp ?? cleDeLaPiece;
      Object.defineProperty(hote.iconesEn15.props, cleDeLHote, {
        value: { type: 'icon', policy: propDeLaPiece.policy, ...(visibilite ? { visibilityProp: visibilite } : {}), source: { slotPath: [...slotPath], prop: cleDeLaPiece } },
        enumerable: true, writable: true, configurable: true,
      });
    }
  }
}

/** Les noms d'icône que les règles de chaque pièce posée déclarent, par identifiant du propriétaire de la pièce. */
async function nomsDIconesDesPieces(
  composed: ComposedMatrixScan['composed'],
  maitres: ReadonlyMap<string, ComponentNode>,
  inventaires: InventairesDeLaDemande,
): Promise<Map<string, ReadonlySet<string>>> {
  const noms = new Map<string, ReadonlySet<string>>();
  for (const id of composed.piecesInternes?.keys() ?? []) {
    const maitre = maitres.get(id);
    const proprietaire = maitre && componentOwner(maitre);
    if (!proprietaire || noms.has(proprietaire.id)) continue;
    const page = pageDe(proprietaire);
    if (!page) continue;
    const scan = () => extractRules(proprietaire, page);
    const regles = await (inventaires ? inventaires.reglesDeLaPage(page, proprietaire, scan) : scan());
    noms.set(proprietaire.id, new Set(regles.iconRules.map((regle) => regle.iconName)));
  }
  return noms;
}

async function calculerUnProprietaire(
  annoncer: Annonce,
  componentSet: ComponentNode | ComponentSetNode,
  page: PageNode,
  contexte: ContexteDesProprietaires,
  jeton?: JetonDAnnulation,
): Promise<ResultatInterne | null> {
  const { inventaires } = contexte;
  const empruntees = contexte.empruntees.get(componentSet.id) ?? [];
  const verifier = () => verifierLAnnulation(jeton);
  verifier();
  await annoncer('Lecture des règles d’usage…');
  verifier();
  etape('regles');

  // Les règles enrichissent l'intention et la documentation, mais ne sont plus
  // une précondition d'export. Leur absence reste visible dans les diagnostics.
  const scanDesRegles = () => extractRules(componentSet, page);
  const rules = await (inventaires ? inventaires.reglesDeLaPage(page, componentSet, scanDesRegles) : scanDesRegles());
  const warnings: string[] = [...rules.warnings];
  reporterLocalisations(rules.warnings, warnings);
  // Sous-ensemble qui mesure réellement la projection UCM. Les avertissements
  // de documentation (règles), de traçabilité (URL) et de compatibilité avec
  // l'ancienne vue de référence ne rendent pas un arbre exact incomplet.
  const projectionWarnings: string[] = [];
  const addProjectionWarnings = (messages: readonly string[]) => {
    projectionWarnings.push(...messages);
  };
  const markProjectionWarningsSince = (index: number) => {
    addProjectionWarnings(warnings.slice(index));
  };
  let warningCursor = warnings.length;
  // Deux axes qui se confondent sont la seule collision de noms que l'export ne
  // sait pas trancher. Ailleurs, le premier arrivé garde la clé et le second est
  // signalé ; ici, le second emporte les coordonnées des variants avec lui, et
  // aucune des deux propriétés ne peut être servie sans l'autre.
  const axesConfondus = collidingVariantAxes(componentSet.componentPropertyDefinitions);
  if (axesConfondus) {
    const [premier, second] = axesConfondus;
    throw new ComponentExportError(
      `Les propriétés de variante « ${premier} » et « ${second} » produisent le même nom à `
      + `l’export. L’export est bloqué pour éviter de les confondre. Donnez-leur des noms `
      + `qui diffèrent autrement que par les majuscules, espaces ou tirets, puis relancez l’analyse.`,
    );
  }
  const propertyModel = extractContractPropertyModel(
    componentSet.componentPropertyDefinitions,
    warnings,
    await nomsDesDefautsDInstanceSwap(componentSet.componentPropertyDefinitions),
  );
  markProjectionWarningsSince(warningCursor);
  warningCursor = warnings.length;
  const missingVariants = componentSet.type === 'COMPONENT_SET'
    ? await calculerParTranches(findMissingVariantCombinationsParEtapes(componentSet))
    : null;
  if (missingVariants) {
    // Une matrice clairsemée est parfois voulue, parfois oubliée : le contrat ne
    // peut pas trancher, mais le designer si. Le constat reste donc un
    // avertissement, et nomme le geste, sans quoi il ne serait qu'une ligne de
    // plus à survoler dans la pull request.
    const plusieurs = missingVariants.missing > 1;
    pousserLocalise(warnings, 'Component Set', componentSet, {
      famille: 'proprietes',
      manque: plusieurs
        ? `${missingVariants.missing} combinaisons de valeurs de ses propriétés de variante `
          + `n'ont pas de variant.`
        : `une combinaison de valeurs de ses propriétés de variante n'a pas de variant.`,
      impact: plusieurs
        ? 'Le développeur ne pourra pas afficher ces combinaisons.'
        : 'Le développeur ne pourra pas afficher cette combinaison.',
      action: `${plusieurs ? 'Si ces combinaisons doivent exister, ajoutez-les'
        : 'Si cette combinaison doit exister, ajoutez-la'} dans Figma, puis réexportez.`,
    });
  }
  // La liste exacte porte cet écart : il ne manque rien à la projection v8.
  warningCursor = warnings.length;
  await annoncer('Lecture des variants…');
  verifier();
  etape('variants');
  const { matrix: matriceLue, warnings: matrixWarnings } = await calculerParTranches(buildVariantMatrixParEtapes(
    componentSet,
    propertyModel.publicVariantKeyByRawKey,
  ));
  if (matriceLue.variants.length === 0) {
    throw new ComponentExportError(
      `Export impossible pour « ${componentSet.name} » : ce component set ne contient aucun `
        + `variant. Ajoutez au moins un variant dans Figma, puis réexportez.`,
    );
  }
  // Le variant de référence sert de base au layout.
  let referenceComponent = componentSet.type === 'COMPONENT_SET'
    ? componentSet.defaultVariant ?? matriceLue.variants[0]?.component ?? null
    : componentSet;
  // Le budget retire des variants avant toute extraction : le reste du moteur
  // ne voit qu'une matrice plus courte, et n'a rien à dire des variants absents.
  const bornee = contexte.budget === undefined
    ? null
    : await bornerLesVariantsParTranches(matriceLue.variants, referenceComponent, contexte.budget.budget, verifier, contexte.budget);
  const matrix = bornee ? { ...matriceLue, variants: bornee.gardes } : matriceLue;
  verifier();
  if (matrix.variants.length === 0) return null;
  if (!matrix.variants.some((entry) => entry.component === referenceComponent)) referenceComponent = matrix.variants[0].component;

  // La composition se relève avant toute extraction : un composant unifié
  // imbriqué n'est ni un wrapper, ni un slot à parcourir, et cette décision
  // conditionne tout ce qui suit.
  await annoncer('Lecture des composants imbriqués…');
  verifier();
  etape('index');
  let contientDesInstances = false;
  for (const { component } of matrix.variants) {
    await respirerSiBesoin();
    if (!await calculerParTranches(contientUneInstanceRendueParEtapes(component))) continue;
    contientDesInstances = true;
    break;
  }
  if (contientDesInstances) {
    const noms = await indexContractedNames(
      matrix.variants.map((entry) => entry.component),
      { priorite: 'analyse', pagesDeLaDemande: contexte.pages },
    );
    for (const nom of noms) contexte.contractes.add(nom);
  }
  const contractes = contexte.contractes;
  etape('composition');
  const {
    composes: scannedComposes,
    composed,
    mainByInstanceId: maitresLus,
    warnings: compositionWarnings,
    swapDefaults,
    propertySurfaces,
  } = await scanComposedMatrix(
    matrix.variants.map((entry) => entry.component),
    referenceComponent,
    contractes,
  );
  const mainByInstanceId = contexte.maitres;
  for (const [id, maitre] of maitresLus) mainByInstanceId.set(id, maitre);
  warnings.push(...compositionWarnings);
  // Un message qui change de canal laisse sa cible derrière lui si le registre
  // ne suit pas. C'est le prix du registre indexé par canal, et le seul endroit
  // où un oubli serait muet : d'où la loi qui compte, à la sortie, les messages
  // localisables restés sans node.
  reporterLocalisations(compositionWarnings, warnings);
  // Une instance dont le composant maître est illisible coûte au contrat : ses
  // layers passent pour les nôtres et la dépendance manque à `composes`. C'est
  // une perte de portabilité, et elle se marque comme telle.
  addProjectionWarnings(compositionWarnings);
  warningCursor = warnings.length;

  await annoncer('Lecture des variables…');
  etape('variables');
  verifier();
  const wrapper = null;
  const stateNotices: string[] = [];
  const stateModel = buildStateModel(
    matrix.axes,
    matrix.variants.map((entry) => entry.values),
    warnings,
    stateNotices,
  );

  const propertySurface = buildContractPropertySurface(
    componentSet.componentPropertyDefinitions,
    warnings,
    propertyModel,
  );
  const props = propertySurface.props;
  const expositions = lireLesExpositions(matrix.variants.map(({ component }) => component), mainByInstanceId, contexte.surfaces);
  // Aucune prop `icon` n'existe encore : `mergeIconRules` les ajoute plus loin,
  // depuis une règle du composant lui-même, que nul imbriqué ne déclare.
  const clesDuParent = new Set(Object.keys(propertyModel.props));
  const imbriques = releverLesImbriques({
    composant: componentSet,
    variants: matrix.variants.map((entry) => entry.component),
    maitres: mainByInstanceId,
    contractes,
    composed,
    horsDuParent: Object.keys(props).filter((cle) => !clesDuParent.has(cle)),
  });
  const publicPropertyKeyByFigmaName = propertySurface.publicPropertyKeyByFigmaName;
  markProjectionWarningsSince(warningCursor);
  warnings.push(...stateNotices);
  reporterLocalisations(stateNotices, warnings);
  warningCursor = warnings.length;

  const liaisonsInitiales = expositions.occurrences.length === 0
    ? await calculerParTranches(extractPropertyBindingsParEtapes(matrix, publicPropertyKeyByFigmaName, warnings, composed, mainByInstanceId))
    : undefined;
  markProjectionWarningsSince(warningCursor);
  warningCursor = warnings.length;

  if (Object.keys(componentSet.componentPropertyDefinitions).length === 0) {
    pousserLocalise(warnings, 'Component Set', componentSet, {
      famille: 'proprietes',
      manque: 'aucune propriété de composant n’est définie.',
      impact: 'Le contrat ne décrira ni variants ni options.',
      action: 'Si ce composant doit en avoir, déclarez-les dans Figma, puis réexportez.',
    });
  }
  // Une API vide est complète pour un composant qui n'expose aucune propriété.
  warningCursor = warnings.length;

  // Le résolveur reçoit l'index des variables locales pour deux raisons : il y
  // lit les chemins sans un aller-retour par variable, et il sait quelles
  // variables partagent un nom, les seules qu'un contrat ne doit jamais citer.
  const lireLesCollections = () => figma.variables.getLocalVariableCollectionsAsync();
  const lireLesVariables = () => figma.variables.getLocalVariablesAsync();
  contexte.index ??= (async () => {
    const [collections, variables] = await Promise.all([
      inventaires.collectionsLocales(lireLesCollections),
      inventaires.variablesLocales(lireLesVariables),
    ]);
    const collectionById = new Map<string, VariableCollection>();
    for (const collection of collections) {
      await respirerSiBesoin();
      collectionById.set(collection.id, collection);
    }
    return calculerParTranches(indexVariablesParEtapes(variables, collectionById));
  })();
  const index = await contexte.index;
  const resolver = new VariableNameResolver({ index, warnings, ressources: inventaires?.ressources ?? ressourcesDesVariables() });

  const extracted = await extractStructure(
    matrix,
    matrixWarnings,
    wrapper,
    referenceComponent,
    resolver,
    composed,
    [...rules.iconRules, ...empruntees].map((rule) => rule.iconName),
    imbriques,
    annoncer,
    mainByInstanceId,
    await nomsDIconesDesPieces(composed, mainByInstanceId, inventaires),
  );
  markProjectionWarningsSince(warningCursor);
  warnings.push(...extracted.notices);
  const { renvoisDesPieces } = extracted;
  addProjectionWarnings(extracted.warnings);
  reporterLocalisations(extracted.notices, warnings);
  warningCursor = warnings.length;

  const intent = rules.intent;
  const intentionARediger = rules.tagsARediger.some((tag) => TAGS_D_INTENTION.includes(tag));
  if (!intent && !intentionARediger) {
    pousserSansNode(warnings, 'Règles d’usage', {
      famille: 'regles',
      manque: 'aucune règle @usage, @do, @dont ou @pairs n’est déclarée.',
      impact: 'Le développeur ne recevra aucune consigne sur les cas d’usage du composant.',
      action: 'Ajoutez au moins une règle @usage, puis réexportez.',
    });
  }
  warningCursor = warnings.length;

  // Chaque composition de vue se dérive de son arbre exact, comme
  // `tokensUsed` se dérive du contrat terminé. Le champ global en est l'union
  // ordonnée à cardinalité maximale : une dépendance conditionnelle ne disparaît
  // donc pas seulement parce qu'elle manque au variant de référence.
  //
  // Chaque séquence se lit sur son arbre, pas sur l'ordre où l'extraction a rangé ses
  // trouvailles : celui-ci dépend de l'ordonnancement des `await`, et deux
  // cadres frères pourraient se doubler sans qu'aucun design ait changé.
  const composesPlacees = await mergeVariantDependencies(extracted.variants);
  const placees = new Set(composesPlacees);
  // Le relevé de composition descend dans les pièces, la vue de l'hôte s'y arrête : une dépendance que seule une pièce contient
  // est décrite par la pièce, pas par l'hôte.
  const atteintes = new Set<ComposedDependency>();
  const arret = avecArretAuxPieces(composed);
  for (const { component } of matrix.variants) {
    for (const noeud of getAllNodes(component, [], arret)) {
      await respirerSiBesoin();
      const dependance = composed.get(noeud.id);
      if (dependance) atteintes.add(dependance);
    }
  }
  for (const dependency of scannedComposes) {
    await respirerSiBesoin();
    if (placees.has(dependency) || !atteintes.has(dependency)) continue;
    const message = pousserSansNode(
      warnings,
      sujetSansNode('Layer', dependency.figmaLayer, 'nom-publie'),
      {
        famille: 'imbriques',
        manque: `il contient le composant « ${dependency.component} », mais le contrat ne `
          + `décrit ce calque nulle part.`,
        impact: `Le développeur ne rendra pas « ${dependency.component} » dans ce composant.`,
        action: `Placez ce calque dans le cadre en auto layout qui porte le gap et le padding, puis `
          + `réexportez.`,
      },
    );
    projectionWarnings.push(message);
  }

  const jonction = joindreLesCanaux({
    composant: componentSet,
    imbriques,
    warnings,
    avertissementsDeStructure: extracted.warnings,
    projectionWarnings,
  });
  const resultat: ResultatInterne = {
    ...jonction,
    props,
    stateModel,
    imbriques,
    rules,
    couverture: couvertureDe(bornee?.bilan),
    pourLaPublication: {
      pieces: new Map(),
      componentSet,
      matrix,
      extracted,
      propertyModel,
      propertyBindings: [],
      appliedByVariant: new Map(),
      composed,
      mainByInstanceId,
      swapDefaults,
      propertySurfaces,
      icons: {},
      iconesEn15: sansIcones(),
      composesPlacees,
      intent,
      renvoisDesPieces,
      liaisonsExposees: new Set(),
      proprietesExposees: [],
      liaisonsDesPieces: { restantes: [], passees: [] },
    },
  };

  // La surface d'un propriétaire reprend celle de ses pièces exposées (4.3) :
  // `finirLesSurfaces` lance ce calcul après celui de chaque pièce exposée.
  contexte.surfacesEnAttente.set(componentSet.id, {
    variants: matrix.variants.map(({ component }) => component),
    maitres: mainByInstanceId,
    calculer: async () => {
      warningCursor = warnings.length;
      const { bindings: liaisonsLues, applied: appliedByVariant, exposees: liaisonsExposees } = liaisonsInitiales ?? await calculerParTranches(extractPropertyBindingsParEtapes(
        matrix,
        publicPropertyKeyByFigmaName,
        warnings,
        composed,
        mainByInstanceId,
        cleDeLOccurrence(expositions),
      ));
      let propertyBindings = liaisonsLues;
      markProjectionWarningsSince(warningCursor);
      warningCursor = warnings.length;

      // Les clés des props exposées se décident ici : le préfixe d'une clé est le
      // slot publié de l'instance, que l'extraction vient de rendre.
      const exposees = poserLesProprietesExposees(props, expositions, extracted.cheminsParVariant, warnings, composed);
      propertyBindings = reecrireLesCles(propertyBindings, appliedByVariant, exposees.cles) as typeof propertyBindings;
      markProjectionWarningsSince(warningCursor);
      warningCursor = warnings.length;

      // La documentation issue des règles s'accroche aux props de même nature, et
      // aux états pour l'axe que `stateModel` publie à la place des props.
      mergePropDescriptions(props, stateModel, rules.propDescriptions, warnings,
        { composant: componentSet.name, redigees: rules.ciblesDeProps ?? [] });
      mergeBooleanDescriptions(props, rules.booleanDescriptions, warnings);
      mergeEnumDefaults(props, rules.enumDefaults, warnings);
      // Ces deux fusions ne portent que la documentation des règles.
      warningCursor = warnings.length;
      const icons = mergeIconRules(props, extracted.iconLayers, rules.iconRules, warnings);
      // La 14.0 s'arrête là. La forme 15.0 ajoute les règles qui nomment une dépendance et celles que l'exposant prête à la pièce.
      const iconesEn15 = await releverLesIconesEn15({
        matrix,
        composed: avecArretAuxPieces(composed),
        chemins: extracted.cheminsParVariant,
        maitres: mainByInstanceId,
        props,
        calquesOrdinaires: extracted.iconLayers,
        propres: rules.iconRules,
        empruntees,
        decrites: new Set(Object.keys(icons)),
      });
      markProjectionWarningsSince(warningCursor);
      warningCursor = warnings.length;
      for (const variant of extracted.variants) {
        await respirerSiBesoin();
        for (const [key, definition] of Object.entries(icons)) {
          await respirerSiBesoin();
          const exactLayer = extracted.iconLayers.find(
            (layer) => layer.figmaLayer === definition.figmaName,
          );
          // Les coordonnées d'axes ne suffisent pas quand deux variants se
          // normalisent pareil. L'inventaire garde donc l'id du node exact : une
          // icône présente dans le second ne doit pas être inventée dans le premier.
          const active = exactLayer?.variantNodeIds.includes(variant.nodeId) ?? false;
          if (!active) continue;
          const entreeDuVariant = matrix.variants.find(({ component }) => component.id === variant.nodeId);
          const paths = await iconPathsAvecLesPieces(variant.structure.children ?? [], renvoisDesPieces.get(entreeDuVariant?.component as ComponentNode) ?? [], definition.figmaName);
          if (paths.length === 1) {
            variant.icons[key] = { figmaName: definition.figmaName, slotPath: paths[0] };
            continue;
          }
          const sujetDeLIcone =
            `Icône « ${definition.figmaName} » du variant « ${variant.figmaName} »`;
          const message = pousserSansNode(warnings, sujetDeLIcone, paths.length === 0
            ? {
              famille: 'imbriques',
              manque: 'le contrat ne décrit pas son calque dans ce variant.',
              impact: 'Le développeur ne saura pas où la placer et ne la rendra pas.',
              action: 'Rendez son calque visible et placez-le dans le cadre en auto layout qui porte '
                + 'le gap et le padding, puis réexportez.',
            }
            : {
              famille: 'imbriques',
              manque: 'plusieurs calques de ce variant portent ce nom.',
              impact: 'Le développeur ne saura pas lequel est l’icône.',
              action: 'Donnez un nom distinct à chaque calque, puis réexportez.',
            });
          projectionWarnings.push(message);
        }
      }
      warningCursor = warnings.length;

      Object.assign(resultat.pourLaPublication, { propertyBindings, appliedByVariant, liaisonsExposees,
        proprietesExposees: exposees.posees, liaisonsDesPieces: { restantes: propertyBindings, passees: [] }, icons, iconesEn15 });
      Object.assign(resultat, joindreLesCanaux({ composant: componentSet, imbriques, warnings,
        avertissementsDeStructure: extracted.warnings, projectionWarnings }));
      return modeleDeLaSurface(propertyModel, props, exposees.posees);
    },
  });
  return resultat;
}
