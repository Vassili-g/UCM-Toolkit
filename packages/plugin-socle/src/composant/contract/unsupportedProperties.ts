/**
 * Ce qu'un calque publié porte dans Figma et que le schéma ne sait pas écrire.
 *
 * Le contrat ne prétend pas décrire tout Figma, mais une propriété qui change
 * le rendu et qu'aucun champ ne porte doit être dite : un dégradé absent du
 * contrat est un dégradé absent de l'écran.
 *
 * Deux garde-fous encadrent ce module, et ils comptent autant que la liste
 * elle-même :
 *
 * - **On n'avertit que sur ce qu'on publie.** Les appels vivent dans
 *   l'extraction, sur les calques qui reçoivent réellement un slot et sur les
 *   peintures que l'hôte ajoute ou change dans une dépendance. Balayer
 *   tout le sous-arbre ferait crier sur les entrailles de chaque icône, que le
 *   contrat n'a jamais prétendu décrire.
 * - **Aucune valeur neutre n'avertit.** Une propriété au défaut de Figma ne
 *   manque à personne. Un `clipsContent`, activé par défaut sur toute frame,
 *   n'est donc relevé que s'il coupe un enfant (`decoupage.ts`) : un rapport que
 *   le designer cesse de lire ne protège plus rien.
 *
 * Ces deux garde-fous se répondent, et c'est ce qui a longtemps laissé passer
 * `isMask`. Le silence lui avait été accordé au nom du second (le masque
 * interne d'une icône) mais ces calques-là relèvent du premier : ils ne sont
 * jamais publiés, donc seuls leurs repeints par l'hôte sont soumis à ce relevé. Le silence ne protégeait aucun
 * design correct, et coûtait un découpage à chaque design qui l'employait pour
 * de bon.
 *
 * Une propriété que le contrat écrit n'entre pas dans ce relevé : `rotation`,
 * `opacity` et les effets ont pour autorités `flexLayout.rotationDegrees`,
 * `nodeBindings.resolveOpacity` et `effectStyles.ts`.
 */
import { peintureVisible } from '@ucm-kit/core/controles';
import type { PeintureLue } from '../analyse/faits';
import { CHAMPS_DES_PEINTURES_NON_PORTEES } from '../analyse/faits';
import { unEnfantCouvreUnCoinArrondi, unEnfantDeborde } from './decoupage';
import { estPlaceParSesContraintes, layoutConstraints } from './flexLayout';
import { espacementDesLignesAutomatique } from './nodeBindings';
import { opaciteDuDesigner, sansLOpaciteDeLaVariable } from './opacitesDesVariables';
import type { OpacitesDesVariables } from './opacitesDesVariables';
import { usageDuCalque } from './textRendering';
import type { CalqueTexte } from './textRendering';
import { pointDe, sujet, pousserLocalise } from './localisation';
import type { DestinationLue, PointACorriger } from './localisation';
import { champDuNoeud, peinturesDuNoeud, plagesDuNoeud } from './porteeDAnalyse';

/** `boundVariables` et les propriétés visuelles ne sont pas typées champ par champ. */
type FigmaPropertyBag = Record<string, unknown>;

function asPropertyBag(node: SceneNode): FigmaPropertyBag {
  return node as unknown as FigmaPropertyBag;
}

/**
 * Vrai si Figma rend cette valeur « mixed » : plusieurs valeurs dans un même
 * calque. Le symbole n'est pas exposé hors du runtime du plugin : on le
 * reconnaît à ce qu'il n'est ni un tableau, ni une valeur primitive attendue.
 */
export function estMixed(value: unknown): boolean {
  return typeof value === 'symbol'
    || (typeof value === 'object' && value !== null && !Array.isArray(value)
      && String(value) === 'Symbol(figma.mixed)');
}

/**
 * Les peintures visibles d'un champ, ou `null` quand Figma les dit « mixed ». Un champ absent n'a aucune peinture ; une
 * lecture qui lève fait échouer le calcul, comme avant la copie.
 */
function peinturesVisibles(node: SceneNode, champ: 'fills' | 'strokes'): readonly PeintureLue[] | null {
  const lues = peinturesDuNoeud(node, champ);
  if (lues.etat === 'mixte') return null;
  if (lues.etat === 'refuse') {
    if (lues.raison === 'leve') throw new Error(lues.message);
    return [];
  }
  return lues.valeur.filter((paint) => paint.visible !== false);
}

/**
 * Une propriété relevée : le libellé du panneau Figma, et ce qui manquera.
 * Le message final est composé par `unsupportedPropertyWarnings`, pour que la
 * forme « où / quoi / comment » n'existe qu'à un seul endroit.
 */
type ProprieteNonPortee = {
  /** Intitulé tel que le panneau Figma l'affiche. */
  champ: string;
  /** Ce que le développeur n'aura pas, en une proposition. */
  manque: string;
  /** Le geste à faire dans Figma, sans le « puis réexportez » final. */
  geste: string;
  /**
   * Le point écrit une fois pour toutes les racines d'un set. Absent quand le
   * mainteneur n'a pas retenu de texte de groupe : la propriété garde alors une
   * ligne par racine.
   */
  pourLesVariants?: PointACorriger;
  /** La propriété de l'API Figma que le constat nomme : la forme 15.0 la publie dans `figma.property`. */
  propriete?: string;
  lectureRefusee?: true;
  /** Les destinations que Figma rend pour les interactions de ce calque : le constat les cite dans ses faits. */
  destinations?: readonly DestinationLue[];
};

type TexteDePerte = {
  manque: string;
  geste: string;
  texteDePerte: string;
  cisaillement?: { manque: string; geste: string };
  /** Le texte du panneau quand la découpe coupe seulement un coin arrondi. */
  coinsArrondis?: { manque: string; geste: string };
};

/** Vrai si l'arc s'écarte de l'ellipse pleine. */
function arcReglé(valeur: unknown): boolean {
  if (!valeur || typeof valeur !== 'object') return false;
  const { startingAngle = 0, endingAngle = 2 * Math.PI, innerRadius = 0 } = valeur as { startingAngle?: number; endingAngle?: number; innerRadius?: number };
  return innerRadius > 1e-6 || Math.abs(endingAngle - startingAngle) < 2 * Math.PI - 1e-6;
}

/**
 * Les réglages sans champ portable ; leur valeur neutre ne change pas le rendu.
 * `constrainProportions` n'y est pas : c'est un verrou de l'éditeur, que `targetAspectRatio` remplace pour le rendu.
 */
const REGLAGES_SANS_CHAMP = [
  { propriete: 'maskType', champ: 'mask type', manque: 'le type du masque', actif: (v: unknown, n: FigmaPropertyBag) => champDuNoeud(n, 'isMask') === true && v !== undefined && v !== 'ALPHA' },
  // Sans découpage, le contenu déborde comme en CSS par défaut : seul un découpage qui coupe un enfant se perd.
  { propriete: 'clipsContent', champ: 'clip content', manque: 'le découpage du contenu qui dépasse du cadre', actif: (v: unknown, n: FigmaPropertyBag) => v === true && (unEnfantDeborde(n) || unEnfantCouvreUnCoinArrondi(n)) },
  { propriete: 'itemReverseZIndex', champ: 'reverse z-index', manque: 'l’ordre de peinture inversé des enfants', actif: (v: unknown) => v === true },
  { propriete: 'booleanOperation', champ: 'boolean operation', manque: 'l’opération booléenne du dessin', actif: (v: unknown) => typeof v === 'string' },
  { propriete: 'vectorPaths', champ: 'vector paths', manque: 'les tracés du dessin', actif: (v: unknown, n: FigmaPropertyBag) => n.type !== 'TEXT_PATH' && Array.isArray(v) && v.length > 0 },
  // Le réseau et les tracés décrivent le même dessin : une seule perte, celle des tracés quand ils sont lus.
  { propriete: 'vectorNetwork', champ: 'vector network', manque: 'le réseau de tracés du dessin', actif: (v: unknown, n: FigmaPropertyBag) => !!v && typeof v === 'object' && ((v as { vertices?: unknown[] }).vertices?.length ?? 0) > 0 && !(Array.isArray(n.vectorPaths) && n.vectorPaths.length > 0) },
  { propriete: 'handleMirroring', champ: 'handle mirroring', manque: 'la symétrie des poignées du tracé', actif: (v: unknown) => typeof v === 'string' && v !== 'NONE' },
  { propriete: 'pointCount', champ: 'point count', manque: 'les pointes du dessin', actif: (v: unknown) => typeof v === 'number' },
  { propriete: 'innerRadius', champ: 'inner radius', manque: 'le rayon intérieur du dessin', actif: (v: unknown) => typeof v === 'number' },
  // Une ellipse pleine est l'arc que Figma rend sans réglage : 0 à 2π, sans rayon intérieur.
  { propriete: 'arcData', champ: 'arc', manque: 'l’arc du dessin', actif: (v: unknown) => arcReglé(v) },
  { propriete: 'hyperlink', champ: 'hyperlink', manque: 'le lien du texte', actif: (v: unknown) => v !== null && v !== undefined },
  { propriete: 'gridAutoTracks', champ: 'automatic tracks', manque: 'les pistes automatiques de la grille', actif: (v: unknown, n: FigmaPropertyBag) => n.layoutMode === 'GRID' && v === 'ROWS' },
  { propriete: 'targetAspectRatio', champ: 'aspect ratio', manque: 'les proportions imposées au layer', actif: (v: unknown) => v !== null && v !== undefined },
];

