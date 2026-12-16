import type { DemandeOuverte, FichierLu, Forge, ListeDeFichiers, VersionPubliee } from '../../src/forges/forge';
import { TERMES_GITLAB } from '../../src/forges/termes';

/**
 * Une forge en mémoire : fichiers et listes par branche, demandes ouvertes et historique.
 * `appels` compte les lectures de fichier, de liste, de demandes et d'historique, pour prouver qu'une
 * étape n'interroge pas la forge.
 */
export function forgeEnMemoire(
  fichiers: Record<string, Record<string, string>>,
  demandes: DemandeOuverte[] = [],
  appels: { total: number } = { total: 0 },
  historique: Record<string, VersionPubliee | Error | null> = {},
  listes: Record<string, Record<string, ListeDeFichiers | Error>> = {},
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
    listerFichiers: async (dossier, ref = 'main') => {
      appels.total += 1;
      const liste = listes[ref]?.[dossier];
      if (liste instanceof Error) throw liste;
      return liste ?? { fichiers: [], tronque: false };
    },
    listerLeDossier: async (dossier, ref = 'main') => {
      appels.total += 1;
      return Object.keys(fichiers[ref] ?? {})
        .filter((chemin) => chemin.startsWith(`${dossier}/`) && !chemin.slice(dossier.length + 1).includes('/'))
        .map((chemin) => ({ chemin, empreinte: `blob:${chemin}` }));
    },
    demandesOuvertes: async () => {
      appels.total += 1;
      return demandes;
    },
    derniereVersion: async (chemin) => {
      appels.total += 1;
      const version = historique[chemin];
      if (version instanceof Error) throw version;
      return version ?? null;
    },
    publier: async () => ({ url: 'https://gitlab.com/mon-groupe/design-system/-/merge_requests/1', creeeLe: null }),
    sansLienAutomatique: (texte: string) => texte,
  };
}
