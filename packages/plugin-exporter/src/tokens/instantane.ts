/** Copie détachée de l'hôte de la lecture des variables : le calcul du mode Tokens et le banc ne relisent plus un objet de Figma. */
import type { LectureDesVariables } from './exportTokens';

export const CHAMPS_VARIABLE = ['id', 'key', 'name', 'variableCollectionId', 'resolvedType', 'valuesByMode', 'scopes', 'description', 'remote', 'hiddenFromPublishing', 'codeSyntax'] as const;
export const CHAMPS_COLLECTION = ['id', 'key', 'name', 'modes', 'defaultModeId', 'variableIds', 'remote', 'hiddenFromPublishing', 'isExtension'] as const;
export const CHAMPS_EXTENSION = ['parentVariableCollectionId', 'rootVariableCollectionId', 'variableOverrides'] as const;

function copieJson<T>(valeur: T): T {
  return valeur === undefined ? valeur : JSON.parse(JSON.stringify(valeur));
}
function copierChamps(source: object, champs: readonly string[]): Record<string, unknown> {
  const resultat: Record<string, unknown> = {};
  for (const champ of champs) {
    const valeur = (source as Record<string, unknown>)[champ];
    if (valeur !== undefined) resultat[champ] = copieJson(valeur);
  }
  return resultat;
}
function copierCollection(collection: VariableCollection): VariableCollection {
  const copie = copierChamps(collection, CHAMPS_COLLECTION);
  if (copie.isExtension === true) Object.assign(copie, copierChamps(collection, CHAMPS_EXTENSION));
  return copie as unknown as VariableCollection;
}

/** Chaque propriété de Variable et VariableCollection est acquise une fois, valeurs imbriquées comprises. */
export function instantaneDeLaLecture(lecture: LectureDesVariables): LectureDesVariables {
  return {
    collections: lecture.collections.map(copierCollection),
    collectionsDistantes: lecture.collectionsDistantes.map(copierCollection),
    variables: lecture.variables.map((v) => copierChamps(v, CHAMPS_VARIABLE) as unknown as Variable),
    variablesDistantes: lecture.variablesDistantes.map((v) => copierChamps(v, CHAMPS_VARIABLE) as unknown as Variable),
    document: copieJson(lecture.document),
    liaisonsDesTextStyles: {
      parFontFamily: new Set(lecture.liaisonsDesTextStyles.parFontFamily),
      parAutreChampDeChaine: new Set(lecture.liaisonsDesTextStyles.parAutreChampDeChaine),
    },
    variablesIllisibles: new Set(lecture.variablesIllisibles),
    collectionsDistantesIllisibles: new Set(lecture.collectionsDistantesIllisibles),
    stylesDeTexteIllisibles: lecture.stylesDeTexteIllisibles,
    ...(lecture.nomsDeLibrary ? { nomsDeLibrary: copieJson(lecture.nomsDeLibrary) } : {}),
  };
}

type CheminsDeSets<T> = T extends readonly unknown[] ? never : {
  [K in keyof T & string]: NonNullable<T[K]> extends ReadonlySet<unknown> ? K
    : NonNullable<T[K]> extends object ? `${K}.${CheminsDeSets<NonNullable<T[K]>>}` : never
}[keyof T & string];

export const CHAMPS_ENSEMBLES = ['variablesIllisibles', 'collectionsDistantesIllisibles',
  'liaisonsDesTextStyles.parFontFamily', 'liaisonsDesTextStyles.parAutreChampDeChaine'] as const satisfies readonly CheminsDeSets<LectureDesVariables>[];
// Un nouveau Set du type exige sa règle de transfert avant de compiler le banc.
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
