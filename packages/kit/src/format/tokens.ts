/**
 * La forme de `tokens.json` et sa version du format de tokens : l'unique
 * endroit où le numéro courant est écrit, et l'unique lecture de la marque.
 *
 * La version du format de tokens ne suit pas `CONTRACT_VERSION` : le contrat et
 * le fichier de tokens changent de forme séparément. docs/format/FORMAT.md décrit la
 * forme, docs/format/COMPATIBILITE.md ce que chaque état de la marque vaut à un
 * repository.
 *
 * Ce module ne dépend de rien, pour que le plugin annonce la version lue dans
 * le fichier qu'il dépose avec la même lecture que le contrôle du repository.
 */

/** La version du format de tokens que le moteur écrit. */
export const TOKENS_FORMAT_VERSION = 4;

/**
 * Les versions marquées que ce paquet sait lire, la courante comprise.
 *
 * La liste est explicite. Une version inférieure à la courante n'est pas
 * présumée lisible : chaque version décide nommément laquelle elle accueille
 * encore, et laquelle sort de la fenêtre.
 */
export const VERSIONS_DE_TOKENS_LUES: readonly number[] = [1, 2, 3, 4];

/** La clé de `$extensions`, à la racine du document, qui porte la version. */
export const EXTENSION_VERSION_TOKENS = 'com.ucm.formatVersion';

/** Une couleur de la version 1 : canaux entre 0 et 1, sans arrondi, `alpha` toujours écrit. */
export type CouleurDeToken = {
  colorSpace: 'srgb' | 'display-p3';
  components: [number, number, number];
  alpha: number;
};

/** Une dimension de la version 1 : l'unité est toujours le pixel. */
export type DimensionDeToken = { value: number; unit: 'px' };

/** Une famille typographique de la version 2 : le nom que Figma publie, seul. */
export type FamilleDeToken = string;

/**
 * Une durée de la version 2. Figma compte une variable `TIMING` en secondes,
 * et l'export recopie ce nombre sans le convertir ni l'arrondir. DTCG accepte
 * aussi `ms`, que le moteur n'écrit pas.
 */
export type DureeDeToken = { value: number; unit: 's' };

/**
 * Une courbe de la version 2 : `[x1, y1, x2, y2]`. DTCG borne les abscisses à
 * `[0, 1]` et laisse les ordonnées libres, ce qui admet les courbes à
 * dépassement.
 */
export type CourbeDeToken = [number, number, number, number];

/** Une référence peut remplacer chaque champ d'une valeur composée. */
export type ChampDeToken<T> = T | `{${string}}`;

/** Les cinq champs du type DTCG `typography`, l'interligne étant un rapport. */
export type TypographieDeToken = {
  fontFamily: string;
  fontSize: ChampDeToken<DimensionDeToken>;
  fontWeight: ChampDeToken<number>;
  lineHeight: ChampDeToken<number>;
  letterSpacing: ChampDeToken<DimensionDeToken>;
};

/** Une ombre conserve sa place dans le tableau et son caractère interne. */
export type OmbreDeToken = {
  color: ChampDeToken<CouleurDeToken>;
  offsetX: ChampDeToken<DimensionDeToken>;
  offsetY: ChampDeToken<DimensionDeToken>;
  blur: ChampDeToken<DimensionDeToken>;
  spread: ChampDeToken<DimensionDeToken>;
  inset: ChampDeToken<boolean>;
};

/** La position d'un arrêt de dégradé est une fraction de 0 à 1. */
export type ArretDeDegrade = {
  color: ChampDeToken<CouleurDeToken>;
  position: ChampDeToken<number>;
};

