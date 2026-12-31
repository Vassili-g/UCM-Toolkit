/**
 * Le résultat interne d'une analyse de composant : ce que les diagnostics, les
 * règles et la publication lisent, avant que l'exporteur n'écrive son contrat.
 *
 * `calculerLAnalyse` lit l'hôte et chaque pièce qu'il pose, un propriétaire après ceux qui le posent, puis joint les canaux de
 * messages. Il pose aussi tout ce que les propriétaires se partagent : les surfaces de props exposées, les props, les liaisons, les
 * modes forcés et les échantillons des occurrences, les règles `@icons` que chaque exposant prête à ses pièces et les props
 * d'icône qu'il en tire. `publication.ts` exécute ensuite l'assemblage (`assemblerEn15`), qui range les couleurs, les pertes et les
 * échantillons des variantes, puis la sérialisation. Le résultat ne dépend d'aucune génération d'interface.
 */
import {
  buildVariantMatrixParEtapes,
  constatDesCombinaisonsManquantes,
  findMissingVariantCombinationsParEtapes,
} from '../contract/componentTree';
import { nomDIcone } from '@ucm-kit/core/referentiel';
import type { VariantMatrix } from '../contract/componentTree';
import { ajouterLesExpositions, componentOwner, indexContractedNames, pageDe, scanComposedMatrix } from '../contract/composedComponents';
import type { ComposedMatrixScan, OptionsDeLIndex, SurfacesDesDependances } from '../contract/composedComponents';
import { extractRules } from '../contract/extractRules';
import type { ExtractedRules } from '../contract/extractRules';
import { avecArretAuxPieces, contientUneInstanceRendueParEtapes, getAllNodes } from '../contract/exportableNodes';
import { isIconLayer } from '../contract/slotNames';
import { etape } from '../contract/mesure';
import { calculerParTranches, champDuNoeud, maitreDe, respirerSiBesoin, ressourcesDesVariables, verifierLAnnulation } from '../contract/porteeDAnalyse';
import type { JetonDAnnulation } from '../contract/porteeDAnalyse';
import { bilanDuBudget, bornerLesVariantsParTranches, creerBudgetDeLayers } from '../contract/budget';
import type { BilanDeBudget, BudgetDeLayers } from '../contract/budget';
import { estUnePieceInterne, pousserLaPieceSansRegles, pousserLesImbriques, releverLesImbriques } from '../contract/imbriques';
import type { ReleveDesImbriques } from '../contract/imbriques';
import { cleViseeParLaRegle, TAGS_D_INTENTION } from '../contract/rulesModel';
import { extractStructure } from '../contract/extractStructure';
import { poserLesEchantillonsDesPieces } from '../contract/echantillonsDesPieces';
import { poserLesModesForces } from '../contract/modesForces';
import type { PointDePerteDePiece } from '../contract/pertesDesPieces';
import { poserLesProprietesDesPieces } from '../contract/proprietesDesPieces';
import type { LiaisonsDesPieces } from '../contract/proprietesDesPieces';
import type { RenvoiDePiece } from '../contract/renvoisDesPieces';
import { collidingVariantAxes, extractContractPropertyModel, normalizePropKey, propByName } from '../contract/parsers';
import { axeDEtatsDeclare, lesValeursDeVariantConfondues, pointDesValeursConfondues, poserLesReglagesDesDefauts } from './proprietesEtEtats';
import type { ContractPropertyModel, ValeursConfondues } from './proprietesEtEtats';
import {
  buildContractPropertySurface,
  finirLesSurfaces,
  modeleDeLaSurface,
  cleDeLOccurrence,
  cleDUneProprieteExposee,
  instancesExposeesDuVariant,
  lireLesExpositions,
  calculerLesPropsFixes,
  poserLesProprietesExposees,
  reecrireLesCles,
  retirerLesPropsFixes,
} from '../contract/propertySurface';
import type { ModeleDeSurface, PropExposee, OrigineDePropFixe, SurfaceEnAttente } from '../contract/propertySurface';
import { mergeBooleanDescriptions } from '../contract/mergeBooleanDescriptions';
import { mergeEnumDefaults } from '../contract/mergeEnumDefaults';
import { reglageDeLInstance } from '../contract/extractSamples';
import { extractPropertyBindingsParEtapes } from '../contract/propertyBindings';
import type { AppliedPropertyValues, PropertyBindingScan } from '../contract/propertyBindings';
import { mergeIconRules, nouveauSuivi } from '../contract/mergeIconRules';
import type { SuiviDesIcones } from '../contract/mergeIconRules';
import { avecLesDependancesHomonymes, nomsDesDependancesLues, releverLesIconesEn15, sansIcones } from '../contract/iconesDesDependances';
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
  IconProp,
  StateModel,
} from '@ucm-kit/core/format';
import {
  localisationsDe,
  partiesDe,
  pousserLocalise,
  pousserNote,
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
 * Les entrées dont la seule publication du contrat a besoin : l'assemblage 15.0, la compaction et la sérialisation les lisent ;
 * aucun diagnostic ni modèle de règles ne les lit. `calculerLAnalyse` y pose déjà les analyses des pièces, les renvois et leurs
 * valeurs, les liaisons passées aux pièces et les icônes (`iconesEn15`).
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
  /** Origines retirées par une règle fixe, pour déplacer cette réponse dans le bloc sans déduire une cible de son nom. */
  fixeesDesIcones?: OrigineDePropFixe[];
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
  /** Le calque que chaque définition de `icons` désigne, et les variantes d'une définition par glyphe. */
  suiviDesIcones: SuiviDesIcones;
  composesPlacees: ComposedDependency[];
  intent: ExtractedRules['intent'];
  /**
   * Les icônes et les props que la forme 15.0 ajoute à `icons` et à `props` : règles qui nomment une dépendance, règles que
   * l'exposant prête à une pièce exposée, puis props de l'exposant sourcées vers elle (§2.8, §2.5).
   */
  iconesEn15: IconesEn15;
};

