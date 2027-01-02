/**
 * Traduit le style de police Figma (`fontName.style`, « SemiBold », « Bold
 * Italic ») en valeurs CSS, au niveau du format pour que toutes les cibles
 * partagent la table. La comparaison ignore casse et séparateurs. Un nom
 * inconnu n'est pas fautif : `poidsDeGraisse` rend `null`. La casse du texte
 * (`textCase`) se traduit ici pour la même raison.
 */
import type { TextStyleLiterals } from './types.js';

/** Noms de graisse connus → poids CSS, clés déjà normalisées. */
const POIDS_PAR_NOM: Readonly<Record<string, number>> = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  semilight: 350,
  demilight: 350,
  regular: 400,
  normal: 400,
  book: 400,
  roman: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900,
  extrablack: 950,
  ultrablack: 950,
};

/**
 * La forme sous laquelle un nom de graisse se compare.
 *
 * Minuscules, et tout ce qui n'est ni lettre ni chiffre retiré. La règle est
 * volontairement plus simple que celle de `tokenCssVariable` : ici on ne
 * fabrique aucun identifiant, on rapproche deux écritures du même mot.
 */
function cleDeGraisse(nom: string): string {
  return nom.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Les mots d'un style de police italique, forme normalisée. */
const MOTS_ITALIQUES: readonly string[] = ['italic', 'italique', 'oblique'];

/** Chaque mot de chasse de base, forme normalisée, et le mot-clé CSS de `font-stretch` qu'il nomme. */
const CHASSE_DE_BASE: Readonly<Record<string, string>> = {
  condensed: 'condensed', compressed: 'extra-condensed', narrow: 'condensed',
  expanded: 'expanded', extended: 'expanded', wide: 'expanded',
};

const PREFIXES_DE_CHASSE: readonly string[] = ['ultra', 'extra', 'semi'];

/** Chaque mot de chasse, forme normalisée, et le mot-clé CSS de `font-stretch` qu'il nomme : « ExtraCompressed » comme « Compressed », avec son préfixe. */
const CHASSE_CSS: Readonly<Record<string, string>> = Object.fromEntries([
  ...Object.entries(CHASSE_DE_BASE).flatMap(([mot, css]) => PREFIXES_DE_CHASSE.map((prefixe) => [`${prefixe}${mot}`, css === 'extra-condensed' ? css : `${prefixe}-${css}`] as const)),
  ...Object.entries(CHASSE_DE_BASE),
]);

/**
 * Les mots de chasse d'un style de police, forme normalisée, du plus long au plus court : « ExtraCompressed » se retire avant
 * « Compressed », sans quoi « Extra Compressed Light » garderait « Extra » collé à « Light ». CSS les porte dans `font-stretch`, que le format ne publie pas ; ils ne changent pas la graisse.
 */
const MOTS_DE_CHASSE: readonly string[] = Object.keys(CHASSE_CSS).sort((x, y) => y.length - x.length);

/**
 * Le poids CSS d'un nom de graisse Figma, ou `null` s'il est inconnu.
 *
 * Les mots italiques sont lus à part (`estStyleItalique`) : « Bold Italic »
 * donne 700, et « Italic » seul donne 400 comme « Regular ». Les mots de
 * chasse se retirent à côté d'un mot de graisse : « Condensed Bold » donne
 * 700, « Condensed » seul reste inconnu.
 *
 * Rend `null` plutôt que de lever ou de replier sur 400 : un nom inconnu est
 * une information (le design system emploie un vocabulaire que cette table ne
 * couvre pas), et la traiter comme « normal » la ferait disparaître.
 */
export function poidsDeGraisse(nom: unknown): number | null {
  if (typeof nom !== 'string') return null;
  const cle = cleDeGraisse(nom);
  const sansItalique = MOTS_ITALIQUES.reduce((reste, mot) => reste.split(mot).join(''), cle);
  if (sansItalique === '') return cle === '' ? null : POIDS_PAR_NOM.regular;
  // Un nom fait des seuls mots de chasse, « Condensed », ne nomme aucune graisse : il reste inconnu.
  const graisse = MOTS_DE_CHASSE.reduce((reste, mot) => reste.split(mot).join(''), sansItalique);
  // Clés propres seulement : « constructor » ou « toString » viendraient d'Object.prototype.
  return Object.prototype.hasOwnProperty.call(POIDS_PAR_NOM, graisse) ? POIDS_PAR_NOM[graisse] : null;
}

/**
 * Le mot-clé CSS de `font-stretch` que nomme le style de police Figma, ou `null` sans mot de chasse.
 *
 * « Condensed Bold » donne `condensed`. Le poids ne porte pas la chasse : un lecteur qui l'ignore rendrait la
 * police en largeur normale.
 */
export function chasseDuStyle(nom: unknown): string | null {
  if (typeof nom !== 'string') return null;
  const cle = cleDeGraisse(nom);
  const mot = MOTS_DE_CHASSE.find((candidat) => cle.includes(candidat));
  return mot === undefined ? null : CHASSE_CSS[mot];
}

/**
 * Vrai si le style de police Figma est italique.
 *
 * Le style réunit la graisse et l'italique en un seul nom, « Bold Italic » ou
 * « SemiBoldItalic » : le mot se cherche donc à l'intérieur du nom.
 */
export function estStyleItalique(nom: unknown): boolean {
  if (typeof nom !== 'string') return false;
  const cle = cleDeGraisse(nom);
  return MOTS_ITALIQUES.some((mot) => cle.includes(mot));
}

const TEXT_TRANSFORM_PAR_CASSE: ReadonlyMap<unknown, NonNullable<TextStyleLiterals['textTransform']>> = new Map([
  ['UPPER', 'uppercase'], ['LOWER', 'lowercase'], ['TITLE', 'capitalize'],
] as const);

// `SMALL_CAPS` rend des petites capitales. `text-transform: uppercase` rendrait
// des capitales de taille normale : ces deux valeurs de `textCase` vont donc
// dans `font-variant-caps`.
const FONT_VARIANT_CAPS_PAR_CASSE: ReadonlyMap<unknown, NonNullable<TextStyleLiterals['fontVariantCaps']>> = new Map([
  ['SMALL_CAPS', 'small-caps'], ['SMALL_CAPS_FORCED', 'all-small-caps'],
] as const);

/** Les propriétés CSS d'un `textCase` Figma. Une casse sans équivalent, `ORIGINAL` ou un mot inconnu, n'en rend aucune. */
export function casseEnCss(textCase: unknown): Pick<TextStyleLiterals, 'textTransform' | 'fontVariantCaps'> {
  const textTransform = TEXT_TRANSFORM_PAR_CASSE.get(textCase);
  const fontVariantCaps = FONT_VARIANT_CAPS_PAR_CASSE.get(textCase);
  return { ...(textTransform && { textTransform }), ...(fontVariantCaps && { fontVariantCaps }) };
}

/** Les noms de graisse que cette table sait traduire, forme normalisée. */
export function nomsDeGraisseConnus(): string[] {
  return Object.keys(POIDS_PAR_NOM);
}
