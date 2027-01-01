/**
 * L'échantillon des occurrences de pièce (forme 15.0, §2.10), posé une fois toutes les analyses faites.
 *
 * Le lecteur prend l'échantillon de la variante citée, puis les écarts de l'occurrence : c'est la règle d'une dépendance (FORMAT.md,
 * §9). Un `PieceSample` ne dit donc que ce que l'occurrence change, et une occurrence qui ne change rien n'en a pas. Il se calcule
 * en comparant deux relevés faits par le même code, `extractVariantSampleParEtapes` : celui de l'instance de l'occurrence, dans le
 * relevé de l'hôte qui s'arrête aux pièces, et celui de la variante citée, dans l'analyse de sa pièce. L'analyse de la pièce suit
 * celle de son propriétaire, comme pour `values` : un renvoi dont la variante citée n'est dans aucune analyse (budget atteint) n'a
 * pas d'échantillon.
 *
 * Quatre champs, et rien d'autre (règle 1 d'`extractSamples.ts`) :
 * - `args` : les propriétés `TEXT` que l'hôte n'expose pas, aux clés publiques de la pièce. Une propriété exposée se règle sur la
 *   prop du propriétaire, qui la porte déjà ;
 * - `text` : les textes saisis sans propriété, aux chemins de la vue de l'occurrence ;
 * - `composes` : l'usage de chaque dépendance dont l'entrée change ou n'existe pas dans la variante citée, entrée entière ;
 * - `pieces` : les écarts des occurrences intérieures, comparés à la variante qu'elles citent.
 *
 * Une valeur égale à celle de la variante citée n'est pas un écart, même quand l'hôte la pose lui-même. Le contrat ne sait pas dire
 * si l'hôte a réglé une valeur sur celle que la variante porte déjà (A22d, case 1.6 du plan de P22).
 *
 * Une couleur, une mise en page ou une taille n'entrent pas ici : la vue et la feuille du renvoi les portent. Le contenu d'un `SLOT`
 * rempli par l'hôte sort de la comparaison comme de la vue de l'occurrence (§2.9) : ses textes ne sont pas des écarts.
 *
 * `assemblageDesPieces.ts` range ces écarts dans `samples[].pieces`.
 */
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import type { ContractProp, ContractSample, PieceSample, SampleInstance, SampleText } from '@ucm-kit/core/format';
import type { PourLaPublication, ResultatInterne } from '../analyse/resultat';
import { avecArretAuxPieces, avecLeContenuCoupe, sansLArretDe } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { extractVariantSampleParEtapes, textesPortesPar } from './extractSamples';
import { calculerParTranches, respirerSiBesoin } from './porteeDAnalyse';
import type { RenvoiDePiece } from './renvoisDesPieces';

/** Ce que ce module lit d'une analyse : les props du propriétaire, et ses relevés. */
type Analyse = Pick<ResultatInterne, 'props'> & { pourLaPublication: PourLaPublication };

/** L'échantillon d'une variante citée, dans l'analyse de sa pièce, avec les valeurs appliquées de ses propriétés. */
type Base = { sample: ContractSample; applied: Readonly<Record<string, string | boolean>> };

type Contexte = {
  parVariante: ReadonlyMap<string, Analyse>;
  arrets: Map<Analyse, ComposedInstances>;
  bases: Map<string, Base | null>;
};

const memeAdresse = (a: readonly string[] | undefined, b: readonly string[] | undefined): boolean => a !== undefined && b !== undefined && a.length === b.length && a.every((segment, rang) => segment === b[rang]);

/** Égalité de deux valeurs de l'échantillon : objets, tableaux et scalaires, indifférente à l'ordre des clés. */
function memeValeur(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((valeur, rang) => memeValeur(valeur, b[rang]));
  }
  const clesA = Object.keys(a);
  const clesB = Object.keys(b);
  const lu = (objet: object, cle: string) => (objet as Record<string, unknown>)[cle];
  return clesA.length === clesB.length && clesA.every((cle) => Object.prototype.hasOwnProperty.call(b, cle) && memeValeur(lu(a, cle), lu(b, cle)));
}