/** Ce que les diagnostics, les règles et la couverture lisent d'une analyse. */
export type ResultatInterne = {
  /** Les pertes assemblées avant publication, sans nœud Figma, retenues aussi par Architect. */
  pertesDesPieces?: readonly PointDePerteDePiece[];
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
  /**
   * Les clés de `props` qui publient la taille d'une icône exposée. Le contrat les publie ; les règles d'usage n'en réclament aucune,
   * la taille d'une icône suivant celle du composant. Vide avant la fin de `calculerLAnalyse`.
   */
  taillesDIconesExposees: readonly string[];
  /** Les règles telles que l'étape `regles` les a lues. */
  rules: ExtractedRules;
  /**
   * Les noms d'icône que les règles de chaque pièce posée déclarent, par identifiant du propriétaire de la pièce (le jeu de variants ou le
   * composant seul, comme `WrapperLu.id`). Une pièce sans entrée n'a pas eu ses règles lues. Absent d'un double de test.
   */
  iconesDesPieces?: ReadonlyMap<string, ReadonlySet<string>>;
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
  /** Les propriétés du composant dont des valeurs se confondent dans le contrat. */
  valeursConfondues?: readonly ValeursConfondues[];
}): JonctionDesCanaux {
  const { warnings, avertissementsDeStructure, projectionWarnings } = entrees;
  const bloquants: string[] = [];
  pousserLesImbriques(bloquants, entrees.composant, entrees.imbriques);
  for (const confondues of entrees.valeursConfondues ?? []) {
    pousserNote(bloquants, pointDesValeursConfondues(confondues), { texte: '', nodeId: entrees.composant.id });
  }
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
      if ((entry.figmaLayer !== undefined && nomDIcone(entry.figmaLayer) === figmaName) || (!entry.figmaLayer && entry.slot === figmaName)) {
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

/** Ce que la résolution des valeurs préférées lit sans charger de page. */
export type LieuxDesValeursPreferees = {
  /** La page du composant analysé, déjà chargée. */
  page?: PageNode;
  /** Le composant analysé, dont les instances désignent leurs maîtres. */
  composant?: ComponentNode | ComponentSetNode;
};

/** Les maîtres d'instance lus ensemble : assez pour ne pas attendre chacun, assez peu pour s'arrêter dès que chaque clé a son nom. */
const MAITRES_PAR_LOT = 50;

/**
 * Les noms des défauts d'INSTANCE_SWAP et des valeurs préférées, indexés par id
 * ou clé de publication. Un variant prend le nom de son jeu.
 *
 * Une clé préférée se nomme seulement par ce que l'analyse lit déjà : les
 * défauts résolus, les composants de la page du composant, et les maîtres de
 * ses instances, ce qui couvre une valeur de library posée dans un slot. Aucune
 * autre page n'est chargée : une clé de library jamais posée ferait balayer tout
 * le document à chaque propriétaire. Une clé introuvable reste sans nom.
 */
export async function nomsDesDefautsDInstanceSwap(
  definitions: ComponentSetNode['componentPropertyDefinitions'],
  lieux: LieuxDesValeursPreferees = {},
): Promise<Map<string, string>> {
  const noms = new Map<string, string>();
  const ajouter = (noeud: BaseNode | null, id?: string) => {
    if (noeud?.type !== 'COMPONENT' && noeud?.type !== 'COMPONENT_SET') return;
    const jeu = noeud.parent?.type === 'COMPONENT_SET' ? noeud.parent : null;
    const nom = jeu ? jeu.name : noeud.name;
    if (id) noms.set(id, nom);
    if (noeud.key) noms.set(noeud.key, nom);
    if (jeu?.key) noms.set(jeu.key, nom);
  };
  for (const definition of Object.values(definitions ?? {})) {
    const id = definition.type === 'INSTANCE_SWAP' ? definition.defaultValue : undefined;
    if (typeof id !== 'string' || noms.has(id)) continue;
    const noeud = await figma.getNodeByIdAsync(id).catch(() => null);
    ajouter(noeud, id);
  }
  // Un échange peut déclarer toute une bibliothèque d'icônes, et la page contenir ces mêmes icônes : chaque clé se cherche par ensemble.
  const cles = new Set(Object.values(definitions ?? {}).flatMap((definition) =>
    (definition.preferredValues ?? []).map(({ key }) => key)));
  const resteAResoudre = () => {
    for (const cle of cles) if (!noms.has(cle)) return true;
    return false;
  };
  if (!resteAResoudre()) return noms;
  try {
    for (const noeud of lieux.page?.findAllWithCriteria({ types: ['COMPONENT', 'COMPONENT_SET'] }) ?? []) {
      if (cles.has(noeud.key)) ajouter(noeud);
    }
    // Chaque maître est un aller-retour : ils se lisent par lots, et la mémoire de la demande les rend ensuite au relevé.
    const instances = lieux.composant?.findAllWithCriteria({ types: ['INSTANCE'] }) ?? [];
    for (let debut = 0; debut < instances.length && resteAResoudre(); debut += MAITRES_PAR_LOT) {
      for (const maitre of await Promise.all(instances.slice(debut, debut + MAITRES_PAR_LOT).map((instance) => maitreDe(instance)))) ajouter(maitre);
    }
  } catch {
    // Un arbre illisible laisse ses valeurs préférées sans nom.
  }
  return noms;
}

/**
 * Le réglage de l'instance que chaque prop d'échange pose dans le variant de référence (D24, forme 15.2), par clé de prop. Le calque
 * se désigne par la liaison `mainComponent` que `extractPropertyBindings` a relevée, et le réglage se lit comme les `args` d'une
 * dépendance (`reglageDeLInstance`) : ses props sont celles que le contrat de ce composant publie, et une instance sans composant
 * contracté n'a pas de réglage. Une prop liée à plusieurs calques garde le premier, dans l'ordre du document.
 *
 * Quand le variant de référence ne pose pas l'instance, le réglage vient des variants qui posent le composant par défaut, s'ils
 * portent tous le même. Deux réglages différents n'en donnent aucun : l'ordre des variants ne porte pas de sens.
 */
async function reglagesDesDefautsDEchange(
  reference: ComponentNode,
  variants: readonly ComponentNode[],
  props: Readonly<Record<string, ContractProp>>,
  liaisons: readonly PropertyBindingScan['bindings'][number][],
  composed: ComposedMatrixScan['composed'],
  mainByInstanceId: ComposedMatrixScan['mainByInstanceId'],
  propertySurfaces: ComposedMatrixScan['propertySurfaces'],
): Promise<Map<string, { composant: string; args: Record<string, string | boolean> }>> {
  const reglages = new Map<string, { composant: string; args: Record<string, string | boolean> }>();
  const echanges = liaisons.filter(({ target }) => target === 'mainComponent');
  const enReference = new Set(echanges.filter(({ variantNodeId }) => variantNodeId === reference.id).map(({ prop }) => prop));
  const divergentes = new Set<string>();
  for (const variant of [reference, ...variants.filter((autre) => autre !== reference)]) {
    const visees = echanges.filter(({ prop, variantNodeId }) => variantNodeId === variant.id && (variant === reference || !enReference.has(prop)));
    if (visees.length === 0) continue;
    const instances = new Map<string, InstanceNode>();
    for (const noeud of getAllNodes(variant, [], avecArretAuxPieces(composed))) {
      await respirerSiBesoin();
      if (noeud.type === 'INSTANCE') instances.set(noeud.id, noeud);
    }
    const lues = new Set<string>();
    for (const { prop, nodeId } of visees) {
      const instance = instances.get(nodeId);
      if (!instance || lues.has(prop)) continue;
      const reglage = await calculerParTranches(reglageDeLInstance(instance, composed, mainByInstanceId, propertySurfaces));
      if (!reglage) continue;
      lues.add(prop);
      const publiee = propByName(props, prop);
      if (variant !== reference && (publiee?.type !== 'instance-swap' || publiee.default !== reglage.composant)) continue;
      const connu = reglages.get(prop);
      if (connu && JSON.stringify(connu.args) !== JSON.stringify(reglage.args)) divergentes.add(prop);
      if (!connu) reglages.set(prop, reglage);
    }
  }
  for (const prop of divergentes) reglages.delete(prop);
  return reglages;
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
    taillesEmpruntees: new Map(),
    surfacesEnAttente: new Map(),
    surfaces: new Map(),
    dependances: new Map(),
    resultats: new Map(),
    exposes: new Map(),
    pretees: new Map(),
  };
  const rencontres = new Set([componentSet.id]);
  const file: Array<{ composant: ComponentNode | ComponentSetNode; page: PageNode }> = [{ composant: componentSet, page }];
  // Les propriétaires qui posent chaque pièce, et l'ordre où l'analyse les a lus : un propriétaire se lit après tous ceux qui posent
  // sa pièce, car ce sont eux qui lui prêtent des règles `@icons` en l'exposant.
  const poseurs = new Map<string, Set<string>>();
  const faits = new Set<string>();
  const ordreDAnalyse: string[] = [];
  // Les règles prêtées que chaque propriétaire avait reçues quand l'analyse l'a lu : un exposant découvert plus tard (dans un variant
  // non posé d'un autre propriétaire) lui en prête d'autres, et il se relit alors, pour que le résultat ne dépende pas de l'ordre des calques.
  const luAvec = new Map<string, { regles: number; tailles: number }>();
  let hote: ResultatInterne | undefined;
  while (faits.size < file.length) {
    verifierLAnnulation(jeton);
    const restants = file.filter(({ composant }) => !faits.has(composant.id));
    const proprietaire = restants.find(({ composant }) => [...(poseurs.get(composant.id) ?? [])].every((id) => faits.has(id))) ?? restants[0];
    const id = proprietaire.composant.id;
    faits.add(id);
    luAvec.set(id, { regles: (contexte.empruntees.get(id) ?? []).length, tailles: (contexte.taillesEmpruntees.get(id) ?? []).length });
    const resultat = await calculerUnProprietaire(annoncer, proprietaire.composant, proprietaire.page, contexte, jeton);
    if (!resultat) continue;
    contexte.resultats.set(id, resultat);
    ordreDAnalyse.push(id);
    if (proprietaire.composant === componentSet) hote = resultat;
    const { matrix, composed, mainByInstanceId } = resultat.pourLaPublication;
    const pretees = [...resultat.rules.iconRules, ...(contexte.empruntees.get(id) ?? [])];
    const taillesPretees = [...resultat.rules.iconSizeRules, ...(contexte.taillesEmpruntees.get(id) ?? [])];
    const exposees = new Map<string, Set<string>>();
    for (const { component } of matrix.variants) {
      const ids = new Set(instancesExposeesDuVariant(component).map((instance) => instance.id));
      for (const noeud of getAllNodes(component, [], composed)) {
        await respirerSiBesoin();
        if (noeud.type !== 'INSTANCE') continue;
        const maitre = mainByInstanceId.get(noeud.id);
        const composant = maitre && componentOwner(maitre);
        if (!composant || composant.id === id || !estUnePieceInterne(composant.name)) continue;
        // Le relevé descend dans les pièces : une instance copiée dans une autre est posée par le propriétaire de celle-ci.
        const parent = noeud.id.includes(';') ? mainByInstanceId.get(noeud.id.slice(0, noeud.id.lastIndexOf(';'))) : undefined;
        const posePar = parent && componentOwner(parent);
        const poseur = posePar && rencontres.has(posePar.id) ? posePar.id : id;
        poseurs.set(composant.id, (poseurs.get(composant.id) ?? new Set<string>()).add(poseur));
        if (!rencontres.has(composant.id)) {
          rencontres.add(composant.id);
          const pageDeLaPiece = pageDe(composant);
          if (pageDeLaPiece) file.push({ composant, page: pageDeLaPiece });
        }
        // Une pièce est exposée dès qu'une de ses occurrences l'est, dans un variant quelconque de son propriétaire.
        if (ids.has(noeud.id)) exposees.set(composant.id, (exposees.get(composant.id) ?? new Set<string>()).add(noeud.id));
      }
    }
    // Une pièce que son propriétaire expose reçoit les règles `@icons` de celui-ci (§2.5), et celles qu'il a lui-même reçues ; une
    // pièce non exposée ne lit que son bloc.
    contexte.exposes.set(id, exposees);
    contexte.pretees.set(id, new Set(pretees.map(({ iconName }) => normalizePropKey(iconName))));
    for (const pieceId of exposees.keys()) {
      const taillesConnues = contexte.taillesEmpruntees.get(pieceId) ?? [];
      contexte.taillesEmpruntees.set(pieceId, [...taillesConnues, ...taillesPretees.filter(({ iconName }) => !taillesConnues.some((r) => r.iconName === iconName))]);
      const connues = contexte.empruntees.get(pieceId) ?? [];
      contexte.empruntees.set(pieceId, [...connues, ...pretees.filter(({ iconName }) => !connues.some((regle) => regle.iconName === iconName))]);
      const lu = luAvec.get(pieceId);
      if (faits.has(pieceId) && lu && (lu.regles !== (contexte.empruntees.get(pieceId) ?? []).length || lu.tailles !== (contexte.taillesEmpruntees.get(pieceId) ?? []).length)) {
        faits.delete(pieceId);
        contexte.resultats.delete(pieceId);
        contexte.exposes.delete(pieceId);
        contexte.pretees.delete(pieceId);
        const rang = ordreDAnalyse.indexOf(pieceId);
        if (rang >= 0) ordreDAnalyse.splice(rang, 1);
      }
    }
  }
  if (!hote) throw new Error('analyse sans variant de référence');
  // Les pièces se rangent dans l'ordre de première rencontre, l'analyse ayant suivi celui des poseurs.
  const pieces = new Map<string, ResultatInterne>();
  for (const { composant } of file) {
    const analyse = composant === componentSet ? undefined : contexte.resultats.get(composant.id);
    if (analyse) pieces.set(composant.id, analyse);
  }
  hote.pourLaPublication.pieces = pieces;
  await finirLesSurfaces(contexte.surfacesEnAttente, contexte.surfaces);
  poserLesProprietesDesPieces([hote, ...pieces.values()].map((analyse) => analyse.pourLaPublication));
  routerLesIcones(contexte, ordreDAnalyse);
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
  taillesEmpruntees: Map<string, IconRule[]>;
  surfacesEnAttente: Map<string, SurfaceEnAttente>;
  /** Surface terminée de chaque propriétaire, que lisent les expositions de ses contenants. */
  surfaces: Map<string, ModeleDeSurface>;
  /** La surface de chaque dépendance qui expose des instances, pour l'échantillon et les réglages par défaut. */
  dependances: SurfacesDesDependances;
  /** Le résultat de chaque propriétaire lu, par identifiant. */
  resultats: Map<string, ResultatInterne>;
  /** Les instances de chaque pièce qu'un propriétaire expose, par identifiant du propriétaire puis de la pièce. */
  exposes: Map<string, Map<string, Set<string>>>;
  /** Les clés des règles `@icons` qu'un propriétaire prête à ses pièces exposées : les siennes et celles qu'il a reçues. */
  pretees: Map<string, ReadonlySet<string>>;
  index?: Promise<VariableIndex>;
};

/** Une prop d'icône qu'une pièce offre à ceux qui l'exposent : celle d'une règle prêtée qu'elle décrit, ou celle que sa propre pièce lui a offerte. */
type OffreDIcone = { regle: string; cle: string; policy: IconProp['policy']; visibilityProp?: string };

function offresDeLaPiece(piece: ResultatInterne): OffreDIcone[] {
  const { iconesEn15: recues } = piece.pourLaPublication;
  const offres: OffreDIcone[] = [];
  for (const cleDeLaDefinition of recues.empruntees) {
    const definition = recues.icons[cleDeLaDefinition];
    const cle = definition?.runtimeProp;
    const prop = cle ? recues.props[cle] ?? piece.props[cle] : undefined;
    if (!definition || !cle || prop?.type !== 'icon') continue;
    // La règle que l'exposant prête se nomme par son calque : les définitions par glyphe d'une même règle partagent une seule prop.
    const regle = normalizePropKey(recues.calques[cleDeLaDefinition] ?? cleDeLaDefinition);
    if (offres.some((offre) => offre.cle === cle)) continue;
    offres.push({ regle, cle, policy: prop.policy, ...(definition.visibilityProp ? { visibilityProp: definition.visibilityProp } : {}) });
  }
  return offres;
}

/**
 * Pose chez chaque exposant la prop d'icône que sa pièce exposée a reçue de ses règles (§2.5) : la même prop que celle de la pièce,
 * avec la clé de visibilité de l'exposant et une `source` vers la pièce. Chaque instance exposée a sa prop, à la clé que décide
 * `cleDUneProprieteExposee`, dans l'ordre de l'arbre publié. Un exposant ne prête que ses règles et celles qu'il a reçues. Un
 * exposant qui est lui-même une pièce offre ensuite ces props à ses propres exposants : on lit les propriétaires en sens inverse de
 * l'analyse, une pièce avant ceux qui la posent.
 */
function routerLesIcones(contexte: ContexteDesProprietaires, ordreDAnalyse: readonly string[]): void {
  const proprietaireDeLaVariante = new Map<string, string>();
  for (const [id, resultat] of contexte.resultats) {
    for (const { component } of resultat.pourLaPublication.matrix.variants) proprietaireDeLaVariante.set(component.id, id);
  }
  const offertes = new Map<string, OffreDIcone[]>();
  for (const exposantId of [...ordreDAnalyse].reverse()) {
    const exposant = contexte.resultats.get(exposantId);
    const exposees = contexte.exposes.get(exposantId);
    const prets = contexte.pretees.get(exposantId);
    if (!exposant || !exposees || exposees.size === 0 || !prets) continue;
    const hote = exposant.pourLaPublication;
    const prises = new Set([...Object.keys(exposant.props), ...Object.keys(hote.iconesEn15.props)]);
    const vus = new Set<string>();
    for (const renvoi of [...hote.renvoisDesPieces.values()].flat()) {
      const pieceId = proprietaireDeLaVariante.get(renvoi.variant);
      const piece = pieceId ? contexte.resultats.get(pieceId) : undefined;
      if (!pieceId || !piece || !exposees.get(pieceId)?.has(renvoi.nodeId)) continue;
      const identite = JSON.stringify([pieceId, renvoi.slotPath]);
      if (vus.has(identite)) continue;
      vus.add(identite);
      for (const offre of [...offresDeLaPiece(piece), ...(offertes.get(pieceId) ?? [])]) {
        if (!prets.has(offre.regle)) continue;
        const visibilite = offre.visibilityProp
          ? Object.entries(exposant.props).find(([, prop]) => prop.source?.prop === offre.visibilityProp
            && JSON.stringify(prop.source?.slotPath) === JSON.stringify(renvoi.slotPath))?.[0]
          : undefined;
        const cle = cleDUneProprieteExposee(prises, renvoi.slotPath, offre.cle);
        prises.add(cle);
        const prop: IconProp = { type: 'icon', policy: offre.policy, ...(visibilite ? { visibilityProp: visibilite } : {}), source: { slotPath: [...renvoi.slotPath], prop: offre.cle } };
        Object.defineProperty(hote.iconesEn15.props, cle, { value: prop, enumerable: true, writable: true, configurable: true });
        offertes.set(exposantId, [...(offertes.get(exposantId) ?? []), { regle: offre.regle, cle, policy: offre.policy, ...(visibilite ? { visibilityProp: visibilite } : {}) }]);
      }
    }
  }
}

/**
 * Les noms des calques que les règles `@icons` désignent sous une pièce posée, exposée ou non. Ce propriétaire ne les décrit pas : la
 * pièce les décrit quand son exposant lui prête la règle, et sinon la règle ne s'y applique pas. Une règle qui nomme un tel calque ne
 * manque donc pas à son propriétaire.
 */
async function nomsDesCalquesSousLesPieces(
  variants: ReadonlyArray<{ component: ComponentNode }>,
  composed: ComposedMatrixScan['composed'],
  regles: readonly IconRule[],
): Promise<Set<string>> {
  const noms = new Set<string>();
  const arret = avecArretAuxPieces(composed);
  if (arret === composed || regles.length === 0) return noms;
  const demandes = new Set(regles.map(({ iconName }) => iconName));
  for (const { component } of variants) {
    const propres = new Set(getAllNodes(component, [], arret).map((noeud) => noeud.id));
    for (const noeud of getAllNodes(component, [], composed)) {
      await respirerSiBesoin();
      if (!propres.has(noeud.id) && isIconLayer(noeud, demandes)) noms.add(nomDIcone(champDuNoeud<string>(noeud, 'name')));
    }
  }
  return noms;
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
    const scan = () => extractRules(proprietaire, page, inventaires);
    const regles = await inventaires.reglesDeLaPage(page, proprietaire, scan);
    noms.set(proprietaire.id, new Set(regles.iconRules.map((regle) => regle.iconName)));
  }
  return noms;
}

