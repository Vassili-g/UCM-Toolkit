/**
 * Les collections UCM et les formes de leurs chemins, y compris celles des composants.
 *
 * Après une modification : relancer `npm test`, régénérer la vue illustrée (`generer-donnees-referentiel.ts`) (elle en tire les collections et leurs cibles), et changer la version du kit.
 */
import { NIVEAUX_D_ELEVATION_DU_THEME, VARIABLES_DE_PALETTE, VARIABLES_DU_NEUTRE, VARIABLES_DU_THEME, VARIABLES_GLOBALES } from '../emplois/dossiers.js';
import type { Registre } from './termes.js';
import { NUMEROS_DE_PALETTE, PROFILS, REGISTRE_COTES, REGISTRE_CRANS, REGISTRE_ETATS, REGISTRE_MODES, REGISTRE_PROFILS, REGISTRE_ROLES, REGISTRE_STATUTS, REGISTRE_TAILLES } from './vocabulaire.js';

export const COLLECTIONS = ['components', 'theme', 'brands', 'utility', 'primitives', 'layout', 'typography'] as const;
export type Collection = (typeof COLLECTIONS)[number];
/** Les couches réservées aux alias, où Palettes n'écrit pas quand le fichier suit l'architecture UCM. */
export const COUCHES_SANS_PALETTES = ['theme', 'brands', 'utility'] as const satisfies readonly Collection[];

export const CIBLES_DES_COLLECTIONS: Readonly<Record<Collection, readonly Collection[]>> = {
  components: ['theme', 'layout', 'typography'],
  theme: ['brands', 'utility'],
  brands: ['primitives'],
  utility: ['primitives'],
  primitives: [],
  layout: ['primitives'],
  typography: ['primitives'],
};

export const CIBLES_DES_COULEURS_DE_COMPOSANT = ['theme'] as const;
export type NatureDeCible = 'couleur' | 'dimension' | 'typographie';

type RegleDeChampDeStyle = 'texte' | 'nombre' | 'mesure' | 'couleur';
const champDeStyle = <Champ extends string>(champ: Champ, libelle: string, regle: RegleDeChampDeStyle, autresLiaisons: readonly string[] = []) =>
  ({ champ, libelle, regle, liaisons: [champ, ...autresLiaisons] as readonly string[] });

/** FontStyle et fontWeight lient le même champ ; un seul de ces liens suffit. */
export const CHAMPS_DES_STYLES = {
  texte: [
    champDeStyle('fontFamily', 'famille de police', 'texte'),
    champDeStyle('fontSize', 'taille', 'nombre'),
    champDeStyle('fontStyle', 'style de police', 'texte', ['fontWeight']),
    champDeStyle('lineHeight', 'interligne', 'mesure'),
    champDeStyle('letterSpacing', 'espacement des lettres', 'mesure'),
    champDeStyle('paragraphSpacing', 'espacement des paragraphes', 'nombre'),
    champDeStyle('paragraphIndent', 'retrait des paragraphes', 'nombre'),
  ],
  ombre: [
    champDeStyle('color', 'couleur', 'couleur'),
    champDeStyle('offsetX', 'décalage horizontal', 'nombre'),
    champDeStyle('offsetY', 'décalage vertical', 'nombre'),
    champDeStyle('radius', 'flou', 'nombre'),
    champDeStyle('spread', 'étalement', 'nombre'),
  ],
} as const;

/** Les huit champs d'un texte que Figma laisse lier à une variable. */
export const CHAMPS_DE_TYPOGRAPHIE: readonly string[] = CHAMPS_DES_STYLES.texte.flatMap(champ => champ.liaisons);

/**
 * Les lecteurs adaptent leurs valeurs aux noms Figma. Auto n'a pas de valeur à lier.
 * D6 de P6 définit les valeurs neutres dans VALEURS_NEUTRES (`src/lecteurs/controle-du-code-listes.mjs`) pour le CSS canonisé.
 * Les styles appliquent cette décision aux nombres avant leur conversion en CSS.
 * Le contrôle des styles (`controles/styles.ts`) et l'extraction typographique du socle (`extractVariantTypography.ts`) la lisent ici, sans seconde liste.
 */
