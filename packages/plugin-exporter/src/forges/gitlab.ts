/**
 * Transport GitLab : REST v4 de gitlab.com pour lire un projet, écrire un
 * fichier par un commit atomique et ouvrir une merge request. Aucun jeton
 * n'est logué ni renvoyé à l'UI.
 *
 * Le projet, le chemin d'un fichier et le nom d'une branche forment chacun un
 * seul segment d'URL : GitLab les lit encodés en entier, barres comprises.
 */
import { API_GITLAB } from '@ucm-kit/core/protocoles';
import { corpsJsonDeLaReponse, derniereVersionDuFichier, erreurDeBrancheIntrouvable, ErreurDeForge, fetchAvecDelai, testerLeDepotEtSaBranche, texteDuFichier } from './forge';
import type { DemandeCreee, DemandeOuverte, EcritureDemandee, FichierListe, FichierLu, Forge, ListeDeFichiers } from './forge';
import type { ConfigurationDeForge } from './github';
import { TERMES_GITLAB } from './termes';

/**
 * Formes que GitLab relie d'elles-mêmes dans une description ou une note :
 * référence croisée `groupe/projet#1` ou `groupe/projet!1`, `@nom`, `#1`, `!1`,
 * `~label`, `%jalon`, `$1` et `&1`. La référence croisée précède les formes
 * courtes, qui en captureraient la fin. Un point final n'appartient pas au
 * nom. La borne de gauche est capturée faute
 * de lookbehind ; elle exclut l'accent grave, car ce qui est déjà du code l'est.
 */
const FORMES_AUTOLIEES = new RegExp(
  '(^|[^\\w`])('
    + '[\\w.-]+(?:/[\\w.-]+)*[#!$~%&]\\d+(?!\\w)'
    + '|@[A-Za-z0-9](?:[\\w.-]*[\\w-])?'
    + '|[#!$&]\\d+(?!\\w)'
    + '|[~%](?:"[^"\\n]+"|[A-Za-z0-9_](?:[\\w.-]*[\\w-])?)'
    + ')',
  'g',
);

/** Une ligne qui commence par `/` : GitLab l'exécute comme action rapide, puis la retire du texte. */
const ACTION_RAPIDE = /^([ \t]*)(\/\S+)/gm;