function definitionsLisibles(composant: ComponentNode | ComponentSetNode) {
  try {
    return composant.componentPropertyDefinitions;
  } catch {
    throw new ComponentExportError(
      `Figma ne peut pas lire les propriétés de « ${composant.name} » : des variantes sont en conflit. Corrigez les variantes que Figma signale dans le panneau de droite, puis relancez l'analyse.`,
    );
  }
}

async function calculerUnProprietaire(
  annoncer: Annonce,
  componentSet: ComponentNode | ComponentSetNode,
  page: PageNode,
  contexte: ContexteDesProprietaires,
  jeton?: JetonDAnnulation,
): Promise<ResultatInterne | null> {
  const definitions = definitionsLisibles(componentSet);
  const { inventaires } = contexte;
  const empruntees = contexte.empruntees.get(componentSet.id) ?? [];
  const taillesEmpruntees = contexte.taillesEmpruntees.get(componentSet.id) ?? [];
  const verifier = () => verifierLAnnulation(jeton);
  verifier();
  await annoncer('Lecture des règles d’usage…');
  verifier();
  etape('regles');

  // Les règles enrichissent l'intention et la documentation, mais ne sont plus
  // une précondition d'export. Leur absence reste visible dans les diagnostics.
  const scanDesRegles = () => extractRules(componentSet, page, inventaires);
  const rules = await inventaires.reglesDeLaPage(page, componentSet, scanDesRegles);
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
  const axesConfondus = collidingVariantAxes(definitions);
  if (axesConfondus) {
    const [premier, second] = axesConfondus;
    throw new ComponentExportError(
      `Les propriétés de variante « ${premier} » et « ${second} » produisent le même nom à `
      + `l’export. L’export est bloqué pour éviter de les confondre. Donnez-leur des noms `
      + `qui diffèrent autrement que par les majuscules, espaces ou tirets, puis relancez l’analyse.`,
    );
  }
  const valeursConfondues = lesValeursDeVariantConfondues(definitions);
  const propertyModel = extractContractPropertyModel(
    definitions,
    warnings,
    await nomsDesDefautsDInstanceSwap(definitions, { page, composant: componentSet }),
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
    pousserLocalise(warnings, 'Component Set', componentSet, constatDesCombinaisonsManquantes(missingVariants));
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
    propertySurfaces: surfacesPropres,
  } = await scanComposedMatrix(
    matrix.variants.map((entry) => entry.component),
    referenceComponent,
    contractes,
  );
  const mainByInstanceId = contexte.maitres;
  for (const [id, maitre] of maitresLus) mainByInstanceId.set(id, maitre);
  const propertySurfaces = await ajouterLesExpositions(surfacesPropres, composed, mainByInstanceId, contexte.dependances, {
    pages: contexte.pages,
    regles: (proprietaire, pageDuProprietaire) => {
      const scan = () => extractRules(proprietaire, pageDuProprietaire, inventaires);
      return inventaires.reglesDeLaPage(pageDuProprietaire, proprietaire, scan);
    },
  });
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
    // Le budget a pu retirer les variants qui désignent l'axe d'états : les props l'ont choisi sur toutes les valeurs déclarées.
    axeDEtatsDeclare(definitions),
  );

  const propertySurface = buildContractPropertySurface(
    definitions,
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

  if (Object.keys(definitions).length === 0) {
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
  const resolver = new VariableNameResolver({ index, warnings, ressources: inventaires.ressources ?? ressourcesDesVariables() });

  const iconesDesPieces = await nomsDIconesDesPieces(composed, mainByInstanceId, inventaires);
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
    iconesDesPieces,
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
  // L'union garde les objets du premier variant qui les porte ; le relevé de composition rend ceux de la référence.
  const placees = new Set(extracted.variants.flatMap(({ composes }) => composes));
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
          + `décrit ce layer nulle part.`,
        impact: `Le développeur ne rendra pas « ${dependency.component} » dans ce composant.`,
        action: `Placez ce layer dans l’auto layout frame qui porte le gap et le padding, puis `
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
    valeursConfondues,
  });
  const resultat: ResultatInterne = {
    ...jonction,
    props,
    stateModel,
    imbriques,
    taillesDIconesExposees: [],
    rules,
    iconesDesPieces,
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
      suiviDesIcones: nouveauSuivi(),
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
      const reglesDIcones = [...rules.iconRules, ...empruntees.filter(({ iconName }) => !rules.iconRules.some((regle) => regle.iconName === iconName))];
      const taillesDesIcones = [...rules.iconSizeRules, ...taillesEmpruntees.filter(({ iconName }) => !rules.iconSizeRules.some((r) => r.iconName === iconName))];
      const exposees = poserLesProprietesExposees(props, expositions, extracted.cheminsParVariant, warnings, composed);
      propertyBindings = reecrireLesCles(propertyBindings, appliedByVariant, exposees.cles) as typeof propertyBindings;
      markProjectionWarningsSince(warningCursor);
      warningCursor = warnings.length;

      // La documentation issue des règles s'accroche aux props de même nature, et
      // aux états pour l'axe que `stateModel` publie à la place des props.
      mergePropDescriptions(props, stateModel, rules.propDescriptions, warnings,
        { composant: componentSet.name, redigees: rules.ciblesDeProps ?? [] });
      mergeBooleanDescriptions(props, rules.booleanDescriptions, warnings);
      mergeEnumDefaults(props, rules.enumDefaults, warnings, stateModel);
      // Ces deux fusions ne portent que la documentation des règles.
      warningCursor = warnings.length;
      // Une règle dont le calque vit sous une pièce ne manque pas à ce propriétaire : il ne décrit pas ce calque.
      const sousLesPieces = await nomsDesCalquesSousLesPieces(matrix.variants, composed, rules.iconRules);
      // Un calque ordinaire dans un variant et dépendance de même nom dans un autre : un seul résumé, que les deux passes lisent.
      const calquesDIcone = await avecLesDependancesHomonymes(extracted.iconLayers, matrix, avecArretAuxPieces(composed), extracted.cheminsParVariant, mainByInstanceId);
      const calquesLus = new Set(calquesDIcone.map(({ figmaLayer }) => figmaLayer));
      // Une règle qui nomme une dépendance relevée en seconde passe n'y manque pas non plus.
      const dependancesLues = nomsDesDependancesLues(matrix, new Set(rules.iconRules.map(({ iconName }) => iconName)), avecArretAuxPieces(composed));
      const suiviDesIcones = nouveauSuivi();
      const icons = mergeIconRules(props, calquesDIcone,
        rules.iconRules.filter(({ iconName }) => calquesLus.has(iconName) || !(sousLesPieces.has(iconName) || dependancesLues.has(iconName))), warnings, suiviDesIcones);
      // Les règles qui nomment une dépendance et celles que l'exposant prête à la pièce se relèvent séparément.
      const iconesEn15 = await releverLesIconesEn15({
        matrix,
        composed: avecArretAuxPieces(composed),
        chemins: extracted.cheminsParVariant,
        maitres: mainByInstanceId,
        props,
        calquesOrdinaires: calquesDIcone,
        propres: rules.iconRules,
        empruntees,
        decrites: new Set(Object.keys(icons)),
      });
      markProjectionWarningsSince(warningCursor);
      warningCursor = warnings.length;
      // Le retrait suit les règles d'icône : celles-ci disent si une prop d'échange pilote
      // une icône modifiable, et la retirer alors laisserait l'icône sans porteur. Les liaisons, valeurs et props marquées qui la
      // citent partent avec elle.
      const prisesParUneIcone = new Set([...Object.values(icons), ...Object.values(iconesEn15.icons)].flatMap(({ runtimeProp }) => runtimeProp ? [runtimeProp] : []));
      const ciblesFixees = rules.fixedProps.map((cible) => cleViseeParLaRegle(props, cible));
      const decision = calculerLesPropsFixes(props, ciblesFixees, prisesParUneIcone, reglesDIcones, exposees.originesDeRegles, taillesDesIcones);
      const fixeesDesIcones = exposees.originesDeRegles.filter((o) => decision.retirees.includes(o.cle) && ciblesFixees.includes(o.cle) && (o.taille || props[o.cle]?.type === 'instance-swap'));
      exposees.signalerLesPertes(new Set(decision.retirees));
      markProjectionWarningsSince(warningCursor);
      const retirees = retirerLesPropsFixes(props, ciblesFixees, prisesParUneIcone, warnings, decision);
      if (retirees.length > 0) {
        propertyBindings = propertyBindings.filter(({ prop }) => !retirees.includes(prop));
        for (const valeurs of appliedByVariant.values()) for (const cle of retirees) delete valeurs[cle];
        for (const cle of retirees) exposees.taillesDIcones.delete(cle);
        exposees.posees = exposees.posees.filter(({ cle }) => !retirees.includes(cle));
      }
      poserLesReglagesDesDefauts(props, await reglagesDesDefautsDEchange(referenceComponent, matrix.variants.map(({ component }) => component), props, propertyBindings, composed, mainByInstanceId, propertySurfaces));
      warningCursor = warnings.length;
      for (const variant of extracted.variants) {
        await respirerSiBesoin();
        for (const [key, definition] of Object.entries(icons)) {
          await respirerSiBesoin();
          // `figmaName` nomme le glyphe affiché ; le calque que la règle désigne se lit dans le suivi.
          const nomDuCalque = suiviDesIcones.calques.get(key) ?? definition.figmaName;
          const exactLayer = calquesDIcone.find(
            (layer) => layer.figmaLayer === nomDuCalque,
          );
          // Les coordonnées d'axes ne suffisent pas quand deux variants se
          // normalisent pareil. L'inventaire garde donc l'id du node exact : une
          // icône présente dans le second ne doit pas être inventée dans le premier.
          const active = suiviDesIcones.scindees.get(key)?.has(variant.nodeId)
            ?? exactLayer?.variantNodeIds.includes(variant.nodeId)
            ?? false;
          if (!active) continue;
          const entreeDuVariant = matrix.variants.find(({ component }) => component.id === variant.nodeId);
          const paths = await iconPathsAvecLesPieces(variant.structure.children ?? [], renvoisDesPieces.get(entreeDuVariant?.component as ComponentNode) ?? [], nomDuCalque);
          if (paths.length === 1) {
            variant.icons[key] = { figmaName: definition.figmaName, slotPath: paths[0] };
            continue;
          }
          const sujetDeLIcone =
            `Icône « ${nomDuCalque} » du variant « ${variant.figmaName} »`;
          const message = pousserSansNode(warnings, sujetDeLIcone, paths.length === 0
            ? {
              famille: 'imbriques',
              manque: 'le contrat ne décrit pas son layer dans ce variant.',
              impact: 'Le développeur ne saura pas où la placer et ne la rendra pas.',
              action: 'Rendez son layer visible et placez-le dans l’auto layout frame qui porte '
                + 'le gap et le padding, puis réexportez.',
            }
            : {
              famille: 'imbriques',
              manque: 'plusieurs layers de ce variant portent ce nom.',
              impact: 'Le développeur ne saura pas lequel est l’icône.',
              action: 'Donnez un nom distinct à chaque layer, puis réexportez.',
            });
          projectionWarnings.push(message);
        }
      }
      warningCursor = warnings.length;

      Object.assign(resultat.pourLaPublication, { propertyBindings, appliedByVariant, liaisonsExposees,
        proprietesExposees: exposees.posees, fixeesDesIcones, liaisonsDesPieces: { restantes: propertyBindings, passees: [] }, icons, suiviDesIcones, iconesEn15 });
      resultat.taillesDIconesExposees = [...exposees.taillesDIcones];
      Object.assign(resultat, joindreLesCanaux({ composant: componentSet, imbriques, warnings,
        avertissementsDeStructure: extracted.warnings, projectionWarnings, valeursConfondues }));
      return modeleDeLaSurface(propertyModel, props, exposees.posees, exposees.taillesDIcones);
    },
  });
  return resultat;
}
