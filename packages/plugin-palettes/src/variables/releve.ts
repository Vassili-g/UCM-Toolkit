/**
 * Ce que la lecture des variables rend au modèle : les collections locales
 * et les variables de couleur, sous une forme sérialisable que le sandbox
 * envoie à l'interface. `src/lectureDesVariables.ts` le produit ; l'état et
 * la détection le lisent. Pur.
 */
import { modeDuThemeReconnu, type ModeDuTheme } from '@ucm-kit/core/referentiel';
import { hexaDeFigma, lireHexa, p3VersRgb8, rgb8VersP3 } from 'ucm-couleur';

export interface ModeLu {
  readonly id: string;
  readonly nom: string;
}

/** Le thème qu'un mot du nom désigne, « Light mode » ou « theme-dark » ; un nom qui porte les deux n'en désigne aucun. */
function themeCite(nom: string): ModeDuTheme | undefined {
  const mots = nom.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/);
  const cite = (theme: ModeDuTheme): boolean => mots.some((mot) => mot === theme || mot === `${theme}mode` || mot === `${theme}theme`);
  return cite('light') === cite('dark') ? undefined : cite('light') ? 'light' : 'dark';
}

/**
 * Le mode que son nom désigne comme ce thème, quelle que soit l'écriture. Un nom qui est le thème passe avant un nom qui le cite. La
 * détection, la reprise et l'écriture lisent cette règle : elles visent donc le même mode.
 */
export function modeNomme(modes: readonly ModeLu[], theme: ModeDuTheme, exclu?: string): string | undefined {
  const admis = modes.filter((mode) => mode.id !== exclu);
  return (admis.find((mode) => modeDuThemeReconnu(mode.nom) === theme) ?? admis.find((mode) => themeCite(mode.nom) === theme))?.id;
}

export interface CollectionLue {
  readonly id: string;
  readonly nom: string;
  /** Les modes de la collection, dans son ordre : le premier est son mode par défaut. */
  readonly modes: readonly ModeLu[];
  /** Le nombre de variables de la collection, tous types confondus. */
  readonly variables: number;
}

export interface VariableLue {
  readonly id: string;
  readonly nom: string;
  /** L'identifiant de sa collection. */
  readonly collection: string;
  /**
   * La couleur de chaque mode, en hexa majuscule : six chiffres, ou huit
   * quand la couleur n'est pas opaque. `null` pour un alias, que la lecture
   * ne suit pas ([VAR-12]).
   */
  readonly valeurs: { readonly [mode: string]: string | null };
}

/** Le relevé d'un fichier : ses collections locales et ses variables de couleur. */
export interface ReleveDesVariables {
  readonly collections: readonly CollectionLue[];
  readonly variables: readonly VariableLue[];
  /** Les variables locales qui ne sont pas des couleurs : Figma refuse leur nom à une couleur de la même collection. Absent sans aucune. */
  readonly autres?: readonly VariableDUnAutreType[];
}

export type VariableDUnAutreType = Pick<VariableLue, 'id' | 'nom' | 'collection'>;

export const RELEVE_VIDE: ReleveDesVariables = { collections: [], variables: [] };

/** Le profil de couleur du document : dans un document `DISPLAY_P3`, les composantes d'une variable sont en P3. */
type Profil = 'SRGB' | 'DISPLAY_P3' | 'LEGACY';

/**
 * La couleur d'une variable, lue dans le profil du document, en hexa sRGB
 * majuscule. Dans un document `DISPLAY_P3`, ses composantes passent en sRGB
 * à 8 bits avant la comparaison ([MOT-26]).
 */
export function hexaLu(couleur: { readonly r: number; readonly g: number; readonly b: number; readonly a?: number }, profil: Profil): string {
  if (profil !== 'DISPLAY_P3') return hexaDeFigma(couleur, { alpha: true });
  const [r, g, b] = p3VersRgb8([couleur.r, couleur.g, couleur.b]).couleur;
  return hexaDeFigma({ r: r / 255, g: g / 255, b: b / 255, a: couleur.a }, { alpha: true });
}

/**
 * Les composantes qu'une variable reçoit pour une couleur du plan : les
 * octets sRGB divisés par 255, ou leurs composantes Display P3 dans un
 * document `DISPLAY_P3`, comme la planche les peint (section 6.7). Huit
 * chiffres portent un alpha ; six donnent une couleur opaque.
 */
export function couleurPourFigma(hexa: string, profil: Profil): { r: number; g: number; b: number; a: number } {
  const alpha = hexa.length === 9 ? parseInt(hexa.slice(7), 16) / 255 : 1;
  const couleur = lireHexa(hexa.length === 9 ? hexa.slice(0, 7) : hexa);
  if (!couleur || Number.isNaN(alpha)) throw new Error(`Couleur illisible : ${hexa}.`);
  const [r, g, b] = profil === 'DISPLAY_P3' ? rgb8VersP3(couleur) : [couleur[0] / 255, couleur[1] / 255, couleur[2] / 255];
  return { r, g, b, a: alpha };
}