/** Les réglages Figma sans champ DTCG, écrits seulement hors de leur défaut. */
export type ExtensionDeStyleFigma = {
  fontStyle?: string;
  textCase?: 'ORIGINAL' | 'UPPER' | 'LOWER' | 'TITLE' | 'SMALL_CAPS' | 'SMALL_CAPS_FORCED';
  textDecoration?: 'NONE' | 'UNDERLINE' | 'STRIKETHROUGH';
  paragraphSpacing?: ChampDeToken<number>;
  paragraphIndent?: ChampDeToken<number>;
  lineHeight?: { unit: 'PIXELS'; value: ChampDeToken<number> };
  letterSpacing?: { unit: 'PERCENT' | 'PIXELS'; value: ChampDeToken<number> };
  leadingTrim?: 'NONE' | 'CAP_HEIGHT';
  gradientType?: 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'GRADIENT_DIAMOND';
  gradientTransform?: [[number, number, number], [number, number, number]];
};

/** La racine réservée aux styles locaux, indépendante des noms de collections. */
export const GROUPE_STYLES_TOKENS = 'styles';

/** La clé qui conserve les réglages de style sans équivalent DTCG. */
export const EXTENSION_STYLE_FIGMA = 'com.ucm.figmaStyle';

/** Un préfixe publié ne peut occuper ni la racine des styles ni un de ses dossiers. */
export function prefixeReserveAuxStyles(prefixe: string): boolean {
  return prefixe === GROUPE_STYLES_TOKENS || prefixe.startsWith(`${GROUPE_STYLES_TOKENS}.`);
}

/**
 * La valeur d'un token dans un mode : une référence `{chemin}` ou un littéral.
 * `null` est écrit quand un alias vise une variable absente.
 */
export type ValeurDeToken =
  | CouleurDeToken
  | CourbeDeToken
  | DimensionDeToken
  | DureeDeToken
  | TypographieDeToken
  | ChampDeToken<OmbreDeToken>[]
  | ChampDeToken<ArretDeDegrade>[]
  | FamilleDeToken
  | number
  | string
  | boolean
  | null;

/** Une feuille : `com.ucm.modes` porte chaque mode sous la forme de `$value`. */
export interface TokenDeDocument {
  $value: ValeurDeToken;
  $type:
    | 'color'
    | 'cubicBezier'
    | 'dimension'
    | 'duration'
    | 'fontFamily'
    | 'typography'
    | 'shadow'
    | 'gradient'
    | 'number'
    | 'string'
    | 'boolean';
  $description?: string;
  $extensions?: {
    [EXTENSION_MODES_TOKENS]?: Record<string, ValeurDeToken>;
    /** L'axe propriétaire, écrit quand l'export a retenu la collection de la feuille. */
    [EXTENSION_AXE_TOKENS]?: string;
    /** Les surcharges d'une collection étendue, par extension puis par mode, creuses. */
    [EXTENSION_SURCHARGES_TOKENS]?: Record<string, Record<string, ValeurDeToken>>;
    /** Par mode, la référence et l'opacité d'une couleur composée. */
    [EXTENSION_ALIAS_OPACITE_TOKENS]?: Record<string, AliasOpaciteDeToken>;
    /** La `key` Figma de la variable, locale ou de library. */
    [EXTENSION_ID_TOKENS]?: string;
    [EXTENSION_STYLE_FIGMA]?: ExtensionDeStyleFigma;
  };
}

/**
 * Une entrée de `com.ucm.aliasOpacity`. `reference` n'existe que si la couleur
 * est un alias, `opacityReference` que si l'opacité en est un ; chacune vaut
 * `null` quand sa cible n'est pas publiée. `opacity` est la fraction, `null`
 * quand sa cible n'est pas publiée.
 */
export type AliasOpaciteDeToken = {
  reference?: string | null;
  opacity: number | null;
  opacityReference?: string | null;
};

/** Un groupe ne porte que des groupes et des tokens : aucune métadonnée, aucune marque. */
export interface GroupeDeTokens {
  [cle: string]: GroupeDeTokens | TokenDeDocument;
}

/** La clé de `$extensions`, à la racine du document, qui déclare les axes de modes. */
export const EXTENSION_AXES_TOKENS = 'com.ucm.axes';