// TODO(texte) Valider les diagnostics des réglages sans champ et leurs pertes adressées.
const textesSansChamp = (manque: string): TexteDePerte => ({
  manque,
  geste: 'Signalez cette limite au mainteneur du plugin',
  texteDePerte: `Le contrat omet ${manque}. Signalez cette limite au mainteneur du plugin.`,
});

/** L'identifiant du contenu d'une peinture : le type de la peinture le nomme, et sa valeur dit qu'une occurrence change d'image. */
const CONTENUS_DE_PEINTURE = ['imageHash', 'videoHash', 'sourceNodeId'] as const;

/** Le nom que le panneau Figma donne à chaque type de peinture non portée. */
const SUJETS_DE_PEINTURE: Readonly<Record<string, string>> = { IMAGE: 'l’image', VIDEO: 'la vidéo', PATTERN: 'le pattern', SHADER: 'le shader' };

/** Chaque réglage d'une peinture non portée, nommé par le panneau Figma. `sujet` vaut par exemple « l’image de ce fill ». */
const REGLAGES_DE_PEINTURE: Readonly<Record<string, (sujet: string, type: string) => string>> = {
  scaleMode: (sujet) => `le mode Fit, Crop ou Tile de ${sujet}`,
  imageTransform: (sujet) => `le recadrage de ${sujet}`,
  videoTransform: (sujet) => `le recadrage de ${sujet}`,
  scalingFactor: (sujet, type) => (type === 'PATTERN' ? `la taille de ${sujet}` : `la taille des tuiles de ${sujet}`),
  rotation: (sujet) => `la rotation de ${sujet}`,
  filters: (sujet) => `les réglages Exposure, Contrast, Saturation, Temperature, Tint, Highlights et Shadows de ${sujet}`,
  tileType: (sujet) => `la disposition des tuiles de ${sujet}`,
  spacing: (sujet) => `l’espacement de ${sujet}`,
  horizontalAlignment: (sujet) => `l’alignement de ${sujet}`,
  opacity: (sujet) => `l’opacité de ${sujet}`,
  blendMode: (sujet) => `le blend mode de ${sujet}`,
};

// TODO(texte) Valider les pertes des types et des réglages de peinture (proposition du 3 décembre).
export const PERTES_DE_PEINTURE: Readonly<Record<string, TexteDePerte>> = Object.fromEntries(
  ['fills', 'strokes'].flatMap(champ => Object.entries(CHAMPS_DES_PEINTURES_NON_PORTEES).flatMap(([type, reglages]) => {
    const sujet = `${SUJETS_DE_PEINTURE[type]} de ce ${champ === 'fills' ? 'fill' : 'stroke'}`;
    return ['', ...reglages, ...(type === 'SHADER' ? [] : ['opacity', 'blendMode'])]
      .filter(reglage => !(CONTENUS_DE_PEINTURE as readonly string[]).includes(reglage))
      .map(reglage => [
        `${champ}.${type}${reglage ? `.${reglage}` : ''}`,
        textesSansChamp(reglage ? REGLAGES_DE_PEINTURE[reglage](sujet, type) : sujet),
      ]);
  })),
);

const estIdentite = (m: unknown): boolean => Array.isArray(m)
  && [[1, 0, 0], [0, 1, 0]].every((ligne, i) => ligne.every((v, j) => Math.abs((m[i]?.[j] ?? NaN) - v) < 1e-9));

/**
 * Vrai si le sous-champ change le rendu. Défauts de Figma : `scaleMode` à `FILL`, filtres à zéro, `opacity` à 1, `blendMode` à
 * `NORMAL`, rotation à 0, transformation identité. `scalingFactor` d'une image ou d'une vidéo ne sert qu'en `TILE`. Un motif part en
 * `RECTANGULAR`, échelle 1, sans espacement, aligné à `START`.
 */
function reglageDePeintureActif(type: string, champ: string, valeur: unknown, reglages: Readonly<Record<string, unknown>>): boolean {
  if (valeur === undefined || (CONTENUS_DE_PEINTURE as readonly string[]).includes(champ)) return false;
  if (champ === 'scaleMode') return valeur !== 'FILL';
  if (champ === 'opacity') return valeur !== 1;
  if (champ === 'blendMode') return valeur !== 'NORMAL';
  if (champ === 'rotation') return valeur !== 0;
  if (champ === 'imageTransform' || champ === 'videoTransform') return !estIdentite(valeur);
  if (type === 'PATTERN') {
    if (champ === 'tileType') return valeur !== 'RECTANGULAR';
    if (champ === 'scalingFactor') return valeur !== 1;
    if (champ === 'horizontalAlignment') return valeur !== 'START';
    if (champ === 'spacing' && valeur && typeof valeur === 'object') return Object.values(valeur).some(v => v !== 0);
  }
  if (champ === 'scalingFactor') return reglages.scaleMode === 'TILE';
  if (champ === 'filters' && valeur && typeof valeur === 'object') return Object.values(valeur).some(v => v !== 0);
  return true;
}

/**
 * Chaque perte garde sa valeur acquise pour comparer une occurrence à sa variante. `lues` reprend les peintures que l'appelant
 * a déjà lues : hors d'une portée d'analyse, chaque lecture repasse par Figma.
 */
function reglagesDesPeinturesNonPortees(
  node: SceneNode,
  lues: Partial<Record<'fills' | 'strokes', readonly PeintureLue[] | null>> = {},
): Array<{ propriete: string; valeur: unknown }> {
  return (['fills', 'strokes'] as const).flatMap(champ => ((champ in lues ? lues[champ] : peinturesVisibles(node, champ)) ?? []).flatMap(p => {
    if (!(p.type in CHAMPS_DES_PEINTURES_NON_PORTEES)) return [];
    const propriete = `${champ}.${p.type}`;
    const reglages: Record<string, unknown> = { ...p.reglages, opacity: p.opacity, blendMode: p.blendMode };
    const contenu = CONTENUS_DE_PEINTURE.map(cle => reglages[cle]).find(v => v !== undefined) ?? true;
    return [{ propriete, valeur: contenu }, ...(p.type === 'SHADER' ? [] : Object.entries(reglages)
      .filter(([cle, valeur]) => reglageDePeintureActif(p.type, cle, valeur, reglages))
      .map(([cle, valeur]) => ({ propriete: `${propriete}.${cle}`, valeur })))];
  }));
}

/** Ce qu'un réglage de `REGLAGES_SANS_CHAMP` dit en plus du texte tiré de son `manque`. */
const PRECISIONS_SANS_CHAMP: Readonly<Record<string, Partial<TexteDePerte>>> = {
  clipsContent: {
    texteDePerte: 'Le contrat omet le découpage du contenu qui dépasse du cadre ou de ses coins arrondis. Signalez cette limite au mainteneur du plugin.',
    coinsArrondis: {
      manque: 'le découpage des enfants de ce layer par ses coins arrondis',
      geste: 'Donnez aux layers placés dans ces coins le même corner radius que ce layer, ou signalez cette limite au mainteneur du plugin',
    },
  },
  vectorPaths: {
    manque: 'les tracés du dessin, ou le placement du texte sur son tracé',
  },
};

