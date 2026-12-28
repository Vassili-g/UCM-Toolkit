/** Copie détachée des variables, des styles et de la structure : le calcul du mode Tokens ne relit plus un objet de Figma. */
import type { LectureDesVariables } from './exportTokens';
import { copierLesPeintures } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import type { PeintureLue } from 'ucm-plugin-socle/src/composant/analyse/faits';
import { CHAMPS_DE_TYPOGRAPHIE } from '@ucm-kit/core/referentiel';

const CHAMPS_STYLE = ['id', 'key', 'name', 'description', 'boundVariables'] as const;
const CHAMPS_TEXTE = [...CHAMPS_STYLE,
  ...CHAMPS_DE_TYPOGRAPHIE.filter((champ) => !['fontFamily', 'fontStyle', 'fontWeight'].includes(champ)),
  'textCase', 'textDecoration', 'leadingTrim'];
export type StyleDeTexteCopie = Pick<TextStyle, typeof CHAMPS_STYLE[number]
  | Exclude<VariableBindableTextField, 'fontFamily' | 'fontStyle' | 'fontWeight'> | 'fontName' | 'textCase' | 'textDecoration' | 'leadingTrim'>;
export type EffetCopie = { type: string } & Partial<Pick<DropShadowEffect, 'color' | 'offset' | 'radius' | 'spread' | 'visible' | 'blendMode' | 'showShadowBehindNode' | 'boundVariables'>>;
export type StyleDEffetCopie = Pick<EffectStyle, typeof CHAMPS_STYLE[number]> & { effects: EffetCopie[] };
export type StyleDePeintureCopie = Pick<PaintStyle, typeof CHAMPS_STYLE[number]> & { paints: PeintureLue[] };

export const CHAMPS_VARIABLE = ['id', 'key', 'name', 'variableCollectionId', 'resolvedType', 'valuesByMode', 'scopes', 'description', 'remote', 'hiddenFromPublishing', 'codeSyntax'] as const;
export const CHAMPS_COLLECTION = ['id', 'key', 'name', 'modes', 'defaultModeId', 'variableIds', 'remote', 'hiddenFromPublishing', 'isExtension'] as const;
export const CHAMPS_EXTENSION = ['parentVariableCollectionId', 'rootVariableCollectionId', 'variableOverrides'] as const;

function copieJson<T>(valeur: T): T {
  return valeur === undefined ? valeur : JSON.parse(JSON.stringify(valeur));
}
function copierChamps<T extends object, K extends keyof T & string>(source: T, champs: readonly K[]): Pick<T, K>;
function copierChamps(source: object, champs: readonly string[]): Record<string, unknown>;
function copierChamps(source: object, champs: readonly string[]): Record<string, unknown> {
  const resultat: Record<string, unknown> = {};
  for (const champ of champs) {
    const valeur = (source as Record<string, unknown>)[champ];
    if (valeur !== undefined) resultat[champ] = copieJson(valeur);
  }
  return resultat;
}
/** Les copies déjà détachées de Figma : `lireLesVariables` copie en lisant, et l'instantané les reprend sans les copier de nouveau. */
const detachees = new WeakSet<object>();

export function copierLaVariable(variable: Variable): Variable {
  if (detachees.has(variable)) return variable;
  const copie = copierChamps(variable, CHAMPS_VARIABLE);
  detachees.add(copie);
  return copie as unknown as Variable;
}

export function copierCollection(collection: VariableCollection): VariableCollection {
  if (detachees.has(collection)) return collection;
  const copie = copierChamps(collection, CHAMPS_COLLECTION);
  if (copie.isExtension === true) Object.assign(copie, copierChamps(collection, CHAMPS_EXTENSION));
  detachees.add(copie);
  return copie as unknown as VariableCollection;
}

/** Les champs sans conversion ni extension publiée restent hors de la copie. */
export function copierLesStylesDeTexte(styles: readonly TextStyle[]): StyleDeTexteCopie[] {
  return styles.map((style) => {
    const fontName = style.fontName;
    return { ...copierChamps(style, CHAMPS_TEXTE),
      ...(fontName ? { fontName: copierChamps(fontName, ['family', 'style']) } : {}),
    } as StyleDeTexteCopie;
  });
}

function copierUnEffet(effet: Effect): EffetCopie {
  const type = effet.type;
  const champs = type === 'DROP_SHADOW' || type === 'INNER_SHADOW'
    ? ['color', 'offset', 'radius', 'spread', 'visible', 'blendMode', 'showShadowBehindNode', 'boundVariables']
    : type === 'LAYER_BLUR' || type === 'BACKGROUND_BLUR' ? ['radius', 'visible', 'boundVariables'] : ['visible'];
  return { type, ...copierChamps(effet, champs) };
}

/** Un effet inconnu garde son type pour que la construction puisse le nommer dans son refus. */
export function copierLesStylesDEffet(styles: readonly EffectStyle[]): StyleDEffetCopie[] {
  return styles.map((style) => ({ ...copierChamps(style, CHAMPS_STYLE), effects: style.effects.map(copierUnEffet) }) as StyleDEffetCopie);
}

