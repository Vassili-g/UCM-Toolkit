/**
 * La lecture des clés d'Ignorer, rangées à la racine du document sous `CLES_D_ARCHITECT.ignorer` de `ESPACE_ARCHITECT`. Un constat que le
 * designer garde tel quel (« Garder ») est rangé dans la même liste ; sa note porte la marque « gardé » au lieu d'un texte.
 * L'Exporter relit cette marque pour séparer les points validés des points à vérifier dans la demande de fusion.
 * Architect les range et les applique ; l'Exporter les relit pour juger le sceau de validation (P34), car le sceau fige ces clés.
 * Les deux lisent donc la même liste, par cette seule fonction.
 */
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

export interface PortDIgnores {
  readonly root: {
    getSharedPluginData(espace: string, cle: string): string;
    setSharedPluginData(espace: string, cle: string, valeur: string): void;
  };
}

/** Ce que la lecture seule exige du document : l'Exporter n'écrit rien. */
export interface PortDeLectureDesIgnores {
  readonly root: Pick<PortDIgnores['root'], 'getSharedPluginData'>;
}

export type JustificationsDesIgnores = Readonly<Record<string, { readonly texte: string; readonly date: string }>>;

/**
 * Ce que la clé des justifications range sous un identifiant : le texte d'un constat ignoré, ou la marque « gardé » d'un constat que le
 * designer garde tel quel (aucun texte à écrire). Un document écrit avant la marque ne porte que des justifications.
 */
export type NoteDUnIgnore = { readonly texte: string; readonly date: string } | { readonly garde: true; readonly date: string };
export type NotesDesIgnores = Readonly<Record<string, NoteDUnIgnore>>;

const dateLisible = (valeur: unknown): valeur is string => typeof valeur === 'string' && Number.isFinite(Date.parse(valeur));

/** Les notes rangées, justifications et marques « gardé » ; une entrée mal formée est écartée, une donnée illisible n'en donne aucune, ou lève avec `refuser`. */
export function lireLesNotesDesIgnores(api: PortDeLectureDesIgnores, refuser = false): NotesDesIgnores {
  try {
    const brut: unknown = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores) || '{}');
    if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
      if (refuser) throw new Error('Les justifications rangées dans le fichier sont illisibles.');
      return {};
    }
    return Object.fromEntries(Object.entries(brut).flatMap(([cle, valeur]): [string, NoteDUnIgnore][] => {
      if (valeur === null || typeof valeur !== 'object' || !('date' in valeur) || !dateLisible(valeur.date)) return [];
      if ('texte' in valeur && typeof valeur.texte === 'string' && valeur.texte.trim() !== '') return [[cle, { texte: valeur.texte, date: valeur.date }]];
      return 'garde' in valeur && valeur.garde === true ? [[cle, { garde: true, date: valeur.date }]] : [];
    }));
  } catch (erreur) {
    if (refuser) throw erreur;
    return {};
  }
}

/** Les justifications restent distinctes des clés que le sceau et l'Exporter comparent. */
export function lireLesJustificationsDesIgnores(api: PortDeLectureDesIgnores): JustificationsDesIgnores {
  return Object.fromEntries(Object.entries(lireLesNotesDesIgnores(api)).filter((entree): entree is [string, { texte: string; date: string }] => 'texte' in entree[1]));
}

/** Les identifiants que le designer garde tels quels : une clé d'Ignorer dont la note porte la marque « gardé ». */
export function lireLesGardes(api: PortDeLectureDesIgnores): string[] {
  const cles = new Set(lireLesIgnores(api));
  return Object.entries(lireLesNotesDesIgnores(api)).filter(([cle, note]) => 'garde' in note && cles.has(cle)).map(([cle]) => cle);
}

/**
 * Les clés rangées ; une donnée illisible ou une lecture qui lève n'en donne aucune. Avec `refuser`, l'une et l'autre lèvent : l'analyse
 * d'un composant dit alors que les constats ignorés n'ont pas pu être lus, au lieu de les montrer tous sans le dire.
 */
export function lireLesIgnores(api: PortDeLectureDesIgnores, refuser = false): string[] {
  try {
    const brut: unknown = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer) || '[]');
    if (refuser && !Array.isArray(brut)) throw new Error('Les constats ignorés rangés dans le fichier sont illisibles.');
    return Array.isArray(brut) ? brut.filter((cle): cle is string => typeof cle === 'string') : [];
  } catch (erreur) {
    if (refuser) throw erreur;
    return [];
  }
}