/** Les textes du panneau et de la perte publiée, par réglage omis. */
export const REGISTRE_DES_PERTES: Readonly<Record<string, TexteDePerte>> = {
  // TODO(texte) Valider la perte d'un ring que l'auto layout compte dans la mise en page.
  strokesIncludedInLayout: {
    manque: 'le décalage du contenu que ce ring produit dans Figma',
    geste: 'Excluez ce stroke de la mise en page dans les réglages de l’auto layout',
    texteDePerte: 'Le contrat omet le décalage du contenu que ce ring produit dans Figma. Excluez ce stroke de la mise en page dans les réglages de l’auto layout, puis réexportez.',
  },
  ...PERTES_DE_PEINTURE,
  ...Object.fromEntries(REGLAGES_SANS_CHAMP.map(({ propriete, manque }) => [propriete, { ...textesSansChamp(manque), ...PRECISIONS_SANS_CHAMP[propriete] }])),
  isMask: textesSansChamp('le découpage du masque'),
  openTypeFeatures: textesSansChamp('les fonctionnalités OpenType du texte'),
  listSpacing: textesSansChamp('l’espacement des éléments de liste'),
  hangingList: textesSansChamp('les puces et les numéros hors de la boîte du texte'),
  hangingPunctuation: textesSansChamp('la ponctuation hors de la boîte du texte'),
  // TODO(texte) Valider les pertes des champs d’usage d’un texte sans text style publié.
  textAlignHorizontal: textesSansChamp('l’alignement horizontal de ce texte'),
  textAlignVertical: textesSansChamp('l’alignement vertical de ce texte'),
  maxLines: textesSansChamp('le nombre maximal de lignes de ce texte'),
  textTruncation: textesSansChamp('la troncature de ce texte'),
  textDecoration: textesSansChamp('le style, l’épaisseur, le décalage, la couleur et le saut des jambages du soulignement'),
  counterAxisAlignContent: textesSansChamp('la répartition automatique des lignes du flux'),
  strokeCap: {
    manque: 'la forme des extrémités de son stroke, qui seront rendues droites',
    geste: 'Repassez les extrémités du stroke sur « None » si leur forme n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet la forme des extrémités du stroke, rendues droites. Repassez-les sur « None » si leur forme n’est pas nécessaire, puis réexportez.',
  },
  strokeJoin: {
    manque: 'la forme des angles de son stroke, qui seront rendus à angle vif',
    geste: 'Repassez les angles du stroke sur « Miter » si leur forme n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet la forme des angles du stroke, rendus à angle vif. Repassez-les sur « Miter » si leur forme n’est pas nécessaire, puis réexportez.',
  },
  strokeMiterLimit: {
    manque: 'la limite de pointe de son stroke, qui sera rendue à sa valeur par défaut',
    geste: 'Remettez la limite de pointe à 4 si elle n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet la limite de pointe du stroke, rendue à sa valeur par défaut. Remettez-la à 4 si elle n’est pas nécessaire, puis réexportez.',
  },
  variableWidthStrokeProperties: {
    manque: 'la largeur variable de son stroke, qui sera rendue constante',
    geste: 'Repassez ce stroke en largeur constante si la largeur variable n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet la largeur variable du stroke, rendue constante. Choisissez une largeur constante si la largeur variable n’est pas nécessaire, puis réexportez.',
  },
  complexStrokeProperties: {
    manque: 'le style dynamique ou le pinceau de son stroke, qui sera rendu en trait uni',
    geste: 'Repassez ce stroke en trait uni si son style n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet le style dynamique ou le pinceau du stroke, rendu en trait uni. Choisissez un trait uni si ce style n’est pas nécessaire, puis réexportez.',
  },
  cornerSmoothing: {
    manque: 'le lissage de ses angles, qui sera rendu en arrondi simple',
    geste: 'Remettez le lissage à 0 % si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet le lissage des angles, rendu en arrondi simple. Remettez le lissage à 0 % s’il n’est pas nécessaire, puis réexportez.',
  },
  dashPattern: {
    manque: 'le pointillé de son stroke, qui sera rendu en trait plein',
    geste: 'Repassez ce stroke en trait plein si le pointillé n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet le pointillé du stroke, rendu en trait plein. Repassez le stroke en trait plein si le pointillé n’est pas nécessaire, puis réexportez.',
  },
  layoutGrids: {
    manque: 'le placement de ce layer par rapport aux « Columns » ou « Rows » de la « Layout grid » : le contrat ne publie que ses distances au cadre',
    geste: 'Adaptez les « Constraints » pour placer ce layer sans « Layout grid » si le rendu le permet, ou signalez cette limite au mainteneur du plugin',
    texteDePerte: 'Le contrat omet le placement du layer par rapport aux « Columns » ou « Rows » de la « Layout grid ». Adaptez les « Constraints » pour placer le layer sans « Layout grid » si le rendu le permet, puis réexportez.',
  },
  transform3d: {
    manque: 'la transformation 3D de ce layer, rendu à plat',
    geste: 'Retirez la transformation 3D si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet la transformation 3D du layer, rendu à plat. Retirez la transformation 3D si le rendu peut s’en passer, puis réexportez.',
  },
  scene3d: {
    manque: 'la scène 3D de ce layer, rendue sans profondeur',
    geste: 'Retirez la scène 3D si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet la scène 3D du layer, rendue sans profondeur. Retirez la scène 3D si le rendu peut s’en passer, puis réexportez.',
  },
  animations: {
    manque: 'les animations de ce layer, rendu immobile',
    geste: 'Retirez les animations dans « Motion » si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet les animations du layer, rendu immobile. Retirez les animations dans « Motion » si le rendu peut s’en passer, puis réexportez.',
  },
  manualKeyframeTracks: {
    manque: 'les keyframes manuelles de ce layer, rendu immobile',
    geste: 'Retirez les keyframes manuelles dans « Motion » si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet les keyframes manuelles du layer, rendu immobile. Retirez les keyframes manuelles dans « Motion » si le rendu peut s’en passer, puis réexportez.',
  },
  timelines: {
    manque: 'les timelines de ce layer, rendu immobile',
    geste: 'Retirez les timelines dans « Motion » si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet les timelines du layer, rendu immobile. Retirez les timelines dans « Motion » si le rendu peut s’en passer, puis réexportez.',
  },
  reactions: {
    manque: 'les interactions de ce layer, rendu sans leur comportement',
    geste: 'Retirez les interactions dans « Prototype », « Interactions », si elles ne sont pas nécessaires',
    texteDePerte: 'Le contrat omet les interactions du layer, rendu sans leur comportement. Retirez les interactions dans « Prototype », « Interactions », si elles ne sont pas nécessaires, puis réexportez.',
  },
  numberOfFixedChildren: {
    manque: 'la position fixe des enfants de ce layer pendant le défilement',
    geste: 'Retirez la position fixe dans « Prototype », « Scroll behavior », si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet la position fixe des enfants pendant le défilement. Retirez la position fixe dans « Prototype », « Scroll behavior », si le rendu peut s’en passer, puis réexportez.',
  },
  overflowDirection: {
    manque: 'le défilement de ce layer, rendu sans défilement',
    geste: 'Choisissez « No scrolling » dans « Prototype », « Scroll behavior », si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet le défilement du layer, rendu sans défilement. Choisissez « No scrolling » dans « Prototype », « Scroll behavior », si le rendu peut s’en passer, puis réexportez.',
  },
  relativeTransform: {
    manque: 'le miroir de ce layer, qui sera rendu à l’endroit',
    geste: 'Retirez le miroir si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet le miroir ou l’inclinaison de ce layer, rendu à l’endroit et droit. Retirez-les si le rendu peut s’en passer, puis réexportez.',
    cisaillement: { manque: 'l’inclinaison de ce layer, qui sera rendu droit', geste: 'Retirez l’inclinaison si le rendu peut s’en passer' },
  },
  scaleFactor: {
    manque: 'la mise à l’échelle de ce layer : les tailles du contrat ne valent plus celles du rendu',
    geste: 'Remettez ce layer à sa taille d’origine si le rendu peut s’en passer',
    texteDePerte: 'Le contrat omet la mise à l’échelle de ce layer : ses tailles ne valent plus celles du rendu. Remettez-le à sa taille d’origine s’il le peut, puis réexportez.',
  },
  constraints: {
    manque: 'les proportions de sa contrainte « Scale » : le contrat ne publie que les distances aux bords, en pixels',
    geste: 'Choisissez une autre contrainte si les proportions peuvent s’en passer',
    texteDePerte: 'Le contrat omet les proportions de la contrainte « Scale » de ce layer : il ne publie que ses distances aux bords, en pixels. Choisissez une autre contrainte si les proportions peuvent s’en passer, puis réexportez.',
  },
  // TODO(texte) Valider le diagnostic du point de départ d'un texte sur tracé.
  textPathStartData: textesSansChamp('le point de départ du texte sur son tracé'),
  transformModifiers: {
    manque: 'la répétition, linéaire ou radiale, de ce groupe de transformation, dont aucune copie n’est publiée',
    geste: 'Aplatissez ce groupe si les copies peuvent s’en passer',
    texteDePerte: 'Le contrat omet la répétition, linéaire ou radiale, de ce groupe de transformation : aucune copie n’est publiée. Aplatissez le groupe si les copies peuvent s’en passer, puis réexportez.',
  },
};

type ReglageDeContour = {
  propriete: string;
  champ: string;
  /** Vrai quand le réglage ne change le rendu qu'avec un stroke visible. */
  surContour: boolean;
  /** Vrai quand la valeur lue s'écarte de ce que Figma rend sans réglage. */
  nonNeutre: (valeur: unknown) => boolean;
  manque: string;
  geste: string;
  titre: string;
  impact: string;
  action: string;
};

/** Figma rend `{ widthProfile: 'UNIFORM', variableWidthPoints: [] }` sur tout nœud : c'est un trait de largeur constante. */
function estLargeurUniforme(valeur: unknown): boolean {
  const { widthProfile, variableWidthPoints } = (valeur ?? {}) as { widthProfile?: unknown; variableWidthPoints?: unknown };
  return widthProfile === 'UNIFORM'
    && (variableWidthPoints === undefined || variableWidthPoints === null || (Array.isArray(variableWidthPoints) && variableWidthPoints.length === 0));
}

