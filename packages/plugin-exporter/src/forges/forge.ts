/**
 * Le port qu'une forge implémente pour recevoir un export : lire le dépôt,
 * lister les demandes ouvertes, écrire puis ouvrir une demande.
 *
 * Ce qui ne dépend d'aucune forge vit dans `depot.ts`. Un adaptateur ne décide
 * ni du chemin, ni de l'immobilité, ni de la collision : il transporte.
 */
import { decodeBase64 } from '../base64';
import type { TermesDeForge } from './termes';

export type { TermesDeForge } from './termes';

/**
 * Erreur réseau nettoyée : statut et message, jamais les en-têtes. Le statut
 * distingue une panne réseau d'une configuration du dépôt invalide.
 * `brancheIntrouvable` nomme la branche de base que la forge ne trouve pas,
 * le dépôt lui-même étant trouvé : le statut 404 seul ne le dit pas.
 */
export class ErreurDeForge extends Error {
  constructor(
    message: string,
    public readonly status: number | null = null,
    public readonly brancheIntrouvable: string | null = null,
    /** La requête n'a reçu aucune réponse : le geste est de vérifier la connexion. */
    public readonly horsLigne = false,
  ) {
    super(message);
    this.name = 'ErreurDeForge';
  }
}

/** La forge répond 404 sur la branche de base : le test de connexion et la publication la nomment de la même façon. */
export function erreurDeBrancheIntrouvable(branche: string): ErreurDeForge {
  return new ErreurDeForge(
    'La branche de base ne peut pas être lue. Faites vérifier cette branche par un développeur.',
    404,
    branche,
  );
}

/**
 * Le test de connexion : lit le dépôt, puis sa branche de base. Un 404 de lecture de fichier vaut « absent » : une branche
 * fautive ne doit pas passer pour un dépôt sans configuration.
 */
export async function testerLeDepotEtSaBranche(lireLeDepot: () => Promise<unknown>, lireLaBranche: () => Promise<unknown>, branche: string): Promise<void> {
  await lireLeDepot();
  if (!(await lireLaBranche())) throw erreurDeBrancheIntrouvable(branche);
}

/** Le délai de chaque appel de forge. Une connexion que le réseau ne ferme ni ne refuse suspendrait sinon l'opération. */
export const DELAI_D_APPEL_MS = 30_000;

/**
 * `fetch` borné par `DELAI_D_APPEL_MS`. Le délai rejette l'appel, que les
 * adaptateurs rangent comme un échec réseau. La course remplace `AbortSignal`,
 * que les types du sandbox Figma ne déclarent pas pour `fetch` ; la requête
 * abandonnée se termine d'elle-même, sans qu'on en lise le résultat.
 */
export async function fetchAvecDelai(url: string, init: RequestInit): Promise<Response> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  try {
    const appel = fetch(url, init);
    appel.catch(() => undefined);
    const delai = new Promise<never>((_resoudre, rejeter) => {
      minuteur = setTimeout(() => rejeter(new Error('Délai dépassé.')), DELAI_D_APPEL_MS);
    });
    return await Promise.race([appel, delai]);
  } finally {
    if (minuteur !== undefined) clearTimeout(minuteur);
  }
}

/**
 * Le corps JSON d'une réponse réussie. Un proxy d'entreprise ou un portail captif sert une page HTML en 200 :
 * l'analyse lèverait une `SyntaxError`, que ni la lecture du dépôt ni le routeur ne rangent comme une panne de forge.
 */
export async function corpsJsonDeLaReponse<T>(response: Response, forge: string): Promise<T> {
  try {
    return await response.json() as T;
  } catch {
    throw new ErreurDeForge(`${forge} a répondu ${response.status} avec un contenu illisible.`, response.status);
  }
}

/** Le dépôt répond, mais il se décrit mal. */
export class ErreurDeDescription extends ErreurDeForge {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurDeDescription';
  }
}

