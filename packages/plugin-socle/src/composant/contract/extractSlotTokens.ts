/**
 * Relevé des peintures et contours liés dans le sous-arbre d'un variant.
 *
 * Ce module dit quelles couleurs un variant porte et comment chacune se peint.
 * Il ne décide pas de leur clé dans la feuille : `colorKeys.ts` en est l'unique
 * autorité, et la décide sur toute la matrice, une clé lue variant par variant
 * changerait d'un état à l'autre.
 */
import { etatDeLaPeintureDInstance, peintureVisible, peinturesAttenduesDeLaDependance, type PeintureEtLiaison } from '@ucm-kit/core/controles';
import { CODE_PERTE_PORTABLE, toRef } from '@ucm-kit/core/format';
import { estUnTypeDeTrace } from '@ucm-kit/core/referentiel';
import type { PeintureLue } from '../analyse/faits';
import { distribueSesEnfants } from '../analyse/acquisition';
import { egalesExactement } from '../analyse/validation';
import { variableAliases } from '../variables';
import type { TokenResolver } from '../variables';
import { tokenKey } from './colorKeys';
import { estUnArret, getAllNodes, isStaticallyHidden } from './exportableNodes';
import type { ComposedInstances } from './exportableNodes';
import {
  BINDING_PATTERNS,
  fieldLabel,
  getBinding,
  resolveSidedTokenNames,
  SIDE_KEYS,
  toSidedRef,
} from './nodeBindings';
import { paintSiteRole, roleKind } from './semantics';
import { isIconLayer } from './slotNames';
import { estUnCalqueTexte } from './textRendering';
import { retouchesDuTexte } from './extractVariantTypography';
import type { RetoucheDuTexte } from './extractVariantTypography';
import { opacitesDesVariables, sansLOpaciteDeLaVariable } from './opacitesDesVariables';
import type { StrokeAlignment, StrokeWidth } from '@ucm-kit/core/format';
import { calqueDansSaVariante, estUneRacineDeVariant, phraseDe, pointDe, pousserLocalise, pousserNote, pousserPourLesVariants, sujet, sujetDuChamp, sujetSansNode } from './localisation';
import { enfantsDe, maitreDansLIndex, champDuNoeud, peinturesDuNoeud } from './porteeDAnalyse';
import { avertissementsDesPeinturesNonUnies, REGISTRE_DES_PERTES } from './unsupportedProperties';
export type { TokenResolver } from '../variables';

const BOUND_FIELDS = ['fills', 'strokes'] as const;

/**
 * Une couleur liée d'un variant, telle que Figma la porte.
 *
 * Aucun `SceneNode` n'en fait partie : seuls ses identifiants internes peuvent
 * franchir la frontière pour être convertis ensuite en chemins publics. Cela
 * évite aussi d'exposer au relevé des références les cycles
 * `parent` ↔ `children` de l'arbre Figma.
 */
export type VariantColor = {
  /** Nom nu du token, sans accolades : la clé s'en déduit. */
  token: string;
  /** Rôle de rendu : déclaré par le dernier segment, sinon déduit du calque. */
  role: string;
  /** Identifiants internes des calques qui portent ce token dans ce variant. */
  nodeIds?: string[];
};

/** Une couleur de contour, avec la géométrie que le contrat publie à côté. */
export type VariantStrokeColor = VariantColor & {
  width: StrokeWidth | null;
  align: StrokeAlignment | null;
  inLayout?: true;
};

/** Le contour intérieur participe à la boîte seulement sous un auto layout qui le compte. */
function contourDansLaMiseEnPage(node: SceneNode, align: StrokeAlignment | null): boolean {
  const mode = champDuNoeud(node, 'layoutMode');
  return align === 'inside' && distribueSesEnfants(mode)
    && champDuNoeud(node, 'strokesIncludedInLayout') === true;
}

/** Ce qu'un variant porte comme couleurs, dans l'ordre du parcours des calques. */
export type VariantTokenLeaves = {
  paints: VariantColor[];
  strokes: VariantStrokeColor[];
};

/**
 * Ce que le parcours d'un variant a vu sans le mettre dans la feuille : ce qui décide si « aucune couleur n'est reliée » est un
 * constat ou une redite. La feuille est comparée champ à champ par des tests : ces comptes vivent à côté, par feuille.
 */
export type ObservationDeFeuille = {
  /** Peintures visibles non reliées, que `warnPeinturesLibres` a déjà signalées. */
  readonly libres: number;
  /** Liaisons dont la variable n'a pas pu être lue : le résolveur s'est abstenu, la cause n'est pas un fill ou un stroke manquant. */
  readonly nonLues: number;
  /** Peintures visibles de tout type (SOLID, dégradé, image), reliées ou non. */
  readonly visibles: number;
};

const observations = new WeakMap<VariantTokenLeaves, ObservationDeFeuille>();

/** Une peinture de calque, à son indice dans la pile du champ. Le contrat ne publie pas les peintures libres : seul le jugement des pièces les lit. */
export type PeintureReleveeDUnCalque = {
  readonly nodeId: string;
  readonly champ: (typeof BOUND_FIELDS)[number];
  /** Rang dans `fills` ou `strokes` du calque, peintures masquées comprises. */
  readonly indice: number;
  readonly visible: boolean;
  /** Une peinture libre est un SOLID visible sans variable. */
  readonly libre: boolean;
  /** Ce qui distingue deux peintures : la variable liée et l'opacité, la couleur et l'opacité d'une peinture libre, ou le type d'une autre. */
  readonly signature: string;
  /** L'identifiant Figma de la variable liée. */
  readonly variable?: string;
  /**
   * Ce que le jugement compare, dans l'espace de noms de la feuille : le token publié d'une liaison que le parcours a résolue, la signature
   * d'une peinture libre. Pour une peinture que la dépendance garde de son maître (`heritee`), l'identifiant de sa variable : le relevé ne
   * la résout pas, car une lecture de plus ajouterait des diagnostics au contrat. Absent quand rien ne se juge (liaison illisible, peinture
   * masquée ou d'un autre type).
   */
  readonly jeton?: string;
  /** Une peinture que la dépendance garde de son maître : ni liaison ni couleur libre n'y diffèrent de son composant. Une icône posée garde ainsi sa couleur. */
  readonly heritee?: true;
};