export function champsEnDurDuStyle<Sorte extends keyof typeof CHAMPS_DES_STYLES>(sorte: Sorte, valeurs: Readonly<Record<string, unknown>>, liees: readonly string[]): (typeof CHAMPS_DES_STYLES)[Sorte][number][] {
  const nombre = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);
  const definitions: readonly (typeof CHAMPS_DES_STYLES)[Sorte][number][] = CHAMPS_DES_STYLES[sorte];
  return definitions.filter(definition => {
    if (definition.liaisons.some(champ => liees.includes(champ))) return false;
    const valeur = valeurs[definition.champ];
    switch (definition.regle) {
      case 'texte': return typeof valeur === 'string';
      case 'nombre': return nombre(valeur) && valeur !== 0;
      case 'couleur': return valeur !== undefined && valeur !== null;
      case 'mesure': {
        const mesure = valeur as { unit?: string; value?: unknown } | undefined;
        return (mesure?.unit === 'PIXELS' || mesure?.unit === 'PERCENT') && nombre(mesure.value) && mesure.value !== 0;
      }
    }
  });
}

/** La nature de ce qu'un champ lié reçoit : une peinture ou une variable COLOR est une couleur, un champ de texte de la typographie, le reste une dimension. */
export function natureDuChamp(champ: string, type: string): NatureDeCible {
  if (type === 'COLOR' || champ === 'fills' || champ === 'strokes') return 'couleur';
  return CHAMPS_DE_TYPOGRAPHIE.includes(champ) ? 'typographie' : 'dimension';
}

/** Les couleurs des composants visent le thème ; les autres natures suivent les cibles de leur collection. */
export function ciblesAdmises(collection: Collection, nature: NatureDeCible): readonly Collection[] {
  return collection === 'components' && nature === 'couleur' ? CIBLES_DES_COULEURS_DE_COMPOSANT : CIBLES_DES_COLLECTIONS[collection];
}

export const COLLECTIONS_SANS_PORTEE = ['primitives', 'brands', 'utility'] as const;
/** Les noms d'avant le renommage de la décision D8, que le kit lit encore comme les collections courantes. */
export const FORMES_ANCIENNES_DES_COLLECTIONS: Readonly<Record<string, Collection>> = {
  'color-brands': 'brands',
  'color-utilities': 'utility',
  layouts: 'layout',
};

export const DESTINATION_DES_PALETTES = { collection: 'primitives', groupe: 'color', themes: 'chemin' } as const;

export const PLACES_DES_THEMES = ['chemin', 'modes'] as const;
/** Les thèmes Light et Dark : un segment du chemin, ou des modes de la collection. */
export type PlaceDesThemes = (typeof PLACES_DES_THEMES)[number];
/** Ce que la grammaire d'un chemin doit connaître de la collection : la place de ses thèmes. */
export interface ContexteDuChemin {
  readonly themes: PlaceDesThemes;
  readonly axes?: { readonly palette?: readonly string[]; readonly style?: readonly string[]; readonly taille?: readonly string[]; readonly etat?: readonly string[] };
}

/** Un terme s'écrit seul, ou avec ses formes tolérées que le renommage ramène vers lui. */
type TermeDeRegistre = string | readonly [string, readonly string[]];

function registre(id: string, extensible: boolean, termes: readonly TermeDeRegistre[]): Registre {
  return {
    id, extensible,
    termes: termes.map((entree) => typeof entree === 'string' ? [entree, []] as const : entree).map(([terme, toleres]) => ({
      id: terme,
      ...(toleres.length ? { toleres } : {}),
      libelle: { fr: terme, en: terme },
      definition: { fr: `Segment ${terme} du registre ${id}.`, en: `${terme} segment in the ${id} registry.` },
    })),
  };
}

