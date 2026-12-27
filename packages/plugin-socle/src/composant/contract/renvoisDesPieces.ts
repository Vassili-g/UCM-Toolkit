/**
 * Les renvois des occurrences de pièce (forme 15.0, §2.4), relevés sur le dessin.
 *
 * Un propriétaire (l'hôte ou une pièce) a un renvoi par slot `piece` de la structure 15.0 de chacun de ses variants. Le renvoi dit
 * quelle instance pose la pièce, quelle variante elle montre (`variant`, le `nodeId` du maître de l'instance), et décrit
 * l'occurrence entière : sa vue, sa feuille de couleurs et les renvois des pièces qu'elle contient. Il ne reprend rien de la
 * variante citée.
 *
 * Tout se lit sur l'instance, jamais sur son maître : un échange d'instance, une surcharge ou une propriété posée par l'hôte
 * changent ce que l'instance montre. Un renvoi imbriqué cite donc la variante que l'instance imbriquée montre dans cette
 * occurrence, et le maître intermédiaire, qui pose la sienne dans son propre variant, a ses propres renvois : l'écart des deux
 * est ce que la résolution du kit lit (§2.12, étape 5).
 *
 * `values` dit ce que l'hôte pose à l'occurrence parmi les booléens et les échanges de l'API de la pièce (§2.4). Le relevé lit les
 * valeurs sur l'instance et sur ses instances exposées (`proprietes`) ; les clés publiques de la pièce n'existent qu'après son
 * analyse, qui suit celle de l'hôte, et `proprietesDesPieces.ts` pose `values` à ce moment.
 *
 * Un `SLOT` de la pièce que l'hôte remplit dans l'occurrence reçoit une perte (§2.9, §2.11), rangée dans `pertes` du renvoi : le
 * remplissage n'a aucun équivalent dans les messages de l'hôte, donc la perte ne passe par aucun canal de messages. Le contenu
 * par défaut d'un `SLOT` de l'hôte n'en reçoit aucune : le parcours général y trouve ses pièces, et chacune a son renvoi.
 *
 * `echantillon` garde les seuls écarts de contenu indicatif de l'occurrence (§2.10) : `echantillonsDesPieces.ts` le pose avec `values`,
 * quand l'analyse de la pièce citée existe. `instance` et `textes` lui donnent l'occurrence et les textes de propriété qu'elle porte.
 *
 * La vue de l'occurrence est celle que le contrat publie : structure, feuille de couleurs, dépendances, typographie et effets, relevés
 * par les extracteurs d'une variante. Les icônes se placent à l'assemblage, d'après les règles de la pièce.
 * Le contenu d'un `SLOT` rempli sort de ce relevé (§2.9) : le `SLOT` reste un calque de la vue, sans enfant, et sa perte est rangée
 * dans `pertes`.
 *
 * `assemblageDesPieces.ts` range ces renvois dans `pieces`.
 */
import type {
  ChildStructure,
  ComposedDependency,
  EffectStyleDefinition,
  EffectStyleUse,
  ExtractedContractVariant,
  PieceSample,
  TextStyleDefinition,
  TextStyleUse,
} from '@ucm-kit/core/format';
import type { TokenResolver } from '../variables';
import { retirerLesConstatsAbsents } from './localisation';
import { effetsOmisDuCalque, extractEffectStyles } from './effectStyles';
import type { EffectCarrier } from './effectStyles';
import { avecArretAuxPieces, avecLeContenuCoupe, getAllNodes, sansLArretDe } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import { extractLayout, placedDependenciesFromTree } from './extractLayout';
import type { PublishedNodePaths } from './extractLayout';
import { getSlotTokens } from './extractVariantTokens';
import { couleursDesDependances, joindreLesCouleursDesDependances } from './extractSlotTokens';
import type { PerteDePeinture } from './extractSlotTokens';
import type { VariantTokenLeaves } from './extractVariantTokens';
import { extractVariantTypography } from './extractVariantTypography';
import { componentOwner, ownerComponentName } from './composedComponents';
import { calquesDePublication, localisationsDe, partiesDe, phraseDe, pointDe, reporterLocalisations, sujetSansNode } from './localisation';
import { enfantsDe, champDuNoeud, respirerSiBesoin } from './porteeDAnalyse';
import { estUneInstanceExposee } from './propertySurface';
import { proprietesDeLInstance } from './proprietesDeLInstance';
import { opacitesDesVariables } from './opacitesDesVariables';
import { destinationsDisparues, donnees3dEtTemporellesNonPortees, grillesDesContraintes, reglagesVisuelsNonPortes } from './unsupportedProperties';
import { layoutConstraints } from './flexLayout';
import { signature } from './compactVariants';