/**
 * Les peintures d'un variant ou d'une occurrence, liées ou libres, calques des dépendances compris. `lus` nomme les champs lus en entier
 * (`nodeId|champ`) : un champ absent de `lus` est inconnu, et se distingue d'un champ lu et vide, dont les peintures ont été retirées.
 */
export type ReleveDesPeintures = {
  readonly lus: ReadonlySet<string>;
  readonly peintures: readonly PeintureReleveeDUnCalque[];
  /**
   * Les calques d'une dépendance, par identifiant : l'instance de la dépendance, à qui la feuille publiée rattache leurs couleurs, et la
   * position du calque dans cette instance (`suffixe`, vide pour l'instance elle-même). Le chemin publié d'un tel calque est celui de
   * l'instance : le suffixe le distingue des autres calques de la dépendance.
   */
  readonly dependances: ReadonlyMap<string, { readonly instance: string; readonly suffixe: string }>;
};

const releves = new WeakMap<VariantTokenLeaves, ReleveDesPeintures>();

/** Le relevé des peintures du parcours qui a produit cette feuille ; vide pour une feuille construite à la main. */
export function releveDesPeintures(feuille: VariantTokenLeaves): ReleveDesPeintures {
  return releves.get(feuille) ?? { lus: new Set(), peintures: [], dependances: new Map() };
}

const arrondi = (valeur: number): number => Math.round(valeur * 10000) / 10000;

function signatureDeLaPeinture(paint: PeintureLue, alias: VariableAlias | null): string {
  if (alias) return `lie:${alias.id}@${arrondi(paint.opacity ?? 1)}`;
  if (paint.type !== 'SOLID' || !paint.color) return `type:${paint.type}`;
  const { r, g, b } = paint.color;
  return `libre:${arrondi(r)},${arrondi(g)},${arrondi(b)}@${arrondi(paint.opacity ?? 1)}`;
}

/** Les couleurs sans variable des deux lectures, dans l'ordre ; une lecture absente ne prouve aucun écart. */
function memesCouleursLibres(posees: readonly PeintureLue[] | undefined, attendues: readonly PeintureLue[] | undefined): boolean {
  if (!posees || !attendues) return true;
  const libres = (lues: readonly PeintureLue[]) => lues.filter((paint) => peint(paint) && !aliasDuPaint(paint)).map((paint) => signatureDeLaPeinture(paint, null)).join('|');
  return libres(posees) === libres(attendues);
}

/** Les comptes du parcours qui a produit cette feuille ; vides pour une feuille construite à la main. */
export function observationDeLaFeuille(feuille: VariantTokenLeaves): ObservationDeFeuille {
  return observations.get(feuille) ?? { libres: 0, nonLues: 0, visibles: 0 };
}

/** Convertit l'alignement Figma dans le vocabulaire partagé du contrat. */
function strokeAlignment(node: SceneNode, warnings: string[]): StrokeAlignment | null {
  const raw = 'strokeAlign' in node ? (node as SceneNode & { strokeAlign?: unknown }).strokeAlign : null;
  if (raw === 'INSIDE') return 'inside';
  if (raw === 'CENTER') return 'center';
  if (raw === 'OUTSIDE') return 'outside';
  if (estUneRacineDeVariant(warnings, node)) {
    pousserPourLesVariants(warnings, node, {
      famille: 'non-exportes',
      titre: 'stroke : l’alignement ne peut pas être lu.',
      impact: 'Le contrat ne précisera pas si le stroke est placé en inside, center ou outside.',
      action: 'Choisissez de nouveau inside, center ou outside dans chaque variant concerné, '
        + 'puis réexportez.',
    });
    return null;
  }
  pousserLocalise(warnings, 'Layer', node, {
    famille: 'non-exportes',
    manque: 'l’alignement du stroke est illisible.',
    impact: 'Le contrat ne dira pas s’il est inside, center ou outside.',
    action: 'Vérifiez ce réglage dans Figma, puis réexportez.',
  });
  return null;
}

/**
 * Résout l'épaisseur d'un contour : une valeur quand les quatre bords partagent
 * leur variable, le détail par bord sinon. Les tokens sont nus ici ; l'enrobage
 * en référence a lieu au moment de publier la feuille.
 */
async function strokeWidth(
  node: SceneNode,
  resolver: TokenResolver,
  warnings: string[],
): Promise<StrokeWidth | null> {
  return resolveSidedTokenNames(
    node,
    BINDING_PATTERNS.strokeWidth,
    SIDE_KEYS.strokeWidth,
    'stroke weight',
    resolver,
    warnings,
  );
}

/**
 * Vrai si deux largeurs de contour décrivent la même géométrie.
 *
 * Une comparaison d'identité suffit pour une largeur en chaîne. Détaillée par
 * bord, elle produit un objet neuf à chaque lecture : deux calques réglés
 * exactement pareil déclencheraient un avertissement qu'aucun geste du designer
 * ne ferait disparaître.
 */
function memeLargeur(left: StrokeWidth | null, right: StrokeWidth | null): boolean {
  if (left === null || right === null) return left === right;
  if (typeof left === 'string' || typeof right === 'string') return left === right;
  const sides = new Set([...Object.keys(left), ...Object.keys(right)]);
  return Array.from(sides).every(
    (side) => (left as Record<string, string>)[side] === (right as Record<string, string>)[side],
  );
}

/**
 * Rôle de rendu d'une couleur.
 *
 * **Le site tranche la nature, le nom précise à l'intérieur de cette nature.**
 * Un fill peint un fill, un stroke peint un contour, et aucun nom de token ne
 * dit le contraire. Un dernier segment qui nomme un rôle partagé reste une
 * déclaration du designer là où elle ajoute quelque chose, entre deux rôles de
 * même nature : c'est le seul moyen de distinguer un `ring` d'un `border`, et
 * ce qui fait qu'un `…/ring` publié sous une clé allongée conserve son
 * `outline-*` et son `fallback: box-shadow`.
 *
 * Le rôle obtenu se publie dans `rendering.keyRoles`, du côté de l'arbre où la
 * clé vit.
 */
function colorRole(
  token: string,
  site: { isStroke: boolean; isText: boolean; isIconTarget: boolean },
): string {
  const base = tokenKey(token);
  const observe = paintSiteRole(site);
  return roleKind(base) === roleKind(observe) ? base : observe;
}