/** Les réglages de stroke et de coin que le contrat ne porte pas, avec le texte que le designer lit. */
const REGLAGES_DE_CONTOUR: readonly ReglageDeContour[] = [
  {
    propriete: 'strokeCap', champ: 'stroke cap', surContour: true,
    nonNeutre: (valeur) => estMixed(valeur) || (typeof valeur === 'string' && valeur !== 'NONE'),
    ...REGISTRE_DES_PERTES.strokeCap,
    titre: 'stroke : la forme des extrémités n’est pas prise en charge.',
    impact: 'Le contrat ne transmettra pas la forme des extrémités de ces strokes.',
    action: 'Si cette forme est nécessaire, signalez cette limite au mainteneur du plugin. '
      + 'Sinon, choisissez « None » pour les extrémités de chaque variant concerné, puis réexportez.',
  },
  {
    propriete: 'strokeJoin', champ: 'stroke join', surContour: true,
    nonNeutre: (valeur) => estMixed(valeur) || (typeof valeur === 'string' && valeur !== 'MITER'),
    ...REGISTRE_DES_PERTES.strokeJoin,
    titre: 'stroke : la forme des angles n’est pas prise en charge.',
    impact: 'Le contrat ne transmettra pas la forme des angles de ces strokes.',
    action: 'Si cette forme est nécessaire, signalez cette limite au mainteneur du plugin. '
      + 'Sinon, choisissez « Miter » pour les angles de chaque variant concerné, puis réexportez.',
  },
  {
    propriete: 'strokeMiterLimit', champ: 'miter limit', surContour: true,
    nonNeutre: (valeur) => estMixed(valeur) || (typeof valeur === 'number' && valeur !== 4),
    ...REGISTRE_DES_PERTES.strokeMiterLimit,
    titre: 'stroke : la limite de pointe n’est pas prise en charge.',
    impact: 'Le contrat ne transmettra pas la limite de pointe de ces strokes.',
    action: 'Si cette limite est nécessaire, signalez-la au mainteneur du plugin. '
      + 'Sinon, remettez-la à 4 dans chaque variant concerné, puis réexportez.',
  },
  {
    propriete: 'variableWidthStrokeProperties', champ: 'variable width', surContour: true,
    nonNeutre: (valeur) => valeur !== null && valeur !== undefined && !estLargeurUniforme(valeur),
    ...REGISTRE_DES_PERTES.variableWidthStrokeProperties,
    titre: 'stroke : la largeur variable n’est pas prise en charge.',
    impact: 'Le contrat ne transmettra pas la largeur variable de ces strokes.',
    action: 'Si cette largeur est nécessaire, signalez cette limite au mainteneur du plugin. '
      + 'Sinon, choisissez une largeur constante dans chaque variant concerné, puis réexportez.',
  },
  {
    propriete: 'complexStrokeProperties', champ: 'stroke style', surContour: true,
    nonNeutre: (valeur) => typeof valeur === 'object' && valeur !== null && (valeur as { type?: unknown }).type !== 'BASIC',
    ...REGISTRE_DES_PERTES.complexStrokeProperties,
    titre: 'stroke : le style dynamique ou le pinceau n’est pas pris en charge.',
    impact: 'Le contrat ne transmettra pas le style de ces strokes.',
    action: 'Si ce style est nécessaire, signalez cette limite au mainteneur du plugin. '
      + 'Sinon, choisissez un trait uni dans chaque variant concerné, puis réexportez.',
  },
  {
    propriete: 'cornerSmoothing', champ: 'corner smoothing', surContour: false,
    nonNeutre: (valeur) => estMixed(valeur) || (typeof valeur === 'number' && valeur > 0),
    ...REGISTRE_DES_PERTES.cornerSmoothing,
    titre: 'corner smoothing : le lissage des angles n’est pas pris en charge.',
    impact: 'Le contrat ne transmettra pas le lissage des angles des variants concernés.',
    action: 'Si ce lissage est nécessaire, signalez cette limite au mainteneur du plugin. '
      + 'Sinon, remettez-le à 0 % dans chaque variant concerné, puis réexportez.',
  },
];

/** Les modes de fusion que Figma considère comme neutres. */
const FUSIONS_NEUTRES: ReadonlySet<unknown> = new Set(['PASS_THROUGH', 'NORMAL']);

/** Le texte commun de la perte d'une peinture non unie, sur un calque publié ou repeint dans une dépendance. */
function proprietesDesPeinturesNonUnies(champ: 'fills' | 'strokes', peintures: readonly PeintureLue[]): ProprieteNonPortee[] {
  const libelle = champ === 'fills' ? 'fill' : 'stroke';
  const nonSolides = peintures.filter((paint) => peintureVisible(paint) && paint.type !== 'SOLID' && !(paint.type in CHAMPS_DES_PEINTURES_NON_PORTEES));
  if (nonSolides.length === 0) return [];
  return [{
    champ: libelle,
    manque: `le ${libelle} de ce layer : le contrat ne cite qu’une couleur unie reliée à une variable, jamais un dégradé ni une image`,
    geste: `Remplacez ce ${libelle} par une couleur unie reliée à une variable si sa couleur doit être transmise au développeur, ou signalez cette limite au mainteneur du plugin`,
    pourLesVariants: {
      famille: 'non-exportes',
      titre: `${libelle} : dégradé ou image non pris en charge.`,
      impact: `Le contrat ne transmettra pas les ${libelle}s en dégradé ou en image.`,
      action: 'Si ce rendu est nécessaire, signalez cette limite au mainteneur du plugin. '
        + `Sinon, remplacez les ${libelle}s concernés par des couleurs unies reliées à des `
        + 'variables, puis réexportez.',
    },
  }];
}

/** Les pertes d'une image, d'une vidéo, d'un motif ou d'un shader, et de leurs réglages : le texte est commun au calque publié et à celui d'une dépendance. */
function proprietesDesPeinturesAReglages(
  node: SceneNode,
  lues: Partial<Record<'fills' | 'strokes', readonly PeintureLue[] | null>>,
): ProprieteNonPortee[] {
  return reglagesDesPeinturesNonPortees(node, lues).map(({ propriete }) => {
    const texte = PERTES_DE_PEINTURE[propriete];
    // Le panneau nomme le champ comme Figma ; la perte publiée garde le nom API dans `propriete`.
    return { propriete, champ: propriete.startsWith('fills') ? 'fill' : 'stroke', ...texte, pourLesVariants: {
      famille: 'non-exportes', propriete,
      titre: `${propriete.startsWith('fills') ? 'fill' : 'stroke'} : ce réglage n’est pas pris en charge par l’export.`,
      impact: `Le développeur n’aura pas ${texte.manque}.`,
      action: `${texte.geste}, puis réexportez.`,
    } };
  });
}

/**
 * Relève, sur un calque publié, ce que le schéma ne sait pas porter.
 *
 * Fonction pure : elle ne lit que le node et ne connaît ni la matrice, ni le
 * contrat en cours. C'est ce qui la rend vérifiable sans le runtime Figma. Ce
 * qui demande une lecture asynchrone (`destinations`, `opacites`) lui est passé.
 */
