/**
 * Surface publique des component properties : celles du composant, puis celles
 * de ses instances exposées (P22, forme §2.5).
 *
 * Les props propres gardent leur clé. Chaque instance exposée apporte les props
 * de son composant, avec une `source` relative. La lecture des instances (qui
 * est la même occurrence d'un variant à l'autre) précède les liaisons ; les clés
 * se décident après l'extraction de la structure, car le préfixe d'une clé est
 * le slot publié de l'instance.
 */
import { componentOwner } from './composedComponents';
import { estUnePieceDeLArret, getAllNodes } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import type { PublishedNodePaths } from './extractLayout';
import { publishedSlots, publishesChildren } from './structureTree';
import {
  definePropOn,
  extractContractPropertyModel,
  normalizePropKey,
  propByName,
} from './parsers';
import type { ContractPropertyModel } from './parsers';
import { noter, noterLesParties, noterSansNode, phraseDe, pointDe } from './localisation';
import type { PointACorriger } from './localisation';
import { champDuNoeud } from './porteeDAnalyse';
import { sansSuffixeDePropriete } from '@ucm-kit/core/format';
import type { ContractProp } from '@ucm-kit/core/format';
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import { CALQUES_DU_KIT_DE_REGLES, estUneIconeCertaine, formeReconnue, nomDIcone, NOMS_D_AXES, NOMS_D_AXES_FRANCAIS } from '@ucm-kit/core/referentiel';
import type { LayerPourLesDefinitions } from '@ucm-kit/core/referentiel';
import { semanticEnumName } from '../analyse/proprietesEtEtats';
import type { IconRule } from './rulesModel';

type OrigineDeProp = { cle: string; figmaName: string; instanceId?: string };
export type ModeleDeSurface = {
  props: Record<string, ContractProp>;
  origines: OrigineDeProp[];
  /** Les clés de `props` qui publient la taille d'une icône exposée (`taillesDIcones`) ; vide pour un composant qui n'expose rien. */
  taillesDIcones: ReadonlySet<string>;
};

export type SurfaceEnAttente = {
  variants: readonly ComponentNode[];
  maitres: ReadonlyMap<string, ComponentNode>;
  calculer: () => Promise<ModeleDeSurface>;
};

/** Termine chaque surface après celles de ses instances exposées, une fois par propriétaire. */
export async function finirLesSurfaces(
  attentes: ReadonlyMap<string, SurfaceEnAttente>,
  modeles: Map<string, ModeleDeSurface>,
): Promise<void> {
  const enCours = new Set<string>();
  const finir = async (id: string): Promise<void> => {
    if (modeles.has(id)) return;
    if (enCours.has(id)) throw new Error('cycle-de-sources');
    const attente = attentes.get(id);
    if (!attente) return;
    enCours.add(id);
    for (const variant of attente.variants) {
      for (const instance of instancesExposeesDuVariant(variant)) {
        const maitre = attente.maitres.get(instance.id);
        const proprietaire = maitre && componentOwner(maitre);
        if (proprietaire) await finir(proprietaire.id);
      }
    }
    modeles.set(id, await attente.calculer());
    enCours.delete(id);
  };
  for (const id of attentes.keys()) await finir(id);
}

/** Garde les origines techniques sans transmettre les règles d'usage du propriétaire. */
export function modeleDeLaSurface(direct: ContractPropertyModel, props: Record<string, ContractProp>, exposees: readonly PropExposee[], taillesDIcones: ReadonlySet<string> = new Set()): ModeleDeSurface {
  const origines: OrigineDeProp[] = [...direct.publicPropertyKeyByFigmaName].map(([figmaName, cle]) => ({ cle, figmaName }));
  for (const exposee of exposees) origines.push({ cle: exposee.cle, figmaName: exposee.figmaName, instanceId: exposee.instanceDeValeurId ?? exposee.instanceId });
  const definitions = copie(props);
  for (const prop of Object.values(definitions)) {
    if ('description' in prop) delete prop.description;
    if ('descriptions' in prop) delete prop.descriptions;
    if (prop.type === 'enum') delete prop.default;
  }
  return { props: definitions, origines, taillesDIcones };
}

/** Modèle du composant exporté et projection de ses props. */
export type ContractPropertySurface = {
  direct: ContractPropertyModel;
  props: Record<string, ContractProp>;
  publicPropertyKeyByFigmaName: ReadonlyMap<string, string>;
};

/**
 * Construit la surface des props propres d'un composant.
 *
 * Le modèle direct est construit avant la matrice de variants, qui en dépend :
 * le réutiliser évite une seconde extraction et le doublonnage de ses
 * diagnostics.
 */