/**
 * Vrai si cette peinture met réellement de l'encre sur le calque.
 *
 * Les réserves sont ce qui distingue un diagnostic d'un rapport qu'on cesse de
 * lire, et elles valent dans les deux sens : un paint masqué, ou que le designer
 * a mis à une opacité nulle, ne réclame aucune variable, et la couleur qu'il
 * porterait n'appartient à aucun calque du contrat. Une opacité nulle tenue de
 * la variable n'en est pas une (`sansLOpaciteDeLaVariable`). Une peinture non SOLID n'est de toute façon liable à
 * aucune variable de couleur : `unsupportedProperties` la signale ailleurs, et
 * le geste demandé ici n'existerait pas.
 */
function peint(paint: PeintureLue): boolean {
  return paint.type === 'SOLID' && peintureVisible(paint);
}

/** Un contour d'épaisseur nulle ne trace rien. */
const contourSansEpaisseur = (node: SceneNode): boolean => champDuNoeud(node, 'strokeWeight') === 0;

/** La variable qu'une peinture porte elle-même, ou `null`. */
function aliasDuPaint(paint: PeintureLue): VariableAlias | null {
  return (paint.boundVariables?.color as VariableAlias | undefined) ?? null;
}

/**
 * Une peinture lue sous la forme que le kit compare : `etatDeLaPeintureDInstance` est la seule règle qui dit qu'une peinture d'instance
 * garde celle de son maître, pour le socle comme pour le relevé d'Architect. Seules la variable et la couleur comptent pour elle.
 */
function peintureDuKit(paint: PeintureLue, champ: (typeof BOUND_FIELDS)[number], indice: number, porteur: string): PeintureEtLiaison {
  const alias = aliasDuPaint(paint);
  return {
    peinture: {
      champ, indice, type: paint.type, visible: paint.visible !== false, opacite: paint.opacity ?? 1, blendMode: paint.blendMode ?? 'NORMAL',
      ...(paint.color ? { couleur: { r: paint.color.r, g: paint.color.g, b: paint.color.b, a: paint.color.a ?? 1 } } : {}),
    },
    liaison: alias ? { champ, indice, porteur, variable: { id: alias.id, cle: '', nom: '', collection: '', distante: false } } : null,
  };
}

/**
 * Ce qu'un champ de peintures apporte au contrat : les variables à relever, et
 * le nombre de peintures qu'aucune ne tient.
 *
 * Les deux réponses sortent de la même lecture, et c'est tout l'objet de cette
 * fonction. Un relevé qui lirait `node.boundVariables` pendant que
 * l'avertissement compte les paints laisserait un calque porter un fill visible
 * posé à la main et un fill masqué relié : les deux comptes s'équilibreraient,
 * et le contrat publierait la couleur de la peinture masquée.
 *
 * La lecture exacte est celle de la peinture : chacune porte sa propre liaison
 * (`SolidPaint.boundVariables.color`), seule à associer une variable à un paint
 * précis. `node.boundVariables[field]` reste une liste que Figma n'aligne pas
 * sur `fills` (sa documentation ne le promet que pour `inferredVariables`) et
 * un index supposé accuserait le mauvais paint.
 *
 * Le repli rend exactement le comportement d'avant quand cette lecture ne peut
 * rien conclure : champ « mixed » ou absent, et surtout liste du node plus
 * riche que ce que les peintures déclarent. Ne perdre aucune couleur passe
 * avant gagner un diagnostic : c'est la seule chose qu'on ne s'autorise pas.
 */
async function lirePeintures(
  node: SceneNode,
  field: (typeof BOUND_FIELDS)[number],
): Promise<{ aliases: VariableAlias[]; libres: number; visibles: number; lues?: readonly PeintureLue[] }> {
  const duNode = variableAliases(getBinding(node, field));
  const lues = peinturesDuNoeud(node, field);
  // Une lecture qui lève fait échouer l'extraction, comme avant la copie : se taire perdrait une couleur.
  if (lues.etat === 'refuse' && lues.raison === 'leve') throw new Error(lues.message);
  // `figma.mixed` ou champ absent : rien de lisible, donc rien à réclamer.
  if (lues.etat !== 'acquis') return { aliases: duNode, libres: 0, visibles: 0 };
  const opacites = await opacitesDesVariables(node, lues.valeur);
  const liste = lues.valeur.map((paint) => sansLOpaciteDeLaVariable(paint, opacites));
  // Un contour d'épaisseur nulle ne trace rien : il ne réclame aucun geste, mais publie les mêmes couleurs qu'un contour épais.
  const sansEpaisseur = field === 'strokes' && contourSansEpaisseur(node);
  // Le node connaît une liaison qu'aucune peinture ne déclare : la lecture
  // exacte est incomplète, et seul le repli garantit qu'aucune ne se perd.
  if (liste.filter((paint) => aliasDuPaint(paint)).length < duNode.length) {
    return { aliases: duNode, libres: 0, visibles: sansEpaisseur ? 0 : liste.filter((paint) => peintureVisible(paint)).length };
  }

  const aliases: VariableAlias[] = [];
  let libres = 0;
  const visibles = liste.filter((paint) => peintureVisible(paint)).length;
  for (const paint of liste) {
    if (!peint(paint)) continue;
    const alias = aliasDuPaint(paint);
    if (alias) aliases.push(alias);
    else libres += 1;
  }
  return sansEpaisseur ? { aliases, libres: 0, visibles: 0 } : { aliases, libres, visibles, lues: liste };
}

/**
 * Signale les peintures qu'un calque porte à la main.
 *
 * Le contrat ne publie que les couleurs liées : une couleur écrite en dur
 * disparaissait donc sans un mot, et `coverage.portable` continuait d'annoncer
 * `complete`. Le consommateur, à qui l'on interdit de déduire une cible du nom
 * d'une clé, laissait alors le calque sans encre : un seul variant sur quatre-
 * vingt-dix suffit à le rendre invisible en relecture.
 *
 * Le message part dans `warnings` : il demande un geste, et la couleur manque
 * réellement au développeur.
 */