/** Une perte propre à une occurrence : une donnée du dessin qui manque au contrat portable (§2.11). */
export type PerteDeRenvoi = {
  code: 'UCM_PORTABLE_PROJECTION_WARNING';
  severity: 'warning';
  /** La phrase que `meta.diagnostics` publiera : le `SLOT`, la pièce interne et le geste du designer. */
  message: string;
  /** Clé de l'entrée de `pieces` dont le `SLOT` est rempli. */
  piece: string;
  /** Le nom Figma du `SLOT`. */
  slot: string;
  /** L'identifiant du `SLOT` dans le document, celui de l'occurrence compris. */
  nodeId: string;
  /** L'adresse du `SLOT` dans la vue de l'occurrence ; absente quand la vue ne le publie pas comme slot. */
  slotPath?: string[];
};

/**
 * Une valeur que l'occurrence change et que le contrat ne publie pas (§2.11) : la largeur d'un contour, ou le mode de variables qu'elle
 * force. Le moteur ne la relève que si elle diffère de la variante citée ; le texte se compose à la publication (`pertesDesPieces.ts`).
 */
export type PerteDeValeur = {
  lectureRefusee?: true;
  /** La propriété de l'API Figma qui manque : `strokeWeight` ou `explicitVariableModes`. */
  propriete: string;
  /** Le type d'effet de Figma que la propriété décrit (`NOISE`), pour un effet que le contrat n'écrit pas. */
  effet?: string;
  nodeId: string;
  /** Le nom du calque qui porte la valeur. */
  calque: string;
  /** L'adresse du calque dans la vue de l'occurrence ; absente quand la vue ne le publie pas comme slot. */
  slotPath?: string[];
  /** La phrase de la perte, quand elle ne se dérive pas de la propriété et de l'adresse. */
  message?: string;
};

/** Le renvoi d'une occurrence, tel que le moteur le relève avant l'assemblage de `pieces`. */
export type RenvoiDePiece = {
  /** Chemin du slot `piece` dans la structure 15.0 du composant qui pose, ou relatif à la racine de l'occurrence parente. */
  slotPath: string[];
  /** Identifiant de l'instance posée. Celui d'une instance imbriquée enchaîne ceux de ses parents. */
  nodeId: string;
  /** Clé de l'entrée de `pieces` que le slot nomme. */
  piece: string;
  /** `nodeId` de la variante que l'instance montre : le maître effectif, échange compris. */
  variant: string;
  /** La vue exacte de l'occurrence, arrêtée aux pièces qu'elle contient. Ses chemins sont relatifs à sa racine. */
  structure: ExtractedContractVariant['structure'];
  /** Le chemin de chaque node publié par `structure`. */
  chemins: PublishedNodePaths;
  /** Les couleurs que l'occurrence peint, dont aucune ne vient d'une pièce qu'elle contient. Les clés ne sont pas décidées. */
  feuille: VariantTokenLeaves;
  /** Les dépendances que la vue de l'occurrence place. */
  composes: ComposedDependency[];
  /** Un renvoi par slot `piece` de la vue, complet comme le renvoi parent. */
  pieces: RenvoiDePiece[];
  /**
   * Les booléens et les échanges posés sur l'instance et sur ses instances exposées, par identifiant d'instance puis par nom
   * Figma de la propriété. Un échange vaut le nom du composant placé, et manque quand ce composant ne se lit pas.
   */
  proprietes: ReadonlyMap<string, Readonly<Record<string, string | boolean>>>;
  /**
   * Ce que l'hôte pose à l'occurrence : une clé par booléen ou échange de l'API de la pièce, aux clés publiques de la pièce, valeur
   * par défaut comprise. Absent quand l'API n'en a aucun. Jamais un axe, que la variante citée dit.
   */
  values?: Record<string, string | boolean>;
  /** Les `SLOT` que l'hôte remplit dans cette occurrence, dans l'ordre de l'arbre ; vide sans `SLOT` rempli. */
  pertes: PerteDeRenvoi[];
  /** Les valeurs que l'occurrence change sans que le contrat les publie, contour d'abord, puis modes forcés (`modesForces.ts`). */
  pertesDeValeur: PerteDeValeur[];
  /** Les noms d'icône qui arrêtent la vue de l'occurrence : son échantillon s'arrête aux mêmes calques. */
  nomsDIcone: ReadonlySet<string>;
  /** L'instance de l'occurrence, dont l'échantillon se lit après l'analyse de la pièce citée. */
  instance: SceneNode;
  /** Les propriétés `TEXT` posées sur l'instance et sur ses instances exposées, par identifiant d'instance puis par nom Figma. */
  textes: ReadonlyMap<string, Readonly<Record<string, string>>>;
  /**
   * Ce que l'occurrence change du contenu indicatif de la variante citée : textes de propriété que l'hôte n'expose pas, textes saisis,
   * usage des dépendances, écarts des occurrences intérieures. Absent sans écart, jamais vide ; une couleur ou une mise en page n'en
   * est pas un. Posé après l'analyse de la pièce citée, comme `values`.
   */
  echantillon?: PieceSample;
  /** Les usages de styles de texte de la vue, aux chemins de la vue. */
  typographie: TextStyleUse[];
  /** Les styles de texte que `typographie` cite, aux clés de ce relevé : l'assemblage les réunit avec ceux des autres vues. */
  stylesDeTexte: Record<string, TextStyleDefinition>;
  /** Les usages de styles d'effet de la vue. */
  effets: EffectStyleUse[];
  /** Les styles d'effet que `effets` cite, aux clés de ce relevé. */
  stylesDEffet: Record<string, EffectStyleDefinition>;
  /** Les couleurs que l'occurrence pose dans ses dépendances sans pouvoir les publier (D3) ; vide sans dépendance. */
  pertesDePeinture: PerteDePeinture[];
};