export function buildContractPropertySurface(
  directDefinitions: ComponentPropertyDefinitions,
  warnings: string[] = [],
  directModel?: ContractPropertyModel,
): ContractPropertySurface {
  const direct = directModel ?? extractContractPropertyModel(directDefinitions, warnings);
  return {
    direct,
    props: direct.props,
    publicPropertyKeyByFigmaName: new Map(direct.publicPropertyKeyByFigmaName),
  };
}

/** Une instance exposée, la même d'un variant à l'autre. */
export type OccurrenceExposee = {
  id: string;
  /** Nom du calque dans le premier variant où elle est exposée. */
  calque: string;
  /** Le nom du composant (ou du jeu) que l'instance pose : celui que `estUneIconeCertaine` lit. */
  composant: string;
  modele: ModeleDeSurface;
  /** L'instance exposée, par id de variant. */
  parVariant: Map<string, InstanceNode>;
  /** Variants où cette instance existe, exposée ou non. */
  presentes: Set<string>;
  /** Variants où une instance du même composant existe sans qu'on sache si c'est celle-ci. */
  ambigus: Set<string>;
  identites: Set<string>;
};

/** Les instances exposées de chaque variant, rapprochées d'un variant à l'autre. */
export type ExpositionsLues = {
  variants: readonly ComponentNode[];
  occurrences: OccurrenceExposee[];
  /** L'occurrence de chaque instance exposée, par id d'instance. */
  parInstance: Map<string, OccurrenceExposee>;
};

/** Une prop de l'API d'un propriétaire qui vient d'une instance exposée : sa clé finale, et l'instance qui la porte dans un variant. */
export type PropExposee = {
  /** Clé finale de la prop dans le propriétaire. */
  cle: string;
  /** Nom Figma de la propriété sur l'instance exposée, avec son identifiant. */
  figmaName: string;
  /** Identifiant de l'instance exposée dans le variant, tel qu'il se lit dans ce variant. */
  instanceId: string;
  /** Instance terminale dans ce variant, quand la valeur traverse plusieurs expositions. */
  instanceDeValeurId?: string;
  variantId: string;
};

/** Origine d'une prop exposée : le calque de son instance, jamais un nom déduit de sa clé publique. */
export type OrigineDePropFixe = { cle: string; calque: string; taille: boolean };

const handleDe = (occurrence: OccurrenceExposee, figmaName: string) => `${occurrence.id}\u0000${figmaName}`;

/** Rang de chaque instance dans l'ordre du document, sans entrer dans une instance. */
function ordreDesInstances(racine: ComponentNode): Map<string, number> {
  const ordre = new Map<string, number>();
  const pile: SceneNode[] = [racine];
  while (pile.length > 0) {
    const noeud = pile.pop() as SceneNode;
    if (noeud !== racine && noeud.type === 'INSTANCE') ordre.set(noeud.id, ordre.size);
    if (noeud !== racine && noeud.type === 'INSTANCE') continue;
    let enfants: readonly SceneNode[] = [];
    try { enfants = 'children' in noeud ? champDuNoeud<readonly SceneNode[]>(noeud, 'children') : []; } catch { enfants = []; }
    for (let i = enfants.length - 1; i >= 0; i -= 1) pile.push(enfants[i]);
  }
  return ordre;
}

/** Le drapeau de l'instance est la seule lecture de son exposition. */
export function estUneInstanceExposee(instance: SceneNode): boolean {
  try {
    return champDuNoeud<boolean | undefined>(instance, 'isExposedInstance') === true;
  } catch { return false; }
}

/** Toutes les instances du variant, exposées ou non, sans traverser une autre instance : le filtre d'exposition revient aux appelants. */
function instancesDuVariant(variant: ComponentNode): InstanceNode[] {
  const rendues = new Map<string, InstanceNode>();
  const pile: SceneNode[] = [variant];
  while (pile.length > 0) {
    const noeud = pile.pop() as SceneNode;
    if (noeud !== variant && noeud.type === 'INSTANCE') {
      rendues.set(noeud.id, noeud);
      continue;
    }
    let enfants: readonly SceneNode[] = [];
    try { enfants = 'children' in noeud ? champDuNoeud<readonly SceneNode[]>(noeud, 'children') : []; } catch { enfants = []; }
    for (let i = enfants.length - 1; i >= 0; i -= 1) pile.push(enfants[i]);
  }
  return [...rendues.values()];
}

export function instancesExposeesDuVariant(variant: ComponentNode): InstanceNode[] {
  return instancesDuVariant(variant).filter(estUneInstanceExposee);
}