/** La clé de `$extensions`, sur une feuille, qui nomme son axe propriétaire. */
export const EXTENSION_AXE_TOKENS = 'com.ucm.axis';

/** La clé de `$extensions`, sur une feuille, qui porte la valeur de chaque mode. */
export const EXTENSION_MODES_TOKENS = 'com.ucm.modes';

/** La clé de `$extensions`, sur une feuille, qui porte les surcharges des collections étendues. */
export const EXTENSION_SURCHARGES_TOKENS = 'com.ucm.extensions';

/** La clé de `$extensions`, sur une feuille, qui porte par mode la référence et l'opacité d'une couleur composée. */
export const EXTENSION_ALIAS_OPACITE_TOKENS = 'com.ucm.aliasOpacity';

/** La clé de `$extensions`, sur une feuille, qui porte la `key` Figma de sa variable. */
export const EXTENSION_ID_TOKENS = 'com.ucm.id';

/** La clé de `$extensions`, à la racine du document, qui porte le choix d'un export filtré. */
export const EXTENSION_SELECTION_TOKENS = 'com.ucm.selection';

/** Le nombre d'identifiants qu'une entrée de collection garde ; le plus ancien sort d'abord. */
export const IDS_PAR_COLLECTION_DE_SELECTION = 10;

/**
 * Une collection locale dans `com.ucm.selection`. `ids` garde la `key` Figma de
 * chaque collection déjà rapprochée de l'entrée : une copie du fichier garde
 * les `id` et change les `key`. `dossiers` écrit des chemins normalisés,
 * relatifs à la collection, de toute profondeur. Les exclusions suivent la
 * collection quand elle change de préfixe.
 */
export type CollectionDeLaSelection = {
  prefixe: string;
  ids: string[];
  exportee: boolean;
  dossiers?: string[];
  modes?: string[];
  extensions?: string[];
};

/** Une collection de library citée, par la `key` de sa collection distante. */
export type LibraryDeLaSelection = {
  prefixe: string;
  key: string;
  exportee: boolean;
};

/**
 * Le choix d'un export filtré, écrit dans tout export fait avec un choix, même
 * tout coché. Chaque collection locale et chaque library citée y figurent,
 * cochées ou non, et chaque liste est triée par préfixe. Le préfixe d'une
 * collection ne se déduit pas de la racine d'un chemin publié : un nom à
 * plusieurs segments en donne plusieurs.
 */
export type SelectionDeTokens = {
  collections: CollectionDeLaSelection[];
  libraries: LibraryDeLaSelection[];
  /** Absence : toutes les sortes et tous leurs dossiers sont publiés. Le segment vide désigne les styles sans dossier. */
  styles?: {
    sorte: 'typography' | 'shadow' | 'gradient';
    exportee: boolean;
    dossiers?: string[];
  }[];
};

/**
 * Le nom qui désigne la collection elle-même parmi ses extensions : contexte
 * par défaut d'un axe d'extension, et parente d'une extension qui ne dérive
 * d'aucune autre.
 */
export const MODE_DE_BASE = 'base';

/**
 * Un axe : une collection Figma à plusieurs modes ou étendue, sous la clé que
 * `joinTokenPath` écrit pour elle. `modes` suit l'ordre de la collection et
 * `default` nomme son mode par défaut ; aucun lecteur ne déduit le défaut de
 * l'ordre. `extensions` nomme les collections étendues et leur parente, `base`
 * désignant la collection elle-même.
 */
export type AxeDeTokens = {
  modes: string[];
  default: string;
  extensions?: Record<string, { parent: string }>;
};

/**
 * Ce que la racine porte sous `$extensions`. `com.ucm.axes` est écrit dès
 * qu'une feuille porte `com.ucm.modes`, et vaut `{}` quand l'export a écarté
 * tous les axes.
 */
