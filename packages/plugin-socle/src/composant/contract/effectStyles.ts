/**
 * Les effect styles des calques publiés : le catalogue `effectStyles` et les
 * usages de chaque vue exacte.
 *
 * Même modèle que `extractVariantTypography.ts` : le style fait autorité, ses
 * liaisons se lisent sur `style.effects[i].boundVariables` et jamais sur le
 * calque, et un chargeur injectable rend le style d'un identifiant. Les
 * porteurs viennent de `extractLayout`, qui ne les relève que sur les calques
 * publiés d'une vue exacte : une dépendance garde ses effets pour son contrat.
 */
import { normalizeName, toRef } from '@ucm-kit/core/format';
import type {
  BlurEffect,
  EffectStyleDefinition,
  EffectStyleUse,
  ShadowEffect,
} from '@ucm-kit/core/format';
import { firstVariableAlias } from '../variables';
import type { TokenResolver } from '../variables';
import {
  estUneRacineDeVariant,
  noter,
  pousserLocalise,
  pousserPourLesVariants,
  pousserSansNode,
  sujet,
} from './localisation';
import type { EffetOmis } from './localisation';
import { signalerLOmbreNonDessinee } from './ombresNonDessinees';
import { champDuNoeud, styleDeLaPortee } from './porteeDAnalyse';

/** Un calque publié qui porte des effets, et son chemin dans la vue. */
export type EffectCarrier = { node: SceneNode; slotPath: string[] };

export type EffectStyleLoader = (id: string) => Promise<BaseStyle | null>;

/** Un effet tel que Figma le rend : ses champs varient selon son type. */
type EffetFigma = {
  type?: unknown;
  visible?: unknown;
  blendMode?: unknown;
  blurType?: unknown;
  showShadowBehindNode?: unknown;
  color?: unknown;
  offset?: { x?: unknown; y?: unknown };
  radius?: unknown;
  spread?: unknown;
  boundVariables?: Record<string, unknown>;
};

function effetsVisibles(valeur: unknown): EffetFigma[] {
  return Array.isArray(valeur)
    ? (valeur as EffetFigma[]).filter((effet) => effet && effet.visible !== false)
    : [];
}

function styleIdDe(node: SceneNode): string {
  const id = champDuNoeud(node, 'effectStyleId');
  return typeof id === 'string' ? id : '';
}

/** Vrai si ce calque porte un effect style ou un effet visible. */
export function porteDesEffets(node: SceneNode): boolean {
  return styleIdDe(node) !== ''
    || effetsVisibles((node as unknown as { effects?: unknown }).effects).length > 0;
}

/**
 * Un champ d'effet : sa clé publiée, sa liaison Figma, le libellé du panneau,
 * ce qu'il décrit, et sa valeur lue. Une valeur nulle ou absente n'a rien à
 * tokeniser ; `color` n'a pas de valeur neutre.
 */
type ChampDEffet = {
  cle: 'color' | 'offsetX' | 'offsetY' | 'blur' | 'spread';
  liaison: 'color' | 'offsetX' | 'offsetY' | 'radius' | 'spread';
  libelle: string;
  decrit: string;
  valeur: (effet: EffetFigma) => unknown;
};

const CHAMPS_D_OMBRE: readonly ChampDEffet[] = [
  { cle: 'color', liaison: 'color', libelle: 'color', decrit: 'la couleur de cette ombre', valeur: () => undefined },
  { cle: 'offsetX', liaison: 'offsetX', libelle: 'x', decrit: 'le décalage horizontal de cette ombre', valeur: (effet) => effet.offset?.x },
  { cle: 'offsetY', liaison: 'offsetY', libelle: 'y', decrit: 'le décalage vertical de cette ombre', valeur: (effet) => effet.offset?.y },
  { cle: 'blur', liaison: 'radius', libelle: 'blur', decrit: 'le flou de cette ombre', valeur: (effet) => effet.radius },
  { cle: 'spread', liaison: 'spread', libelle: 'spread', decrit: 'l’étendue de cette ombre', valeur: (effet) => effet.spread },
];

const CHAMPS_DE_FLOU: readonly ChampDEffet[] = [
  { cle: 'blur', liaison: 'radius', libelle: 'blur', decrit: 'le rayon de ce flou', valeur: (effet) => effet.radius },
];