export const FAMILLES_BRANDS = registre('familles-brands', true, ['identity', 'primary', 'secondary']);
export const FAMILLES_UTILITY = registre('familles-utility', true, [...REGISTRE_STATUTS.termes.map((terme) => terme.id), 'neutral', 'elevation']);
/** Décisions T04, T05 et T13 de la nomenclature : singulier, propriétés de texte écrites avec un tiret. */
const PROPRIETES_DE_TEXTE: readonly TermeDeRegistre[] = [
  ['font-family', ['fontfamily']], ['font-weight', ['fontweight']], ['font-size', ['fontsize']],
  ['line-height', ['lineheight']], ['letter-spacing', ['letterspacing']],
];
export const FAMILLES_PRIMITIVES = registre('familles-primitives', true, [['color', ['colors', 'colour']], ['dimension', ['dimensions']], ...PROPRIETES_DE_TEXTE]);
export const FAMILLES_LAYOUT = registre('familles-layout', true, ['sizing', 'radius', 'stroke', 'icon']);
export const FAMILLES_TYPOGRAPHY = registre('familles-typography', true, ['display', 'headline', 'title', 'body', 'label']);
export const REGISTRE_PALETTES = registre('palettes', true, []);
export const REGISTRE_MARQUES = registre('marques', true, []);
export const REGISTRE_VALEURS_DIMENSIONNELLES = registre('valeurs-dimensionnelles', true, ['none', 'full']);
export const REGISTRE_MESURES_LAYOUT = registre('mesures-layout', false, ['none', 'full']);
export const REGISTRE_VALEURS_TYPOGRAPHIQUES = registre('valeurs-typographiques', true, ['base']);
export const REGISTRE_PROPRIETES_TYPOGRAPHIQUES = registre('proprietes-typographiques', false, PROPRIETES_DE_TEXTE);
export const REGISTRE_COULEURS_ABSOLUES = registre('couleurs-absolues', false, ['white', 'black']);
export const REGISTRE_ELEVATIONS = registre('elevations', false, NIVEAUX_D_ELEVATION_DU_THEME);
export const REGISTRE_DOSSIERS_THEME = registre('dossiers-theme', false, [...new Set(VARIABLES_DU_THEME.map((variable) => variable.split('/')[0]!))]);
export const REGISTRE_VALEURS_THEME = registre('valeurs-theme', false, [
  ...new Set([...VARIABLES_DE_PALETTE, ...VARIABLES_DU_NEUTRE, ...VARIABLES_GLOBALES].flatMap((variable) => variable.split('/').slice(1))),
]);
export const FAMILLES_COMPOSANT = registre('familles-composant', false, ['color', 'size']);
export const REGISTRE_COMPOSANTS = registre('composants', true, []);
export const REGISTRE_ELEMENTS_COMPOSANT = registre('elements-composant', true, []);
export const REGISTRE_PALETTES_COMPOSANT: Registre = {
  id: 'palettes-composant', extensible: false,
  termes: [...REGISTRE_STATUTS.termes, ...FAMILLES_BRANDS.termes, FAMILLES_UTILITY.termes.find((terme) => terme.id === 'neutral')!],
};
/** Les styles supplémentaires viennent des valeurs d'axe lues dans le composant. */
export const REGISTRE_STYLES_COMPOSANT = registre('styles-composant', true, []);
export const REGISTRE_PROPRIETES_COMPOSANT = registre('proprietes-composant', false, [
  'padding', 'gap', 'width', 'height', ['stroke-weight', ['border-width', 'stroke-width']], 'radius', 'icon-size',
  ...['padding', 'gap', 'stroke-weight'].flatMap((base) => REGISTRE_COTES.termes.map((cote): TermeDeRegistre => base === 'stroke-weight'
    ? [`${base}-${cote.id}`, [`border-width-${cote.id}`, `stroke-width-${cote.id}`]]
    : `${base}-${cote.id}`)),
]);
/** Ces registres n'entrent pas dans le vocabulaire des autres collections de Nomenclature. */
export const REGISTRES_COMPOSANTS: readonly Registre[] = [
  FAMILLES_COMPOSANT, REGISTRE_COMPOSANTS, REGISTRE_ELEMENTS_COMPOSANT,
  REGISTRE_PALETTES_COMPOSANT, REGISTRE_STYLES_COMPOSANT, REGISTRE_PROPRIETES_COMPOSANT,
];
export const REGISTRES_ARCHITECTURE: readonly Registre[] = [
  FAMILLES_BRANDS, FAMILLES_UTILITY, FAMILLES_PRIMITIVES, FAMILLES_LAYOUT, FAMILLES_TYPOGRAPHY,
  REGISTRE_PALETTES, REGISTRE_MARQUES, REGISTRE_VALEURS_DIMENSIONNELLES, REGISTRE_VALEURS_TYPOGRAPHIQUES,
  REGISTRE_PROPRIETES_TYPOGRAPHIQUES, REGISTRE_COULEURS_ABSOLUES, REGISTRE_ELEVATIONS,
  REGISTRE_DOSSIERS_THEME, REGISTRE_VALEURS_THEME,
];

