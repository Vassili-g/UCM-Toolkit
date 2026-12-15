/**
 * Le petit fichier Figma de démonstration de `FORMAT-TOKENS-UCM.html`, et le `tokens.json` que le moteur de l'Exporter en tire.
 * Les noms sont inventés et neutres ; aucune donnée ne vient d'un fichier réel. Chaque exemple de la page est lu dans ce document.
 */
import { MODES } from '@ucm-kit/core/referentiel';

import { rapprocherLeChoix } from '../../../packages/plugin-exporter/src/tokens/choix';
import { releverLesCollections } from '../../../packages/plugin-exporter/src/tokens/collections';
import { construireLesTokens } from '../../../packages/plugin-exporter/src/tokens/exportTokens';
import { avecDesCles, lectureDuFichier } from '../../../packages/plugin-exporter/tests/aides/lectureDuFichier';
import { alias, collection, rgba, variable } from '../../../packages/plugin-exporter/tests/fichierDeVariables';

type JsonLibre = Record<string, any>;

/** Une courbe cubique, comme l'API de Figma la rend. */
const courbe = (x1: number, y1: number, x2: number, y2: number) => ({ type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1, y1, x2, y2 } }) as MotionEasing;

/** Les champs que tout style local porte. */
const commun = (id: string, name: string, description = '') => ({ id, key: `cle-${id}`, name, description, remote: false });

export function fichierDeDemonstration() {
  const marque = collection('marque', 'brand', ['Default']);
  const espace = collection('espace', 'spacing', ['Default']);
  const police = collection('police', 'typography', ['Default']);
  const divers = collection('divers', 'misc', ['Default']);
  const mouvement = collection('mouvement', 'motion', ['Default']);
  const theme = collection('theme', 'theme', [...MODES]);

  const variables = [
    variable(marque, 'bleu', 'color/blue-600', 'COLOR', [rgba(0.1, 0.4, 0.8, 1)]),
    variable(marque, 'gris', 'color/gray-900', 'COLOR', [rgba(0.1, 0.1, 0.12, 1)]),
    variable(marque, 'blanc', 'color/white', 'COLOR', [rgba(1, 1, 1, 1)]),
    variable(marque, 'voile', 'opacity/scrim', 'FLOAT', [60], ['OPACITY']),

    variable(espace, 'espace-4', 'space/4', 'FLOAT', [16], ['WIDTH_HEIGHT', 'GAP']),
    variable(espace, 'espace-carte', 'space/card', 'FLOAT', [alias('espace-4')], ['WIDTH_HEIGHT', 'GAP']),
    variable(espace, 'rayon', 'radius/small', 'FLOAT', [4], ['CORNER_RADIUS']),

    variable(police, 'famille', 'font/family/body', 'STRING', ['Inter'], ['FONT_FAMILY']),
    variable(police, 'graisse', 'font-weight/bold', 'STRING', ['Bold']),
    variable(police, 'etiquette', 'font/label/variant', 'STRING', ['Condensed']),
    variable(police, 'taille', 'font/size/body', 'FLOAT', [16], ['FONT_SIZE']),

    variable(divers, 'pile', 'z-index/modal', 'FLOAT', [100]),
    variable(divers, 'animations', 'feature/animations', 'BOOLEAN', [true]),

    variable(mouvement, 'rapide', 'duration/fast', 'TIMING', [0.2]),
    variable(mouvement, 'standard', 'easing/standard', 'EASING', [courbe(0.4, 0, 0.2, 1)]),

    variable(theme, 'fond', 'surface/background', 'COLOR', [alias('blanc'), alias('gris')]),
    Object.assign(variable(theme, 'action', 'action/primary', 'COLOR', [alias('bleu'), rgba(0.45, 0.65, 1, 1)]), { description: 'Couleur des actions' }),
    variable(theme, 'voile-fond', 'overlay/scrim', 'COLOR', [{ color: alias('gris'), opacity: alias('voile') }, { color: alias('gris'), opacity: alias('voile') }] as unknown as VariableValue[]),
  ];

  const stylesDeTexte = [
    { ...commun('texte-corps', 'Corps/Texte', 'Texte courant'), fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16,
      lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 2 }, textCase: 'ORIGINAL', textDecoration: 'NONE',
      paragraphSpacing: 0, paragraphIndent: 0, leadingTrim: 'NONE', boundVariables: { fontFamily: alias('famille'), fontSize: alias('taille') } },
    { ...commun('texte-titre', 'Titre/Section'), fontName: { family: 'Inter', style: 'SemiBold' }, fontSize: 24,
      lineHeight: { unit: 'PERCENT', value: 125 }, letterSpacing: { unit: 'PIXELS', value: 1 }, textCase: 'UPPER', textDecoration: 'NONE',
      paragraphSpacing: 8, paragraphIndent: 0, leadingTrim: 'CAP_HEIGHT', boundVariables: {} },
    { ...commun('texte-lien', 'Lien/Texte'), fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16,
      lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PERCENT', value: 0 }, textCase: 'ORIGINAL', textDecoration: 'UNDERLINE',
      paragraphSpacing: 0, paragraphIndent: 12, leadingTrim: 'NONE', boundVariables: {} },
  ] as unknown as TextStyle[];

  const stylesDEffet = [
    { ...commun('effet-carte', 'Elevation/Carte', 'Ombre d’une carte'), boundVariables: {}, effects: [
      { type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.2), offset: { x: 0, y: 4 }, radius: 8, spread: 0, visible: true, blendMode: 'NORMAL', showShadowBehindNode: false, boundVariables: { color: alias('gris'), radius: alias('espace-4') } },
      { type: 'INNER_SHADOW', color: rgba(1, 1, 1, 0.5), offset: { x: 0, y: 1 }, radius: 2, spread: 1, visible: true, blendMode: 'NORMAL', boundVariables: {} },
      { type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.5), offset: { x: 0, y: 12 }, radius: 24, spread: 0, visible: false, blendMode: 'NORMAL', boundVariables: {} },
    ] },
  ] as unknown as EffectStyle[];

  const stylesDePeinture = [
    { ...commun('peinture-fond', 'Fond/Degrade'), boundVariables: {}, paints: [
      { type: 'GRADIENT_LINEAR', visible: true, opacity: 1, blendMode: 'NORMAL', gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [
        { position: 0, color: rgba(0.1, 0.4, 0.8, 1), boundVariables: { color: alias('bleu') } },
        { position: 1, color: rgba(1, 1, 1, 1), boundVariables: {} }] },
    ] },
  ] as unknown as PaintStyle[];

  return avecDesCles({ collections: [marque, espace, police, divers, mouvement, theme], variables, textStyles: stylesDeTexte, effectStyles: stylesDEffet, paintStyles: stylesDePeinture });
}

/**
 * Le moteur de l'Exporter sur le fichier de démonstration, avec le choix du plugin : toutes les collections et tous les styles cochés.
 * Le plugin exporte toujours avec un choix, donc le fichier porte `com.ucm.selection`.
 */
export function tokensDeDemonstration(): { texte: string; document: JsonLibre; avertissements: string[] } {
  const lecture = lectureDuFichier(fichierDeDemonstration());
  const sortie = construireLesTokens(lecture, rapprocherLeChoix(releverLesCollections(lecture), null));
  return { texte: sortie.content, document: JSON.parse(sortie.content) as JsonLibre, avertissements: [...sortie.warnings] };
}