function copierUnePeinture(peinture: Paint): PeintureLue {
  const type = peinture.type;
  // Une peinture masquée ne se rend pas : la construction l'écarte avant de compter les peintures du style.
  if (!['GRADIENT_LINEAR', 'GRADIENT_RADIAL', 'GRADIENT_ANGULAR', 'GRADIENT_DIAMOND'].includes(type)) return { type, ...(peinture.visible === false ? { visible: false } : {}) };
  const copie = copierLesPeintures([peinture]);
  return copie.etat === 'acquis' ? copie.valeur[0] : { type };
}

/** La copie des dégradés appartient au socle ; une autre peinture garde seulement son type. */
export function copierLesStylesDePeinture(styles: readonly PaintStyle[]): StyleDePeintureCopie[] {
  return styles.map((style) => ({ ...copierChamps(style, CHAMPS_STYLE), paints: style.paints.map(copierUnePeinture) }) as StyleDePeintureCopie);
}

/** Chaque propriété de Variable et VariableCollection est acquise une fois, valeurs imbriquées comprises. */
export function instantaneDeLaLecture(lecture: LectureDesVariables): LectureDesVariables {
  return {
    collections: lecture.collections.map(copierCollection),
    collectionsDistantes: lecture.collectionsDistantes.map(copierCollection),
    variables: lecture.variables.map(copierLaVariable),
    variablesDistantes: lecture.variablesDistantes.map(copierLaVariable),
    document: copieJson(lecture.document),
    ...(lecture.structure === undefined ? {} : { structure: lecture.structure }),
    liaisonsDesTextStyles: {
      parFontFamily: new Set(lecture.liaisonsDesTextStyles.parFontFamily),
      parAutreChampDeChaine: new Set(lecture.liaisonsDesTextStyles.parAutreChampDeChaine),
    },
    variablesIllisibles: new Set(lecture.variablesIllisibles),
    collectionsDistantesIllisibles: new Set(lecture.collectionsDistantesIllisibles),
    stylesDeTexteIllisibles: lecture.stylesDeTexteIllisibles,
    stylesDeTexte: copieJson(lecture.stylesDeTexte),
    stylesDEffet: copieJson(lecture.stylesDEffet),
    stylesDePeinture: copieJson(lecture.stylesDePeinture),
    stylesDEffetIllisibles: lecture.stylesDEffetIllisibles,
    stylesDePeintureIllisibles: lecture.stylesDePeintureIllisibles,
    ...(lecture.nomsDeLibrary ? { nomsDeLibrary: copieJson(lecture.nomsDeLibrary) } : {}),
    ...(lecture.autresCopies ? { autresCopies: copieJson(lecture.autresCopies) } : {}),
  };
}

type CheminsDeSets<T> = T extends readonly unknown[] ? never : {
  [K in keyof T & string]: NonNullable<T[K]> extends ReadonlySet<unknown> ? K
    : NonNullable<T[K]> extends object ? `${K}.${CheminsDeSets<NonNullable<T[K]>>}` : never
}[keyof T & string];

export const CHAMPS_ENSEMBLES = ['variablesIllisibles', 'collectionsDistantesIllisibles',
  'liaisonsDesTextStyles.parFontFamily', 'liaisonsDesTextStyles.parAutreChampDeChaine'] as const satisfies readonly CheminsDeSets<LectureDesVariables>[];
// Un nouveau Set du type exige sa règle de transfert avant de compiler le Worker.
const ensemblesManquants: Record<Exclude<CheminsDeSets<LectureDesVariables>, typeof CHAMPS_ENSEMBLES[number]>, never> = {};
void ensemblesManquants;

export type LecturePourTransfert = Omit<LectureDesVariables, 'variablesIllisibles' | 'collectionsDistantesIllisibles' | 'liaisonsDesTextStyles'> & {
  variablesIllisibles: string[];
  collectionsDistantesIllisibles: string[];
  liaisonsDesTextStyles: { parFontFamily: string[]; parAutreChampDeChaine: string[] };
};

/** Forme sans fonction pour JSON et postMessage. Seuls les quatre ensembles énumérés sont transformés. */
export function serialiserLInstantane(lecture: LectureDesVariables): LecturePourTransfert {
  return { ...lecture,
    variablesIllisibles: [...lecture.variablesIllisibles],
    collectionsDistantesIllisibles: [...lecture.collectionsDistantesIllisibles],
    liaisonsDesTextStyles: {
      parFontFamily: [...lecture.liaisonsDesTextStyles.parFontFamily],
      parAutreChampDeChaine: [...lecture.liaisonsDesTextStyles.parAutreChampDeChaine],
    },
  };
}

/** Rend la lecture consommable après le passage JSON, sans aucune référence à l'hôte. */
export function rehydraterLInstantane(lecture: LecturePourTransfert): LectureDesVariables {
  return { ...lecture,
    variablesIllisibles: new Set(lecture.variablesIllisibles),
    collectionsDistantesIllisibles: new Set(lecture.collectionsDistantesIllisibles),
    liaisonsDesTextStyles: {
      parFontFamily: new Set(lecture.liaisonsDesTextStyles.parFontFamily),
      parAutreChampDeChaine: new Set(lecture.liaisonsDesTextStyles.parAutreChampDeChaine),
    },
  };
}
