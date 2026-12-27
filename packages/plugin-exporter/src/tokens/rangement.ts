/**
 * Le rangement du choix et des derniers envois de tokens sur le poste, sans `figma` : la clé d'une entrée, ses tables,
 * leurs plafonds, et la source du choix à l'ouverture (poste, dernière publication, état par défaut). Les écritures dans
 * `clientStorage` vivent dans `config.ts`, qui les appelle.
 */
import { EXTENSION_SELECTION_TOKENS, jsonSansBom } from '@ucm-kit/core/format';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import { utf8ByteLength } from '../base64';
import { contenuDeLaDernierePublication } from '../depot';
import type { EtatDuDepot } from '../depot';
import { aplatirLesTokens } from './changements';
import type { TokensAplatis } from './changements';

/** Un aplati plus lourd ne se range pas : la liste des changements le dit. */
export const PLAFOND_D_UN_APLATI = 1024 * 1024;
/** Les aplatis rangés ne dépassent pas ce total, tous dépôts et fichiers confondus : au-delà, le plus ancien sort. */
export const PLAFOND_DES_APLATIS = 2 * 1024 * 1024;

/**
 * L'entrée d'une table : l'identité du dépôt, ou `local:` et le nom du fichier Figma. `collections` porte les `key` des
 * collections du fichier ouvert, ou des styles quand le fichier n'a aucune collection, seulement en export local : le plugin n'a pas d'identité stable du document, et les `id`
 * d'une copie sont ceux de l'original (I1).
 */
export type CleDuPoste = { cle: string; collections: string[] | null };

export const cleDuDepot = (identite: string): CleDuPoste => ({ cle: identite, collections: null });

export const cleDuFichier = (nom: string, collections: readonly string[], styles: readonly string[] = []): CleDuPoste => ({
  cle: `local:${nom}`, collections: [...(collections.length ? collections : styles)],
});

/** Le dernier contenu envoyé : son aplati, le choix qui l'a produit et sa date (M3). */
export type EnvoiRange = {
  choix: SelectionDeTokens;
  /** La date de création de la demande que la forge a rendue, l'heure du poste en export local, `null` sans date (M1). */
  date: string | null;
  /** `null` quand l'aplati dépasse `PLAFOND_D_UN_APLATI` (`tropGrand`). */
  aplati: TokensAplatis | null;
  tropGrand: boolean;
  /** Octets de l'aplati rangé. */
  taille: number;
  /**
   * Les chemins des fichiers de sortie de cet envoi (P52, 4.2) : la mémoire qui autorise le retrait d'un `.json` que la sortie ne produit
   * plus. Absent d'un envoi sans sortie réglée, ou d'un envoi d'avant les sorties.
   */
  sortis?: string[];
};

export type Rangee<T> = T & { collections: string[] | null; ecritLe: number };

/** Une table du poste : par clé, une rangée en export vers un dépôt, autant que de fichiers homonymes en export local. */
export type TableDuPoste<T> = Record<string, Array<Rangee<T>>>;

const estUneListeDeTextes = (valeur: unknown): valeur is string[] => Array.isArray(valeur) && valeur.every((v) => typeof v === 'string');
const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

/** Le choix tel que le kit le publie, ou `null` quand la valeur n'en a pas la forme. */
export function selectionLisible(valeur: unknown): SelectionDeTokens | null {
  if (!estUnObjet(valeur) || !Array.isArray(valeur.collections) || !Array.isArray(valeur.libraries)) return null;
  const facultative = (liste: unknown) => liste === undefined || estUneListeDeTextes(liste);
  const collections = valeur.collections.every((c) => estUnObjet(c) && typeof c.prefixe === 'string' && estUneListeDeTextes(c.ids)
    && typeof c.exportee === 'boolean' && facultative(c.dossiers) && facultative(c.modes) && facultative(c.extensions));
  const libraries = valeur.libraries.every((l) => estUnObjet(l) && typeof l.prefixe === 'string' && typeof l.key === 'string' && typeof l.exportee === 'boolean');
  const styles = valeur.styles === undefined || (Array.isArray(valeur.styles) && valeur.styles.every(s => estUnObjet(s)
    && ['typography', 'shadow', 'gradient'].includes(String(s.sorte)) && typeof s.exportee === 'boolean' && facultative(s.dossiers)));
  return collections && libraries && styles ? (valeur as unknown as SelectionDeTokens) : null;
}

function rangeeLisible(valeur: unknown): valeur is Rangee<Record<string, unknown>> {
  return estUnObjet(valeur) && typeof valeur.ecritLe === 'number' && (valeur.collections === null || estUneListeDeTextes(valeur.collections));
}

/** Les rangées lisibles de la table : une valeur de stockage ne se suppose jamais de la bonne forme. */
function rangeesDe<T>(table: unknown, cle: string): Array<Rangee<T>> {
  if (!estUnObjet(table)) return [];
  const liste = Object.prototype.hasOwnProperty.call(table, cle) ? table[cle] : undefined;
  return Array.isArray(liste) ? liste.filter(rangeeLisible) as unknown as Array<Rangee<T>> : [];
}

function correspond(rangee: { collections: string[] | null }, { collections }: CleDuPoste): boolean {
  if (collections === null) return rangee.collections === null;
  return rangee.collections !== null && rangee.collections.some((key) => collections.includes(key));
}

/** La rangée de cette clé ; en export local, celle dont une `key` de collection ou de style se retrouve dans le fichier ouvert, la plus récente. */
export function trouverLaRangee<T>(table: unknown, cle: CleDuPoste): Rangee<T> | null {
  const trouvees = rangeesDe<T>(table, cle.cle).filter((rangee) => correspond(rangee, cle));
  return trouvees.sort((a, b) => b.ecritLe - a.ecritLe)[0] ?? null;
}