function warnPeinturesLibres(
  node: SceneNode,
  field: (typeof BOUND_FIELDS)[number],
  libres: number,
  warnings: string[],
): void {
  if (libres === 0) return;
  const stroke = field === 'strokes';
  const plusieurs = libres > 1;
  const nom = `${stroke ? 'stroke' : 'fill'}${plusieurs ? 's' : ''}`;
  // Sur les racines, la phrase ne compte pas les peintures : leur nombre
  // change d'un variant à l'autre, et la fusion se fait sur le texte.
  if (estUneRacineDeVariant(warnings, node)) {
    pousserPourLesVariants(warnings, node, {
      famille: 'variables',
      peintureLibre: field,
      titre: `${stroke ? 'stroke' : 'fill'} : couleur sans variable associée.`,
      impact: 'Le contrat ne transmettra pas les couleurs sans variable associée.',
      action: 'Reliez chaque couleur concernée à une variable dans les variants sélectionnés, '
        + 'puis réexportez.',
    });
    return;
  }
  pousserLocalise(warnings, 'Layer', node, {
    famille: 'variables',
    peintureLibre: field,
    manque: `${plusieurs ? `${libres} ${nom} ne sont reliés` : `son ${nom} n’est relié`} `
      + `à aucune variable Figma.`,
    impact: `Le contrat ne publie que les couleurs liées : le développeur rendra ce layer `
      + `sans ${stroke ? 'ce stroke' : 'cette couleur'}.`,
    action: `Reliez ${plusieurs ? 'ces' : 'ce'} ${nom} à une variable, puis réexportez.`,
  });
}

/**
 * Récolte toutes les couleurs liées d'un variant.
 *
 * `iconNames` porte les calques désignés par les règles `@icons`. C'est
 * `slotNames.isIconLayer` qui répond ici comme ailleurs à « ce calque est-il
 * une icône » : une seconde définition finirait par nommer `icon` un calque que
 * le rendu peindrait autrement.
 */