type Contexte = {
  /** Le relevé qui arrête le parcours aux pièces. */
  arret: ComposedInstances;
  /** Le canal de messages de l'hôte : les calques d'une pièce que l'hôte pose s'y disent, comme ceux de l'hôte. */
  canal: string[];
  /** Les noms d'icône que les règles de l'hôte désignent : un dessin qu'elles nomment n'est pas un dessin non déclaré. */
  nomsDeLHote: ReadonlySet<string>;
  maitres: ReadonlyMap<string, ComponentNode>;
  resolver: TokenResolver;
  /** Les noms d'icône du propriétaire dont l'occurrence se lit : ceux de l'hôte, puis ceux de chaque pièce qu'on descend. */
  iconNames: ReadonlySet<string>;
  /** Les noms d'icône que les règles de chaque pièce déclarent, par identifiant de son propriétaire. */
  nomsPropres: ReadonlyMap<string, ReadonlySet<string>>;
  /** Le variant du propriétaire qui pose l'instance lue : absent pour une occurrence copiée dans une autre. */
  variant?: ComponentNode;
};

/** Les instances que l'instance expose, à toute profondeur. Une lecture refusée donne une liste vide. */
function instancesExposees(instance: InstanceNode): InstanceNode[] {
  let exposees: readonly InstanceNode[] = [];
  try { exposees = champDuNoeud<readonly InstanceNode[] | undefined>(instance, 'exposedInstances') ?? []; } catch { exposees = []; }
  return exposees.flatMap((exposee) => [exposee, ...instancesExposees(exposee)]);
}

/**
 * L'instance que la propriété d'échange pilote : le premier calque sous `portee` qui la nomme dans `mainComponent`. Le relevé ne
 * descend pas sous une instance, dont les liaisons appartiennent à son composant.
 */
function instanceDeLEchange(portee: InstanceNode, figmaName: string): InstanceNode | undefined {
  const pile: SceneNode[] = [portee];
  while (pile.length > 0) {
    const noeud = pile.pop() as SceneNode;
    if (noeud !== portee && noeud.type === 'INSTANCE') {
      let reference: string | undefined;
      try { reference = champDuNoeud<SceneNode['componentPropertyReferences']>(noeud, 'componentPropertyReferences')?.mainComponent; } catch { reference = undefined; }
      if (reference === figmaName) return noeud;
      continue;
    }
    let enfants: readonly SceneNode[] = [];
    try { enfants = 'children' in noeud ? champDuNoeud<readonly SceneNode[]>(noeud, 'children') : []; } catch { enfants = []; }
    for (let i = enfants.length - 1; i >= 0; i -= 1) pile.push(enfants[i]);
  }
  return undefined;
}

/** Les propriétés `TEXT` d'une instance, par nom Figma. */
function textesPoses(instance: InstanceNode, maitres: ReadonlyMap<string, ComponentNode>): Record<string, string> {
  const textes: Record<string, string> = {};
  for (const [nom, propriete] of Object.entries(proprietesDeLInstance(instance, maitres.get(instance.id)))) {
    if (propriete.type === 'TEXT' && typeof propriete.value === 'string') Object.defineProperty(textes, nom, { value: propriete.value, enumerable: true, writable: true, configurable: true });
  }
  return textes;
}

/** Les booléens et les échanges d'une instance. Un axe ou un texte n'en fait pas partie (§2.4) ; les textes ont leur relevé. */
function proprietesPosees(instance: InstanceNode, maitres: ReadonlyMap<string, ComponentNode>): Record<string, string | boolean> {
  const posees: Record<string, string | boolean> = {};
  const poser = (nom: string, valeur: string | boolean) => Object.defineProperty(posees, nom, { value: valeur, enumerable: true, writable: true, configurable: true });
  for (const [nom, propriete] of Object.entries(proprietesDeLInstance(instance, maitres.get(instance.id)))) {
    if (propriete.type === 'BOOLEAN' && typeof propriete.value === 'boolean') poser(nom, propriete.value);
    if (propriete.type !== 'INSTANCE_SWAP') continue;
    // `componentProperties` rend l'identifiant du composant placé, que le contrat ne publie jamais : le nom vient du maître de
    // l'instance liée, comme dans l'échantillon. Un échange qu'on ne sait pas nommer est omis, jamais deviné.
    const cible = instanceDeLEchange(instance, nom);
    const maitre = cible ? maitres.get(cible.id) : undefined;
    if (maitre) poser(nom, ownerComponentName(maitre));
  }
  return posees;
}