export type ExtensionsDuDocument = {
  [EXTENSION_VERSION_TOKENS]: number;
  [EXTENSION_AXES_TOKENS]?: Record<string, AxeDeTokens>;
  [EXTENSION_SELECTION_TOKENS]?: SelectionDeTokens;
};

/** Le document entier : la marque à la racine, puis les groupes. */
export type DocumentDeTokens = { $extensions?: ExtensionsDuDocument } & {
  [groupe: string]: GroupeDeTokens | TokenDeDocument | ExtensionsDuDocument | undefined;
};

/**
 * Ce que la marque dit d'un fichier.
 *
 * - `origine` : pas de marque, la forme d'avant la version 1 ;
 * - `courante` : la version que le moteur écrit aujourd'hui ;
 * - `ancienne` : une version antérieure que la fenêtre accueille encore ;
 * - `future` : un entier plus grand, qu'aucune lecture ne présume compatible ;
 * - `invalide` : toute autre valeur, rendue telle quelle pour que le rapport la
 *   cite.
 */
export type EtatDuFormatDeTokens =
  | { etat: 'origine' }
  | { etat: 'courante'; version: number }
  | { etat: 'ancienne'; version: number }
  | { etat: 'future'; version: number }
  | { etat: 'invalide'; valeur: unknown };

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
}

/** Une clé propre : une marque héritée du prototype n'a pas été écrite dans le fichier. */
function porte(objet: Record<string, unknown>, cle: string): boolean {
  return Object.prototype.hasOwnProperty.call(objet, cle);
}

/**
 * L'état du format d'un fichier de tokens déjà analysé, lu à sa racine et
 * nulle part ailleurs. Ne lève jamais.
 *
 * Un entier positif inférieur à la version courante est `ancienne` s'il figure
 * dans `VERSIONS_DE_TOKENS_LUES`, et `invalide` sinon. Une version suivante
 * retire de cette liste ce qu'elle cesse de lire.
 */
export function etatDuFormatDeTokens(document: unknown): EtatDuFormatDeTokens {
  if (!estObjet(document)) return { etat: 'invalide', valeur: document };
  if (!porte(document, '$extensions')) return { etat: 'origine' };

  const extensions = document.$extensions;
  if (!estObjet(extensions)) return { etat: 'invalide', valeur: extensions };
  if (!porte(extensions, EXTENSION_VERSION_TOKENS)) return { etat: 'origine' };

  const valeur = extensions[EXTENSION_VERSION_TOKENS];
  if (typeof valeur === 'number' && Number.isInteger(valeur)) {
    if (valeur === TOKENS_FORMAT_VERSION) return { etat: 'courante', version: valeur };
    if (valeur > TOKENS_FORMAT_VERSION) return { etat: 'future', version: valeur };
    if (VERSIONS_DE_TOKENS_LUES.includes(valeur)) return { etat: 'ancienne', version: valeur };
  }
  return { etat: 'invalide', valeur };
}

/**
 * Une opacité de variable lue dans Figma, en pourcentage, devenue une fraction de 0 à 1. Figma borne l'opacité d'une couleur
 * composée à l'affichage ; un pourcentage hors de [0, 100] se lit donc 0 ou 1. `null` pour une valeur qui n'est pas un nombre fini.
 * Seule règle de lecture d'une opacité sans version de format : l'Exporter, le socle, Architect et le catalogue du kit l'appellent.
 */
export function fractionDOpaciteDeFigma(valeur: unknown): number | null {
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) return null;
  return Math.min(100, Math.max(0, valeur)) / 100;
}

/**
 * Une opacité de variable en fraction. Sans version (Figma ou forme d'origine), la valeur est un pourcentage, borné comme
 * `fractionDOpaciteDeFigma`. Avec une version du format, un fichier publié reste strict : une valeur hors de son intervalle donne `null`.
 */
export function fractionDOpaciteSelonVersion(valeur: unknown, version?: number): number | null {
  if (version === undefined) return fractionDOpaciteDeFigma(valeur);
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) return null;
  const maximum = version >= 3 ? 1 : 100;
  return valeur >= 0 && valeur <= maximum ? valeur / maximum : null;
}

