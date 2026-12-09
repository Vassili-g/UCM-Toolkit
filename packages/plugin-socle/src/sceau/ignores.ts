/**
 * La lecture des clés d'Ignorer, rangées à la racine du document sous `CLES_D_ARCHITECT.ignorer` de `ESPACE_ARCHITECT`.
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

/** Les justifications restent distinctes des clés que le sceau et l'Exporter comparent. */
export function lireLesJustificationsDesIgnores(api: PortDeLectureDesIgnores): JustificationsDesIgnores {
  try {
    const brut: unknown = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores) || '{}');
    if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
    return Object.fromEntries(Object.entries(brut).filter((entree): entree is [string, { texte: string; date: string }] => {
      const valeur: unknown = entree[1];
      return valeur !== null && typeof valeur === 'object' && 'texte' in valeur && typeof valeur.texte === 'string'
        && valeur.texte.trim() !== '' && 'date' in valeur && typeof valeur.date === 'string' && Number.isFinite(Date.parse(valeur.date));
    }));
  } catch {
    return {};
  }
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