function codeInerte(texte: string): string {
  const longueur = Math.max(0, ...[...texte.matchAll(/`+/g)].map(([suite]) => suite.length)) + 1;
  const borne = '`'.repeat(longueur);
  return `${borne}${texte}${borne}`;
}

/**
 * Rend un texte inerte dans une page GitLab.
 *
 * Un message cite les intitulés Figma tels quels. GitLab en ferait des liens,
 * notifierait un compte, et exécuterait une ligne comme `/close` au moment où
 * la merge request s'ouvre. La forme reconnue part en `code`, que GitLab ne
 * relie ni n'exécute, et qui se lit comme elle s'écrit dans Figma.
 */
export function sansLienAutomatiqueGitlab(texte: string): string {
  return texte
    .replace(ACTION_RAPIDE, (_entier, avant, action) => `${avant}${codeInerte(action)}`)
    .replace(FORMES_AUTOLIEES, (_entier, avant, forme) => `${avant}${codeInerte(forme)}`);
}

/** Le message d'une réponse d'erreur, qui est une chaîne ou un objet de champs. */
function detailDeReponse(corps: unknown): string {
  if (!corps || typeof corps !== 'object') return '';
  const { message, error } = corps as { message?: unknown; error?: unknown };
  const brut = message ?? error;
  if (brut === undefined) return '';
  return ` : ${typeof brut === 'string' ? brut : JSON.stringify(brut)}`;
}

/** Construit l'adaptateur GitLab d'une configuration validée. */
export function forgeGitlab(config: ConfigurationDeForge): Forge {
  const projet = `/projects/${encodeURIComponent(config.projet)}`;

  async function gitlabRequest<T>(path: string, init: RequestInit = {}, allowNotFound = false): Promise<T | null> {
    let response: Response;
    try {
      response = await fetchAvecDelai(`${API_GITLAB}${path}`, {
        ...init,
        // Une lecture servie par le cache du navigateur peut montrer ouverte
        // une merge request déjà fermée : l'export la croirait déposée.
        cache: 'no-store',
        headers: {
          'PRIVATE-TOKEN': config.jeton,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });
    } catch {
      throw new ErreurDeForge('Impossible de joindre gitlab.com.', null, null, true);
    }

    if (allowNotFound && response.status === 404) return null;
    if (!response.ok) {
      let detail = '';
      try {
        detail = detailDeReponse(await response.json());
      } catch {
        // Une réponse non JSON reste décrite par son statut HTTP.
      }
      throw new ErreurDeForge(`GitLab a répondu ${response.status}${detail}.`, response.status);
    }

    if (response.status === 204) return null;
    return corpsJsonDeLaReponse<T>(response, 'GitLab');
  }

  async function lireFichier(chemin: string, ref = config.baseBranch): Promise<FichierLu | null> {
    const fichier = await gitlabRequest<{ content?: string; commit_id: string; last_commit_id: string }>(
      `${projet}/repository/files/${encodeURIComponent(chemin)}?ref=${encodeURIComponent(ref)}`,
      {},
      true,
    );
    // Un fichier vide rend `content: ""` : il existe, et se lit vide.
    if (typeof fichier?.content !== 'string') return null;
    return {
      contenu: texteDuFichier(fichier.content, chemin),
      version: { commitId: fichier.commit_id, lastCommitId: fichier.last_commit_id },
    };
  }

  async function listerFichiers(dossier: string, ref = config.baseBranch): Promise<ListeDeFichiers> {
    const fichiers: ListeDeFichiers['fichiers'] = [];
    for (let page = 1; ; page += 1) {
      const entrees = await gitlabRequest<Array<{ path: string; type: string; id: string }>>(
        `${projet}/repository/tree?path=${encodeURIComponent(dossier)}&recursive=true&ref=${encodeURIComponent(ref)}&per_page=100${page === 1 ? '' : `&page=${page}`}`,
        {},
        true,
      );
      if (!entrees) break;
      fichiers.push(...entrees
        .filter((entree) => entree.type === 'blob')
        .map((entree) => ({ chemin: entree.path, empreinte: entree.id })));
      if (entrees.length < 100) break;
    }
    return { fichiers, tronque: false };
  }

  /** Les blobs du dossier seul : sans `recursive`, GitLab ne descend pas dans ses sous-dossiers. */
  async function listerLeDossier(dossier: string, ref = config.baseBranch): Promise<FichierListe[]> {
    const fichiers: FichierListe[] = [];
    for (let page = 1; ; page += 1) {
      const entrees = await gitlabRequest<Array<{ path: string; type: string; id: string }>>(
        `${projet}/repository/tree?path=${encodeURIComponent(dossier)}&ref=${encodeURIComponent(ref)}&per_page=100${page === 1 ? '' : `&page=${page}`}`,
        {},
        true,
      );
      if (!entrees) break;
      fichiers.push(...entrees.filter((entree) => entree.type === 'blob').map((entree) => ({ chemin: entree.path, empreinte: entree.id })));
      if (entrees.length < 100) break;
    }
    return fichiers;
  }

  async function demandesOuvertes(): Promise<DemandeOuverte[]> {
    const demandes: DemandeOuverte[] = [];
    for (let page = 1; ; page += 1) {
      const ouvertes = await gitlabRequest<{
        source_branch?: unknown;
        web_url?: unknown;
        created_at?: unknown;
        title?: unknown;
        project_id?: unknown;
        source_project_id?: unknown;
      }[]>(
        `${projet}/merge_requests?state=opened&target_branch=${encodeURIComponent(config.baseBranch)}&per_page=100${page === 1 ? '' : `&page=${page}`}`,
      );
      if (!ouvertes) break;
      // Une merge request venue d'une fourche porte une branche d'un autre projet,
      // que la lecture de fichier chercherait en vain dans celui-ci.
      demandes.push(...ouvertes
        .filter((demande) => typeof demande.source_branch === 'string'
          && demande.source_project_id === demande.project_id)
        .map((demande) => ({
          branche: demande.source_branch as string,
          url: typeof demande.web_url === 'string' ? demande.web_url : null,
          creeeLe: typeof demande.created_at === 'string' ? demande.created_at : null,
          ...(typeof demande.title === 'string' ? { titre: demande.title } : {}),
        })));
      if (ouvertes.length < 100) break;
    }
    return demandes;
  }

  function derniereVersion(chemin: string) {
    return derniereVersionDuFichier(chemin, async (limite) => {
      const commits = await gitlabRequest<Array<{ id: string; authored_date: string | null }>>(
        `${projet}/repository/commits?path=${encodeURIComponent(chemin)}&ref_name=${encodeURIComponent(config.baseBranch)}&per_page=${limite}`,
      );
      return (commits ?? []).map((commit) => ({ sha: commit.id, creeeLe: commit.authored_date }));
    }, lireFichier, async (sha, page) => {
      const demandes = await gitlabRequest<Array<{ created_at: string | null; state: string; target_branch: string }>>(
        `${projet}/repository/commits/${encodeURIComponent(sha)}/merge_requests?per_page=100${page === 1 ? '' : `&page=${page}`}`,
      );
      return (demandes ?? []).map((demande) => ({
        creeeLe: demande.created_at,
        fusionneeVersBase: demande.state === 'merged' && demande.target_branch === config.baseBranch,
      }));
    });
  }

  /**
   * Un commit crée la branche et les fichiers d'un seul appel, depuis la version
   * lue : GitLab refuse en 400 une branche qui existe déjà et ne crée alors
   * rien. Seul l'échec de la merge request laisse une branche à retirer.
   */
  async function publier(ecriture: EcritureDemandee): Promise<DemandeCreee> {
    const suppressions = ecriture.suppressions ?? [];
    if (ecriture.fichiers.length + suppressions.length === 0) throw new ErreurDeForge('Aucun fichier à écrire dans cette demande.');
    let startSha = [...ecriture.fichiers, ...suppressions].find((fichier) => fichier.version?.commitId)?.version?.commitId;
    if (!startSha) {
      const base = await gitlabRequest<{ commit?: { id?: string } }>(
        `${projet}/repository/branches/${encodeURIComponent(ecriture.base)}`,
        {},
        true,
      );
      if (!base) throw erreurDeBrancheIntrouvable(ecriture.base);
      startSha = base.commit?.id;
      if (!startSha) throw new ErreurDeForge('La branche de base ne peut pas être lue. Faites vérifier cette branche par un développeur.');
    }

    await gitlabRequest(`${projet}/repository/commits`, {
      method: 'POST',
      body: JSON.stringify({
        branch: ecriture.branche,
        start_sha: startSha,
        commit_message: ecriture.message,
        actions: [
          ...ecriture.fichiers.map((fichier) =>
            fichier.version
              ? {
                action: 'update',
                file_path: fichier.chemin,
                content: fichier.contenu,
                last_commit_id: fichier.version.lastCommitId,
              }
              : { action: 'create', file_path: fichier.chemin, content: fichier.contenu }),
          ...suppressions.map((fichier) => ({ action: 'delete', file_path: fichier.chemin, last_commit_id: fichier.version.lastCommitId })),
        ],
      }),
    });

    let demande: { web_url?: string; created_at?: unknown } | null;
    try {
      demande = await gitlabRequest<{ web_url?: string; created_at?: unknown }>(`${projet}/merge_requests`, {
        method: 'POST',
        body: JSON.stringify({
          source_branch: ecriture.branche,
          target_branch: ecriture.base,
          title: ecriture.titre,
          description: ecriture.corps,
          remove_source_branch: true,
        }),
      });
    } catch (error) {
      // Une réponse perdue ne dit pas si GitLab a créé la merge request : la branche ne se supprime que si la recherche prouve son absence.
      if (error instanceof ErreurDeForge && error.horsLigne) {
        const existantes = await gitlabRequest<Array<{ web_url?: string; created_at?: unknown }>>(
          `${projet}/merge_requests?state=all&source_branch=${encodeURIComponent(ecriture.branche)}`,
        ).catch(() => undefined);
        if (existantes === undefined) throw error;
        if (existantes?.[0]?.web_url) {
          return { url: existantes[0].web_url, creeeLe: typeof existantes[0].created_at === 'string' ? existantes[0].created_at : null };
        }
      }
      await gitlabRequest(`${projet}/repository/branches/${encodeURIComponent(ecriture.branche)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
      throw error;
    }

    if (!demande?.web_url) throw new ErreurDeForge('GitLab n’a pas fourni de lien vers la merge request créée. Retrouvez-la dans le projet avant de republier.');
    return { url: demande.web_url, creeeLe: typeof demande.created_at === 'string' ? demande.created_at : null };
  }

  return {
    termes: TERMES_GITLAB,
    baseBranch: config.baseBranch,
    testerDepot: () => testerLeDepotEtSaBranche(() => gitlabRequest(projet),
      () => gitlabRequest(`${projet}/repository/branches/${encodeURIComponent(config.baseBranch)}`, {}, true), config.baseBranch),
    lireFichier, listerFichiers, listerLeDossier, derniereVersion, demandesOuvertes, publier,
    sansLienAutomatique: sansLienAutomatiqueGitlab,
  };
}
