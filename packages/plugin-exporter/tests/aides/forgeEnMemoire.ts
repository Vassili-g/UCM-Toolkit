import type { DemandeOuverte, FichierLu, Forge } from '../../src/forges/forge';
import { TERMES_GITLAB } from '../../src/forges/termes';

/**
 * Une forge en mémoire : des fichiers par branche, et des demandes ouvertes.
 * `appels` compte les lectures de fichier et de demandes, pour prouver qu'une
 * étape n'interroge pas la forge.
 */
export function forgeEnMemoire(
  fichiers: Record<string, Record<string, string>>,
  demandes: DemandeOuverte[] = [],
  appels: { total: number } = { total: 0 },
): Forge {
  return {
    termes: TERMES_GITLAB,
    baseBranch: 'main',
    testerDepot: async () => undefined,
    lireFichier: async (chemin: string, ref = 'main'): Promise<FichierLu | null> => {
      appels.total += 1;
      const contenu = fichiers[ref]?.[chemin];
      return contenu === undefined ? null : { contenu, version: { commitId: 'c', lastCommitId: 'l' } };
    },
    demandesOuvertes: async () => {
      appels.total += 1;
      return demandes;
    },
    publier: async () => 'https://gitlab.com/mon-groupe/design-system/-/merge_requests/1',
    sansLienAutomatique: (texte: string) => texte,
  };
}