function proprietesNonPortees(node: SceneNode, destinations: DestinationsLues = new Map(), opacites: OpacitesDesVariables = new Map()): ProprieteNonPortee[] {
  const values = asPropertyBag(node);
  const relevees: ProprieteNonPortee[] = [];

  // Le contrat ne cite que des tokens de couleur : seule une peinture SOLID
  // reliée à une variable y entre. Un dégradé ou une image disparaît donc sans
  // que le relevé des couleurs s'en aperçoive.
  let contour: readonly PeintureLue[] | null = [];
  const lues: Partial<Record<'fills' | 'strokes', readonly PeintureLue[] | null>> = {};
  for (const champ of ['fills', 'strokes'] as const) {
    const peintures = peinturesVisibles(node, champ);
    lues[champ] = peintures;
    if (champ === 'strokes') contour = peintures;
    const libelle = champ === 'fills' ? 'fill' : 'stroke';
    if (peintures === null) {
      relevees.push({
        champ: libelle,
        manque: `les différents ${libelle}s de ce layer, dont le contrat ne décrit qu’un jeu par layer`,
        geste: `N’appliquez qu’un seul jeu de ${libelle}s au layer entier`,
      });
      continue;
    }
    // La couleur publiée est celle d'une peinture que `peintureVisible` du kit garde : une opacité nulle l'écarte comme un masque, sauf
    // quand elle vient de la variable, que le contrat cite.
    const uniesLiees = peintures.filter((paint) => paint.type === 'SOLID' && paint.boundVariables?.color)
      .map((paint) => sansLOpaciteDeLaVariable(paint, opacites)).filter((paint) => peintureVisible(paint));
    if (uniesLiees.some((paint) => paint.opacity !== undefined && paint.opacity !== 1)) {
      relevees.push({
        propriete: 'opacity',
        champ: `opacité du ${libelle}`,
        manque: `l’opacité de ce ${libelle} : le contrat transmet sa couleur à pleine opacité`,
        geste: `Remettez l’opacité de ce ${libelle} à 100 %, et reliez-le à une variable de couleur transparente si la transparence est nécessaire`,
        pourLesVariants: {
          famille: 'non-exportes',
          titre: `${libelle} : l’opacité d’une couleur unie n’est pas transmise.`,
          impact: `Le contrat transmettra ces ${libelle}s à pleine opacité.`,
          action: `Remettez l’opacité de chaque ${libelle} concerné à 100 %. Si la transparence est nécessaire, reliez ce ${libelle} à une variable de couleur transparente avant de réexporter.`,
        },
      });
    }
    if (uniesLiees.some((paint) => paint.blendMode !== undefined && !FUSIONS_NEUTRES.has(paint.blendMode))) {
      relevees.push({
        propriete: 'blendMode',
        champ: `blend mode du ${libelle}`,
        manque: `le blend mode de ce ${libelle}, qui sera rendu en normal`,
        geste: `Repassez ce ${libelle} en blend mode « Normal » si sa fusion n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin`,
        pourLesVariants: {
          famille: 'non-exportes',
          titre: `${libelle} : le blend mode d’une couleur unie n’est pas pris en charge.`,
          impact: `Le contrat ne transmettra pas le blend mode de ces ${libelle}s.`,
          action: `Si ce blend mode est nécessaire, signalez cette limite au mainteneur du plugin. Sinon, choisissez « Normal » pour chaque ${libelle} concerné, puis réexportez.`,
        },
      });
    }
    relevees.push(...proprietesDesPeinturesNonUnies(champ, peintures));
  }

  // Une peinture d'opacité nulle ne peint rien : elle ne perd rien, comme dans une dépendance (`avertissementsDesPeinturesNonUnies`).
  relevees.push(...proprietesDesPeinturesAReglages(node, {
    fills: lues.fills && lues.fills.filter(peintureVisible),
    strokes: lues.strokes && lues.strokes.filter(peintureVisible),
  }));

  const fusion = champDuNoeud(node, 'blendMode');
  if (!FUSIONS_NEUTRES.has(fusion) && fusion !== undefined) {
    relevees.push({
      // TODO(texte) Valider la phrase adressée du contrat, désormais publiée par le nom API.
      propriete: 'blendMode',
      champ: 'blend mode',
      manque: 'le blend mode de ce layer, qui sera rendu en normal',
      geste: 'Repassez ce layer en blend mode « Normal » si sa fusion n’est pas nécessaire, ou signalez cette limite au mainteneur du plugin',
      pourLesVariants: {
        famille: 'non-exportes',
        titre: 'blend mode : ce blend mode n’est pas pris en charge.',
        impact: 'Le contrat ne transmettra pas le blend mode des variants concernés.',
        action: 'Si ce blend mode est nécessaire, signalez cette limite au mainteneur du '
          + 'plugin. Sinon, choisissez « Normal » dans chaque variant concerné, puis réexportez.',
      },
    });
  }

  // Un mask ne peint pas : il découpe. Le contrat, lui, ne connaît que des
  // surfaces, et publie la sienne dans `variants[].tokens`. Sans ce message, le
  // développeur peindrait par-dessus le contenu la couleur qui était censée le
  // révéler : le seul cas où le contrat ne perd pas une propriété mais en
  // invente une.
  if (champDuNoeud(node, 'isMask') === true) {
    relevees.push({
      // TODO(texte) Valider la phrase adressée du contrat, désormais publiée par le nom API.
      propriete: 'isMask',
      champ: 'mask',
      manque: 'le découpage que ce layer applique : sa surface sera rendue par-dessus les layers qu’il découpe',
      geste: 'Aplatissez ce mask dans le dessin qu’il découpe si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
      pourLesVariants: {
        famille: 'non-exportes',
        titre: 'mask : le masquage n’est pas pris en charge.',
        impact: 'Le contrat ne transmettra pas le découpage produit par ces masks.',
        action: 'Si ce découpage est nécessaire, signalez cette limite au mainteneur du plugin. '
          + 'Sinon, désactivez les masks concernés, puis réexportez.',
      },
    });
  }

  const pointilles = champDuNoeud(node, 'dashPattern');
  // Ces réglages ne changent rien sans stroke visible ; le lissage des angles vaut pour le calque seul.
  const aUnContour = (contour === null || contour.some((paint) => peintureVisible(paint)))
    && champDuNoeud(node, 'strokeWeight') !== 0;
  if (aUnContour && Array.isArray(pointilles) && pointilles.length > 0) {
    relevees.push({
      propriete: 'dashPattern',
      champ: 'dash',
      ...REGISTRE_DES_PERTES.dashPattern,
      pourLesVariants: {
        famille: 'non-exportes',
        titre: 'stroke : le pointillé n’est pas pris en charge.',
        impact: 'Le contrat ne transmettra pas le motif de pointillé de ces strokes.',
        action: 'Si le pointillé est nécessaire, signalez cette limite au mainteneur du plugin. '
          + 'Sinon, choisissez un trait plein dans chaque variant concerné, puis réexportez.',
      },
    });
  }

  for (const reglage of REGLAGES_DE_CONTOUR) {
    if (reglage.surContour && !aUnContour) continue;
    if (!reglage.nonNeutre(champDuNoeud(node, reglage.propriete))) continue;
    relevees.push({
      champ: reglage.champ,
      manque: reglage.manque,
      geste: reglage.geste,
      propriete: reglage.propriete,
      pourLesVariants: {
        famille: 'non-exportes',
        titre: reglage.titre,
        impact: reglage.impact,
        action: reglage.action,
        propriete: reglage.propriete,
      },
    });
  }

  relevees.push(...transformationsNonPortees(node));
  for (const { propriete, champ, manque, geste, lectureRefusee, destinations: lues } of donnees3dEtTemporellesNonPortees(node, destinations)) {
    relevees.push({ propriete, champ, manque, geste, ...(lectureRefusee ? { lectureRefusee } : {}), ...(lues ? { destinations: lues } : {}) });
  }
  if (grillesDesContraintes(node)) {
    relevees.push({
      propriete: 'layoutGrids',
      champ: 'Constraints',
      ...REGISTRE_DES_PERTES.layoutGrids,
    });
  }
  relevees.push(...proprietesDeTexteNonPortees(node, values));
  for (const reglage of REGLAGES_SANS_CHAMP) {
    const valeur = champDuNoeud(node, reglage.propriete);
    if (!reglage.actif(valeur, values)) continue;
    const { manque, geste, coinsArrondis } = REGISTRE_DES_PERTES[reglage.propriete];
    relevees.push({ propriete: reglage.propriete, champ: reglage.champ, ...(coinsArrondis && !unEnfantDeborde(values) ? coinsArrondis : { manque, geste }) });
  }
  return relevees;
}

/** Le même relevé que le panneau, avec la valeur à comparer à celle de la variante citée. */
export function reglagesVisuelsNonPortes(node: SceneNode, opacites: OpacitesDesVariables = new Map()): Array<{ propriete: string; valeur: unknown; lectureRefusee?: true }> {
  const cles = new Set(proprietesNonPortees(node, new Map(), opacites).flatMap(p => p.propriete ? [p.propriete] : []));
  const reglages = [...cles].filter(cle => cle !== 'layoutGrids' && cle !== 'scaleFactor' && !CHAMPS_3D_ET_TEMPORELS.includes(cle)).map(propriete => ({
    propriete,
    valeur: propriete === 'textDecoration'
      ? ['textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk'].map(cle => champDuNoeud(node, cle))
      : propriete === 'opacity' || propriete === 'blendMode'
        // L'opacité du calque est écrite par le contrat (resolveOpacity) : seul le blend mode du calque est une perte.
        ? [propriete === 'blendMode' ? champDuNoeud(node, propriete) : undefined, ...(['fills', 'strokes'] as const).map(champ => peinturesVisibles(node, champ)?.map(p => propriete === 'opacity' ? opaciteDuDesigner(p, opacites) : p.blendMode))]
        : PERTES_DE_PEINTURE[propriete]
          // Les peintures que le panneau relève : une peinture d'opacité nulle ne perd rien, et son image changée non plus.
          ? reglagesDesPeinturesNonPortees(node, {
            fills: peinturesVisibles(node, 'fills')?.filter(peintureVisible) ?? null,
            strokes: peinturesVisibles(node, 'strokes')?.filter(peintureVisible) ?? null,
          }).filter(p => p.propriete === propriete).map(p => p.valeur)
          : propriete === 'relativeTransform'
            // Le miroir et l'inclinaison sont dans la partie 2×2 : un calque que la mise en page déplace garde la même perte.
            ? champDuNoeud<readonly (readonly number[])[]>(node, propriete)?.map(([x, y]) => [x, y])
            : champDuNoeud(node, propriete),
  }));
  if (espacementDesLignesAutomatique(node)) reglages.push({ propriete: 'counterAxisAlignContent', valeur: champDuNoeud(node, 'counterAxisAlignContent') });
  return reglages;
}