/** Le texte d'un fichier du dépôt. Un fichier qui n'est pas en UTF-8 se range comme un fichier mal écrit, jamais comme une panne de la forge. */
export function texteDuFichier(base64: string, chemin: string): string {
  try {
    return decodeBase64(base64);
  } catch (erreur) {
    if (!(erreur instanceof URIError)) throw erreur;
    throw new ErreurDeDescription(`Le fichier ${chemin} du dépôt n'est pas encodé en UTF-8. Un développeur doit corriger ce fichier.`);
  }
}

/**
 * Ce qui identifie la version lue d'un fichier, dans le vocabulaire de la
 * forge qui l'a rendue. Seul l'adaptateur qui l'a produite la relit.
 */
export type VersionDeFichier = Readonly<Record<string, string>>;

export type FichierLu = { contenu: string; version: VersionDeFichier };

/** L'empreinte identifie le blob, indépendamment du commit qui le contient. */
export type FichierListe = { chemin: string; empreinte: string };

export type ListeDeFichiers = { fichiers: FichierListe[]; tronque: boolean };

/** Date de création de la demande fusionnée, sinon date d'auteur du commit qui a écrit le fichier. */
export type VersionPubliee = FichierLu & { creeeLe: string | null };

/** Une date absente ou illisible passe après toute date connue. */
export function dateDeCreation(publication: { creeeLe: string | null }): number {
  const date = publication.creeeLe === null ? Number.NaN : Date.parse(publication.creeeLe);
  return Number.isNaN(date) ? Number.NEGATIVE_INFINITY : date;
}

/**
 * Relit le dernier contenu écrit, même après sa suppression sur la base.
 * Les adaptateurs fournissent les commits de cette base et les demandes associées.
 */
export async function derniereVersionDuFichier(
  chemin: string,
  lireCommits: (limite: number) => Promise<Array<{ sha: string; creeeLe: string | null }>>,
  lireFichier: (chemin: string, ref: string) => Promise<FichierLu | null>,
  lireDemandes: (sha: string, page: number) => Promise<Array<{ creeeLe: string | null; fusionneeVersBase: boolean }>>,
): Promise<VersionPubliee | null> {
  let commit = (await lireCommits(1))[0];
  if (!commit) return null;
  let fichier = await lireFichier(chemin, commit.sha);
  if (!fichier) {
    commit = (await lireCommits(2))[1];
    if (!commit) return null;
    fichier = await lireFichier(chemin, commit.sha);
    if (!fichier) return null;
  }
  let premiere: { creeeLe: string | null } | null = null;
  for (let page = 1; ; page += 1) {
    const demandes = await lireDemandes(commit.sha, page);
    for (const demande of demandes) {
      if (demande.fusionneeVersBase && Number.isFinite(dateDeCreation(demande))
        && (!premiere || dateDeCreation(demande) < dateDeCreation(premiere))) premiere = demande;
    }
    if (demandes.length < 100) break;
  }
  return { ...fichier, creeeLe: premiere ? premiere.creeeLe : commit.creeeLe };
}

/** Une demande ouverte vers la branche de base. `url` manque quand la forge ne l'a pas rendue. */
/** `creeeLe` : date de création de la demande, en ISO 8601, `null` quand la forge ne la rend pas. `titre` : celui de la demande, quand la forge le rend. */
export type DemandeOuverte = { branche: string; url: string | null; creeeLe: string | null; titre?: string };

export type FichierAEcrire = {
  chemin: string;
  contenu: string;
  /** La version lue sur la base ; `null` quand le fichier n'y existe pas. */
  version: VersionDeFichier | null;
};

/** Un fichier que la demande retire de la branche de base, avec la version lue : un fichier changé depuis sa lecture refuse l'écriture. */
export type FichierASupprimer = { chemin: string; version: VersionDeFichier };

/** Au moins un fichier à écrire ou à supprimer : la forge refuse une demande sans changement. */
export type EcritureDemandee = {
  branche: string;
  base: string;
  fichiers: readonly FichierAEcrire[];
  suppressions?: readonly FichierASupprimer[];
  message: string;
  titre: string;
  corps: string;
};

