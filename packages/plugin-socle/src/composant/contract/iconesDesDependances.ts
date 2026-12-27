/**
 * Les icônes qu'une règle `@icons` désigne parmi les dépendances d'un propriétaire, et celles qu'une pièce exposée reçoit de l'hôte
 * (forme 15.0, §2.8, §2.5, §2.2 ; F21, D3).
 *
 * `extractIconLayers` écarte les instances composées. Ce module relève les icônes dépendances sur le parcours du propriétaire
 * et range leurs définitions et leurs props dans `iconesEn15`, que l'assemblage lit.
 *
 * Trois sources de règles, sans doublon : les règles du bloc du propriétaire qui nomment une dépendance, les règles que l'hôte
 * prête à une pièce exposée (qu'elles nomment un calque ordinaire ou une dépendance), et rien d'autre. Une pièce non exposée ne lit que
 * son bloc. Le glyphe qu'une dépendance affiche se lit sur son instance intérieure : celle que pilote une INSTANCE_SWAP, sinon la
 * première, d'après son maître effectif, échange compris.
 */
import type { ContractProp, IconDefinition } from '@ucm-kit/core/format';
import { nomDIcone } from '@ucm-kit/core/referentiel';
import type { VariantMatrix } from './componentTree';
import { estUnArret, getAllNodes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import type { PublishedNodePaths } from './extractLayout';
import { glypheDeLInstance } from './extractIconLayers';
import type { IconLayerSummary } from './extractIconLayers';
import { mergeIconRules, nouveauSuivi } from './mergeIconRules';
import type { SuiviDesIcones } from './mergeIconRules';
import { normalizePropKey, normalizePropValue } from './parsers';
import { enfantsDe, champDuNoeud, respirerSiBesoin } from './porteeDAnalyse';
import type { IconRule } from './rulesModel';

/** Les icônes dépendances et les props des règles prêtées par l'exposant. */
export type IconesEn15 = {
  /** Les définitions, par clé : celles des dépendances du propriétaire et celles que l'hôte prête à la pièce. */
  icons: Record<string, IconDefinition>;
  /** Le nom du calque que chaque définition désigne, quand `figmaName` nomme un glyphe. */
  calques: Record<string, string>;
  /** Les props synthétiques que ces règles ajoutent, par clé. */
  props: Record<string, ContractProp>;
  /** Les clés de `icons` qui viennent d'une règle de l'exposant, et non du bloc du propriétaire. */
  empruntees: string[];
  /** Pour une définition par glyphe (un glyphe qui change selon le variant), les variantes où ce glyphe s'affiche, par identifiant de node. */
  scindees: Map<string, ReadonlySet<string>>;
};

export const sansIcones = (): IconesEn15 => ({ icons: {}, calques: {}, props: {}, empruntees: [], scindees: new Map() });

/** Le glyphe d'une dépendance : le composant de l'instance intérieure qu'une INSTANCE_SWAP pilote, sinon de la première instance. */
async function glypheDe(dependance: SceneNode, composed: ComposedInstances, maitres: ReadonlyMap<string, ComponentNode>): Promise<string | undefined> {
  const instances: InstanceNode[] = [];
  const pile: SceneNode[] = [...enfantsDe(dependance)].reverse();
  while (pile.length > 0) {
    await respirerSiBesoin();
    const noeud = pile.pop() as SceneNode;
    if (composed.has(noeud.id)) continue;
    if (noeud.type === 'INSTANCE') { instances.push(noeud); continue; }
    pile.push(...[...enfantsDe(noeud)].reverse());
  }
  const pilotee = instances.find((instance) => Boolean(champDuNoeud<SceneNode['componentPropertyReferences']>(instance, 'componentPropertyReferences')?.mainComponent));
  const choisie = pilotee ?? instances[0];
  return choisie ? glypheDeLInstance(choisie, maitres) : undefined;
}

/** Le glyphe qu'un calque d'icône affiche : celui de la dépendance qu'il est, sinon celui de l'instance même. */
export async function glypheDuCalque(calque: SceneNode, composed: ComposedInstances, maitres: ReadonlyMap<string, ComponentNode>): Promise<string | undefined> {
  if (calque.type !== 'INSTANCE') return undefined;
  return composed.has(calque.id) ? glypheDe(calque, composed, maitres) : glypheDeLInstance(calque, maitres);
}

/** L'instance de dépendance qu'une règle `@icons` désigne par son nom : le seul prédicat de ce que `extractDependencyIconLayers` relève. */
export function estUneDependanceNommee(noeud: SceneNode, composed: ComposedInstances, noms: ReadonlySet<string>): boolean {
  return noeud.type === 'INSTANCE' && composed.has(noeud.id) && !estUnArret(composed, noeud.id) && noms.has(nomDIcone(champDuNoeud<string>(noeud, 'name')));
}

/** Les noms, parmi ceux demandés, qu'une instance de dépendance de la matrice porte : ceux que le relevé des dépendances décrit. */
export function nomsDesDependancesLues(matrix: VariantMatrix, noms: ReadonlySet<string>, composed: ComposedInstances): Set<string> {
  const lus = new Set<string>();
  for (const entree of matrix.variants) {
    for (const noeud of getAllNodes(entree.component, [], composed)) {
      if (estUneDependanceNommee(noeud, composed, noms)) lus.add(nomDIcone(champDuNoeud<string>(noeud, 'name')));
    }
  }
  return lus;
}

/**
 * L'inventaire des calques que ces noms désignent parmi les dépendances d'une matrice, dans la forme de `extractIconLayers`.
 * Le slot est le chemin publié de l'instance quand il n'a qu'un segment, sans quoi aucun.
 */
export async function extractDependencyIconLayers(
  matrix: VariantMatrix,
  noms: ReadonlySet<string>,
  composed: ComposedInstances,
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>,
  maitres: ReadonlyMap<string, ComponentNode>,
): Promise<IconLayerSummary[]> {
  const resumes = new Map<string, IconLayerSummary & { chemins: Array<string | null>; glyphesLus: Array<string | null> }>();
  for (const entree of matrix.variants) {
    const occurrences = new Map<string, number>();
    const glyphesDeLEntree = new Map<string, string | null>();
    const noeuds = getAllNodes(entree.component, [], composed).filter((noeud) => estUneDependanceNommee(noeud, composed, noms));
    for (const noeud of noeuds) {
      await respirerSiBesoin();
      const nom = nomDIcone(champDuNoeud<string>(noeud, 'name'));
      occurrences.set(nom, (occurrences.get(nom) ?? 0) + 1);
      const resume = resumes.get(nom) ?? { figmaLayer: nom, visibilityProps: [], swapProps: [], maximumOccurrences: 0, slots: [], chemins: [], sizes: [null], variants: [], variantNodeIds: [], totalVariants: matrix.variants.length, glyphesLus: [] };
      resumes.set(nom, resume);
      const references = champDuNoeud<SceneNode['componentPropertyReferences']>(noeud, 'componentPropertyReferences');
      const visible = references?.visible ? normalizePropKey(references.visible) : null;
      const echange = references?.mainComponent ? normalizePropKey(references.mainComponent) : null;
      const chemin = chemins.get(entree.component)?.get(noeud.id);
      const slot = chemin && chemin.length === 1 ? chemin[0] : null;
      if (!resume.visibilityProps.includes(visible)) resume.visibilityProps.push(visible);
      if (!resume.swapProps.includes(echange)) resume.swapProps.push(echange);
      if (!resume.slots.includes(slot)) resume.slots.push(slot);
      const cheminJoint = chemin?.join('/') ?? null;
      if (!resume.chemins.includes(cheminJoint)) resume.chemins.push(cheminJoint);
      glyphesDeLEntree.set(nom, await glypheDe(noeud, composed, maitres) ?? null);
    }
    for (const [nom, compte] of occurrences) {
      const resume = resumes.get(nom) as IconLayerSummary & { glyphesLus: Array<string | null> };
      resume.maximumOccurrences = Math.max(resume.maximumOccurrences, compte);
      resume.variants.push(matrix.axes.length > 0 ? { ...entree.values } : { variant: normalizePropValue(entree.component.name) });
      resume.variantNodeIds.push(entree.component.id);
      resume.glyphesLus.push(glyphesDeLEntree.get(nom) ?? null);
    }
  }
  // Un seul variant sans glyphe lisible retire l'information : la dépendance garde alors le nom de son calque, comme avant F21.
  return [...resumes.values()].map(({ glyphesLus, ...resume }) => (
    glyphesLus.length > 0 && glyphesLus.every((glyphe) => glyphe !== null) ? { ...resume, glyphes: glyphesLus as string[] } : resume
  ));
}

/**
 * Les définitions et les props des règles du bloc qui nomment une dépendance, et de celles que
 * l'hôte prête (`empruntees`), pour un calque ordinaire comme pour une dépendance. Une règle déjà décrite par `icons` n'est pas relue.
 */
export async function releverLesIconesEn15(entrees: {
  matrix: VariantMatrix;
  composed: ComposedInstances;
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>;
  maitres: ReadonlyMap<string, ComponentNode>;
  props: Readonly<Record<string, ContractProp>>;
  /** Les calques ordinaires que les règles ont désignés dans la matrice. */
  calquesOrdinaires: readonly IconLayerSummary[];
  propres: readonly IconRule[];
  empruntees: readonly IconRule[];
  decrites: ReadonlySet<string>;
}): Promise<IconesEn15> {
  const { propres, empruntees } = entrees;
  const nomsOrdinaires = new Set(entrees.calquesOrdinaires.map(({ figmaLayer }) => figmaLayer));
  const clesPropres = new Set(propres.map(({ iconName }) => normalizePropKey(iconName)));
  const retenues: Array<{ regle: IconRule; emprunt: boolean }> = [
    ...propres.filter(({ iconName }) => !entrees.decrites.has(normalizePropKey(iconName)) && !nomsOrdinaires.has(iconName)).map((regle) => ({ regle, emprunt: false })),
    ...empruntees.filter(({ iconName }) => !clesPropres.has(normalizePropKey(iconName))).map((regle) => ({ regle, emprunt: true })),
  ];
  if (retenues.length === 0) return sansIcones();
  const noms = new Set(retenues.map(({ regle }) => regle.iconName));
  const dependances = await extractDependencyIconLayers(entrees.matrix, noms, entrees.composed, entrees.chemins, entrees.maitres);
  const nomsDependance = new Set(dependances.map(({ figmaLayer }) => figmaLayer));
  const calques = [...entrees.calquesOrdinaires.filter(({ figmaLayer }) => noms.has(figmaLayer)), ...dependances.filter(({ figmaLayer }) => !nomsOrdinaires.has(figmaLayer))];
  const regles = retenues.filter(({ regle }) => nomsOrdinaires.has(regle.iconName) || nomsDependance.has(regle.iconName));
  // Les messages de ces règles appartiennent au relevé des icônes ou à un autre propriétaire. Cette lecture n'en émet aucun.
  const props = { ...entrees.props };
  const suivi: SuiviDesIcones = nouveauSuivi();
  const icons = mergeIconRules(props, calques, regles.map(({ regle }) => regle), [], suivi);
  const sortie = sansIcones();
  // Une règle donne une définition, ou une par glyphe quand le glyphe change selon le variant : chacune garde le nom du calque de sa règle.
  for (const [cle, definition] of Object.entries(icons)) {
    const nomDuCalque = suivi.calques.get(cle);
    const regle = regles.find((candidate) => candidate.regle.iconName === nomDuCalque);
    if (nomDuCalque === undefined || !regle) continue;
    sortie.icons[cle] = definition;
    sortie.calques[cle] = nomDuCalque;
    const actives = suivi.scindees.get(cle);
    if (actives) sortie.scindees.set(cle, actives);
    if (regle.emprunt) sortie.empruntees.push(cle);
  }
  for (const [cle, prop] of Object.entries(props)) {
    if (entrees.props[cle] === undefined) Object.defineProperty(sortie.props, cle, { value: prop, enumerable: true, writable: true, configurable: true });
  }
  return sortie;
}