/** Champs absents des typages installés ; leur lecture attend une preuve dans Figma. */
interface Donnees3dDuNoeud {
  transform3d?: unknown;
  scene3d?: unknown;
}

/**
 * Les identifiants des variantes du jeu où vit ce calque, ou `null` hors d'un jeu. Le calque doit être une variante ou l'un de
 * ses descendants : une instance traversée change de jeu, et ses `CHANGE_TO` visent un autre jeu que celui de l'hôte.
 */
function variantesDuJeuDe(node: SceneNode): ReadonlySet<string> | null {
  let courant: BaseNode | null | undefined = node;
  while (courant && courant.type !== 'COMPONENT') {
    if (courant.type === 'INSTANCE' || courant.type === 'PAGE' || courant.type === 'DOCUMENT') return null;
    courant = courant.parent;
  }
  const jeu = courant?.parent;
  return jeu?.type === 'COMPONENT_SET' ? new Set(jeu.children.map((variante) => variante.id)) : null;
}

/**
 * Une entrée de `reactions` dont chaque action change seulement de variante vers une variante du même jeu (composant interactif) :
 * `stateModel` publie déjà ces états, le contrat ne perd rien. Une action vers une autre frame, une URL, un overlay, une variable
 * ou une variante d'un autre jeu, ou une entrée illisible, n'est pas neutre. Une destination que Figma ne trouve plus (variant
 * supprimé, que Figma ne trouve plus ou rend `removed`) est neutre aussi : l'interaction ne mène nulle part. `destinations` vient de `destinationsDisparues`, qui lit
 * Figma en amont pour que ce calcul reste synchrone.
 */
function changeSeulementDeVariante(node: SceneNode, entree: unknown, destinations: DestinationsLues): boolean {
  const { actions, action } = (entree ?? {}) as { actions?: unknown; action?: unknown };
  const liste = Array.isArray(actions) ? actions : action ? [action] : [];
  if (liste.length === 0) return false;
  const variantes = variantesDuJeuDe(node);
  return liste.every((a: { type?: unknown; navigation?: unknown; destinationId?: unknown } | null) =>
    a?.type === 'NODE' && a.navigation === 'CHANGE_TO' && typeof a.destinationId === 'string'
    && ((variantes?.has(a.destinationId) ?? false) || estDisparue(destinations.get(a.destinationId))));
}

/** Les destinations consultées d'un calque, par identifiant. */
export type DestinationsLues = ReadonlyMap<string, DestinationLue>;

/** Une destination qui ne mène nulle part : Figma ne la trouve plus, ou la rend supprimée. */
const estDisparue = (lue: DestinationLue | undefined): boolean => lue?.rendu === 'absente' || lue?.rendu === 'supprimee';

const texteDe = (valeur: unknown): string | undefined => typeof valeur === 'string' && valeur !== '' ? valeur : undefined;

/** Un détail que Figma refuse de lire reste absent du constat, sans changer l'existence de la destination ni la rendre illisible. */
function detailLu<T>(lire: () => T): T | undefined {
  try { return lire(); } catch { return undefined; }
}

/**
 * Une destination `removed` est supprimée sans lire autre chose : Figma lève à la lecture de son `type` et de son `name`. Une destination
 * vivante garde les détails que Figma veut bien rendre. Un `removed` illisible lève, et `destinationsDisparues` note la destination `illisible`.
 */
function lectureDeLaDestination(id: string, noeud: unknown): DestinationLue {
  if (noeud === null || noeud === undefined) return { id, rendu: 'absente' };
  const lu = noeud as { type?: unknown; name?: unknown; parent?: { name?: unknown } | null; removed?: unknown };
  if (lu.removed === true) return { id, rendu: 'supprimee' };
  const type = texteDe(detailLu(() => lu.type));
  const nom = texteDe(detailLu(() => lu.name));
  const parent = texteDe(detailLu(() => lu.parent?.name));
  return { id, rendu: 'presente', ...(type ? { type } : {}), ...(nom ? { nom } : {}), ...(parent ? { parent } : {}) };
}

/**
 * Ce que Figma rend pour chaque destination `CHANGE_TO` des interactions de ce calque qui n'est pas une variante de son jeu. Une
 * destination que Figma ne trouve plus (réponse `null`) ou rend `removed` ne mène nulle part : l'interaction ne perd rien. Une
 * destination qui existe (même hors du jeu), une lecture refusée ou une réaction illisible gardent la perte, et le constat nomme ce que
 * Figma en rend. L'appelant passe le résultat au calcul synchrone des pertes.
 */
export async function destinationsDisparues(node: SceneNode): Promise<DestinationsLues> {
  const lues = new Map<string, DestinationLue>();
  let reactions: unknown;
  try { reactions = champDuNoeud(node as SceneNode & Donnees3dDuNoeud, 'reactions'); } catch { return lues; }
  if (!Array.isArray(reactions)) return lues;
  const ids = new Set<string>();
  for (const entree of reactions) {
    const { actions, action } = (entree ?? {}) as { actions?: unknown; action?: unknown };
    for (const a of Array.isArray(actions) ? actions : action ? [action] : []) {
      const { type, navigation, destinationId } = (a ?? {}) as { type?: unknown; navigation?: unknown; destinationId?: unknown };
      if (type === 'NODE' && navigation === 'CHANGE_TO' && typeof destinationId === 'string') ids.add(destinationId);
    }
  }
  // La plupart des calques n'ont aucune interaction : les variantes du jeu ne se lisent que pour une destination à juger.
  if (ids.size === 0) return lues;
  for (const variante of variantesDuJeuDe(node) ?? []) ids.delete(variante);
  await Promise.all([...ids].map(async (id) => {
    try { lues.set(id, lectureDeLaDestination(id, await figma.getNodeByIdAsync(id))); } catch { lues.set(id, { id, rendu: 'illisible' }); }
  }));
  return lues;
}

/** Les propriétés dont une occurrence porte seulement l'écart à sa variante citée. */
export const CHAMPS_3D_ET_TEMPORELS: readonly string[] = [
  'transform3d', 'scene3d', 'animations', 'manualKeyframeTracks', 'timelines', 'reactions',
  'numberOfFixedChildren', 'overflowDirection',
];

const REGLAGES_3D_ET_TEMPORELS: Readonly<Record<string, { champ: string; manque: string; geste: string }>> = {
  transform3d: { champ: '3D transform', ...REGISTRE_DES_PERTES.transform3d },
  scene3d: { champ: '3D scene', ...REGISTRE_DES_PERTES.scene3d },
  animations: { champ: 'Motion', ...REGISTRE_DES_PERTES.animations },
  manualKeyframeTracks: { champ: 'Motion', ...REGISTRE_DES_PERTES.manualKeyframeTracks },
  timelines: { champ: 'Motion', ...REGISTRE_DES_PERTES.timelines },
  reactions: { champ: 'Interactions', ...REGISTRE_DES_PERTES.reactions },
  numberOfFixedChildren: { champ: 'Scroll behavior', ...REGISTRE_DES_PERTES.numberOfFixedChildren },
  overflowDirection: { champ: 'Scroll behavior', ...REGISTRE_DES_PERTES.overflowDirection },
};

function estPresent(valeur: unknown): boolean {
  return valeur !== undefined && valeur !== null
    && (typeof valeur !== 'object' || Object.keys(valeur).length > 0);
}

/** Figma rend `{ type: 'NONE' }` sur tout nœud sans transformation 3D. */
function estAbsence3d(valeur: unknown): boolean {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
    && Object.keys(valeur).length === 1 && (valeur as { type?: unknown }).type === 'NONE';
}

function estIdentite3d(valeur: unknown): boolean {
  return Array.isArray(valeur) && (valeur.length === 3 || valeur.length === 4)
    && valeur.every((ligne, rang) => Array.isArray(ligne) && ligne.length === 4
      && ligne.every((nombre, colonne) => nombre === (rang === colonne ? 1 : 0)));
}

/** Les conteneurs optionnels de Motion peuvent exister sans aucune liaison ni piste. */
function contientUneLiaison(valeur: unknown): boolean {
  if (valeur === null || valeur === undefined) return false;
  return typeof valeur === 'object' ? Object.values(valeur).some(contientUneLiaison) : true;
}

/** Une piste existe sur ce nœud, dans `animations` ou dans `manualKeyframeTracks`. */
function aUneAnimation(node: SceneNode): boolean {
  const lire = (propriete: string) => { try { return champDuNoeud(node as SceneNode & Donnees3dDuNoeud, propriete); } catch { return undefined; } };
  return contientUneLiaison(lire('animations')) || contientUneLiaison(lire('manualKeyframeTracks'));
}