/** Le relevé de l'analyse qui arrête aux pièces, rendu une fois par analyse. */
function arretDe(analyse: Analyse, contexte: Contexte): ComposedInstances {
  let arret = contexte.arrets.get(analyse);
  if (!arret) {
    arret = avecArretAuxPieces(analyse.pourLaPublication.composed);
    contexte.arrets.set(analyse, arret);
  }
  return arret;
}

/** L'échantillon de la variante citée, relevé dans l'analyse de sa pièce, sur la forme 15.0 de cette pièce. */
async function baseDe(variantId: string, contexte: Contexte): Promise<Base | null> {
  if (contexte.bases.has(variantId)) return contexte.bases.get(variantId) ?? null;
  const analyse = contexte.parVariante.get(variantId);
  const variant = analyse?.pourLaPublication.matrix.variants.find(({ component }) => component.id === variantId)?.component;
  let base: Base | null = null;
  if (analyse && variant) {
    const { extracted, appliedByVariant, mainByInstanceId, swapDefaults, propertySurfaces, propertyBindings } = analyse.pourLaPublication;
    const applied = appliedByVariant.get(variantId) ?? {};
    const sample = await calculerParTranches(extractVariantSampleParEtapes(
      { component: variant, paths: extracted.cheminsParVariant.get(variant) ?? new Map(), textesPortes: textesPortesPar(propertyBindings) },
      applied,
      extracted.targetedLayers,
      arretDe(analyse, contexte),
      mainByInstanceId,
      swapDefaults,
      propertySurfaces,
    ));
    base = { sample, applied };
  }
  contexte.bases.set(variantId, base);
  return base;
}

/**
 * La prop de ce propriétaire règle-t-elle la propriété `cle` de la pièce posée à ce slot, dans ce variant du propriétaire ? Une prop
 * exposée ne règle l'occurrence que là où l'instance est exposée : ailleurs, l'occurrence garde sa propre valeur.
 */
function exposeeAuSlot(proprietaire: Analyse, variantId: string, slotPath: readonly string[], cle: string): boolean {
  const { proprietesExposees } = proprietaire.pourLaPublication;
  return Object.entries(proprietaire.props).some(([cleDeLaProp, prop]) => {
    const source = (prop as ContractProp & { source?: { slotPath: string[]; prop: string } }).source;
    return source !== undefined && source.prop === cle && memeAdresse(source.slotPath, slotPath)
      && proprietesExposees.some((exposee) => exposee.cle === cleDeLaProp && exposee.variantId === variantId);
  });
}

/**
 * Les textes de propriété que l'occurrence change : une valeur de propriété `TEXT` de l'API de la pièce, lue sur l'instance ou sur
 * ses instances exposées, différente de celle que la variante citée applique, et que le propriétaire n'expose pas à ce slot dans ce variant.
 */
function argsDeLOccurrence(renvoi: RenvoiDePiece, proprietaire: Analyse, variantDuProprietaire: string, cite: Analyse, base: Base): Record<string, string> | undefined {
  const { propertyModel, proprietesExposees } = cite.pourLaPublication;
  const lues = new Map<string, string>();
  for (const [nomFigma, valeur] of Object.entries(renvoi.textes.get(renvoi.nodeId) ?? {})) {
    const cle = propertyModel.publicPropertyKeyByFigmaName.get(nomFigma);
    if (cle !== undefined) lues.set(cle, valeur);
  }
  for (const exposee of proprietesExposees) {
    if (exposee.variantId !== renvoi.variant) continue;
    const valeur = renvoi.textes.get(joindreNodeIds(renvoi.nodeId, exposee.instanceDeValeurId ?? exposee.instanceId))?.[exposee.figmaName];
    if (valeur !== undefined) lues.set(exposee.cle, valeur);
  }
  const args: Record<string, string> = {};
  for (const [cle, valeur] of lues) {
    if (base.applied[cle] === valeur || exposeeAuSlot(proprietaire, variantDuProprietaire, renvoi.slotPath, cle)) continue;
    Object.defineProperty(args, cle, { value: valeur, enumerable: true, writable: true, configurable: true });
  }
  return Object.keys(args).length > 0 ? args : undefined;
}

/**
 * Les calques texte de l'occurrence que porte un `args` de la pièce : ceux dont la liaison `characters` est publiée par la pièce
 * citée, remis dans le repère de l'occurrence. Un texte lié à une propriété que la pièce ne publie pas reste à `text`.
 */