export async function getSlotTokens(
  component: SceneNode,
  resolver: TokenResolver,
  warnings: string[] = [],
  composed: ComposedInstances = new Map(),
  iconNames: ReadonlySet<string> = new Set(),
): Promise<VariantTokenLeaves> {
  let libresVus = 0;
  let visiblesVus = 0;
  const peinturesVues: PeintureReleveeDUnCalque[] = [];
  const champsLus = new Set<string>();
  const pending: Array<{
    node: SceneNode;
    field: (typeof BOUND_FIELDS)[number];
    alias: VariableAlias;
    promise: Promise<string | null>;
    stroke: Promise<{ width: StrokeWidth | null; align: StrokeAlignment | null }> | null;
  }> = [];
  const strokeStyles = new Map<
    SceneNode,
    Promise<{ width: StrokeWidth | null; align: StrokeAlignment | null }>
  >();

  // `lirePeintures` ne rend la liste que d'une lecture exacte : une lecture partielle (liste du node plus riche que ses peintures,
  // valeur mixte, contour sans épaisseur) laisse le champ hors de `lus`. Le relevé ne relit pas le champ.
  const relever = (node: SceneNode, field: (typeof BOUND_FIELDS)[number], liste: readonly PeintureLue[] | undefined) => {
    if (typeof node.id !== 'string' || liste === undefined) return;
    champsLus.add(`${node.id}|${field}`);
    liste.forEach((paint, indice) => {
      const alias = aliasDuPaint(paint);
      const signature = signatureDeLaPeinture(paint, alias);
      const libre = peint(paint) && !alias;
      peinturesVues.push({
        nodeId: node.id, champ: field, indice, visible: peintureVisible(paint), libre, signature,
        ...(alias ? { variable: alias.id } : {}), ...(libre ? { jeton: signature } : {}),
      });
    });
  };

  for (const node of getAllNodes(component, warnings, composed)) {
    // `getAllNodes` conserve l'instance d'un composant unifié pour que la
    // structure puisse la décrire comme un slot. Ses couleurs, elles, ne sont
    // pas les nôtres : elles appartiennent à son propre contrat, et les relever
    // ici les ferait entrer dans `tokensUsed` du parent
    //, le contrat annoncerait une couleur qu'aucun de ses calques ne peint.
    if (composed.has(node.id)) continue;
    for (const field of BOUND_FIELDS) {
      const { aliases, libres, visibles, lues } = await lirePeintures(node, field);
      libresVus += libres;
      visiblesVus += visibles;
      warnPeinturesLibres(node, field, libres, warnings);
      relever(node, field, lues);
      // Une couleur libre ne dispense pas de relever la largeur que le contrat omet aussi.
      if (field === 'strokes' && visibles > 0 && aliases.length === 0) await strokeWidth(node, resolver, warnings);
      for (const alias of aliases) {
        let stroke = field === 'strokes' ? strokeStyles.get(node) ?? null : null;
        if (field === 'strokes' && !stroke) {
          stroke = Promise.all([
            strokeWidth(node, resolver, warnings),
            Promise.resolve(strokeAlignment(node, warnings)),
          ]).then(([width, align]) => ({ width, align }));
          strokeStyles.set(node, stroke);
        }
        pending.push({
          node,
          field,
          alias,
          promise: resolver.resolve(alias, { nodeName: node.name, nodeId: node.id, field: fieldLabel(field) }),
          stroke,
        });
      }
    }
  }

  const paints: VariantColor[] = [];
  const strokes: VariantStrokeColor[] = [];
  // Une feuille n'a qu'une entrée par token : deux calques qui portent la même
  // couleur ne la publient qu'une fois, en silence, c'est la même couleur.
  const seenPaints = new Map<string, { node: SceneNode; role: string }>();
  const seenStrokes = new Map<string, { node: SceneNode; value: VariantStrokeColor }>();
  // Ce qu'un calque a déjà posé, par champ : toute paire de variables
  // distinctes y est empilée, même si leurs noms ne partagent aucune base.
  const stacked = new Map<SceneNode, Map<string, string>>();

  const resolved = await Promise.all(pending.map(async (binding) => ({
    ...binding,
    token: await binding.promise,
    strokeStyle: binding.stroke ? await binding.stroke : null,
  })));

  // Le token que la résolution a rendu à chaque liaison relevée : le jugement des pièces compare des tokens publiés, jamais des identifiants.
  const jetons = new Map<string, string>();
  for (const { node, field, alias, token } of resolved) if (token && typeof node.id === 'string') jetons.set(`${node.id}|${field}|${alias.id}`, token);
  const peintures = peinturesVues.map((peinture) => {
    const jeton = peinture.variable === undefined || !peinture.visible ? undefined : jetons.get(`${peinture.nodeId}|${peinture.champ}|${peinture.variable}`);
    return jeton === undefined ? peinture : { ...peinture, jeton };
  });

  let nonLues = 0;
  for (const binding of resolved) {
    if (!binding.token) {
      nonLues += 1;
      continue;
    }
    const isStroke = binding.field === 'strokes';
    const role = colorRole(binding.token, {
      isStroke,
      isText: estUnCalqueTexte(binding.node),
      isIconTarget: isIconLayer(binding.node, iconNames),
    });

    // Deux couleurs différentes empilées sur le même calque : le contrat les
    // publie toutes les deux (rien n'est perdu) mais il ne sait pas dire
    // laquelle est au-dessus. Un seul message par calque et par champ.
    const marker = binding.field;
    const posees = stacked.get(binding.node) ?? new Map<string, string>();
    stacked.set(binding.node, posees);
    const dessous = posees.get(marker);
    if (dessous === undefined) {
      posees.set(marker, binding.token);
    } else if (dessous !== binding.token && dessous !== '') {
      posees.set(marker, '');
      if (estUneRacineDeVariant(warnings, binding.node)) {
        const champ = isStroke ? 'stroke' : 'fill';
        pousserPourLesVariants(warnings, binding.node, {
          famille: 'non-exportes',
          titre: `${champ} : l’ordre des deux couleurs superposées n’est pas exporté.`,
          impact: 'Le développeur recevra les deux couleurs sans indication de leur ordre de '
            + 'superposition.',
          action: 'Si la superposition est nécessaire, signalez cette limite au mainteneur du '
            + `plugin. Sinon, ne conservez qu’un ${champ} relié à une variable dans chaque `
            + 'variant concerné, puis réexportez.',
        });
      } else {
        pousserLocalise(warnings, 'Layer', binding.node, {
          famille: 'non-exportes',
          manque: `deux ${isStroke ? 'strokes' : 'fills'} y sont reliés à des variables `
            + `différentes (${toRef(dessous)} et ${toRef(binding.token)}).`,
          impact: `Le développeur recevra les deux couleurs sans savoir laquelle passe `
            + `au-dessus.`,
          action: `Ne gardez qu'un ${isStroke ? 'stroke' : 'fill'} lié sur ce layer, `
            + `puis réexportez.`,
        });
      }
    }

    if (isStroke) {
      const width = binding.strokeStyle?.width ?? null;
      const compteDansLaMiseEnPage = contourDansLaMiseEnPage(binding.node, binding.strokeStyle?.align ?? null);
      if (compteDansLaMiseEnPage && role === 'ring') {
        const perte = REGISTRE_DES_PERTES.strokesIncludedInLayout;
        // TODO(texte) Valider le diagnostic d'un ring que l'auto layout compte dans la mise en page.
        pousserLocalise(warnings, 'Layer', binding.node, {
          famille: 'non-exportes', champ: 'stroke layout', propriete: 'strokesIncludedInLayout',
          manque: `${perte.manque}.`,
          impact: 'Le développeur rendra ce ring sans décaler le contenu.',
          action: `${perte.geste}, puis réexportez.`,
        });
      }
      const value: VariantStrokeColor = {
        token: binding.token,
        role,
        width: toSidedRef(width),
        align: binding.strokeStyle?.align ?? null,
        ...(compteDansLaMiseEnPage && role === 'border' ? { inLayout: true as const } : {}),
        ...(binding.node.id ? { nodeIds: [binding.node.id] } : {}),
      };
      const known = seenStrokes.get(binding.token);
      if (!known) {
        seenStrokes.set(binding.token, { node: binding.node, value });
        strokes.push(value);
        continue;
      }
      if (known.value.role !== value.role) {
        pousserLocalise(warnings, 'Layer', binding.node, {
          famille: 'variables',
          conflitDeRole: binding.token,
          manque: `le stroke ${toRef(binding.token)} peint ici le rôle « ${value.role} », `
            + `mais le layer « ${known.node.name} » lui donne déjà le rôle `
            + `« ${known.value.role} ».`,
          impact: `Le développeur rendra ce stroke comme sur « ${known.node.name} ».`,
          action: 'Reliez ces usages à deux variables distinctes, puis réexportez.',
        });
      }
      // Le calque porte ce token : il figure sous sa clé (FORMAT.md, `paintPlacements`), même rendu avec la géométrie du premier.
      if (binding.node.id && !known.value.nodeIds?.includes(binding.node.id)) {
        known.value.nodeIds = [...(known.value.nodeIds ?? []), binding.node.id];
      }
      // Même token, géométrie différente : la feuille n'a qu'une entrée par
      // token, ce cas reste réellement irreprésentable.
      if (memeLargeur(known.value.width, value.width) && known.value.align === value.align
        && known.value.inLayout === value.inLayout) continue;
      // TODO(texte) Valider le cas d'un même stroke compté dans la mise en page sur un seul des deux layers.
      const cible = await sujetDuChamp(binding.node, [...BINDING_PATTERNS.strokeWidth.flat(), 'strokeAlign', 'strokesIncludedInLayout'], true);
      pousserNote(warnings, pointDe(cible.texte, {
        famille: 'variables',
        ...(known.value.inLayout === value.inLayout ? { champ: 'stroke' } : {}),
        manque: known.value.inLayout !== value.inLayout
          ? `son stroke ${toRef(binding.token)} est déjà posé par le layer « ${known.node.name} », dont l’auto layout le compte autrement dans la mise en page.`
          : `le token ${toRef(binding.token)} a une autre épaisseur ou un autre alignement que sur ${await calqueDansSaVariante(known.node)}.`,
        impact: known.value.inLayout !== value.inLayout
          ? `Le développeur rendra les deux strokes comme celui de « ${known.node.name} ».`
          : `Le contrat ne garde que celui de « ${known.node.name} » : la stroke weight et `
          + `l'alignement de ce layer manqueront au développeur.`,
        action: `Réglez les deux strokes de la même façon, ou reliez-les à deux variables `
          + `différentes, puis réexportez.`,
      }), cible);
      continue;
    }

    const known = seenPaints.get(binding.token);
    if (known) {
      if (known.role !== role) {
        pousserLocalise(warnings, 'Layer', binding.node, {
          famille: 'variables',
          conflitDeRole: binding.token,
          manque: `la couleur ${toRef(binding.token)} peint ici le rôle « ${role} », mais le `
            + `layer « ${known.node.name} » lui donne déjà le rôle « ${known.role} ».`,
          impact: `Le développeur rendra cette couleur comme sur « ${known.node.name} ».`,
          action: 'Reliez ces usages à deux variables distinctes, puis réexportez.',
        });
      }
      if (binding.node.id) {
        const color = paints.find((candidate) => candidate.token === binding.token);
        if (color && !color.nodeIds?.includes(binding.node.id)) {
          color.nodeIds = [...(color.nodeIds ?? []), binding.node.id];
        }
      }
      continue;
    }
    seenPaints.set(binding.token, { node: binding.node, role });
    paints.push({
      token: binding.token,
      role,
      ...(binding.node.id ? { nodeIds: [binding.node.id] } : {}),
    });
  }

  const feuille = { paints, strokes };
  observations.set(feuille, { libres: libresVus, nonLues, visibles: visiblesVus });
  releves.set(feuille, { lus: champsLus, peintures, dependances: new Map() });
  return feuille;
}