/**
 * Le chemin de slots qu'une vue exacte donne à `node` sous la racine du variant, ou `undefined` quand aucune vue ne le publie :
 * la descente d'`extractLayout`, suivie sur les seuls ancêtres du node. Un calque sous une feuille prend le chemin de la feuille.
 */
export function cheminPublie(
  variant: ComponentNode,
  node: SceneNode,
  composed: ComposedInstances,
  iconNames: ReadonlySet<string>,
): string[] | undefined {
  const lignee: SceneNode[] = [];
  let courant: BaseNode | null = node;
  while (courant && courant.id !== variant.id) {
    lignee.unshift(courant as SceneNode);
    courant = champDuNoeud<BaseNode | null>(courant, 'parent');
  }
  if (!courant) return undefined;
  const chemin: string[] = [];
  let parent: SceneNode = variant;
  for (const [rang, enfant] of lignee.entries()) {
    const slot = publishedSlots(parent, iconNames, composed).find((affecte) => affecte.child.id === enfant.id)?.slot;
    if (slot === undefined) return undefined;
    chemin.push(slot);
    if (enfant.id === node.id) return chemin;
    if (estUnePieceDeLArret(composed, enfant.id)) return undefined;
    if (!publishesChildren(enfant, iconNames, composed, rang + 1)) {
      return getAllNodes(enfant, [], composed).some((descendant) => descendant.id === node.id) ? chemin : undefined;
    }
    parent = enfant;
  }
  return undefined;
}

/** Composant, chemin des noms depuis la racine du variant et rang parmi les homonymes de chaque niveau. */
function identiteDe(instance: InstanceNode, proprietaireId: string, racine: ComponentNode): string {
  const niveaux: Array<[string, number]> = [];
  try {
    let courant: BaseNode | null = instance;
    while (courant && courant.id !== racine.id) {
      const parent: BaseNode | null = champDuNoeud<BaseNode | null>(courant, 'parent');
      const nom = champDuNoeud<string>(courant, 'name');
      const freres = parent && 'children' in parent ? champDuNoeud<readonly SceneNode[]>(parent, 'children') : [];
      let rang = 0;
      for (const frere of freres) {
        if (frere.id === courant.id) break;
        if (champDuNoeud<string>(frere, 'name') === nom) rang += 1;
      }
      niveaux.unshift([nom, rang]);
      courant = parent;
    }
  } catch {
    return `${proprietaireId}|${instance.id}`;
  }
  return JSON.stringify([proprietaireId, niveaux]);
}

/**
 * Lit les instances exposées de chaque variant et décide laquelle est la même
 * d'un variant à l'autre.
 *
 * Deux instances sont la même quand elles ont le même composant, le même
 * chemin de noms et le même rang parmi leurs homonymes. Sans cela, une
 * instance sans homologue exact est rapprochée seulement si elle est la seule
 * du composant des deux côtés. Sinon elle est ambiguë : aucun appariement par
 * ordre, par rang ou par apparence, la source du premier variant reste et une
 * perte le dit.
 */
