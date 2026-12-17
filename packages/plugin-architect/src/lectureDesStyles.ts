/**
 * La lecture des styles locaux de texte et d'effet du fichier, avec les variables de leurs champs liés. Une seule passe : chaque méthode
 * de style de Figma est appelée une fois, et rien n'est écrit. Le style est copié dans la forme que le kit juge (`StyleLocalLu`), sans
 * garder d'objet de Figma.
 *
 * Un style que Figma ne rend pas, ou une méthode absente ou qui lève, donne aucun style de cette sorte : la lecture n'invente rien et ne
 * bloque pas les constats des variables. Les styles de peinture (dégradés) ne se lisent pas : aucun constat ne les juge.
 */
import type { EffetLu, LiaisonDeStyle, StyleDeTexteLu, StyleDOmbreLu, StyleLocalLu } from '@ucm-kit/core/controles';
import { convertirVariable, type CollectionFigma, type VariableFigma } from './lecture';

/** Sans accès aux variables, la lecture conserve seulement les noms des champs liés. */
export interface PortDesStyles {
  getLocalTextStylesAsync?(): Promise<readonly StyleDeTexteFigma[]>;
  getLocalEffectStylesAsync?(): Promise<readonly StyleDEffetFigma[]>;
  variables?: {
    getVariableByIdAsync(id: string): Promise<VariableFigma | null>;
    getVariableCollectionByIdAsync(id: string): Promise<CollectionFigma | null>;
  };
}

interface StyleDeBase { readonly id: string; readonly name: string; readonly boundVariables?: Readonly<Record<string, unknown>> }

export interface StyleDeTexteFigma extends StyleDeBase {
  readonly fontName?: { readonly family?: string; readonly style?: string };
  readonly fontSize?: number;
  readonly lineHeight?: { readonly unit: 'PIXELS' | 'PERCENT' | 'AUTO'; readonly value?: number };
  readonly letterSpacing?: { readonly unit: 'PIXELS' | 'PERCENT'; readonly value: number };
  readonly paragraphSpacing?: number;
  readonly paragraphIndent?: number;
}

export interface StyleDEffetFigma extends StyleDeBase {
  readonly effects?: readonly {
    readonly type: string;
    readonly color?: { readonly r: number; readonly g: number; readonly b: number; readonly a?: number };
    readonly offset?: { readonly x: number; readonly y: number };
    readonly radius?: number;
    readonly spread?: number;
    readonly boundVariables?: Readonly<Record<string, unknown>>;
  }[];
}

/** Les champs que `boundVariables` lie : une entrée vide ou absente n'est pas une liaison. */
const champsLies = (liaisons: Readonly<Record<string, unknown>> | undefined): string[] =>
  Object.entries(liaisons ?? {}).filter(([, liaison]) => liaison !== undefined && liaison !== null && !(Array.isArray(liaison) && liaison.length === 0)).map(([champ]) => champ);

const sansIndefini = <T extends object>(objet: T): T => Object.fromEntries(Object.entries(objet).filter(([, valeur]) => valeur !== undefined)) as T;

type LireLesLiaisons = (champs: Readonly<Record<string, unknown>> | undefined) => Promise<readonly LiaisonDeStyle[] | undefined>;

function lectureEnCache<T>(lire: (id: string) => Promise<T | null>): (id: string) => Promise<T | null> {
  const cache = new Map<string, Promise<T | null>>();
  return (id) => {
    let lecture = cache.get(id);
    if (!lecture) {
      lecture = Promise.resolve().then(() => lire(id)).catch(() => null);
      cache.set(id, lecture);
    }
    return lecture;
  };
}

function lecteurDesLiaisons(port: PortDesStyles): LireLesLiaisons {
  const variables = port.variables;
  if (!variables) return async () => undefined;
  const lireVariable = lectureEnCache((id) => variables.getVariableByIdAsync(id));
  const lireCollection = lectureEnCache((id) => variables.getVariableCollectionByIdAsync(id));
  return async (champs) => Promise.all(champsLies(champs).map(async (champ): Promise<LiaisonDeStyle> => {
    const illisible = { champ, variable: null };
    try {
      const alias = champs?.[champ];
      if (!alias || typeof alias !== 'object' || !('type' in alias) || alias.type !== 'VARIABLE_ALIAS' || !('id' in alias) || typeof alias.id !== 'string') return illisible;
      const variable = await lireVariable(alias.id);
      if (!variable) return illisible;
      const lue = convertirVariable(variable);
      if (!lue || lue.type === 'EASING' || lue.type === 'TIMING') return illisible;
      const collection = await lireCollection(variable.variableCollectionId);
      if (!collection) return illisible;
      return { champ, variable: { id: lue.id, cle: variable.key, nom: lue.nom, collection: collection.name, type: lue.type, distante: lue.distante } };
    } catch { return illisible; }
  }));
}

async function styleDeTexte(style: StyleDeTexteFigma, lireLiaisons: LireLesLiaisons): Promise<StyleDeTexteLu> {
  return sansIndefini({
    sorte: 'texte' as const, id: style.id, nom: style.name,
    famille: style.fontName?.family, graisse: style.fontName?.style, taille: style.fontSize,
    interligne: style.lineHeight === undefined ? undefined : sansIndefini({ unite: style.lineHeight.unit, valeur: style.lineHeight.value }),
    espacement: style.letterSpacing === undefined ? undefined : { unite: style.letterSpacing.unit, valeur: style.letterSpacing.value },
    espacementDesParagraphes: style.paragraphSpacing, retraitDesParagraphes: style.paragraphIndent,
    liees: champsLies(style.boundVariables),
    liaisons: await lireLiaisons(style.boundVariables),
  });
}

async function styleDOmbre(style: StyleDEffetFigma, lireLiaisons: LireLesLiaisons): Promise<StyleDOmbreLu> {
  return {
    sorte: 'ombre', id: style.id, nom: style.name,
    effets: await Promise.all((style.effects ?? []).map(async (effet): Promise<EffetLu> => sansIndefini({
      type: effet.type, couleur: effet.color === undefined ? undefined : { r: effet.color.r, g: effet.color.g, b: effet.color.b, ...(effet.color.a === undefined ? {} : { a: effet.color.a }) },
      x: effet.offset?.x, y: effet.offset?.y, flou: effet.radius, etalement: effet.spread, liees: champsLies(effet.boundVariables),
      liaisons: await lireLiaisons(effet.boundVariables),
    }))),
  };
}

/** Les styles locaux de texte, puis d'effet. Chaque méthode est appelée une fois ; une méthode qui lève ou qui manque ne rend aucun style de sa sorte. */
export async function lireLesStylesLocaux(port: PortDesStyles): Promise<StyleLocalLu[]> {
  const lireLiaisons = lecteurDesLiaisons(port);
  const lire = async <T, R>(methode: (() => Promise<readonly T[]>) | undefined, copier: (style: T) => Promise<R>): Promise<R[]> => {
    if (typeof methode !== 'function') return [];
    try { return await Promise.all((await methode()).map(copier)); } catch { return []; }
  };
  // Les méthodes se lisent sur l'objet de Figma : les détacher de `figma` les couperait de leur `this`.
  const texte = await lire(port.getLocalTextStylesAsync?.bind(port), (style) => styleDeTexte(style, lireLiaisons));
  const effet = await lire(port.getLocalEffectStylesAsync?.bind(port), (style) => styleDOmbre(style, lireLiaisons));
  return [...texte, ...effet];
}