/** Une couleur que le composant pose dans une dépendance sans pouvoir la publier : l'écart d'un calque de la dépendance avec son maître. */
export type PerteDePeinture = {
  code: typeof CODE_PERTE_PORTABLE;
  severity: 'warning';
  /** La phrase que `meta.diagnostics` publiera : le calque de la dépendance et le geste du designer. */
  message: string;
  /** Le nom du composant de la dépendance, et le nom Figma du calque qui la pose. */
  dependance: string;
  calque: string;
  /** L'identifiant de l'instance de la dépendance dans le document. */
  nodeId: string;
};

const memesIdentifiants = (gauche: readonly VariableAlias[], droite: readonly VariableAlias[]): boolean =>
  gauche.length === droite.length && gauche.every((alias, rang) => alias.id === droite[rang].id);

/**
 * La position d'un calque dans l'instance qui le contient : son identifiant sans celui de l'instance (`I<instance>;<calque>`), vide pour
 * l'instance elle-même. Elle est la même dans le maître d'une variante et dans chaque occurrence, où l'identifiant du calque copié porte
 * en plus l'instance qui pose la pièce. Un identifiant étranger à l'instance reste entier.
 */
function suffixeDansLInstance(id: string, instance: string): string {
  if (id === instance) return '';
  const prefixe = [`${instance};`, `I${instance};`].find((candidat) => id.startsWith(candidat));
  return prefixe === undefined ? id : id.slice(prefixe.length);
}

/** Un calque d'une instance et le calque qu'il doit tenir : l'attendu, dans le maître du composant placé. */
export interface Correspondance<N> {
  readonly noeud: N;
  readonly contrepartie: N;
  /**
   * Sous un glyphe échangé (P22, 12.15), le calque de même position dans le maître de la dépendance : ce que la dépendance pose à cet
   * emplacement avant l'échange. Absent ailleurs, et quand le glyphe remplacé n'a pas les mêmes enfants que le glyphe posé.
   */
  readonly origine?: N;
}

/**
 * Ce que le parcours des correspondances lit, par des lecteurs que l'appelant fournit : le moteur lit les nœuds Figma, Architect sa
 * mémoire de champs. Aucune règle de correspondance ne vit de leur côté.
 */
export interface LecteursDeCorrespondance<N extends { readonly id: string; readonly type: string }> {
  /** Les enfants d'un calque ; vides quand il n'en a pas ou que la lecture est refusée. */
  enfants(noeud: N): readonly N[];
  /** Le composant principal d'une instance de l'hôte ou de la dépendance ; `null` quand il ne se lit pas. */
  maitreDeLInstance(instance: N): Promise<N | null>;
  /** Le composant principal d'une instance du maître placé, sans la mémoire des instances de l'hôte ; `null` quand il ne se lit pas. */
  maitreDeLaContrepartie(instance: N): Promise<N | null>;
  /** Un enfant que le parcours ne compare pas et ne descend pas : masqué, ou dépendance qui a son propre parcours. */
  ignore(enfant: N): boolean;
}

/**
 * Les calques d'une instance de dépendance avec leur contrepartie dans le maître du composant placé (forme 15.0, §2.8 ; F20) : la
 * seule correspondance, que le moteur et Architect appellent. Les enfants s'apparient par position ; le parcours s'arrête sous un
 * SLOT et quand les nombres d'enfants diffèrent. Une instance intérieure dont le composant a changé (glyphe échangé) se compare au
 * maître de son nouveau composant, jamais à celui qu'elle remplace ; quand les maîtres sont identiques, elle garde l'instance
 * attendue, qui porte les peintures que le maître du propriétaire avait déjà posées. Sous le glyphe échangé, `origine` rend le calque
 * de même position du glyphe remplacé : le lecteur y lit ce que la dépendance pose, et en décide (`peinturesAttenduesDeLaDependance`). Une instance dont le maître ne se lit pas n'est
 * pas comparée.
 */
export async function* correspondancesDeLaDependance<N extends { readonly id: string; readonly type: string }>(
  dependance: N, maitre: N, lecteurs: LecteursDeCorrespondance<N>,
): AsyncGenerator<Correspondance<N>> {
  const pile: Array<Correspondance<N>> = [{ noeud: dependance, contrepartie: maitre }];
  while (pile.length > 0) {
    const courant = pile.pop() as Correspondance<N>;
    yield courant;
    const { noeud, contrepartie, origine } = courant;
    const enfants = lecteurs.enfants(noeud);
    const attendus = lecteurs.enfants(contrepartie);
    if (noeud.type === 'SLOT' || enfants.length !== attendus.length) continue;
    // Sous un glyphe échangé, l'origine descend avec lui, calque à calque, tant que ses enfants sont aussi nombreux.
    const anciens = origine === undefined ? [] : lecteurs.enfants(origine);
    const memeForme = origine !== undefined && anciens.length === enfants.length;
    for (const [rang, enfant] of enfants.entries()) {
      if (lecteurs.ignore(enfant)) continue;
      const ancien = memeForme ? { origine: anciens[rang] } : {};
      if (enfant.type !== 'INSTANCE') { pile.push({ noeud: enfant, contrepartie: attendus[rang], ...ancien }); continue; }
      // Un glyphe échangé se compare au maître de son nouveau composant : ce que l'ancien portait ne lui est pas transmis.
      const posePar = await lecteurs.maitreDeLInstance(enfant);
      const prevue = attendus[rang].type === 'INSTANCE' ? await lecteurs.maitreDeLaContrepartie(attendus[rang]) : null;
      if (!posePar) continue;
      if (prevue && prevue.id === posePar.id) { pile.push({ noeud: enfant, contrepartie: attendus[rang], ...ancien }); continue; }
      // L'ancien glyphe reste lisible : la dépendance y pose ses propres liaisons, que le glyphe échangé peut garder.
      pile.push({ noeud: enfant, contrepartie: posePar, origine: attendus[rang] });
    }
  }
}

