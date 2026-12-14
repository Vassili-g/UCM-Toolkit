/**
 * La lecture des styles locaux de texte et d'effet du fichier (P47, 3.10), pour le constat C95 du kit. Une seule passe : chaque méthode
 * de style de Figma est appelée une fois, et rien n'est écrit. Le style est copié dans la forme que le kit juge (`StyleLocalLu`), sans
 * garder d'objet de Figma.
 *
 * Un style que Figma ne rend pas, ou une méthode absente ou qui lève, donne aucun style de cette sorte : la lecture n'invente rien et ne
 * bloque pas les constats des variables. Les styles de peinture (dégradés) ne se lisent pas : aucun constat ne les juge.
 */
import type { EffetLu, StyleDeTexteLu, StyleDOmbreLu, StyleLocalLu } from '@ucm-kit/core/controles';

/** Ce que la lecture demande à Figma : les deux méthodes de style, sans rien d'autre. */
export interface PortDesStyles {
  getLocalTextStylesAsync?(): Promise<readonly StyleDeTexteFigma[]>;
  getLocalEffectStylesAsync?(): Promise<readonly StyleDEffetFigma[]>;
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

function styleDeTexte(style: StyleDeTexteFigma): StyleDeTexteLu {
  return sansIndefini({
    sorte: 'texte' as const, id: style.id, nom: style.name,
    famille: style.fontName?.family, graisse: style.fontName?.style, taille: style.fontSize,
    interligne: style.lineHeight === undefined ? undefined : sansIndefini({ unite: style.lineHeight.unit, valeur: style.lineHeight.value }),
    espacement: style.letterSpacing === undefined ? undefined : { unite: style.letterSpacing.unit, valeur: style.letterSpacing.value },
    espacementDesParagraphes: style.paragraphSpacing, retraitDesParagraphes: style.paragraphIndent,
    liees: champsLies(style.boundVariables),
  });
}

function styleDOmbre(style: StyleDEffetFigma): StyleDOmbreLu {
  return {
    sorte: 'ombre', id: style.id, nom: style.name,
    effets: (style.effects ?? []).map((effet): EffetLu => sansIndefini({
      type: effet.type, couleur: effet.color === undefined ? undefined : { r: effet.color.r, g: effet.color.g, b: effet.color.b, ...(effet.color.a === undefined ? {} : { a: effet.color.a }) },
      x: effet.offset?.x, y: effet.offset?.y, flou: effet.radius, etalement: effet.spread, liees: champsLies(effet.boundVariables),
    })),
  };
}

/** Les styles locaux de texte, puis d'effet. Chaque méthode est appelée une fois ; une méthode qui lève ou qui manque ne rend aucun style de sa sorte. */
export async function lireLesStylesLocaux(port: PortDesStyles): Promise<StyleLocalLu[]> {
  const lire = async <T, R>(methode: (() => Promise<readonly T[]>) | undefined, copier: (style: T) => R): Promise<R[]> => {
    if (typeof methode !== 'function') return [];
    try { return (await methode()).map(copier); } catch { return []; }
  };
  // Les méthodes se lisent sur l'objet de Figma : les détacher de `figma` les couperait de leur `this`.
  const texte = await lire(port.getLocalTextStylesAsync?.bind(port), styleDeTexte);
  const effet = await lire(port.getLocalEffectStylesAsync?.bind(port), styleDOmbre);
  return [...texte, ...effet];
}