export function lireLesExpositions(
  variants: readonly ComponentNode[],
  maitres: ReadonlyMap<string, ComponentNode>,
  surfaces: ReadonlyMap<string, ModeleDeSurface> = new Map(),
): ExpositionsLues {
  const occurrences: OccurrenceExposee[] = [];
  const parInstance = new Map<string, OccurrenceExposee>();
  const modeles = new Map<string, ModeleDeSurface>();
  const proprietaireDe = new Map<string, string>();
  const presentes = new Map<string, Array<{ proprietaire: string; identite: string }>>();

  for (const variant of variants) {
    const instances = instancesDuVariant(variant);
    presentes.set(variant.id, instances.flatMap((instance) => {
      const maitre = maitres.get(instance.id);
      const proprietaire = maitre ? componentOwner(maitre) : null;
      return proprietaire ? [{ proprietaire: proprietaire.id, identite: identiteDe(instance, proprietaire.id, variant) }] : [];
    }));
    const exposees = instances.filter(estUneInstanceExposee);
    const ordre = exposees.length > 1 ? ordreDesInstances(variant) : new Map<string, number>();
    const lues: Array<{ instance: InstanceNode; proprietaire: string; nomDuProprietaire: string; identite: string }> = [];
    for (const instance of [...exposees].sort((a, b) => (ordre.get(a.id) ?? Infinity) - (ordre.get(b.id) ?? Infinity))) {
      const maitre = maitres.get(instance.id);
      const proprietaire = maitre ? componentOwner(maitre) : null;
      if (!proprietaire) continue;
      if (proprietaire.id === componentOwner(variant)?.id) throw new Error('cycle-de-sources');
      if (!modeles.has(proprietaire.id)) {
        let definitions: ComponentPropertyDefinitions = {};
        try { definitions = champDuNoeud<ComponentPropertyDefinitions>(proprietaire, 'componentPropertyDefinitions') ?? {}; } catch { definitions = {}; }
        const direct = extractContractPropertyModel(definitions, []);
        modeles.set(proprietaire.id, surfaces.get(proprietaire.id) ?? modeleDeLaSurface(direct, direct.props, []));
      }
      lues.push({ instance, proprietaire: proprietaire.id, nomDuProprietaire: proprietaire.name, identite: identiteDe(instance, proprietaire.id, variant) });
    }

    const prises = new Set<OccurrenceExposee>();
    const sansHomologue: typeof lues = [];
    const creer = (lue: (typeof lues)[number]) => {
      const occurrence: OccurrenceExposee = {
        id: `occurrence-${occurrences.length}`,
        calque: lue.instance.name,
        composant: lue.nomDuProprietaire,
        get modele() { return surfaces.get(lue.proprietaire) ?? modeles.get(lue.proprietaire) as ModeleDeSurface; },
        parVariant: new Map([[variant.id, lue.instance]]),
        presentes: new Set(),
        ambigus: new Set(),
        identites: new Set([lue.identite]),
      };
      proprietaireDe.set(occurrence.id, lue.proprietaire);
      occurrences.push(occurrence);
      parInstance.set(lue.instance.id, occurrence);
    };
    const poser = (occurrence: OccurrenceExposee, lue: (typeof lues)[number]) => {
      prises.add(occurrence);
      occurrence.parVariant.set(variant.id, lue.instance);
      occurrence.identites.add(lue.identite);
      parInstance.set(lue.instance.id, occurrence);
    };
    const anterieures = [...occurrences];
    for (const lue of lues) {
      const homologue = anterieures.find((o) => !prises.has(o) && o.identites.has(lue.identite));
      if (homologue) poser(homologue, lue);
      else sansHomologue.push(lue);
    }
    for (const lue of sansHomologue) {
      const candidates = anterieures.filter((o) => !prises.has(o) && proprietaireDe.get(o.id) === lue.proprietaire);
      const memeProprietaire = sansHomologue.filter((autre) => autre.proprietaire === lue.proprietaire);
      if (candidates.length === 0) creer(lue);
      else if (candidates.length === 1 && memeProprietaire.length === 1) poser(candidates[0], lue);
      else for (const candidate of candidates) candidate.ambigus.add(variant.id);
    }
  }
  for (const occurrence of occurrences) {
    const proprietaire = proprietaireDe.get(occurrence.id);
    const seule = occurrences.filter((o) => proprietaireDe.get(o.id) === proprietaire).length === 1;
    for (const [variant, instances] of presentes) {
      const candidates = instances.filter((instance) => instance.proprietaire === proprietaire);
      if (candidates.some((instance) => occurrence.identites.has(instance.identite)) || (seule && candidates.length === 1)) {
        occurrence.presentes.add(variant);
      }
    }
  }
  return { variants, occurrences, parInstance };
}

/**
 * La clé provisoire d'une liaison qui vit sous une instance exposée, ou
 * `undefined` quand la liaison appartient au composant exporté.
 */
export function cleDeLOccurrence(
  expositions: ExpositionsLues,
): (node: SceneNode, figmaName: string) => string | undefined {
  return (node, figmaName) => {
    if (expositions.occurrences.length === 0) return undefined;
    try {
      let courant: BaseNode | null = champDuNoeud<BaseNode | null>(node, 'parent');
      while (courant) {
        const occurrence = expositions.parInstance.get(courant.id);
        if (occurrence) {
          const ancetres = new Set<string>();
          let porteur: BaseNode | null = node;
          while (porteur && porteur.id !== courant.id) {
            ancetres.add(porteur.id);
            porteur = champDuNoeud<BaseNode | null>(porteur, 'parent');
          }
          const candidates = occurrence.modele.origines.filter((candidate) => candidate.figmaName === figmaName);
          const parInstance = new Map(candidates.filter((candidate) => candidate.instanceId)
            .map((candidate) => [joindreNodeIds(courant!.id, candidate.instanceId!), candidate]));
          const origine = [...ancetres].map((id) => parInstance.get(id)).find((candidate) => candidate !== undefined)
            ?? candidates.find((candidate) => !candidate.instanceId);
          return origine ? handleDe(occurrence, origine.cle) : undefined;
        }
        courant = champDuNoeud<BaseNode | null>(courant, 'parent');
      }
    } catch { return undefined; }
    return undefined;
  };
}