/** Le segment d'un token que pilote une propriété de variant : l'état, la taille, la palette ou le style. */
export type RoleDAxe = 'etat' | 'taille' | 'palette' | 'style';

/**
 * Les noms de propriété de variant qui pilotent un segment de token, par rôle, en forme reconnue (minuscules, mots joints par `-`).
 * L'axe d'états a son registre, `REGISTRE_AXES_ETAT`. Un nom explicite décide du rôle (Q-F5-1, Q-F5-2, D9) : `Shape`, `Hierarchy`,
 * `Emphasis` et `Fill style` pilotent le style, `Density` et `Spacing` la taille, `Tone` et `Colour` la palette. `Type` et `Kind`
 * ne sont pas ici, ils sont dans `NOMS_D_AXES_GENERIQUES`.
 */
export const NOMS_D_AXES: Readonly<Record<Exclude<RoleDAxe, 'etat'>, readonly string[]>> = {
  taille: ['size', 'sizes', 'density', 'spacing'],
  palette: ['palette', 'severity', 'intent', 'color', 'colour', 'tone'],
  style: ['style', 'variant', 'appearance', 'shape', 'hierarchy', 'emphasis', 'fill-style'],
};

/**
 * Les noms qui ne disent pas ce que leurs valeurs pilotent : `Type=Info|Success` est une palette, `Type=Small|Large` une taille,
 * `Type=Primary|Secondary|Tertiary` un style (D9). Leur rôle vient des valeurs, puis de la position où les tokens les écrivent ;
 * à défaut, un nom générique pilote le style, comme avant.
 */
export const NOMS_D_AXES_GENERIQUES: readonly string[] = ['type', 'kind'];

/**
 * Un nom d'axe français et son équivalent anglais, en forme reconnue pour la clé (Q-F5-9). Le français prend le rôle de l'anglais et
 * reçoit un renommage vers lui. Les formes sans accent y figurent à côté des formes accentuées.
 */
export const NOMS_D_AXES_FRANCAIS: Readonly<Record<string, string>> = {
  couleur: 'Color', intention: 'Intent', gravité: 'Severity', gravite: 'Severity',
  variante: 'Variant', apparence: 'Appearance', hiérarchie: 'Hierarchy', hierarchie: 'Hierarchy',
  taille: 'Size', état: 'State', etat: 'State',
};

/**
 * Les noms de propriété de variant qui sont un interrupteur oui ou non, en forme reconnue (Q-F5-1). Un interrupteur garde son nom
 * et ne pilote aucun segment de token : il n'est pas un axe de valeur.
 */
export const INTERRUPTEURS: readonly string[] = ['destructive', 'danger', 'high-contrast', 'loading', 'selected'];

export const AXES_DES_COLLECTIONS = {
  marque: { collection: 'brands', attribut: 'data-brands', registre: REGISTRE_MARQUES },
  theme: { collection: 'theme', attribut: 'data-theme', registre: REGISTRE_MODES },
} as const;

/** Ce qu'un segment est dans le chemin d'une variable. */
export type RoleDeSegment =
  | 'famille' | 'palette' | 'intensite' | 'theme' | 'cran' | 'couleur-absolue'
  | 'niveau' | 'dossier' | 'valeur' | 'taille' | 'propriete'
  | 'composant' | 'element' | 'style' | 'etat' | 'role';