/** Les propriétés posées sur l'occurrence et sur chacune de ses instances exposées. */
function releverLesProprietes(instance: SceneNode, maitres: ReadonlyMap<string, ComponentNode>): Map<string, Record<string, string | boolean>> {
  const proprietes = new Map<string, Record<string, string | boolean>>();
  if (instance.type !== 'INSTANCE') return proprietes;
  for (const porteuse of [instance, ...instancesExposees(instance)]) proprietes.set(porteuse.id, proprietesPosees(porteuse, maitres));
  return proprietes;
}

/** Les propriétés `TEXT` posées sur l'occurrence et sur chacune de ses instances exposées. */
function releverLesTextes(instance: SceneNode, maitres: ReadonlyMap<string, ComponentNode>): Map<string, Record<string, string>> {
  const textes = new Map<string, Record<string, string>>();
  if (instance.type !== 'INSTANCE') return textes;
  for (const porteuse of [instance, ...instancesExposees(instance)]) textes.set(porteuse.id, textesPoses(porteuse, maitres));
  return textes;
}

/** Retire le préfixe I de l'identifiant d'une copie. */
export const sansI = (id: string): string => id.replace(/^I/, '');

/** Les renvois d'une liste et, sous eux, leurs renvois intérieurs. */
export const aplatir = (renvois: readonly RenvoiDePiece[]): RenvoiDePiece[] => renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);

/**
 * L'identifiant, dans le maître de l'instance, du calque que l'instance copie ; absent quand ce n'est pas une copie. Un calque
 * d'une instance imbriquée est lui-même une copie dans le maître : `I3:1;4:2;5:3` y vaut `I4:2;5:3`, et `I3:1;4:2` y vaut `4:2`.
 */
function idDansLeMaitre(instance: SceneNode, noeud: SceneNode): string | undefined {
  return idDansLeMaitreDe(instance.id, noeud.id);
}

/** `idDansLeMaitre` sur les identifiants : celui de l'instance, celui du calque qu'elle copie. */
export function idDansLeMaitreDe(instance: string, noeud: string): string | undefined {
  const prefixe = `${sansI(instance)};`;
  const reste = sansI(noeud);
  if (!reste.startsWith(prefixe)) return undefined;
  const id = reste.slice(prefixe.length);
  return id.includes(';') ? `I${id}` : id;
}

/**
 * Vrai si l'hôte a mis dans ce `SLOT` un contenu qui n'est pas celui du maître : un enfant ajouté, retiré ou déplacé. Le contenu
 * d'origine d'une instance a les identifiants `I<instance>;<enfant du maître>`, dans l'ordre du maître. Sans le `SLOT` du maître,
 * un enfant dont l'identifiant n'est pas celui d'une copie suffit.
 */
async function leSlotEstRempli(instance: SceneNode, slot: SceneNode): Promise<boolean> {
  const enfants = enfantsDe(slot).map(({ id }) => id);
  const idDuSlot = idDansLeMaitre(instance, slot);
  const maitre = idDuSlot === undefined ? null : await figma.getNodeByIdAsync(idDuSlot).catch(() => null);
  if (maitre) {
    const attendus = enfantsDe(maitre).map(({ id }) => `I${sansI(instance.id)};${sansI(id)}`);
    return enfants.length !== attendus.length || enfants.some((id, rang) => id !== attendus[rang]);
  }
  const copie = slot.id.slice(0, slot.id.lastIndexOf(';') + 1);
  return enfants.some((id) => copie === '' || !id.startsWith(copie));
}

/**
 * Les `SLOT` que l'hôte remplit dans la vue de l'occurrence, pièces et dépendances de la vue exclues. Un `SLOT` qui vit dans le
 * contenu d'un autre `SLOT` rempli n'en fait pas partie : ce contenu sort de la vue (§2.9) avec tout ce qu'il porte.
 */
async function releverLesSlotsRemplis(instance: SceneNode, composed: ComposedInstances): Promise<SceneNode[]> {
  const remplis: SceneNode[] = [];
  const ids = new Set<string>();
  for (const noeud of getAllNodes(instance, [], composed)) {
    await respirerSiBesoin();
    if (noeud.type !== 'SLOT') continue;
    let ancetre: BaseNode | null = champDuNoeud<BaseNode | null>(noeud, 'parent');
    let dansUnContenu = false;
    while (ancetre && ancetre !== instance) {
      if (ids.has(ancetre.id)) { dansUnContenu = true; break; }
      ancetre = champDuNoeud<BaseNode | null>(ancetre, 'parent');
    }
    if (dansUnContenu || !await leSlotEstRempli(instance, noeud)) continue;
    ids.add(noeud.id);
    remplis.push(noeud);
  }
  return remplis;
}