const copie = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur));

function pousserUnePerte(canal: string[], point: PointACorriger, instance?: InstanceNode, variant?: ComponentNode): void {
  const message = phraseDe(point);
  canal.push(message);
  noterLesParties(canal, point);
  if (instance) noter(canal, message, { texte: point.titre, nodeId: instance.id, nodeIdDOrigine: variant?.id, calque: instance.name });
  else noterSansNode(canal, message, 'agrege-sur-la-matrice');
}

/**
 * Un axe est la taille de l'icône quand son nom est celui d'un axe de taille (`Size`, `NOMS_D_AXES.taille`, ou son nom français
 * `Taille` par `NOMS_D_AXES_FRANCAIS`, comme le lit le kit), quelle que soit l'écriture de ses valeurs (`16`, `24`) ; un nom que le
 * registre ne connaît pas se lit à ses valeurs, toutes des tailles (`semanticEnumName`).
 */
function estUnAxeDeTaille(figmaName: string, valeurs: readonly string[]): boolean {
  const forme = formeReconnue(sansSuffixeDePropriete(figmaName));
  const nom = Object.prototype.hasOwnProperty.call(NOMS_D_AXES_FRANCAIS, forme) ? formeReconnue(NOMS_D_AXES_FRANCAIS[forme]) : forme;
  return NOMS_D_AXES.taille.includes(nom) || semanticEnumName([...valeurs]) === 'size';
}

/**
 * L'instance exposée est une icône que le référentiel reconnaît (`estUneIconeCertaine`), lue comme le fait l'analyse d'Architect : le nom du
 * calque, le composant posé, la propriété d'échange d'instance et celle qui pilote la visibilité.
 */
function estUneIconeExposee(occurrence: OccurrenceExposee, instance: InstanceNode | undefined): boolean {
  let references: Record<string, unknown> = {};
  try { references = (instance ? champDuNoeud<Record<string, unknown> | undefined>(instance, 'componentPropertyReferences') : undefined) ?? {}; } catch { references = {}; }
  const layer: LayerPourLesDefinitions = {
    nom: occurrence.calque,
    type: 'INSTANCE',
    instanceDe: {
      nom: occurrence.composant,
      pilotee: typeof references.mainComponent === 'string' ? references.mainComponent : null,
      visibilitePar: typeof references.visible === 'string' ? references.visible : null,
    },
  };
  return estUneIconeCertaine(layer);
}

const entre = (noms: readonly string[]) => noms.map((nom) => `« ${nom} »`);

/**
 * La clé que prend, chez le propriétaire, la prop `cle` d'une instance exposée au slot `slotPath` : la clé de la pièce tant qu'aucune
 * prop propre ni instance précédente ne la tient, sinon le préfixe du slot, puis le plus petit suffixe entier libre à partir de 2.
 * Toute prop exposée, d'icône comprise, reçoit sa clé de cette règle.
 */
export function cleDUneProprieteExposee(prises: ReadonlySet<string>, slotPath: readonly string[], cle: string): string {
  if (!prises.has(cle)) return cle;
  const prefixee = normalizePropKey([...slotPath, cle].join('-'));
  let finale = prefixee;
  for (let suffixe = 2; prises.has(finale); suffixe += 1) finale = `${prefixee}${suffixe}`;
  return finale;
}