export type PositionDeChemin = {
  readonly registre: Registre;
  readonly role: RoleDeSegment;
  readonly valeurs?: readonly string[];
  readonly exclues?: readonly string[];
  readonly facultative?: true;
};
export type IdentifiantDeForme = `${Collection}:${string}`;
export type FormeDeChemin = {
  /** Le nom de la collection, puis chaque position : sa valeur quand elle n'en admet qu'une, sinon son rôle. */
  readonly id: IdentifiantDeForme;
  readonly positions: readonly PositionDeChemin[];
  /** Absent : la forme vaut quelle que soit la place des thèmes. */
  readonly themes?: PlaceDesThemes;
};

function position(registre: Registre, role: RoleDeSegment, valeurs?: readonly string[], exclues?: readonly string[], facultative?: true): PositionDeChemin {
  return { registre, role, ...(valeurs ? { valeurs } : {}), ...(exclues ? { exclues } : {}), ...(facultative ? { facultative } : {}) };
}

function forme(collection: Collection, positions: readonly PositionDeChemin[], themes?: PlaceDesThemes): FormeDeChemin {
  const id = `${collection}:${positions.map((place) => (place.valeurs?.length === 1 ? place.valeurs[0] : place.role)).join('/')}` as IdentifiantDeForme;
  return { id, positions, ...(themes ? { themes } : {}) };
}

const statut = position(REGISTRE_STATUTS, 'palette', undefined, ['neutral', 'elevation', 'identity', 'disabled']);
const paletteDeMarque = position(FAMILLES_BRANDS, 'palette', undefined, ['identity', 'neutral', 'elevation', 'disabled', ...REGISTRE_STATUTS.termes.map((terme) => terme.id)]);
const profil = position(REGISTRE_PROFILS, 'intensite');
/** Un profil n'est jamais un thème, même si le registre des modes admet d'autres noms. */
const theme = position(REGISTRE_MODES, 'theme', undefined, PROFILS);
const cran = position(REGISTRE_CRANS, 'cran');
const numeroDePalette = position(REGISTRE_CRANS, 'cran', NUMEROS_DE_PALETTE.map(String));
const palette = position(REGISTRE_PALETTES, 'palette');
const couleurAbsolue = position(REGISTRE_COULEURS_ABSOLUES, 'couleur-absolue');
const colors = position(FAMILLES_PRIMITIVES, 'famille', ['color']);
const neutre = position(FAMILLES_UTILITY, 'palette', ['neutral']);
const elevation = position(FAMILLES_UTILITY, 'famille', ['elevation']);

const positionsDeLaVariable = (variable: string) => variable.split('/').map((segment, rang) => (
  rang === 0 ? position(REGISTRE_DOSSIERS_THEME, 'dossier', [segment]) : position(REGISTRE_VALEURS_THEME, 'valeur', [segment])
));

function finsDuTheme(): (readonly PositionDeChemin[])[] {
  return [
    ...VARIABLES_DE_PALETTE.map(positionsDeLaVariable),
    [position(REGISTRE_DOSSIERS_THEME, 'dossier', ['scale']), cran],
  ];
}

const palettesDuTheme: (readonly PositionDeChemin[])[] = [[paletteDeMarque], [neutre], [statut, profil]];

/**
 * Les formes de `components` portent des positions facultatives. Les autres gardent un nombre exact de positions.
 * L'ordre compte pour les formes sans ambiguïté.
 */
