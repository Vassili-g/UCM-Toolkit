/**
 * Ce que Figma rend sur un calque que le modèle ne règle pas. Figma ne laisse aucun de ces champs absent : il rend sa valeur par
 * défaut, et rapporte une liaison de rayon ou de largeur de contour coin par coin et côté par côté. Le modèle n'écrit que ce que le
 * dessin règle ; le double (`double.ts`) complète à la lecture par cette table, et le modèle de vérité y lit l'alignement d'un contour.
 * Relevé sur les captures réelles de Button et de Groupe (lot 10.4h de P22), test : `tests/fideliteDuDouble.test.ts`.
 */
import type { Noeud } from './types';

export const TYPES_A_CADRE: ReadonlySet<string> = new Set(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'SLOT']);
/** Les types qui portent quatre coins et quatre côtés de contour. */
const TYPES_A_COTES: ReadonlySet<string> = new Set([...TYPES_A_CADRE, 'RECTANGLE']);
const FORMES: ReadonlySet<string> = new Set(['RECTANGLE', 'ELLIPSE', 'POLYGON', 'STAR']);
const TRACES: ReadonlySet<string> = new Set(['VECTOR', 'LINE', 'BOOLEAN_OPERATION']);
const TEXTES: ReadonlySet<string> = new Set(['TEXT', 'TEXT_PATH']);
const TYPES_DE_SCENE: ReadonlySet<string> = new Set([...TYPES_A_CADRE, ...FORMES, ...TRACES, ...TEXTES]);

export const COINS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const;
export const COTES_DU_CONTOUR = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] as const;
/** Les champs de typographie que Figma lie par plage de texte : leurs liaisons sont des listes. */
const TYPOGRAPHIE_LIEE = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent'];

/** L'alignement du contour d'un calque neuf : dedans pour un cadre ou une forme, dehors pour un texte, centré pour un tracé. */
export function alignementDuContour(type: string): 'INSIDE' | 'OUTSIDE' | 'CENTER' {
  if (TEXTES.has(type)) return 'OUTSIDE';
  if (TRACES.has(type)) return 'CENTER';
  return 'INSIDE';
}

const COMMUNS = {
  blendMode: 'PASS_THROUGH', isMask: false, effectStyleId: '', fillStyleId: '', strokeStyleId: '', dashPattern: [],
  constraints: { horizontal: 'MIN', vertical: 'MIN' }, layoutPositioning: 'AUTO', layoutAlign: 'INHERIT', layoutGrow: 0,
  layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', minWidth: null, maxWidth: null, minHeight: null, maxHeight: null,
};
const DES_CADRES = {
  layoutWrap: 'NO_WRAP', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN', itemSpacing: 0, counterAxisSpacing: 0,
  paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, layoutGrids: [],
  gridItemsPositioning: 'MANUAL',
};
const DES_TEXTES = {
  textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP', textCase: 'ORIGINAL', textDecoration: 'NONE', textDecorationColor: null,
  textDecorationOffset: null, textDecorationSkipInk: null, textDecorationStyle: null, textDecorationThickness: null, textTruncation: 'DISABLED',
  textWrapStyle: 'AUTO', leadingTrim: 'NONE', hangingList: false, hangingPunctuation: false, listSpacing: 0, paragraphIndent: 0,
  paragraphSpacing: 0, openTypeFeatures: {},
};
const DES_INSTANCES = { componentProperties: {}, exposedInstances: [], isExposedInstance: false };

/** Un champ global qui vaut ses parties quand elles sont égales, et `figma.mixed` sinon. */
function global(parties: readonly unknown[], mixte: symbol): unknown {
  return parties.every((p) => p === parties[0]) ? parties[0] : mixte;
}

/**
 * Les champs que Figma rend et que le modèle de ce calque n'écrit pas, avec leur valeur. `dansUnComposant` dit si le calque vit sous
 * un composant ou une instance : Figma y rend `componentPropertyReferences` vide, et `null` ailleurs.
 */
