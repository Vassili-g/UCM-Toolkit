/**
 * Les icônes qu'une règle `@icons` désigne parmi les dépendances d'un propriétaire, et celles qu'une pièce exposée reçoit de l'hôte
 * (forme 15.0, §2.8, §2.5, §2.2 ; F21, D3).
 *
 * La 14.0 ne décrit pas une icône devenue dépendance : `extractIconLayers` écarte les instances composées, et la règle reçoit
 * « aucun calque de ce nom ». Ce module relève ces calques à part, sur le parcours 15.0, et range le résultat dans un champ de
 * l'analyse (`iconesEn15`) que seul l'assemblage lit : `icons` et `props` de la 14.0 restent ce qu'ils étaient.
 *
 * Trois sources de règles, sans doublon : les règles du bloc du propriétaire qui nomment une dépendance, les règles que l'hôte
 * prête à une pièce exposée (qu'elles nomment un calque ordinaire ou une dépendance), et rien d'autre. Une pièce non exposée ne lit que
 * son bloc. Le glyphe qu'une dépendance affiche se lit sur son instance intérieure : celle que pilote une INSTANCE_SWAP, sinon la
 * première, d'après son maître effectif, échange compris.
 */
import type { ContractProp, IconDefinition } from '@ucm-kit/core/format';
import type { VariantMatrix } from './componentTree';
import { ownerComponentName } from './composedComponents';
import { estUnArret, getAllNodes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import type { PublishedNodePaths } from './extractLayout';
import type { IconLayerSummary } from './extractIconLayers';
import { mergeIconRules } from './mergeIconRules';
import { normalizePropKey, normalizePropValue } from './parsers';
import { champDuNoeud, respirerSiBesoin } from './porteeDAnalyse';
import type { IconRule } from './rulesModel';

/** Les icônes et les props qu'une analyse range en plus de la 14.0. */
export type IconesEn15 = {
  /** Les définitions, par clé : celles des dépendances du propriétaire et celles que l'hôte prête à la pièce. */
  icons: Record<string, IconDefinition>;
  /** Le nom du calque que chaque définition désigne, quand `figmaName` nomme un glyphe. */
  calques: Record<string, string>;
  /** Les props synthétiques que ces règles ajoutent, par clé. */
  props: Record<string, ContractProp>;
  /** Les clés de `icons` qui viennent d'une règle de l'exposant, et non du bloc du propriétaire. */
  empruntees: string[];
};

export const sansIcones = (): IconesEn15 => ({ icons: {}, calques: {}, props: {}, empruntees: [] });

async function maitreDe(noeud: SceneNode, maitres: ReadonlyMap<string, ComponentNode>): Promise<ComponentNode | null> {
  const connu = maitres.get(noeud.id);
  if (connu) return connu;
  try { return await (noeud as InstanceNode).getMainComponentAsync(); } catch { return null; }
}

function enfantsDe(noeud: SceneNode): readonly SceneNode[] {
  try { return 'children' in noeud ? champDuNoeud<readonly SceneNode[]>(noeud, 'children') ?? [] : []; } catch { return []; }
}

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
  const maitre = choisie ? await maitreDe(choisie, maitres) : null;
  const nom = maitre ? ownerComponentName(maitre) : '';
  return nom === '' ? undefined : nom;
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
  const resumes = new Map<string, IconLayerSummary & { glyphes: Set<string | null> }>();
  for (const entree of matrix.variants) {
    const occurrences = new Map<string, number>();
    const noeuds = getAllNodes(entree.component, [], composed).filter((noeud) => noeud.type === 'INSTANCE' && composed.has(noeud.id) && !estUnArret(composed, noeud.id) && noms.has(champDuNoeud<string>(noeud, 'name')));
    for (const noeud of noeuds) {
      await respirerSiBesoin();
      const nom = champDuNoeud<string>(noeud, 'name');
      occurrences.set(nom, (occurrences.get(nom) ?? 0) + 1);
      const resume = resumes.get(nom) ?? { figmaLayer: nom, visibilityProps: [], swapProps: [], maximumOccurrences: 0, slots: [], sizes: [null], variants: [], variantNodeIds: [], totalVariants: matrix.variants.length, glyphes: new Set<string | null>() };
      resumes.set(nom, resume);
      const references = champDuNoeud<SceneNode['componentPropertyReferences']>(noeud, 'componentPropertyReferences');
      const visible = references?.visible ? normalizePropKey(references.visible) : null;
      const echange = references?.mainComponent ? normalizePropKey(references.mainComponent) : null;
      const chemin = chemins.get(entree.component)?.get(noeud.id);
      const slot = chemin && chemin.length === 1 ? chemin[0] : null;
      if (!resume.visibilityProps.includes(visible)) resume.visibilityProps.push(visible);
      if (!resume.swapProps.includes(echange)) resume.swapProps.push(echange);
      if (!resume.slots.includes(slot)) resume.slots.push(slot);
      resume.glyphes.add(await glypheDe(noeud, composed, maitres) ?? null);
    }
    for (const [nom, compte] of occurrences) {
      const resume = resumes.get(nom) as IconLayerSummary;
      resume.maximumOccurrences = Math.max(resume.maximumOccurrences, compte);
      resume.variants.push(matrix.axes.length > 0 ? { ...entree.values } : { variant: normalizePropValue(entree.component.name) });
      resume.variantNodeIds.push(entree.component.id);
    }
  }
  return [...resumes.values()].map(({ glyphes, ...resume }) => {
    const [seul] = glyphes;
    return glyphes.size === 1 && seul ? { ...resume, glyphe: seul } : resume;
  });
}

/**
 * Les définitions et les props des règles que la 14.0 ne décrit pas : les règles du bloc qui nomment une dépendance, et celles que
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
  // Les messages de ces règles sont ceux de la 14.0 ou d'un autre propriétaire : cette lecture n'en émet aucun.
  const props = { ...entrees.props };
  const icons = mergeIconRules(props, calques, regles.map(({ regle }) => regle), []);
  const sortie = sansIcones();
  for (const { regle, emprunt } of regles) {
    const cle = normalizePropKey(regle.iconName);
    const definition = icons[cle];
    if (!definition) continue;
    sortie.icons[cle] = definition;
    sortie.calques[cle] = regle.iconName;
    if (emprunt) sortie.empruntees.push(cle);
  }
  for (const [cle, prop] of Object.entries(props)) {
    if (entrees.props[cle] === undefined) Object.defineProperty(sortie.props, cle, { value: prop, enumerable: true, writable: true, configurable: true });
  }
  return sortie;
}