export const FORMES_DES_CHEMINS: Readonly<Record<Collection, readonly FormeDeChemin[]>> = {
  components: [
    {
      id: 'components:color',
      positions: [
        position(REGISTRE_COMPOSANTS, 'composant'), position(FAMILLES_COMPOSANT, 'famille', ['color']),
        position(REGISTRE_ELEMENTS_COMPOSANT, 'element', undefined, undefined, true),
        position(REGISTRE_PALETTES_COMPOSANT, 'palette', undefined, undefined, true),
        position(REGISTRE_STYLES_COMPOSANT, 'style', undefined, undefined, true),
        position(REGISTRE_TAILLES, 'taille', undefined, undefined, true),
        position(REGISTRE_ETATS, 'etat', undefined, undefined, true),
        position(REGISTRE_ROLES, 'role'),
      ],
    },
    {
      id: 'components:size',
      positions: [
        position(REGISTRE_COMPOSANTS, 'composant'), position(FAMILLES_COMPOSANT, 'famille', ['size']),
        position(REGISTRE_ELEMENTS_COMPOSANT, 'element', undefined, undefined, true),
        position(REGISTRE_TAILLES, 'taille', undefined, undefined, true),
        position(REGISTRE_ETATS, 'etat', undefined, undefined, true),
        position(REGISTRE_PROPRIETES_COMPOSANT, 'propriete'),
      ],
    },
    {
      // `Composant/Size/<cran>` : une longueur du composant. La taille refuse les mots de mesure, pour que `Button/Size/radius` reste la propriété `radius`.
      id: 'components:size-du-composant',
      positions: [
        position(REGISTRE_COMPOSANTS, 'composant'), position(FAMILLES_COMPOSANT, 'famille', ['size']),
        position(REGISTRE_TAILLES, 'taille', undefined, REGISTRE_PROPRIETES_COMPOSANT.termes.flatMap((terme) => [terme.id, ...(terme.toleres ?? [])])),
      ],
    },
  ],
  brands: [
    forme('brands', [position(FAMILLES_BRANDS, 'famille', ['identity']), paletteDeMarque]),
    forme('brands', [paletteDeMarque, theme, cran]),
  ],
  utility: [
    forme('utility', [neutre, theme, cran]),
    forme('utility', [neutre, theme, couleurAbsolue]),
    forme('utility', [elevation, theme, position(REGISTRE_ELEVATIONS, 'niveau')]),
    forme('utility', [statut, profil, theme, cran]),
  ],
  primitives: [
    forme('primitives', [colors, palette, theme, numeroDePalette], 'chemin'),
    forme('primitives', [colors, palette, profil, theme, numeroDePalette], 'chemin'),
    forme('primitives', [colors, palette, numeroDePalette], 'modes'),
    forme('primitives', [colors, palette, profil, numeroDePalette], 'modes'),
    forme('primitives', [colors, palette, couleurAbsolue]),
    forme('primitives', [position(FAMILLES_PRIMITIVES, 'famille', ['dimension']), position(REGISTRE_VALEURS_DIMENSIONNELLES, 'valeur')]),
    forme('primitives', [position(FAMILLES_PRIMITIVES, 'famille', REGISTRE_PROPRIETES_TYPOGRAPHIQUES.termes.map((terme) => terme.id)), position(REGISTRE_VALEURS_TYPOGRAPHIQUES, 'valeur')]),
  ],
  layout: [
    forme('layout', [position(FAMILLES_LAYOUT, 'famille', ['icon']), position(REGISTRE_TAILLES, 'taille')]),
    forme('layout', [position(FAMILLES_LAYOUT, 'famille', ['sizing']), position(REGISTRE_MESURES_LAYOUT, 'valeur')]),
    forme('layout', [position(FAMILLES_LAYOUT, 'famille', undefined, ['sizing', 'icon']), position(REGISTRE_VALEURS_DIMENSIONNELLES, 'valeur')]),
  ],
  typography: [forme('typography', [position(FAMILLES_TYPOGRAPHY, 'famille'), position(REGISTRE_TAILLES, 'taille'), position(REGISTRE_PROPRIETES_TYPOGRAPHIQUES, 'propriete')])],
  theme: [
    ...palettesDuTheme.flatMap((prefixe) => finsDuTheme().map((fin) => forme('theme', [...prefixe, ...fin]))),
    ...VARIABLES_DU_NEUTRE.map((variable) => forme('theme', [neutre, ...positionsDeLaVariable(variable)])),
    ...VARIABLES_GLOBALES.map((variable) => forme('theme', positionsDeLaVariable(variable))),
    forme('theme', [elevation, position(REGISTRE_ELEVATIONS, 'niveau')]),
  ],
};

export function estNeutre(nom: string): boolean {
  return nom.trim().toLowerCase() === 'neutral';
}