/** Une retouche de texte se dit sur le calque lui-même, dans le canal que l'Exporter et Architect lisent : le designer y rétablit le style. */
function signalerLaRetouche(noeud: SceneNode, dependance: string, retouche: RetoucheDuTexte, warnings: string[]): void {
  pousserLocalise(warnings, 'Layer', noeud, typeof retouche === 'string' ? {
    famille: 'styles',
    manque: `son style de texte a été ${retouche === 'style' ? 'retiré' : 'remplacé'} dans le composant référencé « ${dependance} ».`,
    impact: `Le développeur rendra ce texte avec son style de texte d’origine.`,
    action: `Rétablissez le style de texte du composant principal, puis réexportez.`,
  } : {
    famille: 'styles',
    champ: retouche.reglage,
    manque: `ce réglage a été modifié dans le composant référencé « ${dependance} ».`,
    impact: `Le développeur rendra ce texte avec son réglage d’origine.`,
    action: `Rétablissez le réglage du composant principal, puis réexportez.`,
  });
}

/**
 * Les couleurs qu'un composant pose dans les dépendances qu'il contient (forme 15.0, §2.8, D3 ; F19, F20), et les textes de ces
 * dépendances dont il a retouché la typographie à la main (`retouchesDuTexte`).
 *
 * Chaque calque d'une instance de dépendance se compare à sa contrepartie (`correspondancesDeLaDependance`) : un glyphe échangé se
 * compare au maître de son nouveau composant, et sa couleur propre n'est pas une couleur posée. Quand chaque liaison du calque est celle que le
 * maître de la dépendance pose au même emplacement (`origine`), il se compare à ce maître : la liaison reste celle de la dépendance (12.15). La comparaison porte sur les liaisons
 * effectives, jamais sur `overrides`, qui exclut ce que l'instance
 * hérite du maître de son propriétaire. Une liaison qui diffère se publie ; une peinture à la main ou un contour qui diffère reçoit
 * une perte. Les couleurs se rattachent à l'instance de la dépendance : `paintPlacements` les place au slot qui porte `composes`.
 *
 */