export function champsDeFigma(n: Noeud, dansUnComposant: boolean, mixte: symbol): Record<string, unknown> {
  if (!TYPES_DE_SCENE.has(n.type)) return {};
  const p = n.props;
  const champs: Record<string, unknown> = {
    ...COMMUNS,
    ...(TYPES_A_CADRE.has(n.type) && n.type !== 'SLOT' ? { layoutMode: 'NONE' } : {}),
    ...(TYPES_A_CADRE.has(n.type) ? DES_CADRES : {}),
    ...(TEXTES.has(n.type) ? DES_TEXTES : {}),
    // Un texte sans style rend ses deux espacements à 1, un texte stylé ceux de son style : 66 textes sur 66 sans style, et 164 sur
    // 164 stylés, dans les composants de la capture réelle du 2 décembre.
    ...(n.type === 'TEXT' && !p.textStyleId ? { listSpacing: 1, paragraphSpacing: 1 } : {}),
    ...(n.type === 'VECTOR' ? { constraints: { horizontal: 'SCALE', vertical: 'SCALE' } } : {}),
    // La bordure en tirets que Figma pose sur un component set : 8 sets sur 8 dans la capture réelle du 2 décembre.
    ...(n.type === 'COMPONENT_SET' ? { dashPattern: [10, 5] } : {}),
    ...(n.type === 'INSTANCE' ? DES_INSTANCES : {}),
    componentPropertyReferences: dansUnComposant ? {} : null,
    strokeAlign: alignementDuContour(n.type),
    rotation: 0,
  };
  const rotation = typeof p.rotation === 'number' ? (p.rotation * Math.PI) / 180 : 0;
  const [cos, sin] = [Math.round(Math.cos(rotation) * 1e9) / 1e9, Math.round(Math.sin(rotation) * 1e9) / 1e9];
  champs.relativeTransform = [[cos, sin, p.x ?? 0], [sin === 0 ? 0 : -sin, cos, p.y ?? 0]];
  if (TYPES_A_COTES.has(n.type)) {
    const rayon = typeof p.cornerRadius === 'number' ? p.cornerRadius : 0;
    for (const coin of COINS) champs[coin] = p[coin] ?? rayon;
    champs.cornerRadius = global(COINS.map((coin) => p[coin] ?? rayon), mixte);
    if (typeof p.strokeWeight === 'number' || !('strokeWeight' in p)) {
      const largeur = typeof p.strokeWeight === 'number' ? p.strokeWeight : 1;
      for (const cote of COTES_DU_CONTOUR) champs[cote] = p[cote] ?? largeur;
      champs.strokeWeight = global(COTES_DU_CONTOUR.map((cote) => p[cote] ?? largeur), mixte);
    }
  } else {
    if (!TEXTES.has(n.type)) champs.cornerRadius = 0;
    champs.strokeWeight = 1;
  }
  for (const cle of Object.keys(champs)) if (cle in p) delete champs[cle];
  return champs;
}

/**
 * Les liaisons telles que Figma les rapporte : un rayon lié se lit sur les quatre coins, une largeur de contour liée sur les quatre
 * côtés d'un cadre ou d'un rectangle, et la typographie d'un texte en listes.
 */
export function liaisonsDeFigma(type: string, liaisons: Record<string, any>): Record<string, any> {
  const rendues: Record<string, any> = { ...liaisons };
  if (TYPES_A_COTES.has(type)) {
    for (const [global, parties] of [['cornerRadius', COINS], ['strokeWeight', COTES_DU_CONTOUR]] as const) {
      if (rendues[global] === undefined) continue;
      for (const partie of parties) rendues[partie] ??= rendues[global];
      delete rendues[global];
    }
  }
  if (TEXTES.has(type)) {
    for (const champ of TYPOGRAPHIE_LIEE) if (rendues[champ] !== undefined && !Array.isArray(rendues[champ])) rendues[champ] = [rendues[champ]];
  }
  return rendues;
}

/** Une peinture unie sans variable porte, chez Figma, une liste de liaisons vide. */
export function peintureDeFigma(peinture: any): any {
  return peinture && typeof peinture === 'object' && peinture.type === 'SOLID' && peinture.boundVariables === undefined ? { ...peinture, boundVariables: {} } : peinture;
}

/** Un style de texte porte toujours sa casse, sa décoration, ses espacements de paragraphe, son retour à la ligne et son rognage. */
export const STYLE_DE_TEXTE = {
  description: '', remote: false, textCase: 'ORIGINAL', textDecoration: 'NONE', paragraphSpacing: 0, paragraphIndent: 0, textWrapStyle: 'AUTO', leadingTrim: 'NONE',
};