const OMBRES: Readonly<Record<string, { type: ShadowEffect['type']; nom: string }>> = {
  DROP_SHADOW: { type: 'drop-shadow', nom: 'Drop shadow' },
  INNER_SHADOW: { type: 'inner-shadow', nom: 'Inner shadow' },
};

const FLOUS: Readonly<Record<string, BlurEffect['type']>> = {
  LAYER_BLUR: 'layer-blur',
  BACKGROUND_BLUR: 'backdrop-blur',
};

/** Le nom qu'affiche le panneau Figma pour un effet que le contrat n'écrit pas. */
const NOMS_NON_PRIS: Readonly<Record<string, string>> = {
  NOISE: 'Noise',
  TEXTURE: 'Texture',
  GLASS: 'Glass',
  SHADER: 'Shader',
};

/** `COLOR_BURN` devient « Color burn », comme dans le menu des modes de fusion. */
export function libelleDeFusion(mode: unknown): string {
  const texte = String(mode).toLowerCase().replace(/_/g, ' ');
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/**
 * Les champs de l'API que porte un effet que le contrat n'écrit pas, `type` compris : la forme 15.0 publie une perte par champ,
 * le type de l'effet nommé dans son message (lot 5.11d). `visible` n'en fait pas partie : un effet masqué ne se rend pas, l'omettre ne
 * change pas le rendu. Seuls les champs que l'effet porte comptent, `boundVariables` seulement quand une variable y est liée ;
 * `couvertureFigma.table.ts` compare ces listes aux typages de Figma.
 */
function champsOmisDe(effet: EffetFigma): EffetOmis {
  const brut = effet as Record<string, unknown>;
  const type = String(effet.type);
  let noms: readonly string[] = [];
  if (type === 'NOISE') {
    noms = ['color', 'blendMode', 'noiseSize', 'noiseSizeVector', 'density', 'noiseType',
      ...(brut.noiseType === 'DUOTONE' ? ['secondaryColor'] : []),
      ...(brut.noiseType === 'MULTITONE' ? ['opacity'] : [])];
  } else if (type === 'TEXTURE') {
    noms = ['noiseSize', 'noiseSizeVector', 'radius', 'clipToShape'];
  } else if (type === 'GLASS') {
    noms = ['lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion', 'radius'];
  } else if (type === 'SHADER') {
    noms = ['id', 'properties'];
  } else if (FLOUS[type]) {
    noms = ['radius', 'blurType', 'startRadius', 'startOffset', 'endOffset'];
  }
  const liees = effet.boundVariables !== undefined && Object.keys(effet.boundVariables).length > 0;
  return {
    type,
    proprietes: ['type', ...noms.filter((nom) => brut[nom] !== undefined), ...(liees ? ['boundVariables'] : [])],
  };
}

type EffetNonPris = { nom: string; propriete?: string; effet?: EffetOmis };

/**
 * Le réglage d'une ombre que CSS ne rend pas, ou `null`. Le contrat et l'export des styles d'effet
 * (`plugin-exporter/src/tokens/stylesComposes.ts`) lisent cette seule règle.
 */
export function ecartDeLOmbre(effet: { blendMode?: unknown; showShadowBehindNode?: unknown }):
  { propriete: 'blendMode'; fusion: string } | { propriete: 'showShadowBehindNode' } | null {
  if (effet.blendMode !== undefined && effet.blendMode !== 'NORMAL') return { propriete: 'blendMode', fusion: libelleDeFusion(effet.blendMode) };
  if (effet.showShadowBehindNode === true) return { propriete: 'showShadowBehindNode' };
  return null;
}

/**
 * Le nom de l'effet que le contrat n'écrit pas, ou `null` s'il l'écrit.
 *
 * Une ombre hors du mode « Normal » change sa couleur selon ce qu'elle
 * recouvre, et une ombre visible derrière un calque transparent peint sous
 * son fill : `box-shadow` ne rend ni l'une ni l'autre. Un effet que le contrat
 * n'écrit pas du tout (bruit, texture, flou progressif, verre, shader) porte ses
 * champs dans `effet`.
 */
function effetNonPris(effet: EffetFigma): EffetNonPris | null {
  const ombre = OMBRES[String(effet.type)];
  if (ombre) {
    const ecart = ecartDeLOmbre(effet);
    if (ecart?.propriete === 'blendMode') return { nom: `${ombre.nom} en blend mode « ${ecart.fusion} »`, propriete: 'blendMode' };
    if (ecart) return { nom: `${ombre.nom} visible derrière le layer`, propriete: 'showShadowBehindNode' };
    return null;
  }
  if (FLOUS[String(effet.type)]) {
    return effet.blurType === 'PROGRESSIVE' ? { nom: 'Progressive blur', effet: champsOmisDe(effet) } : null;
  }
  return { nom: NOMS_NON_PRIS[String(effet.type)] ?? String(effet.type), effet: champsOmisDe(effet) };
}

/** Les effets visibles d'un calque que le contrat n'écrit pas du tout, chacun avec ses champs et la signature de ses réglages. */
export function effetsOmisDuCalque(node: SceneNode): Array<{ omis: EffetOmis; signature: string }> {
  const omis: Array<{ omis: EffetOmis; signature: string }> = [];
  for (const effet of effetsVisibles((node as unknown as { effects?: unknown }).effects)) {
    const nonPris = effetNonPris(effet);
    if (nonPris?.effet) omis.push({ omis: nonPris.effet, signature: signature(effet) });
  }
  return omis;
}

/** Réunit les champs des effets de même type : un type se dit une fois, avec tous ses champs. */
function fusionnerLesEffets(effets: readonly EffetOmis[]): EffetOmis[] {
  const parType = new Map<string, Set<string>>();
  for (const { type, proprietes } of effets) {
    const champs = parType.get(type) ?? new Set<string>();
    for (const propriete of proprietes) champs.add(propriete);
    parType.set(type, champs);
  }
  return [...parType].map(([type, champs]) => ({ type, proprietes: [...champs] }));
}

/**
 * La liste de Figma, dans l'ordre de CSS : le premier effet peint au-dessus.
 *
 * Supposé : Figma range ses effets comme ses fills, le dernier de la liste
 * peint au-dessus. La recette le vérifie sur un style à deux ombres de
 * couleurs opposées.
 */
function ordreCss<T>(effets: readonly T[]): T[] {
  return [...effets].reverse();
}

type StyleCharge = {
  id: string;
  cle: string;
  definition: EffectStyleDefinition;
  style: EffectStyle;
  /** Les messages des effets omis que le message localise : chaque calque qui emploie le style s'y inscrit. */
  omis: string[];
};

/** Traduit un effet que le contrat écrit, en avertissant de chaque champ sans variable. */
async function traduire(
  effet: EffetFigma,
  style: EffectStyle,
  resolver: TokenResolver,
  warnings: string[],
): Promise<ShadowEffect | BlurEffect> {
  const ombre = OMBRES[String(effet.type)];
  const champs = ombre ? CHAMPS_D_OMBRE : CHAMPS_DE_FLOU;
  const traduit: Record<string, string> = {
    type: ombre ? ombre.type : FLOUS[String(effet.type)],
  };
  for (const { cle, liaison, libelle, decrit, valeur } of champs) {
    const alias = firstVariableAlias(effet.boundVariables?.[liaison]);
    const token = alias
      ? await resolver.resolve(alias, { nodeName: style.name, field: libelle })
      : null;
    if (token) {
      traduit[cle] = toRef(token);
      continue;
    }
    // Une variable reliée mais introuvable a déjà son message, écrit par le
    // résolveur. Une valeur nulle n'a rien à tokeniser.
    if (alias) continue;
    const lue = valeur(effet);
    if (cle !== 'color' && (lue === undefined || lue === 0)) continue;
    pousserSansNode(warnings, `Style d’effets « ${style.name} »`, {
      // La 15.0 publie la perte d'une couleur au chemin de cette couleur dans `effectStyles`, une fois par style.
      ...(cle === 'color' ? { styleDEffetsSansCouleur: style.name } : {}),
      famille: 'variables',
      champ: libelle,
      manque: 'aucune variable associée.',
      impact: `Le contrat ne transmettra pas ${decrit}.`,
      action: `Dans le style d’effets, reliez ${libelle} à une variable, puis réexportez.`,
    });
  }
  return traduit as ShadowEffect | BlurEffect;
}

/** Lit un effect style une fois, et le traduit ; `null` quand rien ne s'en publie. */
async function chargerLeStyle(
  id: string,
  resolver: TokenResolver,
  warnings: string[],
  loadStyle: EffectStyleLoader,
): Promise<{ style: EffectStyle; effects: Array<ShadowEffect | BlurEffect>; omis: string[] } | null> {
  const lu = await loadStyle(id).catch(() => null);
  if (!lu || lu.type !== 'EFFECT') return null;
  const style = lu as EffectStyle;
  const effects: Array<ShadowEffect | BlurEffect> = [];
  const omis: string[] = [];
  const visibles = ordreCss(effetsVisibles(style.effects));
  // Deux effets de même nom se disent par une seule phrase : leurs champs se réunissent avant qu'elle parte.
  const champsParNom = new Map<string, EffetOmis[]>();
  for (const effet of visibles) {
    const nonPris = effetNonPris(effet);
    if (nonPris?.effet) champsParNom.set(nonPris.nom, [...champsParNom.get(nonPris.nom) ?? [], nonPris.effet]);
  }
  const dits = new Set<string>();
  for (const effet of visibles) {
    const nonPris = effetNonPris(effet);
    if (nonPris) {
      const { nom, propriete } = nonPris;
      if (dits.has(nom)) continue;
      dits.add(nom);
      const effetsOmis = fusionnerLesEffets(champsParNom.get(nom) ?? []);
      const message = pousserSansNode(warnings, `Style d’effets « ${style.name} »`, {
        ...(propriete ? { propriete } : {}),
        ...(effetsOmis.length > 0 ? { effetsOmis } : {}),
        famille: 'non-exportes',
        manque: `l’effet ${nom} n’est pas pris en charge.`,
        impact: `Le contrat transmettra ce style sans l’effet ${nom}.`,
        action: 'Si cet effet est nécessaire, signalez cette limite au mainteneur du plugin. '
          + 'Sinon, retirez-le du style, puis réexportez.',
      });
      if (effetsOmis.length > 0) omis.push(message);
      continue;
    }
    effects.push(await traduire(effet, style, resolver, warnings));
  }
  return { style, effects, omis };
}

/** JSON aux clés triées : deux listes d'effets égales donnent la même chaîne. */
function signature(valeur: unknown): string {
  return JSON.stringify(valeur, (_cle, contenu) => (
    contenu && typeof contenu === 'object' && !Array.isArray(contenu)
      ? Object.fromEntries(Object.entries(contenu).sort(([a], [b]) => a.localeCompare(b)))
      : contenu
  ));
}

/** Avertit d'un calque qui porte des effets sans effect style. */
function signalerSansStyle(node: SceneNode, warnings: string[]): void {
  if (estUneRacineDeVariant(warnings, node)) {
    pousserPourLesVariants(warnings, node, {
      famille: 'styles',
      titre: 'effect : aucun style d’effets appliqué.',
      impact: 'Le contrat ne transmettra pas les ombres ou les flous des variants concernés.',
      action: 'Appliquez un style d’effets à chaque variant concerné, puis réexportez.',
    });
    return;
  }
  pousserLocalise(warnings, 'Layer', node, {
    famille: 'styles',
    champ: 'effect',
    manque: 'aucun style d’effets appliqué.',
    impact: 'Le contrat ne transmettra pas l’ombre ou le flou de ce layer.',
    action: 'Appliquez à ce layer un style d’effets qui correspond au rendu souhaité, puis '
      + 'réexportez.',
  });
}

/**
 * Avertit des effets locaux d'un calque que le contrat n'écrit pas du tout. Le constat « aucun style » ne les remplace pas : il dit
 * qu'un style manque, celui-ci dit ce que le contrat omet, avec les champs de chaque effet.
 */
function signalerLesEffetsOmis(node: SceneNode, warnings: string[]): void {
  const dits = new Set<string>();
  const effets = effetsVisibles((node as unknown as { effects?: unknown }).effects);
  for (const effet of effets) {
    const nonPris = effetNonPris(effet);
    if (!nonPris?.effet || dits.has(nonPris.nom)) continue;
    dits.add(nonPris.nom);
    const { nom } = nonPris;
    const effetsOmis = fusionnerLesEffets(effets.flatMap((autre) => {
      const lu = effetNonPris(autre);
      return lu?.effet && lu.nom === nom ? [lu.effet] : [];
    }));
    const action = 'Si cet effet est nécessaire, signalez cette limite au mainteneur du plugin. Sinon, retirez-le ';
    if (estUneRacineDeVariant(warnings, node)) {
      pousserPourLesVariants(warnings, node, {
        famille: 'non-exportes',
        titre: `effect : l’effet ${nom} n’est pas pris en charge.`,
        impact: `Le contrat transmettra les variants concernés sans l’effet ${nom}.`,
        action: `${action}de chaque variant concerné, puis réexportez.`,
        effetsOmis,
      });
      continue;
    }
    pousserLocalise(warnings, 'Layer', node, {
      famille: 'non-exportes',
      champ: 'effect',
      manque: `l’effet ${nom} n’est pas pris en charge.`,
      impact: `Le contrat transmettra ce layer sans l’effet ${nom}.`,
      action: `${action}de ce layer, puis réexportez.`,
      effetsOmis,
    });
  }
}

/**
 * Le catalogue des effect styles et les usages de chaque vue exacte.
 *
 * Un style se charge une fois par identifiant ; ses avertissements partent
 * donc une fois. L'écart entre les effets d'un calque et ceux de son style se
 * lit sur chaque calque : Figma garde le style appliqué, marqué modifié. Deux
 * styles dont les noms donnent la même clé se départagent par un suffixe
 * numéroté, `figmaName` gardant le nom d'origine.
 */
export async function extractEffectStyles(
  carriersByComponent: ReadonlyMap<ComponentNode, readonly EffectCarrier[]>,
  resolver: TokenResolver,
  warnings: string[],
  loadStyle: EffectStyleLoader = styleDeLaPortee,
): Promise<{
  effectStyles: Record<string, EffectStyleDefinition>;
  usesByComponent: Map<ComponentNode, EffectStyleUse[]>;
}> {
  const cache = new Map<string, Promise<StyleCharge | null>>();
  const clesPrises = new Set<string>();
  const effectStyles = new Map<string, EffectStyleDefinition>();
  const usesByComponent = new Map<ComponentNode, EffectStyleUse[]>();

  const charger = (id: string): Promise<StyleCharge | null> => {
    let enCours = cache.get(id);
    if (!enCours) {
      enCours = chargerLeStyle(id, resolver, warnings, loadStyle).then((charge) => {
        if (!charge) return null;
        const base = normalizeName(charge.style.name) || 'effect';
        let cle = base;
        for (let rang = 2; clesPrises.has(cle); rang += 1) cle = `${base}-${rang}`;
        clesPrises.add(cle);
        return {
          id,
          cle,
          definition: { figmaName: charge.style.name, effects: charge.effects },
          style: charge.style,
          omis: charge.omis,
        };
      });
      cache.set(id, enCours);
    }
    return enCours;
  };

  for (const [component, carriers] of carriersByComponent) {
    const uses: EffectStyleUse[] = [];
    for (const { node, slotPath } of carriers) {
      const id = styleIdDe(node);
      if (!id) {
        if (effetsVisibles((node as unknown as { effects?: unknown }).effects).length > 0) {
          signalerSansStyle(node, warnings);
          signalerLesEffetsOmis(node, warnings);
        }
        continue;
      }
      const charge = await charger(id);
      if (!charge) {
        pousserLocalise(warnings, 'Layer', node, {
          famille: 'styles',
          manque: 'le style d’effets appliqué est introuvable.',
          impact: 'Le contrat ne transmettra pas l’ombre ou le flou de ce layer.',
          action: 'Appliquez de nouveau un style d’effets accessible dans Figma, puis réexportez.',
        });
        continue;
      }
      // Le style omis d'une vue qui ne publie aucun usage garde sa perte : elle se dit sur chaque calque qui l'emploie.
      for (const message of charge.omis) noter(warnings, message, sujet('Layer', node));
      const effetsDuCalque = (node as unknown as { effects?: unknown }).effects;
      if (signature(effetsDuCalque) !== signature(charge.style.effects)) {
        pousserLocalise(warnings, 'Layer', node, {
          famille: 'styles',
          manque: `ses effets diffèrent du style « ${charge.style.name} ».`,
          impact: 'Le contrat transmettra les réglages du style, sans les modifications propres '
            + 'à ce layer.',
          action: 'Réappliquez le style pour retrouver ses réglages, ou créez et appliquez un '
            + 'style correspondant au rendu souhaité, puis réexportez.',
        });
      }
      if (charge.definition.effects.length === 0) continue;
      signalerLOmbreNonDessinee(node, warnings);
      effectStyles.set(charge.cle, charge.definition);
      uses.push({ slotPath: [...slotPath], style: charge.cle });
    }
    usesByComponent.set(component, uses);
  }

  return { effectStyles: Object.fromEntries(effectStyles), usesByComponent };
}