/** La table avec la rangée de cette clé remplacée ; les autres fichiers homonymes et les autres clés restent. */
export function poserLaRangee<T>(table: unknown, cle: CleDuPoste, valeur: T, ecritLe: number): TableDuPoste<T> {
  const suivante: TableDuPoste<T> = {};
  if (estUnObjet(table)) {
    for (const autre of Object.keys(table)) suivante[autre] = rangeesDe<T>(table, autre);
  }
  const gardees = (suivante[cle.cle] ?? []).filter((rangee) => !correspond(rangee, cle));
  suivante[cle.cle] = [...gardees, { ...valeur, collections: cle.collections, ecritLe }];
  return suivante;
}

/** Retire les plus anciens aplatis tant que le total dépasse le plafond ; la rangée que l'on vient d'écrire reste. */
export function appliquerLePlafond(table: TableDuPoste<EnvoiRange>, gardee: Rangee<EnvoiRange>): TableDuPoste<EnvoiRange> {
  const toutes = Object.entries(table).flatMap(([cle, liste]) => liste.map((rangee) => ({ cle, rangee })));
  let total = toutes.reduce((somme, { rangee }) => somme + (typeof rangee.taille === 'number' ? rangee.taille : 0), 0);
  const retirees = new Set<Rangee<EnvoiRange>>();
  const anciennes = toutes.filter(({ rangee }) => rangee !== gardee).sort((a, b) => a.rangee.ecritLe - b.rangee.ecritLe);
  for (const { rangee } of anciennes) {
    if (total <= PLAFOND_DES_APLATIS) break;
    total -= typeof rangee.taille === 'number' ? rangee.taille : 0;
    retirees.add(rangee);
  }
  const suivante: TableDuPoste<EnvoiRange> = {};
  for (const [cle, liste] of Object.entries(table)) {
    const restantes = liste.filter((rangee) => !retirees.has(rangee));
    if (restantes.length > 0) suivante[cle] = restantes;
  }
  return suivante;
}

/** L'envoi à ranger : l'aplati du contenu publié ou téléchargé, sauf au-delà de `PLAFOND_D_UN_APLATI`. */
export function preparerUnEnvoi(aplati: TokensAplatis, choix: SelectionDeTokens, date: string | null, sortis?: readonly string[]): EnvoiRange {
  const taille = utf8ByteLength(JSON.stringify(aplati));
  const memoire = sortis ? { sortis: [...sortis] } : {};
  if (taille > PLAFOND_D_UN_APLATI) return { choix, date, aplati: null, tropGrand: true, taille: 0, ...memoire };
  return { choix, date, aplati, tropGrand: false, taille, ...memoire };
}

/** L'aplati d'un contenu `tokens.json` que l'on vient d'envoyer, ou `null` quand ce n'est pas un objet JSON. */
export function aplatirLeContenu(contenu: string): TokensAplatis | null {
  try {
    const document = jsonSansBom(contenu);
    if (typeof document !== 'object' || document === null || Array.isArray(document)) return null;
    return aplatirLesTokens(document as Parameters<typeof aplatirLesTokens>[0]);
  } catch {
    return null;
  }
}

function selectionDuContenu(contenu: string): SelectionDeTokens | null {
  try {
    const document = jsonSansBom(contenu) as { $extensions?: Record<string, unknown> };
    return selectionLisible(document?.$extensions?.[EXTENSION_SELECTION_TOKENS]);
  } catch {
    return null;
  }
}

export type SourceDuChoix = 'poste' | 'publication' | 'defaut';

/** `choix` null : l'état par défaut. `nonLu` : le choix ne se connaît pas encore, il ne se range pas et Publier reste grisé. */
export type ChoixResolu = { choix: SelectionDeTokens | null; source: SourceDuChoix; nonLu: boolean };

/** Le choix de la dernière publication (M1) : la `com.ucm.selection` de son contenu, que `depot.ts` retient. */
export function selectionDeLaDernierePublication(depot: Extract<EtatDuDepot, { etat: 'lu' }>): SelectionDeTokens | null {
  const contenu = contenuDeLaDernierePublication(depot);
  return contenu === null ? null : selectionDuContenu(contenu);
}

/** Rien ne dit ce qui a été publié : ni fichier sur la base, ni demande ouverte, et l'historique ne se lit pas (ou le dépôt non plus). */
export function rienNeDitLaPublication(depot: EtatDuDepot): boolean {
  if (depot.etat === 'non-lu') return true;
  return depot.etat === 'lu' && depot.surLaBase === null && depot.enVol.length === 0 && depot.historique?.etat === 'non-lu';
}

/**
 * D'où vient le choix à l'ouverture : le poste, sinon `com.ucm.selection` de la dernière publication (M1), sinon l'état par
 * défaut (M13, M14). Il est « non lu » sans choix du poste quand le dépôt n'est pas lu, ou quand rien ne dit ce qui a été
 * publié : ni fichier sur la base, ni demande ouverte, ni historique lu. Sinon un fichier supprimé par le job, avec une
 * forge qui refuse l'historique, ferait publier tout coché sans l'alerte de M2. L'export local n'est jamais « non lu ».
 */
export function resoudreLeChoix(poste: SelectionDeTokens | null, depot: EtatDuDepot): ChoixResolu {
  if (poste) return { choix: poste, source: 'poste', nonLu: false };
  if (depot.etat === 'local') return { choix: null, source: 'defaut', nonLu: false };
  const publie = depot.etat === 'lu' ? selectionDeLaDernierePublication(depot) : null;
  if (publie) return { choix: publie, source: 'publication', nonLu: false };
  return { choix: null, source: 'defaut', nonLu: rienNeDitLaPublication(depot) };
}