function textesPortesDeLOccurrence(renvoi: RenvoiDePiece, cite: Analyse): ReadonlySet<string> {
  return new Set([...textesPortesPar(cite.pourLaPublication.propertyBindings.filter(({ variantNodeId }) => variantNodeId === renvoi.variant))]
    .map((id) => joindreNodeIds(renvoi.nodeId, id)));
}

/** Les textes de l'occurrence dont la valeur diffère de celle que la variante citée écrit au même chemin, ou qu'elle n'écrit pas. */
function textesChanges(occurrence: readonly SampleText[] = [], cite: readonly SampleText[] = []): SampleText[] {
  return occurrence.filter((texte) => cite.find(({ slotPath }) => memeAdresse(slotPath, texte.slotPath))?.value !== texte.value);
}

/** Les usages de dépendance de l'occurrence, entrée entière, quand la variante citée n'a pas la même entrée au même chemin. */
function usagesChanges(occurrence: readonly SampleInstance[] = [], cite: readonly SampleInstance[] = []): SampleInstance[] {
  return occurrence.filter((usage) => {
    const equivalent = cite.find(({ slotPath }) => memeAdresse(slotPath, usage.slotPath));
    return equivalent === undefined || !memeValeur(equivalent, usage);
  });
}

/**
 * Pose l'échantillon du renvoi et de ses renvois intérieurs. `proprietaire` est l'analyse dont la vue contient le renvoi, et `source`
 * celle dont les relevés ont lu l'occurrence : l'hôte pour un renvoi imbriqué, qui se lit dans le même relevé que son parent.
 */
async function poserUn(renvoi: RenvoiDePiece, proprietaire: Analyse, variantDuProprietaire: string, source: Analyse, contexte: Contexte): Promise<void> {
  const cite = contexte.parVariante.get(renvoi.variant);
  for (const interieur of renvoi.pieces) await poserUn(interieur, cite ?? proprietaire, renvoi.variant, source, contexte);
  const base = cite ? await baseDe(renvoi.variant, contexte) : null;
  if (!cite || !base) return;

  const { mainByInstanceId, swapDefaults, propertySurfaces } = source.pourLaPublication;
  const occurrence = await calculerParTranches(extractVariantSampleParEtapes(
    { component: renvoi.instance as InstanceNode, paths: renvoi.chemins, textesPortes: textesPortesDeLOccurrence(renvoi, cite) },
    undefined,
    renvoi.nomsDIcone,
    avecLeContenuCoupe(sansLArretDe(arretDe(source, contexte), renvoi.nodeId), new Map(renvoi.pertes.map(({ nodeId, slot }) => [nodeId, slot]))),
    mainByInstanceId,
    swapDefaults,
    propertySurfaces,
  ));

  const args = argsDeLOccurrence(renvoi, proprietaire, variantDuProprietaire, cite, base);
  const text = textesChanges(occurrence.text, base.sample.text);
  const composes = usagesChanges(occurrence.composes, base.sample.composes);
  const pieces = renvoi.pieces.flatMap(({ echantillon }) => (echantillon ? [echantillon] : []));
  if (!args && text.length === 0 && composes.length === 0 && pieces.length === 0) return;
  renvoi.echantillon = {
    slotPath: [...renvoi.slotPath],
    ...(args ? { args } : {}),
    ...(text.length > 0 ? { text } : {}),
    ...(composes.length > 0 ? { composes } : {}),
    ...(pieces.length > 0 ? { pieces } : {}),
  } satisfies PieceSample;
}

/**
 * Pose `echantillon` sur chaque renvoi de chaque propriétaire, imbriqués compris. Un renvoi sans écart n'a pas d'échantillon.
 */
export async function poserLesEchantillonsDesPieces(analyses: readonly Analyse[]): Promise<void> {
  const parVariante = new Map<string, Analyse>();
  for (const analyse of analyses) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) parVariante.set(component.id, analyse);
  }
  const contexte: Contexte = { parVariante, arrets: new Map(), bases: new Map() };
  for (const analyse of analyses) {
    for (const [variant, renvois] of analyse.pourLaPublication.renvoisDesPieces) {
      for (const renvoi of renvois) {
        await respirerSiBesoin();
        await poserUn(renvoi, analyse, variant.id, analyse, contexte);
      }
    }
  }
}