export async function couleursDesDependances(
  racine: SceneNode,
  resolver: TokenResolver,
  composed: ComposedInstances,
  maitres: ReadonlyMap<string, ComponentNode>,
  warnings: string[] = [],
): Promise<{ feuille: VariantTokenLeaves; pertes: PerteDePeinture[] }> {
  const paints: VariantColor[] = [];
  const pertes: PerteDePeinture[] = [];
  const lus = new Set<string>();
  const peintures: PeintureReleveeDUnCalque[] = [];
  const calques = new Map<string, { instance: string; suffixe: string }>();
  // Le token que la résolution rend à une liaison que la dépendance change : seule cette liaison se publie, donc se résout.
  const tokensResolus = new Map<string, string>();
  const dependances = composed.size === 0
    ? []
    : getAllNodes(racine, [], composed).filter((noeud) => noeud !== racine && noeud.type === 'INSTANCE' && composed.has(noeud.id) && !estUnArret(composed, noeud.id) && !isStaticallyHidden(noeud));
  const lecteurs: LecteursDeCorrespondance<SceneNode> = {
    enfants: enfantsDe,
    maitreDeLInstance: (instance) => maitreDansLIndex(instance, maitres),
    maitreDeLaContrepartie: (instance) => maitreDansLIndex(instance, new Map()),
    ignore: (enfant) => isStaticallyHidden(enfant) || composed.has(enfant.id),
  };
  for (const dependance of dependances) {
    const nom = composed.get(dependance.id)?.component ?? dependance.name;
    const perdre = (noeud: SceneNode, champ: 'fills' | 'strokes') => {
      const contour = champ === 'strokes';
      const point = pointDe(sujetSansNode('Layer', dependance.name, 'nom-publie'), {
        famille: 'imbriques',
        manque: contour
          ? `le composant référencé « ${nom} » reçoit un stroke modifié sur « ${noeud.name} ».`
          : `le composant référencé « ${nom} » reçoit une couleur sans variable sur « ${noeud.name} ».`,
        impact: `Le développeur rendra ce composant référencé avec ${contour ? 'son stroke' : 'sa couleur'} d’origine.`,
        action: contour
          ? `Rétablissez le stroke du composant principal, puis réexportez.`
          : `Reliez cette couleur à une variable, puis réexportez.`,
      });
      const message = phraseDe(point);
      if (!pertes.some((perte) => perte.nodeId === dependance.id && perte.message === message)) {
        pertes.push({ code: CODE_PERTE_PORTABLE, severity: 'warning', message, dependance: nom, calque: dependance.name, nodeId: dependance.id });
      }
    };
    const maitre = await maitreDansLIndex(dependance, maitres);
    if (!maitre) continue;
    for await (const { noeud, contrepartie, origine } of correspondancesDeLaDependance(dependance, maitre, lecteurs)) {
      for (const retouche of retouchesDuTexte(noeud, contrepartie)) signalerLaRetouche(noeud, nom, retouche, warnings);
      for (const champ of BOUND_FIELDS) {
        const posee = await lirePeintures(noeud, champ);
        let attendue = await lirePeintures(contrepartie, champ);
        // Un glyphe échangé garde la liaison que le maître de la dépendance pose à cet emplacement : elle est celle de la dépendance, non une couleur de l'hôte.
        if (origine && posee.lues && attendue.lues) {
          const deLOrigine = await lirePeintures(origine, champ);
          const origines = deLOrigine.lues?.map((paint, indice) => peintureDuKit(paint, champ, indice, origine.id));
          if (origines && peinturesAttenduesDeLaDependance(
            posee.lues.map((paint, indice) => peintureDuKit(paint, champ, indice, noeud.id)),
            attendue.lues.map((paint, indice) => peintureDuKit(paint, champ, indice, contrepartie.id)), origines,
          ) === origines) attendue = deLOrigine;
        }
        const differe = !memesIdentifiants(posee.aliases, attendue.aliases) || posee.libres !== attendue.libres || !memesCouleursLibres(posee.lues, attendue.lues);
        // Les variables des peintures que le maître porte au même indice, et celles des peintures que l'hôte pose : seules les secondes se publient.
        const tenues = new Set<string>();
        const changees = new Set<string>();
        let libresChangees = 0;
        // Le relevé garde chaque peinture lue du calque, changée ou non : le jugement des pièces les compare à celles de chaque occurrence.
        if (posee.lues) {
          lus.add(`${noeud.id}|${champ}`);
          calques.set(noeud.id, { instance: dependance.id, suffixe: suffixeDansLInstance(noeud.id, dependance.id) });
          posee.lues.forEach((paint, indice) => {
            const alias = aliasDuPaint(paint);
            const visible = peintureVisible(paint);
            const signature = signatureDeLaPeinture(paint, alias);
            const libre = peint(paint) && !alias;
            // Une peinture est tenue de sa dépendance quand celle du maître, au même indice, est la même : le champ entier peut différer
            // sans que cette peinture ait changé. Sans lecture du maître, le champ entier décide.
            const duMaitre = attendue.lues?.[indice];
            const heritee = duMaitre
              ? etatDeLaPeintureDInstance(peintureDuKit(paint, champ, indice, noeud.id), peintureDuKit(duMaitre, champ, indice, contrepartie.id)) === 'inchangee'
              : paint.type === 'SOLID' && !differe;
            if (alias && peint(paint)) (heritee ? tenues : changees).add(alias.id);
            if (libre && !heritee) libresChangees++;
            peintures.push({
              nodeId: noeud.id, champ, indice, visible, libre, signature,
              ...(alias ? { variable: alias.id } : {}),
              ...(heritee ? { heritee: true as const } : {}),
              ...(heritee && visible ? { jeton: alias ? alias.id : signature } : {}),
            });
          });
        }
        const nonUnies = (posee.lues ?? []).filter((paint, indice) => paint.type !== 'SOLID' && !egalesExactement(paint, attendue.lues?.[indice]));
        for (const point of avertissementsDesPeinturesNonUnies(noeud, champ, nonUnies)) {
          const message = pousserNote(warnings, point, sujet('Layer', noeud));
          pertes.push({ code: CODE_PERTE_PORTABLE, severity: 'warning', message, dependance: nom, calque: dependance.name, nodeId: dependance.id });
        }
        if (!differe) continue;
        if (champ === 'strokes') {
          if ((posee.lues ? changees.size : posee.aliases.length) > 0 || (posee.lues ? libresChangees : posee.libres) > 0) perdre(noeud, champ);
          continue;
        }
        if ((posee.lues ? libresChangees : posee.libres) > 0) perdre(noeud, champ);
        for (const alias of posee.aliases) {
          if (tenues.has(alias.id) && !changees.has(alias.id)) continue;
          const token = await resolver.resolve(alias, { nodeName: noeud.name, nodeId: noeud.id, field: fieldLabel(champ) });
          if (!token) continue;
          tokensResolus.set(`${noeud.id}|${champ}|${alias.id}`, token);
          const connue = paints.find((couleur) => couleur.token === token);
          if (connue) {
            if (!connue.nodeIds?.includes(dependance.id)) connue.nodeIds = [...(connue.nodeIds ?? []), dependance.id];
            continue;
          }
          paints.push({ token, role: colorRole(token, { isStroke: false, isText: estUnCalqueTexte(noeud), isIconTarget: estUnTypeDeTrace(noeud.type) }), nodeIds: [dependance.id] });
        }
      }
    }
  }
  const feuille: VariantTokenLeaves = { paints, strokes: [] };
  const relevees = peintures.map((peinture) => {
    const jeton = peinture.heritee || peinture.variable === undefined || !peinture.visible ? undefined : tokensResolus.get(`${peinture.nodeId}|${peinture.champ}|${peinture.variable}`);
    return jeton === undefined ? peinture : { ...peinture, jeton };
  });
  if (relevees.length > 0 || lus.size > 0) releves.set(feuille, { lus, peintures: relevees, dependances: calques });
  return { feuille, pertes };
}

/**
 * Une feuille où les couleurs de dépendance s'ajoutent à celles du composant ; la feuille d'origine reste intacte. Le relevé des peintures
 * réunit celui du composant et celui des dépendances : une peinture se retrouve à son calque, champ et indice, une seule fois.
 */
export function joindreLesCouleursDesDependances(feuille: VariantTokenLeaves, supplement: VariantTokenLeaves): VariantTokenLeaves {
  const jointe = supplement.paints.length === 0 ? feuille : joindre(feuille, supplement);
  const base = releves.get(feuille);
  const plus = releves.get(supplement);
  if (plus) {
    const vues = new Set((base?.peintures ?? []).map(({ nodeId, champ, indice }) => `${nodeId}|${champ}|${indice}`));
    releves.set(jointe, {
      lus: new Set([...(base?.lus ?? []), ...plus.lus]),
      peintures: [...(base?.peintures ?? []), ...plus.peintures.filter(({ nodeId, champ, indice }) => !vues.has(`${nodeId}|${champ}|${indice}`))],
      dependances: new Map([...(base?.dependances ?? []), ...plus.dependances]),
    });
  } else if (base && jointe !== feuille) releves.set(jointe, base);
  return jointe;
}

function joindre(feuille: VariantTokenLeaves, supplement: VariantTokenLeaves): VariantTokenLeaves {
  const paints = feuille.paints.map((couleur) => ({ ...couleur, ...(couleur.nodeIds ? { nodeIds: [...couleur.nodeIds] } : {}) }));
  for (const couleur of supplement.paints) {
    const connue = paints.find((candidate) => candidate.token === couleur.token);
    if (!connue) { paints.push({ ...couleur, ...(couleur.nodeIds ? { nodeIds: [...couleur.nodeIds] } : {}) }); continue; }
    for (const id of couleur.nodeIds ?? []) if (!connue.nodeIds?.includes(id)) connue.nodeIds = [...(connue.nodeIds ?? []), id];
  }
  return { paints, strokes: feuille.strokes };
}
