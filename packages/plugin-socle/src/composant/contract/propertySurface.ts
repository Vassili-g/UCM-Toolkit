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
import type { PublishedNodePaths } from './extractLayout';
import {
  definePropOn,
  extractContractPropertyModel,
  normalizePropKey,
} from './parsers';
import type { ContractPropertyModel } from './parsers';
import { noterLesParties, noterSansNode, phraseDe } from './localisation';
import type { PointACorriger } from './localisation';
import { champDuNoeud } from './porteeDAnalyse';
import type { ContractProp } from '@ucm-kit/core/format';
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';

type OrigineDeProp = { cle: string; figmaName: string; instanceId?: string };
export type ModeleDeSurface = { props: Record<string, ContractProp>; origines: OrigineDeProp[] };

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
export function modeleDeLaSurface(direct: ContractPropertyModel, props: Record<string, ContractProp>, exposees: readonly PropExposee[]): ModeleDeSurface {
  const origines: OrigineDeProp[] = [...direct.publicPropertyKeyByFigmaName].map(([figmaName, cle]) => ({ cle, figmaName }));
  for (const exposee of exposees) origines.push({ cle: exposee.cle, figmaName: exposee.figmaName, instanceId: exposee.instanceDeValeurId ?? exposee.instanceId });
  const definitions = copie(props);
  for (const prop of Object.values(definitions)) {
    if ('description' in prop) delete prop.description;
    if ('descriptions' in prop) delete prop.descriptions;
    if (prop.type === 'enum') delete prop.default;
  }
  return { props: definitions, origines };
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
  modele: ModeleDeSurface;
  /** L'instance exposée, par id de variant. */
  parVariant: Map<string, InstanceNode>;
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

/**
 * Vrai si cette instance est exposée : elle porte `isExposedInstance`, ou le variant qui la pose la liste dans `exposedInstances`.
 * C'est la seule lecture de l'exposition : la surface des props, la file des pièces et les occurrences l'appellent toutes. Un
 * `ComponentNode` ne porte pas `exposedInstances` dans l'API de Figma (le champ est celui de `InstanceNode`), et la capture d'un
 * vrai document n'en rend aucun sur ses composants alors que leurs instances portent le drapeau : le drapeau est donc la lecture
 * qui tient dans un vrai fichier. Sans `variant`, seul le drapeau compte (une occurrence copiée dans une autre instance).
 */
export function estUneInstanceExposee(instance: SceneNode, variant?: ComponentNode): boolean {
  try {
    if (champDuNoeud<boolean | undefined>(instance, 'isExposedInstance') === true) return true;
  } catch { /* lecture refusée : le drapeau n'est pas lu */ }
  if (!variant) return false;
  try {
    return (champDuNoeud<readonly InstanceNode[] | undefined>(variant, 'exposedInstances') ?? []).some(({ id }) => id === instance.id);
  } catch { return false; }
}

/**
 * Les instances que le variant expose : celles que `exposedInstances` liste, et chaque instance exposée sans passer par une autre
 * instance (`estUneInstanceExposee`).
 */
export function instancesExposeesDuVariant(variant: ComponentNode): InstanceNode[] {
  const rendues = new Map<string, InstanceNode>();
  try {
    for (const instance of champDuNoeud<readonly InstanceNode[] | undefined>(variant, 'exposedInstances') ?? []) rendues.set(instance.id, instance);
  } catch { /* le champ manque sur un ComponentNode de Figma */ }
  const pile: SceneNode[] = [variant];
  while (pile.length > 0) {
    const noeud = pile.pop() as SceneNode;
    if (noeud !== variant && noeud.type === 'INSTANCE') {
      if (estUneInstanceExposee(noeud)) rendues.set(noeud.id, noeud);
      continue;
    }
    let enfants: readonly SceneNode[] = [];
    try { enfants = 'children' in noeud ? champDuNoeud<readonly SceneNode[]>(noeud, 'children') : []; } catch { enfants = []; }
    for (let i = enfants.length - 1; i >= 0; i -= 1) pile.push(enfants[i]);
  }
  return [...rendues.values()];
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

  for (const variant of variants) {
    const exposees = instancesExposeesDuVariant(variant);
    const ordre = exposees.length > 1 ? ordreDesInstances(variant) : new Map<string, number>();
    const lues: Array<{ instance: InstanceNode; proprietaire: string; identite: string }> = [];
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
      lues.push({ instance, proprietaire: proprietaire.id, identite: identiteDe(instance, proprietaire.id, variant) });
    }

    const prises = new Set<OccurrenceExposee>();
    const sansHomologue: typeof lues = [];
    const creer = (lue: (typeof lues)[number]) => {
      const occurrence: OccurrenceExposee = {
        id: `occurrence-${occurrences.length}`,
        calque: lue.instance.name,
        get modele() { return surfaces.get(lue.proprietaire) ?? modeles.get(lue.proprietaire) as ModeleDeSurface; },
        parVariant: new Map([[variant.id, lue.instance]]),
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

function pousserUnePerte(canal: string[], point: PointACorriger): string {
  const message = phraseDe(point);
  canal.push(message);
  noterLesParties(canal, point);
  return noterSansNode(canal, message, 'agrege-sur-la-matrice');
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

/**
 * Décide les clés des props exposées et les pose dans `props`, avec leur
 * `source`, puis dit ce que le contrat perd.
 *
 * Ordre : les props propres (déjà dans `props`), puis chaque occurrence dans
 * l'ordre de l'arbre. Une clé déjà prise reçoit le préfixe du slot de
 * l'instance, puis le plus petit suffixe libre à partir de 2.
 *
 * Rend la clé finale de chaque liaison, indexée par sa clé provisoire, les
 * messages de perte à ranger dans la projection, et pour chaque prop exposée
 * l'instance qui la porte dans chaque variant (`PropExposee`).
 */
export function poserLesProprietesExposees(
  props: Record<string, ContractProp>,
  expositions: ExpositionsLues,
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>,
  warnings: string[],
  // Les dépendances du relevé 14.0 : la source d'une instance exposée qui en est une nomme son contrat (`source.component`, §2.5).
  dependances: ReadonlyMap<string, { component: string }> = new Map(),
): { cles: Map<string, string>; pertes: string[]; posees: PropExposee[] } {
  const cles = new Map<string, string>();
  const posees: PropExposee[] = [];
  const pertes: string[] = [];
  const prises = new Set(Object.keys(props));
  const cheminDe = (occurrence: OccurrenceExposee, variant: ComponentNode): string[] | undefined => {
    const instance = occurrence.parVariant.get(variant.id);
    return instance ? chemins.get(variant)?.get(instance.id) : undefined;
  };

  for (const occurrence of expositions.occurrences) {
    const reference = expositions.variants.find((variant) => cheminDe(occurrence, variant));
    const slotPath = reference ? cheminDe(occurrence, reference) : undefined;
    if (!slotPath) continue;
    const publiees: string[] = [];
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
      for (const [variantId, instance] of occurrence.parVariant) {
        for (const origine of occurrence.modele.origines.filter((candidate) => candidate.cle === cle)) {
          posees.push({ cle: finale, figmaName, instanceId: instance.id, variantId,
            ...(origine.instanceId ? { instanceDeValeurId: joindreNodeIds(instance.id, origine.instanceId) } : {}),
          });
        }
      }
      publiees.push(finale);
    }

    const sansExposition: string[] = [];
    const deplaces: string[] = [];
    for (const variant of expositions.variants) {
      if (occurrence.ambigus.has(variant.id)) { deplaces.push(variant.name); continue; }
      if (!occurrence.parVariant.has(variant.id)) { sansExposition.push(variant.name); continue; }
      const chemin = cheminDe(occurrence, variant);
      if (chemin && JSON.stringify(chemin) !== JSON.stringify(slotPath)) deplaces.push(variant.name);
    }
    for (const cle of publiees) {
      if (sansExposition.length > 0) {
        pertes.push(pousserUnePerte(warnings, {
          titre: `L’instance « ${occurrence.calque} » n’est pas exposée dans les variants suivants :`,
          elements: entre(sansExposition),
          impact: `La propriété « ${cle} » ne peut pas piloter cette instance dans ces variants.`,
          action: 'Exposez cette instance dans chaque variant, puis réexportez.',
          famille: 'proprietes',
          contractPath: `props.${cle}`,
        }));
      }
      if (deplaces.length > 0) {
        pertes.push(pousserUnePerte(warnings, {
          titre: `L’instance « ${occurrence.calque} » n’a pas la même place dans les variants suivants :`,
          elements: entre(deplaces),
          impact: `La propriété « ${cle} » garde la source du premier variant, qui peut ne pas désigner cette instance dans ces variants.`,
          action: 'Donnez à cette instance le même nom et la même place dans chaque variant, puis réexportez.',
          famille: 'proprietes',
          contractPath: `props.${cle}`,
        }));
      }
    }
  }
  return { cles, pertes, posees };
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