/** La perte de chaque `SLOT` rempli : le `SLOT`, la pièce interne et le geste du designer. */
function pertesDesSlotsRemplis(instance: SceneNode, piece: string, remplis: readonly SceneNode[], chemins: PublishedNodePaths): PerteDeRenvoi[] {
  return remplis.map((noeud) => {
    const point = pointDe(sujetSansNode('Layer', noeud.name, 'nom-publie'), {
      famille: 'imbriques',
      manque: `ce slot reçoit du contenu dans l’instance « ${instance.name} » du composant interne.`,
      impact: 'Le développeur ne rendra pas ce contenu.',
      action: 'Si le code doit l’afficher, ajoutez ce contenu au composant interne dans Figma, puis réexportez.',
    });
    const slotPath = chemins.get(noeud.id);
    return {
      code: 'UCM_PORTABLE_PROJECTION_WARNING' as const,
      severity: 'warning' as const,
      message: phraseDe(point),
      piece,
      slot: noeud.name,
      nodeId: noeud.id,
      ...(slotPath ? { slotPath } : {}),
    };
  });
}

/** Les champs de largeur d'un contour : la valeur effective d'un calque est celle de tous ensemble. */
const CHAMPS_DE_LARGEUR = ['strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] as const;

const largeursDe = (noeud: SceneNode): string => CHAMPS_DE_LARGEUR.map((champ) => {
  try { return String(champDuNoeud(noeud, champ)); } catch { return 'illisible'; }
}).join('|');

/**
 * Les largeurs non liées et les rings comptés dans la mise en page que l'occurrence ajoute aux pertes de sa variante (§2.11).
 */
async function pertesDeContour(
  instance: SceneNode,
  maitre: ComponentNode,
  constats: readonly string[],
  composed: ComposedInstances,
  chemins: PublishedNodePaths,
  resolver: TokenResolver,
  iconNames: ReadonlySet<string>,
): Promise<PerteDeValeur[]> {
  const parties = partiesDe(constats);
  const cibles = localisationsDe(constats);
  const noeuds = new Map(getAllNodes(instance, [], composed).map((noeud) => [noeud.id, noeud] as const));
  const pertes: PerteDeValeur[] = [];
  const vus = new Set<string>();
  let ringsDuMaitre: Set<string> | undefined;
  for (const message of constats) {
    const propriete = parties.get(message)?.propriete;
    if (propriete !== 'strokeWeight' && propriete !== 'strokesIncludedInLayout') continue;
    for (const id of calquesDePublication(cibles.get(message) ?? [])) {
      const noeud = noeuds.get(id);
      const cle = `${id}:${propriete}`;
      if (!noeud || vus.has(cle)) continue;
      const idDuMaitre = noeud.id === instance.id ? undefined : idDansLeMaitre(instance, noeud);
      const original = noeud.id === instance.id ? maitre : idDuMaitre === undefined ? null : await figma.getNodeByIdAsync(idDuMaitre).catch(() => null);
      if (!original) continue;
      if (propriete === 'strokeWeight') {
        if (largeursDe(original as SceneNode) === largeursDe(noeud)) continue;
      } else {
        if (!ringsDuMaitre) {
          const constatsDuMaitre: string[] = [];
          await getSlotTokens(maitre, resolver, constatsDuMaitre, composed, iconNames);
          const pointsDuMaitre = partiesDe(constatsDuMaitre);
          const ciblesDuMaitre = localisationsDe(constatsDuMaitre);
          ringsDuMaitre = new Set(constatsDuMaitre.filter(texte => pointsDuMaitre.get(texte)?.propriete === propriete)
            .flatMap(texte => calquesDePublication(ciblesDuMaitre.get(texte) ?? [])));
        }
        if (ringsDuMaitre.has(original.id)) continue;
      }
      vus.add(cle);
      const slotPath = chemins.get(id);
      pertes.push({ propriete, nodeId: id, calque: noeud.name, ...(slotPath ? { slotPath } : {}) });
    }
  }
  return pertes;
}

/** L'échelle d'un calque : 1 quand Figma n'en expose pas ou la rend illisible. */
function echelleDe(noeud: SceneNode): number {
  try {
    const valeur = champDuNoeud<unknown>(noeud, 'scaleFactor');
    return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : 1;
  } catch { return 1; }
}

/**
 * Le `scaleFactor` que l'occurrence change : les tokens de la variante citée ne valent plus la taille rendue (§2.14, lot 5.11c).
 * Une échelle que la variante porte déjà est la sienne, et se dit à sa variante.
 */
function perteDEchelle(instance: SceneNode, maitre: ComponentNode): PerteDeValeur[] {
  const echelle = echelleDe(instance);
  if (Math.abs(echelle - echelleDe(maitre as unknown as SceneNode)) < 1e-6) return [];
  return [{ propriete: 'scaleFactor', nodeId: instance.id, calque: instance.name, slotPath: [] }];
}

/**
 * Les effets que le contrat n'écrit pas (bruit, texture, flou progressif, verre, shader) que l'occurrence ajoute ou change sur un calque,
 * par rapport au calque qu'elle copie dans la variante citée (§2.14, lot 5.11d). Un effet que l'occurrence garde tel quel est celui de
 * la variante : sa perte est celle de la variante. Une perte par champ de chaque effet que l'occurrence change.
 */
async function pertesDEffet(
  instance: SceneNode,
  maitre: ComponentNode,
  porteurs: readonly EffectCarrier[],
  chemins: PublishedNodePaths,
): Promise<PerteDeValeur[]> {
  const pertes: PerteDeValeur[] = [];
  for (const { node } of porteurs) {
    const propres = effetsOmisDuCalque(node);
    if (propres.length === 0) continue;
    const original = await calqueDeLaVariante(instance, maitre, node);
    const heritees = new Set(original ? effetsOmisDuCalque(original as SceneNode).map(({ signature }) => signature) : []);
    const slotPath = chemins.get(node.id);
    const dits = new Set<string>();
    for (const { omis: { type, proprietes }, signature } of propres) {
      if (heritees.has(signature)) continue;
      for (const propriete of proprietes) {
        if (dits.has(`${type}|${propriete}`)) continue;
        dits.add(`${type}|${propriete}`);
        pertes.push({ propriete, effet: type, nodeId: node.id, calque: node.name, ...(slotPath ? { slotPath } : {}) });
      }
    }
  }
  return pertes;
}

/** Le calque de la variante citée qui correspond à ce calque de l'occurrence ; absent si Figma refuse sa lecture. */
export async function calqueDeLaVariante(instance: SceneNode, maitre: ComponentNode, node: SceneNode): Promise<SceneNode | null> {
  if (node.id === instance.id) return maitre;
  const id = idDansLeMaitre(instance, node);
  return id === undefined ? null : await figma.getNodeByIdAsync(id).then((original) => original as SceneNode | null).catch(() => null);
}

/** Les réglages non portés que l'occurrence ajoute ou change, relevés par la même règle que ceux du maître. */
async function pertesDeReglagesNonPortes(
  instance: SceneNode,
  maitre: ComponentNode,
  composed: ComposedInstances,
  chemins: PublishedNodePaths,
  posees: ReadonlySet<string> = new Set(),
  usagesNonPortes: ReadonlyMap<string, string[]> = new Map(),
): Promise<PerteDeValeur[]> {
  const pertes: PerteDeValeur[] = [];
  for (const node of getAllNodes(instance, [], composed)) {
    // La racine d'une pièce posée dans l'occurrence a son propre renvoi, qui relève ses réglages : une seule perte, à ce renvoi.
    if (!chemins.has(node.id) || posees.has(node.id)) continue;
    const grilles = grillesDesContraintes(node);
    const propres = [...donnees3dEtTemporellesNonPortees(node, await destinationsDisparues(node)), ...reglagesVisuelsNonPortes(node, await opacitesDesVariables(node))];
    const usages = usagesNonPortes.get(node.id) ?? [];
    if (!grilles && propres.length === 0 && usages.length === 0) continue;
    const original = await calqueDeLaVariante(instance, maitre, node);
    const slotPath = chemins.get(node.id);
    for (const propriete of usages) {
      if (original && champDuNoeud(original, 'textStyleId') === champDuNoeud(node, 'textStyleId')
        && signature(champDuNoeud(original, propriete)) === signature(champDuNoeud(node, propriete))
        && (propriete !== 'maxLines' || champDuNoeud(original, 'textTruncation') === champDuNoeud(node, 'textTruncation'))) continue;
      pertes.push({ propriete, nodeId: node.id, calque: node.name, ...(slotPath ? { slotPath } : {}) });
    }
    if (grilles && (!original || signature([grilles, layoutConstraints(node)])
      !== signature([grillesDesContraintes(original), layoutConstraints(original)]))) {
      pertes.push({ propriete: 'layoutGrids', nodeId: node.id, calque: node.name, ...(slotPath ? { slotPath } : {}) });
    }
    if (propres.length === 0) continue;
    const heritees = new Map(original ? [...donnees3dEtTemporellesNonPortees(original, await destinationsDisparues(original)), ...reglagesVisuelsNonPortes(original, await opacitesDesVariables(original))]
      .filter((donnee) => !donnee.lectureRefusee).map(({ propriete, valeur }) => [propriete, signature(valeur)]) : []);
    for (const donnee of propres) {
      const { propriete, valeur } = donnee;
      const lectureRefusee = 'lectureRefusee' in donnee && donnee.lectureRefusee;
      if (!lectureRefusee && heritees.get(propriete) === signature(valeur)) continue;
      pertes.push({ propriete, nodeId: node.id, calque: node.name, ...(slotPath ? { slotPath } : {}), ...(lectureRefusee ? { lectureRefusee } : {}) });
    }
  }
  return pertes;
}

/** Les slots `piece` d'une structure 15.0 avec leur chemin, dans l'ordre de l'arbre. */
function slotsDePiece(
  enfants: readonly ChildStructure[],
  parent: readonly string[] = [],
): Array<{ chemin: string[]; piece: string }> {
  return enfants.flatMap((slot) => {
    const chemin = [...parent, slot.slot];
    return [
      ...(slot.piece === undefined ? [] : [{ chemin, piece: slot.piece }]),
      ...slotsDePiece(slot.children ?? [], chemin),
    ];
  });
}

/**
 * Les renvois des slots `piece` d'une structure. L'instance d'un slot se retrouve par son chemin : le parcours rend celui de
 * chaque node publié, et l'identifiant d'une pièce porte celui de son slot.
 */
async function releverLesSlots(
  racine: SceneNode,
  structure: ExtractedContractVariant['structure'],
  chemins: PublishedNodePaths,
  contexte: Contexte,
): Promise<RenvoiDePiece[]> {
  const slots = slotsDePiece(structure.children ?? []);
  if (slots.length === 0) return [];
  const idsDePieces = contexte.arret.piecesInternes;
  const instances = new Map<string, SceneNode>();
  for (const noeud of getAllNodes(racine, [], contexte.arret)) {
    if (noeud !== racine && idsDePieces?.has(noeud.id)) instances.set(noeud.id, noeud);
  }
  const idParChemin = new Map<string, string>();
  for (const [id, chemin] of chemins) {
    if (instances.has(id)) idParChemin.set(JSON.stringify(chemin), id);
  }

  const renvois: RenvoiDePiece[] = [];
  for (const { chemin, piece } of slots) {
    await respirerSiBesoin();
    const id = idParChemin.get(JSON.stringify(chemin));
    const instance = id === undefined ? undefined : instances.get(id);
    const maitre = id === undefined ? undefined : contexte.maitres.get(id);
    // Un slot sans instance ou sans maître lu n'a pas de variante à citer : le relevé de composition en a déjà fait un
    // diagnostic, et le renvoi ne l'invente pas.
    if (!instance || !maitre || idsDePieces?.get(instance.id) !== piece) continue;
    renvois.push(await releverUneOccurrence(instance, maitre, chemin, piece, contexte));
  }
  return renvois;
}

/**
 * Le renvoi d'une instance : sa vue, ses couleurs et ses pièces, lues sur elle, dans un relevé où sa racine ne s'arrête pas et où
 * le contenu de ses `SLOT` remplis sort du parcours.
 */
async function releverUneOccurrence(
  instance: SceneNode,
  maitre: ComponentNode,
  slotPath: string[],
  piece: string,
  contexte: Contexte,
): Promise<RenvoiDePiece> {
  // Les noms d'icône d'une occurrence sont ceux du propriétaire de la pièce : ses règles, et celles de son exposant quand l'instance
  // est exposée. Les lire avec ceux de l'hôte nommerait autrement les slots de la vue que ceux de la variante citée.
  const exposee = estUneInstanceExposee(instance);
  const proprietaire = componentOwner(maitre);
  const iconNames: ReadonlySet<string> = new Set([
    ...(proprietaire ? contexte.nomsPropres.get(proprietaire.id) ?? [] : []),
    ...(exposee ? contexte.iconNames : []),
  ]);
  contexte = { ...contexte, iconNames };
  const arret = sansLArretDe(contexte.arret, instance.id);
  const remplis = await releverLesSlotsRemplis(instance, arret);
  const composed = avecLeContenuCoupe(arret, new Map(remplis.map((slot) => [slot.id, slot.name])));
  const placed = new Map<ChildStructure, ComposedDependency>();
  const chemins: PublishedNodePaths = new Map();
  const porteurs: EffectCarrier[] = [];
  // L'hôte s'arrête à la pièce : l'occurrence est la seule lecture qui dise les constats de ses calques dans la liste de l'hôte. La
  // racine de l'occurrence est un slot de l'hôte, que l'hôte décrit déjà : seuls ses réglages que le contrat ne porte pas se disent
  // ici, pas la disposition, les dimensions ni le rayon que la lecture sonde sur elle comme sur une racine de variante.
  const avant = contexte.canal.length;
  const ciblesAvant = localisationsDe(contexte.canal);
  const structure = await extractLayout(
    instance, contexte.resolver, contexte.canal, composed, contexte.iconNames, instance, true, placed, new Set(), chemins, porteurs,
  );
  const dits = contexte.canal.splice(avant);
  const cibles = localisationsDe(contexte.canal);
  const familles = partiesDe(contexte.canal);
  contexte.canal.push(...dits.filter((message) => {
    // Un message de même phrase se range sous tous les nodes qui le portent : seuls ceux que cette lecture ajoute la concernent.
    const connus = calquesDePublication(ciblesAvant.get(message) ?? []);
    const noeuds = calquesDePublication(cibles.get(message) ?? []).filter((id) => !connus.includes(id));
    const surLaRacine = noeuds.length > 0 && noeuds.every((id) => id === instance.id);
    const point = familles.get(message);
    const declareParLHote = point?.famille === 'imbriques' && point.calque !== undefined && contexte.nomsDeLHote.has(point.calque);
    return !declareParLHote && (!surLaRacine || point?.famille === 'non-exportes');
  }));
  retirerLesConstatsAbsents(contexte.canal);
  const dependances = await couleursDesDependances(instance, contexte.resolver, composed, contexte.maitres, contexte.canal);
  // Les constats de couleur passent au canal de l'hôte ; ils jugent aussi la largeur d'un contour que l'occurrence change.
  const constatsDeCouleur: string[] = [];
  const feuille = joindreLesCouleursDesDependances(await getSlotTokens(instance, contexte.resolver, constatsDeCouleur, composed, contexte.iconNames), dependances.feuille);
  const pieces = await releverLesSlots(instance, structure, chemins, { ...contexte, arret: composed, variant: undefined });
  // La vue de l'occurrence est une matrice d'un seul variant : les extracteurs d'une variante la lisent sans changer.
  const racine = instance as unknown as ComponentNode;
  const typographie = await extractVariantTypography({ axes: [], variants: [{ values: {}, component: racine }] }, new Map(), contexte.resolver, contexte.canal, composed, contexte.iconNames);
  const effets = await extractEffectStyles(new Map([[racine, porteurs]]), contexte.resolver, contexte.canal);
  const pertesDeValeur = [...await pertesDeContour(instance, maitre, constatsDeCouleur, composed, chemins, contexte.resolver, contexte.iconNames), ...perteDEchelle(instance, maitre), ...await pertesDEffet(instance, maitre, porteurs, chemins), ...await pertesDeReglagesNonPortes(instance, maitre, composed, chemins, new Set(pieces.map((renvoi) => renvoi.nodeId)), typographie.usagesNonPortes)];
  contexte.canal.push(...constatsDeCouleur);
  reporterLocalisations(constatsDeCouleur, contexte.canal);
  return {
    slotPath,
    nodeId: instance.id,
    piece,
    variant: maitre.id,
    structure,
    chemins,
    feuille,
    composes: placedDependenciesFromTree(structure.children ?? [], placed),
    pieces,
    proprietes: releverLesProprietes(instance, contexte.maitres),
    pertes: pertesDesSlotsRemplis(instance, piece, remplis, chemins),
    pertesDeValeur,
    nomsDIcone: iconNames,
    instance,
    textes: releverLesTextes(instance, contexte.maitres),
    typographie: typographie.typographyByComponent.get(racine) ?? [],
    stylesDeTexte: typographie.textStyles,
    effets: effets.usesByComponent.get(racine) ?? [],
    stylesDEffet: effets.effectStyles,
    pertesDePeinture: dependances.pertes,
  };
}

/**
 * Les renvois de chaque variant d'un propriétaire qui pose au moins une pièce ; la table est vide sinon. Un variant sans slot
 * `piece`, parce qu'il ne pose rien ou que sa pièce est masquée sans prop, a une liste vide.
 *
 * Le relevé `composed` descend dans les pièces ; `structures` et `chemins` viennent du parcours de l'hôte, qui s'arrête aux pièces.
 */
export async function releverLesRenvois(entrees: {
  variants: readonly ComponentNode[];
  structures: ReadonlyMap<ComponentNode, ExtractedContractVariant['structure']>;
  chemins: ReadonlyMap<ComponentNode, PublishedNodePaths>;
  composed: ComposedInstances;
  maitres: ReadonlyMap<string, ComponentNode>;
  resolver: TokenResolver;
  iconNames: ReadonlySet<string>;
  nomsPropres?: ReadonlyMap<string, ReadonlySet<string>>;
  /** Le canal de messages de l'hôte, où les constats des calques de ses pièces se rangent. */
  canal: string[];
}): Promise<Map<ComponentNode, RenvoiDePiece[]>> {
  const renvois = new Map<ComponentNode, RenvoiDePiece[]>();
  const arret = avecArretAuxPieces(entrees.composed);
  if (arret === entrees.composed) return renvois;
  const contexte: Contexte = { arret, canal: entrees.canal, nomsDeLHote: entrees.iconNames, maitres: entrees.maitres, resolver: entrees.resolver, iconNames: entrees.iconNames, nomsPropres: entrees.nomsPropres ?? new Map() };
  for (const variant of entrees.variants) {
    await respirerSiBesoin();
    const structure = entrees.structures.get(variant);
    const chemins = entrees.chemins.get(variant);
    renvois.set(variant, structure && chemins ? await releverLesSlots(variant, structure, chemins, { ...contexte, variant }) : []);
  }
  return renvois;
}