/** Pourquoi une valeur n'a pas la forme du format, en un code que l'appelant range et une phrase qu'il cite. */
export type RefusDeValeur = {
  cause: 'forme-inconnue' | 'espace-inconnu' | 'unite-relative' | 'unite-inconnue';
  texte: string;
};

const estNombreFini = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);

/**
 * Lit la valeur littérale d'un token `color`, `dimension` ou `duration` dans la
 * forme que docs/format/FORMAT.md fixe : une couleur `{ colorSpace, components,
 * alpha }`, une dimension `{ value, unit: 'px' }`, une durée `{ value, unit }`
 * en `s` ou en `ms`, l'autre unité de DTCG, toujours rendue en secondes. Une chaîne (`"#ff0000"`,
 * `"16px"`), un nombre nu, une couleur sans `alpha` ou une unité `rem` sont
 * refusés : un lecteur qui en devinerait le sens donnerait à un même fichier
 * une réponse différente selon la commande.
 */
export function valeurDuToken(type: 'color', valeur: unknown): { valeur: CouleurDeToken } | { refus: RefusDeValeur };
export function valeurDuToken(type: 'dimension', valeur: unknown): { valeur: DimensionDeToken } | { refus: RefusDeValeur };
export function valeurDuToken(type: 'duration', valeur: unknown): { valeur: DureeDeToken } | { refus: RefusDeValeur };
export function valeurDuToken(
  type: 'color' | 'dimension' | 'duration',
  valeur: unknown,
): { valeur: CouleurDeToken | DimensionDeToken | DureeDeToken } | { refus: RefusDeValeur } {
  const forme = (texte: string): { refus: RefusDeValeur } => ({ refus: { cause: 'forme-inconnue', texte } });
  if (type === 'duration') {
    if (!estObjet(valeur) || !estNombreFini(valeur.value) || typeof valeur.unit !== 'string') {
      return forme('une durée s’écrit { "value": nombre, "unit": "s" }.');
    }
    if (valeur.unit === 's') return { valeur: { value: valeur.value, unit: 's' } };
    if (valeur.unit === 'ms') return { valeur: { value: valeur.value / 1000, unit: 's' } };
    return { refus: { cause: 'unite-inconnue', texte: `l’unité « ${valeur.unit} » n’est ni « s » ni « ms ».` } };
  }
  if (type === 'dimension') {
    if (!estObjet(valeur) || !estNombreFini(valeur.value) || typeof valeur.unit !== 'string') {
      return forme('une dimension s’écrit { "value": nombre, "unit": "px" }.');
    }
    if (valeur.unit === 'px') return { valeur: { value: valeur.value, unit: 'px' } };
    const relative = valeur.unit === 'rem' || valeur.unit === 'em';
    return {
      refus: {
        cause: relative ? 'unite-relative' : 'unite-inconnue',
        texte: `l’unité « ${valeur.unit} » n’est pas « px », la seule que le format écrit.`,
      },
    };
  }
  if (!estObjet(valeur) || typeof valeur.colorSpace !== 'string') {
    return forme('une couleur s’écrit { "colorSpace", "components", "alpha" }.');
  }
  if (valeur.colorSpace !== 'srgb' && valeur.colorSpace !== 'display-p3') {
    return { refus: { cause: 'espace-inconnu', texte: `l’espace « ${valeur.colorSpace} » n’est ni « srgb » ni « display-p3 ».` } };
  }
  const { components, alpha } = valeur;
  if (!Array.isArray(components) || components.length !== 3 || !components.every(estNombreFini) || !estNombreFini(alpha)) {
    return forme('une couleur porte trois composantes numériques et un « alpha » numérique.');
  }
  return { valeur: { colorSpace: valeur.colorSpace, components: [components[0], components[1], components[2]], alpha } };
}