const SIGNALER_LA_LIMITE = 'signalez cette limite au mainteneur du plugin';

/** Le geste de ce réglage, complété par le signalement de la limite, sauf s'il est déjà ce signalement. */
function avecSignalement(geste: string): string {
  return geste.toLowerCase().includes(SIGNALER_LA_LIMITE) ? geste : `${geste}, ou ${SIGNALER_LA_LIMITE}`;
}

type DonneeNonPortee = {
  propriete: string; valeur?: unknown; champ: string; manque: string; geste: string; lectureRefusee?: true;
  /** Pour `reactions` : ce que Figma rend de chaque destination `CHANGE_TO` consultée. */
  destinations?: readonly DestinationLue[];
};

/** Les données omises présentes sur ce calque ; un getter refusé donne une perte de lecture, sans valeur inventée. */
export function donnees3dEtTemporellesNonPortees(node: SceneNode, destinations: DestinationsLues = new Map()): DonneeNonPortee[] {
  return CHAMPS_3D_ET_TEMPORELS.flatMap<DonneeNonPortee>((propriete) => {
    const reglage = REGLAGES_3D_ET_TEMPORELS[propriete];
    let valeur: unknown;
    try {
      valeur = champDuNoeud(node as SceneNode & Donnees3dDuNoeud, propriete);
    } catch {
      return [{ propriete, lectureRefusee: true, champ: reglage.champ,
        manque: `ce réglage de « ${reglage.champ} », illisible dans Figma`,
        geste: `Vérifiez ce réglage de « ${reglage.champ} » dans Figma` }];
    }
    // Figma rend une timeline par défaut sur tout nœud ; elle ne montre rien sans piste sur le même nœud.
    const active = propriete === 'transform3d' ? estPresent(valeur) && !estIdentite3d(valeur) && !estAbsence3d(valeur)
      : propriete === 'scene3d' ? estPresent(valeur)
      : propriete === 'animations' || propriete === 'manualKeyframeTracks' ? contientUneLiaison(valeur)
      : propriete === 'timelines' ? Array.isArray(valeur) && valeur.length > 0 && aUneAnimation(node)
      : propriete === 'reactions' ? Array.isArray(valeur) && !valeur.every((entree) => changeSeulementDeVariante(node, entree, destinations))
      : propriete === 'numberOfFixedChildren' ? typeof valeur === 'number' && valeur > 0
      : typeof valeur === 'string' && valeur !== 'NONE';
    if (!active) return [];
    const lues = propriete === 'reactions' ? [...destinations.values()] : [];
    const nommees = lues.flatMap((lue) => lue.rendu === 'presente' && lue.nom ? [`« ${lue.nom} »`] : []);
    const manque = nommees.length === 0 ? reglage.manque
      : `les interactions de ce layer vers ${nommees.length === 1 ? 'le layer' : 'les layers'} ${nommees.join(', ')}, rendu sans leur comportement`;
    return [{ propriete, valeur, ...reglage, manque, ...(lues.length > 0 ? { destinations: lues } : {}),
      geste: avecSignalement(reglage.geste) }];
  });
}

/**
 * Les grilles du parent qui rendent les contraintes de cet enfant relatives aux colonnes ou rangées.
 * Une grille masquée compte aussi. GRID ne change pas les contraintes, et un enfant en flux ne les applique pas.
 */
export function grillesDesContraintes(node: SceneNode): readonly LayoutGrid[] | null {
  const parent = champDuNoeud<SceneNode | null | undefined>(node, 'parent');
  const contraintes = layoutConstraints(node);
  if (!parent || !contraintes || !estPlaceParSesContraintes(parent, node)) return null;
  const grilles = champDuNoeud<readonly LayoutGrid[] | undefined>(parent, 'layoutGrids');
  return grilles?.some((grille) => (grille.pattern === 'COLUMNS' && contraintes.horizontal)
    || (grille.pattern === 'ROWS' && contraintes.vertical)) ? grilles : null;
}

/** Une valeur qui s'écarte de 1 ou de 0 de plus que le bruit de flottant que Figma laisse après une transformation. */
const BRUIT = 1e-6;

/**
 * Le dessin de la transformation d'un calque : `miroir` quand l'une des deux échelles est inversée, `cisaillement` quand les axes ne
 * sont plus orthogonaux ou changent de longueur, `null` pour une rotation, l'identité ou une matrice illisible. La rotation seule a son
 * champ (`rotation`) ; une matrice illisible ne produit aucune valeur inventée.
 */
function deformationDe(transform: unknown): 'miroir' | 'cisaillement' | null {
  if (!Array.isArray(transform) || transform.length < 2) return null;
  const [a, b, c, d] = [transform[0]?.[0], transform[0]?.[1], transform[1]?.[0], transform[1]?.[1]];
  if (![a, b, c, d].every((valeur) => typeof valeur === 'number' && Number.isFinite(valeur))) return null;
  const orthonormee = Math.abs(a * a + c * c - 1) < BRUIT && Math.abs(b * b + d * d - 1) < BRUIT && Math.abs(a * b + c * d) < BRUIT;
  if (!orthonormee) return 'cisaillement';
  return a * d - b * c < 0 ? 'miroir' : null;
}

/**
 * Les transformations et les types de nœuds que le contrat ne porte pas (lot 5.11c) : miroir ou cisaillement, `scaleFactor`,
 * proportions d'une contrainte `scale`, texte sur un tracé, groupe de transformation. La forme 15.0 seule les dit ; une valeur neutre
 * n'avertit pas. Une occurrence de pièce reçoit la perte de son `scaleFactor` à son renvoi (`renvoisDesPieces.ts`).
 */
function transformationsNonPortees(node: SceneNode): ProprieteNonPortee[] {
  const relevees: ProprieteNonPortee[] = [];
  const ajouter = (propriete: string, champ: string, cisaillement = false): void => {
    const entree = REGISTRE_DES_PERTES[propriete];
    const { manque, geste } = cisaillement ? entree.cisaillement! : entree;
    relevees.push({ propriete, champ, manque, geste: avecSignalement(geste) });
  };

  const deformation = deformationDe(champDuNoeud(node, 'relativeTransform'));
  if (deformation === 'miroir') {
    ajouter('relativeTransform', 'flip');
  } else if (deformation === 'cisaillement') {
    ajouter('relativeTransform', 'skew', true);
  }

  const echelle = champDuNoeud(node, 'scaleFactor');
  if (typeof echelle === 'number' && Math.abs(echelle - 1) > BRUIT) {
    ajouter('scaleFactor', 'scale');
  }

  const contraintes = layoutConstraints(node);
  const parent = champDuNoeud<SceneNode | null | undefined>(node, 'parent');
  if ((contraintes?.horizontal === 'scale' || contraintes?.vertical === 'scale') && parent && estPlaceParSesContraintes(parent, node)) {
    ajouter('constraints', 'constraint scale');
  }

  if (node.type === ('TEXT_PATH' as string)) {
    ajouter('vectorPaths', 'text on path');
    ajouter('textPathStartData', 'text path start');
  }
  if (node.type === ('TRANSFORM_GROUP' as string)) {
    ajouter('transformModifiers', 'transform group');
  }
  return relevees;
}

/** Les champs de segments que le moteur lit sur un texte : `valeursParPlage` les demande ensemble dans une portée d'analyse. */
const CHAMPS_DE_PLAGE_DU_MOTEUR = ['listOptions', 'textStyleOverrides'] as const;

/**
 * Les valeurs d'un champ sur chaque plage d'un calque texte.
 *
 * `getStyledTextSegments` manque sur un node qui n'est pas un texte, et peut
 * lever : la lecture rend alors une liste vide. Dans une portée d'analyse, les
 * champs de `CHAMPS_DE_PLAGE_DU_MOTEUR` se lisent par un seul appel
 * (`plagesDuNoeud`) ; leurs lecteurs n'en tirent que l'ensemble des valeurs d'un
 * champ. `textStyleId` se lit à part, car seul un style changé le demande.
 */
export function valeursParPlage(
  node: SceneNode,
  champ: (typeof CHAMPS_DE_PLAGE_DU_MOTEUR)[number] | 'textStyleId',
): unknown[] {
  const lues = plagesDuNoeud(node, [champ], champ === 'textStyleId' ? [champ] : CHAMPS_DE_PLAGE_DU_MOTEUR);
  return lues.etat === 'acquis' ? lues.valeur.map((plage) => plage.valeurs[champ]) : [];
}

/** Les intitulés du panneau Figma pour chaque champ d’usage d’un texte. */
const LIBELLES_DES_USAGES: Readonly<Record<string, string>> = {
  textAlignHorizontal: 'text align', textAlignVertical: 'vertical align', maxLines: 'max lines', textTruncation: 'truncate text',
};

