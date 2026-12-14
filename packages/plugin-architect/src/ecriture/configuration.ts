/**
 * La library choisie par le designer et, en structure libre, les collections de tokens de composant qu'il coche, rangées dans le
 * document pour toute l'équipe du fichier : données partagées du nœud racine, sous `ESPACE_ARCHITECT`. Ce sont les seules écritures de
 * la configuration dans le document ; le niveau d'accessibilité, lui, est une préférence personnelle et reste dans `clientStorage`.
 */
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

/** Ce que le rangement demande au document. */
export interface PortDeLibraryChoisie {
  readonly root: {
    getSharedPluginData(espace: string, cle: string): string;
    setSharedPluginData(espace: string, cle: string, valeur: string): void;
  };
}

/** Le nom de la library rangée, `null` quand il n'y en a pas ou que la lecture lève. */
export function lireLaLibraryRangee(api: PortDeLibraryChoisie): string | null {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie);
    return texte === '' ? null : texte;
  } catch {
    return null;
  }
}

/** Range le nom de la library et rend `true` ; rend `false` quand l'écriture lève. Un choix déjà rangé n'est pas réécrit. */
export function rangerLaLibrary(api: PortDeLibraryChoisie, nom: string): boolean {
  try {
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie) !== nom) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.libraryChoisie, nom);
    }
    return true;
  } catch {
    return false;
  }
}

/** Une liste de noms sans doublon, dans un ordre qui ne dépend pas de celui des cases : deux listes égales se comparent terme à terme. */
export function normaliserLesCollections(noms: readonly string[]): string[] {
  return [...new Set(noms.filter((nom) => nom !== ''))].sort();
}

/** Les noms des collections rangées ; vide quand aucun choix n'est rangé, que la valeur est illisible ou que la lecture lève. */
export function lireLesCollectionsRangees(api: PortDeLibraryChoisie): string[] {
  try {
    const texte = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant);
    if (texte === '') return [];
    const brut: unknown = JSON.parse(texte);
    return Array.isArray(brut) && brut.every((nom) => typeof nom === 'string') ? normaliserLesCollections(brut) : [];
  } catch {
    return [];
  }
}

/**
 * Range les noms cochés et rend `true` ; rend `false` quand l'écriture lève. Une liste vide efface le choix, une liste déjà rangée
 * n'est pas réécrite.
 */
export function rangerLesCollections(api: PortDeLibraryChoisie, noms: readonly string[]): boolean {
  try {
    const liste = normaliserLesCollections(noms);
    const texte = liste.length === 0 ? '' : JSON.stringify(liste);
    if (api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant) !== texte) {
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.collectionsDuComposant, texte);
    }
    return true;
  } catch {
    return false;
  }
}
