/**
 * Transport GitHub : REST minimal pour lire un dépôt, créer une branche, écrire
 * des fichiers et ouvrir une pull request. Aucun jeton n'est logué ni renvoyé à
 * l'UI.
 */
import { API_GITHUB } from '@ucm-kit/core/protocoles';
import { encodeBase64 } from '../base64';
import { corpsJsonDeLaReponse, derniereVersionDuFichier, erreurDeBrancheIntrouvable, ErreurDeForge, fetchAvecDelai, testerLeDepotEtSaBranche, texteDuFichier } from './forge';
import type { DemandeCreee, DemandeOuverte, EcritureDemandee, FichierListe, FichierLu, Forge, ListeDeFichiers } from './forge';
import { TERMES_GITHUB } from './termes';

/** La configuration qu'un adaptateur lit : `projet` vaut `propriétaire/repository`. */
export type ConfigurationDeForge = { projet: string; baseBranch: string; jeton: string };

const GITHUB_API_VERSION = '2022-11-28';

type GithubFile = {
  type: string;
  sha: string;
  content?: string;
  encoding?: string;
};

type GithubBlob = {
  content: string;
  encoding: string;
};

/** Encode chaque segment sans casser les dossiers imbriqués. */
function encodePath(path: string): string {
  return path.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

/**
 * Formes qu'une page GitHub relie d'elle-même : `@nom` vers un compte, `#123`
 * vers une issue, `propriétaire/dépôt#123` vers l'issue d'un autre dépôt. La
 * référence croisée précède la forme courte. La borne de gauche est capturée
 * faute de lookbehind dans le moteur du plugin ; elle exclut l'accent grave,
 * car ce qui est déjà du code l'est.
 */
const FORMES_AUTOLIEES = /(^|[^\w`])([\w.-]+(?:\/[\w.-]+)?#\d+(?!\w)|@[A-Za-z0-9][\w-]*|#\d+(?!\w))/g;

function codeInerte(texte: string): string {
  const longueur = Math.max(0, ...[...texte.matchAll(/`+/g)].map(([suite]) => suite.length)) + 1;
  const borne = '`'.repeat(longueur);
  return `${borne}${texte}${borne}`;
}

/**
 * Rend un avertissement inerte dans la page qui l'affiche.
 *
 * Un message est écrit pour Figma et en cite les intitulés tels quels : `@icons`
 * y est le nom d'une variante de règle, que le designer doit taper dans son
 * composant. GitHub, lui, y lit une mention et ouvre le profil d'un inconnu,
 * notifié à chaque export. L'autoliaison s'applique au texte rendu et n'épargne
 * que le code : la forme ambiguë part donc en `code`, où elle se lit exactement
 * comme elle s'écrit dans Figma.
 */
export function sansLienAutomatiqueGithub(texte: string): string {
  return texte.replace(FORMES_AUTOLIEES, (_entier, avant, forme) => `${avant}${codeInerte(forme)}`);
}