/** Dit au designer ce que le contrat perd quand une instance exposée manque ou bouge dans un variant ; `publiees` sont ses props gardées. */
function signalerLesPertesDExposition(
  occurrence: OccurrenceExposee,
  expositions: ExpositionsLues,
  { cheminDe, slotPath, instance, reference }: {
    cheminDe: (occurrence: OccurrenceExposee, variant: ComponentNode) => string[] | undefined;
    slotPath: readonly string[];
    instance: InstanceNode | undefined;
    reference: ComponentNode | undefined;
  },
  publiees: ReadonlyArray<{ readonly cle: string; readonly nom: string }>,
  warnings: string[],
): void {
  const sansExposition: string[] = [];
  const absentes: string[] = [];
  const deplaces: string[] = [];
  for (const variant of expositions.variants) {
    if (occurrence.ambigus.has(variant.id)) { deplaces.push(variant.name); continue; }
    if (!occurrence.parVariant.has(variant.id)) {
      (occurrence.presentes.has(variant.id) ? sansExposition : absentes).push(variant.name);
      continue;
    }
    const chemin = cheminDe(occurrence, variant);
    if (chemin && JSON.stringify(chemin) !== JSON.stringify(slotPath)) deplaces.push(variant.name);
  }
  if (absentes.length > 0 && publiees.length > 0) {
    const cible = absentes.length === 1 ? 'ce variant' : 'ces variants';
    const noms = entre(publiees.map(({ nom }) => nom));
    const liste = noms.length === 1 ? noms[0] : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`;
    const presentes = expositions.variants.filter((variant) => occurrence.presentes.has(variant.id));
    const manquantes = entre(absentes);
    const dans = manquantes.length === 1 ? manquantes[0] : `${manquantes.slice(0, -1).join(', ')} et ${manquantes[manquantes.length - 1]}`;
    pousserUnePerte(warnings, {
      titre: `« ${occurrence.calque} » n’est que dans ${presentes.length} ${presentes.length === 1 ? 'variant' : 'variants'} sur ${expositions.variants.length} : ${entre(presentes.map((variant) => variant.name)).join(', ')}.`,
      impact: `Dans ${dans}, ${noms.length === 1 ? 'la propriété exposée' : 'les propriétés exposées'} de « ${occurrence.calque} » (${liste}) ${noms.length === 1 ? 'n’a' : 'n’ont'} donc aucun effet.`,
      action: `Si c’est un oubli, ajoutez « ${occurrence.calque} » dans ${cible}, puis réexportez.`,
      famille: 'proprietes',
      contractPath: `props.${publiees[0].cle}`,
    }, instance, reference);
  }
  for (const { cle } of publiees) {
    if (sansExposition.length > 0) {
      pousserUnePerte(warnings, {
        titre: `L’instance « ${occurrence.calque} » n’est pas exposée dans les variants suivants :`,
        elements: entre(sansExposition),
        impact: `La propriété « ${cle} » ne peut pas piloter cette instance dans ces variants.`,
        action: 'Exposez cette instance dans chaque variant, puis réexportez.',
        famille: 'proprietes',
        contractPath: `props.${cle}`,
      });
    }
    if (deplaces.length > 0) {
      pousserUnePerte(warnings, {
        titre: `L’instance « ${occurrence.calque} » n’a pas la même place dans les variants suivants :`,
        elements: entre(deplaces),
        impact: `La propriété « ${cle} » garde la source du premier variant, qui peut ne pas désigner cette instance dans ces variants.`,
        action: 'Donnez à cette instance le même nom et la même place dans chaque variant, puis réexportez.',
        famille: 'proprietes',
        contractPath: `props.${cle}`,
      });
    }
  }
}

/**
 * Décide les clés des props exposées et les pose dans `props`, avec leur
 * `source`. Ce que le contrat perd se dit plus tard, par `signalerLesPertes` : seules les props que `@fixed` retire vraiment n'ont
 * aucune perte, et ce retrait attend les règles d'icône.
 *
 * Ordre : les props propres (déjà dans `props`), puis chaque occurrence dans
 * l'ordre de l'arbre. Une clé déjà prise reçoit le préfixe du slot de
 * l'instance, puis le plus petit suffixe libre à partir de 2.
 *
 * Rend la clé finale de chaque liaison, indexée par sa clé provisoire, le
 * geste qui dit les pertes, et pour chaque prop exposée l'instance qui la
 * porte dans chaque variant (`PropExposee`).
 */
export function poserLesProprietesExposees(
  props: Record<string, ContractProp>,
  expositions: ExpositionsLues,
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>,
  warnings: string[],
  // Les dépendances du relevé 14.0 : la source d'une instance exposée qui en est une nomme son contrat (`source.component`, §2.5).
  dependances: ReadonlyMap<string, { component: string }> = new Map(),
): { cles: Map<string, string>; signalerLesPertes: (retirees: ReadonlySet<string>) => void; posees: PropExposee[]; taillesDIcones: Set<string>; originesDeRegles: OrigineDePropFixe[] } {
  const cles = new Map<string, string>();
  const taillesDIcones = new Set<string>();
  const posees: PropExposee[] = [];
  const originesDeRegles: OrigineDePropFixe[] = [];
  const occurrencesPosees: Array<(retirees: ReadonlySet<string>) => void> = [];
  const prises = new Set(Object.keys(props));
  const cheminDe = (occurrence: OccurrenceExposee, variant: ComponentNode): string[] | undefined => {
    const instance = occurrence.parVariant.get(variant.id);
    return instance ? chemins.get(variant)?.get(instance.id) : undefined;
  };

  for (const occurrence of expositions.occurrences) {
    const reference = expositions.variants.find((variant) => cheminDe(occurrence, variant));
    const slotPath = reference ? cheminDe(occurrence, reference) : undefined;
    if (!slotPath) continue;
    const exposees: Array<{ cle: string; nom: string }> = [];
    const instanceDeReference = reference ? occurrence.parVariant.get(reference.id) : undefined;
    const component = instanceDeReference ? dependances.get(instanceDeReference.id)?.component : undefined;
    const origines = new Map(occurrence.modele.origines.map((origine) => [origine.cle, origine]));
    for (const [cle, { figmaName }] of origines) {
      const prop = occurrence.modele.props[cle];
      if (!prop) continue;
      const finale = cleDUneProprieteExposee(prises, slotPath, cle);
      prises.add(finale);
      definePropOn(props, finale, { ...copie(prop), source: { slotPath: [...slotPath], prop: cle, ...(component ? { component } : {}) } } as ContractProp);
      cles.set(handleDe(occurrence, cle), finale);
      // La taille d'une icône exposée suit celle du composant : aucune règle d'usage ne la réclame. Une taille que la pièce de l'occurrence
      // marquait déjà reste marquée chez son exposant.
      const axeDeTaille = prop.type === 'enum' && estUnAxeDeTaille(figmaName, prop.values);
      const estUneTaille = (axeDeTaille && estUneIconeExposee(occurrence, instanceDeReference))
        || occurrence.modele.taillesDIcones.has(cle);
      if (estUneTaille) taillesDIcones.add(finale);
      for (const [variantId, instance] of occurrence.parVariant) {
        for (const origine of occurrence.modele.origines.filter((candidate) => candidate.cle === cle)) {
          posees.push({ cle: finale, figmaName, instanceId: instance.id, variantId,
            ...(origine.instanceId ? { instanceDeValeurId: joindreNodeIds(instance.id, origine.instanceId) } : {}),
          });
        }
      }
      const origine = { cle: finale, calque: nomDIcone(occurrence.calque), taille: axeDeTaille || occurrence.modele.taillesDIcones.has(cle) };
      originesDeRegles.push(origine);
      exposees.push({ cle: finale, nom: sansSuffixeDePropriete(figmaName) });
    }
    occurrencesPosees.push((retirees) => {
      signalerLesPertesDExposition(occurrence, expositions, { cheminDe, slotPath, instance: instanceDeReference, reference },
        exposees.filter(({ cle }) => !retirees.has(cle)), warnings);
    });
  }
  return {
    cles,
    signalerLesPertes: (retirees) => { for (const signaler of occurrencesPosees) signaler(retirees); },
    posees, taillesDIcones, originesDeRegles,
  };
}

/** La raison qui interdit de fixer une prop exposée ; `null` désigne la surface commune au retrait et à la question d'Architect. */
export function refusDeProprieteFixe(prop: ContractProp, cible: string, runtimeProps: ReadonlySet<string>): 'propre' | 'type' | 'icone' | null {
  if (!prop.source) return 'propre';
  if (prop.type !== 'enum' && prop.type !== 'instance-swap') return 'type';
  return runtimeProps.has(cible) ? 'icone' : null;
}

/**
 * Calcule les props exposées que `@fixed` ou `@icons` fixent, sans modifier la surface ni les règles.
 *
 * Le designer expose une instance pour changer son glyphe, et Figma remonte toutes ses props sur l'hôte, taille comprise. La règle
 * dit que l'une d'elles n'appartient pas à l'API de l'hôte : sa valeur reste celle que chaque variante pose, lue au renvoi de
 * l'instance. Seule une prop qu'une instance exposée apporte (`source`), axe de variante ou échange d'instance, peut être fixée.
 *
 * Une cible qui ne remplit pas cette condition, une cible absente, une cible répétée et une cible que la règle `@icons` d'une icône
 * modifiable désigne comme prop d'échange (`runtimeProps`) reçoivent un warning, et la prop reste publiée : retirer sur une règle
 * contestable ferait disparaître une API sans que le designer l'ait voulu. Aucune déduction : une taille égale dans tous les variants
 * ne se retire pas sans règle.
 */
export function calculerLesPropsFixes(
  props: Readonly<Record<string, ContractProp>>,
  cibles: readonly string[],
  runtimeProps: ReadonlySet<string>,
  icones: readonly IconRule[] = [],
  origines: readonly OrigineDePropFixe[] = [],
  taillesDesIcones: readonly IconRule[] = [],
): { retirees: string[]; warnings: PointACorriger[] } {
  const retirees: string[] = [];
  const warnings: PointACorriger[] = [];
  const refusees = new Set<string>();
  const fixesDIcones = new Set<string>();
  const modifiables = new Map<string, { nom: string; taille: boolean }>();
  for (const origine of origines) {
    const prop = props[origine.cle];
    if (!prop?.source) continue;
    const taille = origine.taille && prop.type === 'enum';
    for (const regle of (taille ? taillesDesIcones : icones).filter(({ iconName }) => iconName === origine.calque)) {
      if (!taille && prop.type !== 'instance-swap') continue;
      const politique = regle.policy;
      if (politique === 'strict') fixesDIcones.add(origine.cle);
      if (politique === 'modifiable') modifiables.set(origine.cle, { nom: regle.iconName, taille });
    }
  }
  for (const cible of new Set(cibles)) {
    const refus = (manque: string, action: string) => {
      refusees.add(cible);
      warnings.push(pointDe(`Règle @fixed « ${cible} »`, {
        famille: 'regles',
        manque,
        impact: 'La règle n’est pas appliquée : la propriété reste publiée.',
        action,
      }));
    };
    const prop = propByName(props, cible);
    const motif = prop ? refusDeProprieteFixe(prop, cible, runtimeProps) : null;
    if (cibles.filter((autre) => autre === cible).length > 1) {
      refus('elle apparaît deux fois.', 'Ne gardez qu’une règle pour cette propriété, puis réexportez.');
    } else if (!prop) {
      refus('le composant n’a aucune propriété de ce nom.', 'Vérifiez l’orthographe dans le layer « prop » de la règle, puis réexportez.');
    } else if (motif === 'propre') {
      refus('cette propriété est celle du composant, et non celle d’une instance exposée.',
        'Supprimez la règle, ou visez une propriété que l’instance exposée remonte, puis réexportez.');
    } else if (motif === 'type') {
      refus('elle ne vise ni un axe de variantes ni un échange d’instance.',
        'Supprimez la règle, ou visez l’axe ou l’échange de l’instance exposée, puis réexportez.');
    } else if (motif === 'icone') {
      refus('une règle @icons la désigne comme le remplacement d’une icône modifiable.',
        'Passez cette icône en « strict », ou supprimez la règle @fixed, puis réexportez.');
    } else if (modifiables.get(cible)?.taille) {
      refus(`la règle @icons « ${modifiables.get(cible)!.nom} » déclare sa taille modifiable.`,
        `Supprimez la règle @fixed, ou rendez visible seulement « ${CALQUES_DU_KIT_DE_REGLES.tailleStricte} » au lieu de « ${CALQUES_DU_KIT_DE_REGLES.tailleModifiable} » dans cette règle @icons, puis réexportez.`);
    } else {
      retirees.push(cible);
    }
  }
  for (const cle of fixesDIcones) {
    if (!refusees.has(cle) && !modifiables.has(cle) && !runtimeProps.has(cle) && !retirees.includes(cle)) retirees.push(cle);
  }
  return { retirees, warnings };
}

/** Retire les props décidées par le calcul commun ; les appelants retirent leurs liaisons et leurs valeurs avec les clés rendues. */
export function retirerLesPropsFixes(
  props: Record<string, ContractProp>,
  cibles: readonly string[],
  runtimeProps: ReadonlySet<string>,
  warnings: string[],
  decision = calculerLesPropsFixes(props, cibles, runtimeProps),
): string[] {
  for (const point of decision.warnings) warnings.push(noterLesParties(warnings, point));
  for (const cle of decision.retirees) delete props[cle];
  return decision.retirees;
}

/** Remplace les clés provisoires des liaisons et des valeurs appliquées ; une clé sans prop publiée disparaît. */
export function reecrireLesCles(
  liaisons: Array<{ prop: string }>,
  appliquees: Map<string, Record<string, string | boolean>>,
  cles: ReadonlyMap<string, string>,
): Array<{ prop: string }> {
  const sortie: Array<{ prop: string }> = [];
  for (const liaison of liaisons) {
    if (!liaison.prop.includes('\u0000')) { sortie.push(liaison); continue; }
    const finale = cles.get(liaison.prop);
    if (finale) { liaison.prop = finale; sortie.push(liaison); }
  }
  for (const [variant, valeurs] of appliquees) {
    const renommees: Record<string, string | boolean> = {};
    for (const [cle, valeur] of Object.entries(valeurs)) {
      if (!cle.includes('\u0000')) { definePropOn(renommees as never, cle, valeur as never); continue; }
      const finale = cles.get(cle);
      if (finale) definePropOn(renommees as never, finale, valeur as never);
    }
    appliquees.set(variant, renommees);
  }
  return sortie;
}