/** Les champs d’usage actifs qu’aucun style publié ne peut porter. */
export function signalerUsagesSansStylePortable(node: CalqueTexte, warnings: string[]): string[] {
  const usage = usageDuCalque(node);
  const proprietes = [
    ...(usage.textAlign ? ['textAlignHorizontal'] : []),
    ...(usage.alignContent ? ['textAlignVertical'] : []),
    ...(usage.lineClamp ? ['maxLines', 'textTruncation'] : []),
  ];
  // TODO(texte) Valider le diagnostic d'un réglage de texte qu'aucun text style publié ne porte (proposition du 3 décembre).
  for (const propriete of proprietes) pousserLocalise(warnings, 'Layer', node, {
    famille: 'non-exportes', propriete, champ: LIBELLES_DES_USAGES[propriete],
    manque: 'le contrat ne publie aucun text style pour ce layer.',
    impact: `Le développeur n’aura pas ${REGISTRE_DES_PERTES[propriete].manque}.`,
    action: 'Appliquez à ce layer un text style relié à des variables, puis réexportez.',
  });
  return proprietes;
}

/**
 * Vrai si un réglage du soulignement s'écarte du rendu CSS sans déclaration.
 *
 * Figma ne documente pas les valeurs par défaut de ces cinq réglages, et les
 * rend à `null` sans soulignement. La valeur neutre est donc celle que CSS rend
 * seul : trait plein, épaisseur, décalage et couleur automatiques, jambages
 * évités.
 */
function soulignementRegle(values: FigmaPropertyBag): boolean {
  const neutre = (valeur: unknown, estNeutre: (valeurLue: Record<string, unknown>) => boolean) =>
    valeur === null || valeur === undefined
      || (!estMixed(valeur) && estNeutre(valeur as Record<string, unknown>));
  return !neutre(values.textDecorationStyle, (valeur) => (valeur as unknown) === 'SOLID')
    || !neutre(values.textDecorationOffset, (valeur) => valeur.unit === 'AUTO')
    || !neutre(values.textDecorationThickness, (valeur) => valeur.unit === 'AUTO')
    || !neutre(values.textDecorationColor, (valeur) => valeur.value === 'AUTO')
    || !neutre(values.textDecorationSkipInk, (valeur) => (valeur as unknown) === true);
}

/**
 * Les fonctionnalités OpenType qu'un navigateur applique sans déclaration :
 * ligatures et alternatives contextuelles courantes, crénage, et celles que
 * l'écriture exige (CSS Fonts, `font-feature-settings`).
 */
const OPENTYPE_ACTIVES_SANS_DECLARATION: ReadonlySet<string> = new Set([
  'LIGA', 'CLIG', 'CALT', 'KERN', 'RLIG', 'RCLT', 'RVRN', 'CCMP', 'LOCL', 'MARK', 'MKMK',
]);

/**
 * Vrai si un réglage OpenType du calque diffère de ce que le navigateur applique
 * seul. Figma ne rend que les fonctionnalités réglées explicitement.
 */
function openTypeRegle(valeur: unknown): boolean {
  if (estMixed(valeur)) return true;
  if (!valeur || typeof valeur !== 'object') return false;
  return Object.entries(valeur as Record<string, unknown>).some(
    ([fonctionnalite, active]) => active !== OPENTYPE_ACTIVES_SANS_DECLARATION.has(fonctionnalite),
  );
}

/**
 * Les réglages de texte que le contrat ne porte pas.
 *
 * `textStyles.*.literals` écrit `textCase`, `textDecoration`, l'italique,
 * `textWrapStyle` et `leadingTrim`. L'usage du style écrit l'alignement et la
 * troncature avec `maxLines` (`textRendering.ts`). Restent les listes, que le
 * contrat ne décrit pas, `hangingPunctuation`, les réglages du soulignement et
 * `openTypeFeatures`.
 */
function proprietesDeTexteNonPortees(
  node: SceneNode,
  values: FigmaPropertyBag,
): ProprieteNonPortee[] {
  if (node.type !== 'TEXT') return [];
  const relevees: ProprieteNonPortee[] = [];

  const typesDeListe = new Set(valeursParPlage(node, 'listOptions')
    .map((options) => (options as TextListOptions | undefined)?.type));
  if (typesDeListe.has('UNORDERED')) {
    relevees.push({
      champ: 'bulleted list',
      manque: 'les puces de ce texte',
      geste: 'Retirez la liste à puces si le texte peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }
  if (typesDeListe.has('ORDERED')) {
    relevees.push({
      champ: 'numbered list',
      manque: 'la numérotation de ce texte',
      geste: 'Retirez la liste numérotée si le texte peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  // Les cinq réglages ont le même geste : un seul message les réunit.
  if (soulignementRegle(values)) {
    relevees.push({
      propriete: 'textDecoration',
      champ: 'decoration',
      manque: 'les réglages de ce soulignement, qui sera rendu en trait plein et dans la couleur du texte',
      geste: 'Remettez les réglages du soulignement à leur valeur par défaut si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  if (openTypeRegle(values.openTypeFeatures)) {
    relevees.push({
      propriete: 'openTypeFeatures',
      champ: 'OpenType features',
      manque: 'les fonctionnalités OpenType réglées sur ce texte',
      geste: 'Retirez ces réglages si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  // Sans liste, Figma garde un espacement de liste qui n'espace rien.
  const avecListe = typesDeListe.has('UNORDERED') || typesDeListe.has('ORDERED');
  // « mixed » : l'espacement change d'une liste à l'autre dans le même calque.
  if (avecListe && estMixed(values.listSpacing)
    || (avecListe && typeof values.listSpacing === 'number' && values.listSpacing > 0)) {
    relevees.push({
      propriete: 'listSpacing',
      champ: 'list spacing',
      manque: 'l’espacement entre les éléments de liste de ce texte',
      geste: 'Retirez cet espacement si la liste peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  if (avecListe && values.hangingList === true) {
    relevees.push({
      propriete: 'hangingList',
      champ: 'hanging lists',
      manque: 'les puces et les numéros de liste placés hors de la boîte de ce texte',
      geste: 'Désactivez ce réglage si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  if (values.hangingPunctuation === true) {
    relevees.push({
      propriete: 'hangingPunctuation',
      champ: 'hanging punctuation',
      manque: 'la ponctuation placée hors de la boîte de ce texte',
      geste: 'Désactivez ce réglage si le rendu peut s’en passer, ou signalez cette limite au mainteneur du plugin',
    });
  }

  return relevees;
}

/**
 * Avertissements d'un calque publié, dans le vocabulaire du designer.
 *
 * Appelée par l'extraction sur chaque calque qui reçoit un slot, et sur lui
 * seul. Un message par calque et par propriété : deux propriétés du même calque
 * demandent deux gestes différents, et les fondre en une phrase priverait le
 * designer de l'un des deux.
 */
export function unsupportedPropertyWarnings(
  node: SceneNode,
  racineDeVariant = false,
  destinations: DestinationsLues = new Map(),
  opacites: OpacitesDesVariables = new Map(),
): Array<PointACorriger & { lectureRefusee?: true }> {
  return proprietesNonPortees(node, destinations, opacites).map((relevee) => avertissementDePropriete(node, relevee, racineDeVariant));
}

function avertissementDePropriete(node: SceneNode, relevee: ProprieteNonPortee, racineDeVariant = false): PointACorriger & { lectureRefusee?: true } {
  const { champ, manque, geste, pourLesVariants, propriete, lectureRefusee, destinations: lues } = relevee;
  if (racineDeVariant && pourLesVariants) return propriete ? { ...pourLesVariants, propriete } : pourLesVariants;
  const point = pointDe(sujet('Layer', node).texte, {
    famille: 'non-exportes',
    ...(propriete ? { propriete } : {}),
    champ,
    manque: lectureRefusee ? 'ce réglage est illisible dans Figma.' : 'ce réglage n’est pas pris en charge par l’export.',
    impact: `Le développeur n’aura pas ${manque}.`,
    action: `${geste}, puis réexportez.`,
    ...(lues && lues.length > 0 ? { destinations: lues } : {}),
  });
  return lectureRefusee ? { ...point, lectureRefusee } : point;
}

/**
 * Les avertissements existants des peintures non unies que l'hôte ajoute ou change dans une dépendance : un dégradé comme sur un calque
 * publié, une image, une vidéo, un motif ou un shader par les règles de leurs réglages. Une peinture masquée ou d'opacité nulle n'en donne aucun.
 */
export function avertissementsDesPeinturesNonUnies(node: SceneNode, champ: 'fills' | 'strokes', peintures: readonly PeintureLue[]): PointACorriger[] {
  const visibles = peintures.filter((paint) => peintureVisible(paint));
  const lues = { fills: champ === 'fills' ? visibles : [], strokes: champ === 'strokes' ? visibles : [] };
  return [...proprietesDesPeinturesNonUnies(champ, peintures), ...proprietesDesPeinturesAReglages(node, lues)].map((relevee) => avertissementDePropriete(node, relevee));
}