/** Construit l'adaptateur GitHub d'une configuration validée. */
export function forgeGithub(config: ConfigurationDeForge): Forge {
  const repository = config.projet.split('/').map(encodeURIComponent).join('/');

  /** Effectue un appel GitHub authentifié avec un message d'erreur exploitable. */
  async function githubRequest<T>(path: string, init: RequestInit = {}, allowNotFound = false): Promise<T | null> {
    let response: Response;
    try {
      response = await fetchAvecDelai(`${API_GITHUB}${path}`, {
        ...init,
        // GitHub sert ses lectures avec `Cache-Control: max-age=60`. Le cache
        // du navigateur rendait alors, une minute durant, une pull request
        // fermée comme encore ouverte, et l'export la croyait déposée.
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${config.jeton}`,
          'X-GitHub-Api-Version': GITHUB_API_VERSION,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });
    } catch {
      throw new ErreurDeForge('Impossible de joindre api.github.com.', null, null, true);
    }

    if (allowNotFound && response.status === 404) return null;
    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.json() as { message?: string };
        detail = body.message ? ` : ${body.message}` : '';
      } catch {
        // Une réponse non JSON reste décrite par son statut HTTP.
      }
      throw new ErreurDeForge(`GitHub a répondu ${response.status}${detail}.`, response.status);
    }

    if (response.status === 204) return null;
    return corpsJsonDeLaReponse<T>(response, 'GitHub');
  }

  /**
   * Retire une branche d'export qui n'a pas abouti à une PR : l'UI retombe alors
   * sur le téléchargement local, et personne n'ira jamais voir cette branche.
   * Son propre échec est ignoré : c'est l'erreur d'origine qui doit remonter à
   * l'utilisateur, pas celle du ménage qui la suit.
   */
  async function deleteBranch(branch: string): Promise<void> {
    await githubRequest(`/repos/${repository}/git/refs/heads/${encodePath(branch)}`, {
      method: 'DELETE',
    }).catch(() => undefined);
  }

  /**
   * Au-delà de 1 Mo, l'API Contents rend `encoding: none` sans contenu : le
   * fichier se relit alors par son blob.
   *
   * Un fichier vide rend `content: ""`, et se lit comme un contenu vide. Le
   * prendre pour un fichier absent appliquait les défauts à un
   * `ucm.config.json` vide que la CI refuse.
   */
  async function lireFichier(chemin: string, ref = config.baseBranch): Promise<FichierLu | null> {
    let file = await githubRequest<GithubFile>(
      `/repos/${repository}/contents/${encodePath(chemin)}?ref=${encodeURIComponent(ref)}`,
      {},
      true,
    );
    if (file?.type === 'file' && file.encoding === 'none') {
      const blob = await githubRequest<GithubBlob>(
        `/repos/${repository}/git/blobs/${encodeURIComponent(file.sha)}`,
      );
      if (blob) file = { ...file, content: blob.content, encoding: blob.encoding };
    }
    if (file?.type !== 'file') return null;
    if (file.encoding === 'none' || typeof file.content !== 'string') {
      throw new ErreurDeForge(`Impossible de lire le fichier ${chemin} sur GitHub.`);
    }
    return { contenu: texteDuFichier(file.content, chemin), version: { sha: file.sha } };
  }

  function lireArbre(ref: string) {
    return githubRequest<{ tree: Array<{ path: string; type: string; sha: string }>; truncated?: boolean }>(
      `/repos/${repository}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
    );
  }

  async function listerFichiers(dossier: string, ref = config.baseBranch): Promise<ListeDeFichiers> {
    const arbre = await lireArbre(ref);
    return {
      fichiers: (arbre?.tree ?? [])
        .filter((entree) => entree.type === 'blob' && entree.path.startsWith(`${dossier}/`))
        .map((entree) => ({ chemin: entree.path, empreinte: entree.sha })),
      tronque: arbre?.truncated === true,
    };
  }

  /**
   * Les blobs d'un dossier : l'arbre se descend segment par segment, sans `recursive`, que GitHub tronque au-delà de 100 000 entrées.
   * Un arbre non récursif tronqué ne dit pas tout ce que le dossier contient : l'appel échoue plutôt que de le croire plus petit.
   */
  async function listerLeDossier(dossier: string, ref = config.baseBranch): Promise<FichierListe[]> {
    type Arbre = { tree: Array<{ path: string; type: string; sha: string }>; truncated?: boolean };
    let sha = ref;
    for (const segment of [...dossier.split('/').filter((s) => s !== ''), null]) {
      const arbre = await githubRequest<Arbre>(`/repos/${repository}/git/trees/${encodeURIComponent(sha)}`, {}, true);
      if (!arbre) return [];
      if (arbre.truncated === true) throw new ErreurDeForge(`GitHub n’a pas rendu tout le contenu de ${dossier}. Faites vérifier ce dossier par un développeur.`);
      if (segment === null) {
        return arbre.tree.filter((entree) => entree.type === 'blob').map((entree) => ({ chemin: `${dossier}/${entree.path}`, empreinte: entree.sha }));
      }
      const suivant = arbre.tree.find((entree) => entree.type === 'tree' && entree.path === segment);
      if (!suivant) return [];
      sha = suivant.sha;
    }
    return [];
  }

  async function demandesOuvertes(): Promise<DemandeOuverte[]> {
    const demandes: DemandeOuverte[] = [];
    for (let page = 1; ; page += 1) {
      const ouvertes = await githubRequest<{
        head: { ref: string; repo?: { full_name?: unknown } | null };
        base?: { repo?: { full_name?: unknown } | null };
        html_url?: unknown;
        created_at?: unknown;
        title?: unknown;
      }[]>(
        `/repos/${repository}/pulls?state=open&base=${encodeURIComponent(config.baseBranch)}&per_page=100${page === 1 ? '' : `&page=${page}`}`,
      );
      if (!ouvertes) break;
      // Une pull request venue d'une fourche porte une branche d'un autre dépôt,
      // que la lecture de fichier confondrait avec une branche homonyme de celui-ci.
      demandes.push(...ouvertes
        .filter((pull) => typeof pull.head?.ref === 'string'
          && pull.head.repo?.full_name === pull.base?.repo?.full_name)
        .map((pull) => ({
          branche: pull.head.ref,
          url: typeof pull.html_url === 'string' ? pull.html_url : null,
          creeeLe: typeof pull.created_at === 'string' ? pull.created_at : null,
          ...(typeof pull.title === 'string' ? { titre: pull.title } : {}),
        })));
      if (ouvertes.length < 100) break;
    }
    return demandes;
  }

  function derniereVersion(chemin: string) {
    return derniereVersionDuFichier(chemin, async (limite) => {
      const commits = await githubRequest<Array<{ sha: string; commit: { author: { date: string | null } } }>>(
        `/repos/${repository}/commits?path=${encodeURIComponent(chemin)}&sha=${encodeURIComponent(config.baseBranch)}&per_page=${limite}`,
      );
      return (commits ?? []).map((commit) => ({ sha: commit.sha, creeeLe: commit.commit.author.date }));
    }, lireFichier, async (sha, page) => {
      const demandes = await githubRequest<Array<{ created_at: string | null; merged_at: string | null; base: { ref: string } }>>(
        `/repos/${repository}/commits/${encodeURIComponent(sha)}/pulls?per_page=100${page === 1 ? '' : `&page=${page}`}`,
      );
      return (demandes ?? []).map((demande) => ({
        creeeLe: demande.created_at,
        fusionneeVersBase: !!demande.merged_at && demande.base.ref === config.baseBranch,
      }));
    });
  }

  async function creerCommit(ecriture: EcritureDemandee, parent: string): Promise<string> {
    const commit = await githubRequest<{ tree: { sha: string } }>(`/repos/${repository}/git/commits/${encodeURIComponent(parent)}`);
    if (!commit) throw new ErreurDeForge('GitHub n’a pas fourni le commit de base. Actualisez avant de republier.');
    const arbre = await lireArbre(commit.tree.sha);
    if (arbre?.truncated === true) throw new ErreurDeForge('GitHub n’a pas rendu tout le contenu du dépôt. Faites vérifier ce dépôt par un développeur.');
    for (const fichier of ecriture.fichiers) {
      const blob = arbre?.tree.find((entree) => entree.path === fichier.chemin);
      if (fichier.version ? blob?.type !== 'blob' || blob.sha !== fichier.version.sha : blob !== undefined) {
        throw new ErreurDeForge(`Le fichier ${fichier.chemin} a changé sur la branche de base. Actualisez avant de republier.`);
      }
    }
    for (const fichier of ecriture.suppressions ?? []) {
      const blob = arbre?.tree.find((entree) => entree.path === fichier.chemin);
      if (blob?.type !== 'blob' || blob.sha !== fichier.version.sha) {
        throw new ErreurDeForge(`Le fichier ${fichier.chemin} a changé sur la branche de base. Actualisez avant de republier.`);
      }
    }
    const nouvelArbre = await githubRequest<{ sha: string }>(`/repos/${repository}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({
        base_tree: commit.tree.sha,
        tree: [
          ...ecriture.fichiers.map((fichier) => ({
            path: fichier.chemin, mode: '100644', type: 'blob', content: fichier.contenu,
          })),
          // `sha: null` retire l'entrée de l'arbre de base.
          ...(ecriture.suppressions ?? []).map((fichier) => ({ path: fichier.chemin, mode: '100644', type: 'blob', sha: null })),
        ],
      }),
    });
    if (!nouvelArbre) throw new ErreurDeForge('GitHub n’a pas fourni l’arbre créé. Actualisez avant de republier.');
    const nouveauCommit = await githubRequest<{ sha: string }>(`/repos/${repository}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: ecriture.message, tree: nouvelArbre.sha, parents: [parent] }),
    });
    if (!nouveauCommit) throw new ErreurDeForge('GitHub n’a pas fourni le commit créé. Actualisez avant de republier.');
    return nouveauCommit.sha;
  }

  /** Contents garde la vérification du blob pour un fichier ; Git Data écrit plusieurs fichiers en un commit. */
  async function publier(ecriture: EcritureDemandee): Promise<DemandeCreee> {
    const baseRef = await githubRequest<{ object: { sha: string } }>(
      `/repos/${repository}/git/ref/heads/${encodePath(ecriture.base)}`,
      {},
      true,
    );
    if (!baseRef) throw erreurDeBrancheIntrouvable(ecriture.base);

    const suppressions = ecriture.suppressions ?? [];
    if (ecriture.fichiers.length + suppressions.length === 0) throw new ErreurDeForge('Aucun fichier à écrire dans cette demande.');
    // L'API Contents écrit un seul fichier ; une suppression ou un second fichier passe par l'arbre.
    const plusieurs = ecriture.fichiers.length > 1 || suppressions.length > 0;
    const sha = plusieurs ? await creerCommit(ecriture, baseRef.object.sha) : baseRef.object.sha;
    await githubRequest(`/repos/${repository}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${ecriture.branche}`, sha }),
    });

    // La branche ne sert qu'à porter la PR.
    let pullRequest: { html_url: string; created_at?: unknown } | null;
    try {
      if (!plusieurs) {
        const fichier = ecriture.fichiers[0];
        await githubRequest(`/repos/${repository}/contents/${encodePath(fichier.chemin)}`, {
          method: 'PUT',
          body: JSON.stringify({
            message: ecriture.message,
            content: encodeBase64(fichier.contenu),
            branch: ecriture.branche,
            ...(fichier.version ? { sha: fichier.version.sha } : {}),
          }),
        });
      }

      pullRequest = await githubRequest<{ html_url: string; created_at?: unknown }>(`/repos/${repository}/pulls`, {
        method: 'POST',
        body: JSON.stringify({
          title: ecriture.titre,
          head: ecriture.branche,
          base: ecriture.base,
          body: ecriture.corps,
        }),
      });
    } catch (error) {
      // Une réponse perdue ne dit pas si GitHub a créé la PR : la branche ne se supprime que si la recherche prouve son absence.
      if (error instanceof ErreurDeForge && error.horsLigne) {
        const [proprietaire] = config.projet.split('/');
        const existantes = await githubRequest<Array<{ html_url: string; created_at?: unknown }>>(
          `/repos/${repository}/pulls?state=all&head=${encodeURIComponent(`${proprietaire}:${ecriture.branche}`)}`,
        ).catch(() => undefined);
        if (existantes === undefined) throw error;
        if (existantes?.[0]?.html_url) {
          return { url: existantes[0].html_url, creeeLe: typeof existantes[0].created_at === 'string' ? existantes[0].created_at : null };
        }
      }
      await deleteBranch(ecriture.branche);
      throw error;
    }

    // Hors du try : une PR bel et bien créée ne doit pas voir sa branche
    // supprimée sous elle, cela la refermerait aussitôt.
    if (!pullRequest?.html_url) throw new ErreurDeForge('GitHub n’a pas fourni de lien vers la pull request créée. Retrouvez-la dans le dépôt avant de republier.');
    return { url: pullRequest.html_url, creeeLe: typeof pullRequest.created_at === 'string' ? pullRequest.created_at : null };
  }

  return {
    termes: TERMES_GITHUB,
    baseBranch: config.baseBranch,
    testerDepot: () => testerLeDepotEtSaBranche(() => githubRequest(`/repos/${repository}`),
      () => githubRequest(`/repos/${repository}/branches/${encodePath(config.baseBranch)}`, {}, true), config.baseBranch),
    lireFichier, listerFichiers, listerLeDossier, derniereVersion, demandesOuvertes, publier,
    sansLienAutomatique: sansLienAutomatiqueGithub,
  };
}