/** La demande qu'une publication a ouverte : son lien, et sa date de création telle que la forge la rend (`null` si absente). */
export type DemandeCreee = { url: string; creeeLe: string | null };

export interface Forge {
  readonly termes: TermesDeForge;
  readonly baseBranch: string;
  /** Lit le projet ; lève une `ErreurDeForge` qui porte le statut. */
  testerDepot(): Promise<void>;
  /** Le fichier décodé et sa version, ou `null` s'il n'existe pas à cette `ref`. */
  lireFichier(chemin: string, ref?: string): Promise<FichierLu | null>;
  /** Liste récursive des blobs du dossier sur la base par défaut ; dossier absent = liste vide. */
  listerFichiers(dossier: string, ref?: string): Promise<ListeDeFichiers>;
  /** Les blobs du dossier lui-même, sans ses sous-dossiers, sur la base par défaut ; dossier absent = liste vide. */
  listerLeDossier(dossier: string, ref?: string): Promise<FichierListe[]>;
  /** Dernier contenu écrit sur la base, daté par sa publication ; `null` si le chemin n'y a jamais existé. */
  derniereVersion(chemin: string): Promise<VersionPubliee | null>;
  /** Les demandes ouvertes vers la branche de base. */
  demandesOuvertes(): Promise<DemandeOuverte[]>;
  /**
   * Écrit les fichiers sur une nouvelle branche, ouvre la demande et rend son
   * URL et sa date de création. La branche est retirée quand l'écriture ou l'ouverture échoue.
   */
  publier(ecriture: EcritureDemandee): Promise<DemandeCreee>;
  /** Rend inertes les formes que la page de la forge relierait ou exécuterait. */
  sansLienAutomatique(texte: string): string;
}

/** Met un texte en `code` que la page ne relie pas : la borne dépasse toute suite d'accents graves du texte, qu'une espace sépare d'un accent grave au bord. */
export function codeInerte(texte: string): string {
  const longueur = Math.max(0, ...[...texte.matchAll(/`+/g)].map(([suite]) => suite.length)) + 1;
  const borne = '`'.repeat(longueur);
  const marge = texte.startsWith('`') || texte.endsWith('`') ? ' ' : '';
  return `${borne}${marge}${texte}${marge}${borne}`;
}

/**
 * Remplace une forme reconnue par sa version en code. Une suite d'accents graves qui la précède sans fermeture rejoint le code :
 * laissée avant lui, elle fusionnerait avec sa borne d'ouverture.
 */
export function formeInerte(avant: string, forme: string): string {
  return avant.startsWith('`') ? codeInerte(`${avant}${forme}`) : `${avant}${codeInerte(forme)}`;
}

/**
 * Applique `transformer` au texte hors des codes fermés. Une suite de n accents graves ouvre un code qui se ferme à la prochaine
 * suite d'exactement n (CommonMark 0.31.2, 6.1) ; sans fermeture, elle reste du texte, que la forge lit comme tel.
 */
export function horsDuCode(texte: string, transformer: (segment: string) => string): string {
  let sortie = '';
  let debut = 0;
  let i = 0;
  while (i < texte.length) {
    if (texte[i] !== '`') { i += 1; continue; }
    let n = 0;
    while (texte[i + n] === '`') n += 1;
    let j = i + n;
    let fin = -1;
    while (j < texte.length) {
      if (texte[j] !== '`') { j += 1; continue; }
      let m = 0;
      while (texte[j + m] === '`') m += 1;
      if (m === n) { fin = j; break; }
      j += m;
    }
    if (fin === -1) { i += n; continue; }
    sortie += transformer(texte.slice(debut, i)) + texte.slice(i, fin + n);
    i = fin + n;
    debut = i;
  }
  return sortie + transformer(texte.slice(debut));
}
