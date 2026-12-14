/** Une `LectureDesVariables` bâtie à la main depuis un fichier de variables inventé, sans runtime Figma. */
import type { LectureDesVariables } from '../../src/tokens/exportTokens';
import type { FichierDeVariables } from '../fichierDeVariables';
import { copierLesStylesDeTexte, copierLesStylesDEffet, copierLesStylesDePeinture } from '../../src/tokens/instantane';

/** Ce qu'une lecture porte quand le fichier n'a ni library, ni style de texte, ni illisible. */
const LECTURE_SANS_LIBRARY: Omit<LectureDesVariables, 'collections' | 'variables'> = {
  document: { name: 'Fichier inventé', documentColorProfile: 'SRGB' },
  liaisonsDesTextStyles: { parFontFamily: new Set(), parAutreChampDeChaine: new Set() },
  stylesDeTexteIllisibles: false,
  stylesDEffetIllisibles: false,
  stylesDePeintureIllisibles: false,
  stylesDeTexte: [], stylesDEffet: [], stylesDePeinture: [],
  variablesIllisibles: new Set(),
  collectionsDistantesIllisibles: new Set(),
  variablesDistantes: [],
  collectionsDistantes: [],
};

export function lectureDuFichier(fichier: FichierDeVariables, distant: Partial<LectureDesVariables> = {}): LectureDesVariables {
  return { ...LECTURE_SANS_LIBRARY, collections: fichier.collections, variables: fichier.variables,
    stylesDeTexte: copierLesStylesDeTexte(fichier.textStyles),
    stylesDEffet: copierLesStylesDEffet(fichier.effectStyles ?? []),
    stylesDePeinture: copierLesStylesDePeinture(fichier.paintStyles ?? []), ...distant };
}

/** Donne à chaque collection et à chaque variable locale la `key` que Figma leur donne : `cle-` puis l'identifiant. */
export function avecDesCles<T extends FichierDeVariables>(fichier: T): T {
  for (const collection of fichier.collections) {
    if (collection.isExtension !== true) Object.assign(collection, { key: `cle-${collection.id}` });
  }
  for (const variable of fichier.variables) Object.assign(variable, { key: `cle-${variable.id}` });
  return fichier;
}
