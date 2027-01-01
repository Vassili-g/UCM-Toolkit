/**
 * Les ombres que Figma ne dessine pas comme le contrat les publie (mesuré, P59 F9 et F16).
 *
 * - Un cadre sans fill visible n'a pas d'ombre à lui : Figma la dessine autour de ses enfants, ou nulle part s'il n'en a pas.
 * - Un cadre qui ne rogne pas son contenu perd le spread de son ombre portée. CSS le dessine dans tous les cas.
 *
 * Un effect style se partage entre plusieurs calques : retirer le spread du contrat pour un seul d'entre eux est impossible. Le
 * designer reçoit donc un avertissement, sauf pour une ombre que le contrat ne publie pas (`ecartDeLOmbre`). Un cadre qui porte un stroke visible sans fill n'a pas été mesuré, et reste muet.
 */
import { peintureVisible } from '@ucm-kit/core/controles';
import { ecartDeLOmbre } from './effectStyles';
import { estUneRacineDeVariant, pousserLocalise, pousserPourLesVariants } from './localisation';
import { champDuNoeud, enfantsDe, peinturesDuNoeud } from './porteeDAnalyse';

export type OmbreNonDessinee = 'autour-des-enfants' | 'absente' | 'sans-spread';

const CADRES: ReadonlySet<string> = new Set(['FRAME', 'COMPONENT', 'INSTANCE']);
const DEMI_PIXEL = 0.5;
const COINS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'] as const;

/** Vrai ou faux quand le champ se lit ; `null` sinon. Un cadre de Figma porte toujours les deux champs : leur absence ne prouve rien. */
function peintUn(node: SceneNode, champ: 'fills' | 'strokes'): boolean | null {
  const lues = peinturesDuNoeud(node, champ);
  return lues.etat === 'acquis' ? lues.valeur.some((paint) => peintureVisible(paint)) : null;
}

/** Vrai quand un enfant peint a la boîte et le rayon du cadre : l'ombre autour de lui est celle du cadre. */
function unEnfantPrendLaPlaceDuCadre(node: SceneNode, enfants: readonly SceneNode[]): boolean {
  const memes = (enfant: SceneNode, champ: string, marge: number): boolean => {
    const [a, b] = [champDuNoeud(node, champ), champDuNoeud(enfant, champ)];
    return typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= marge;
  };
  // Des coins différents rendent `cornerRadius` à `figma.mixed` : le même contour se lit alors coin par coin.
  const memesCoins = (enfant: SceneNode): boolean => memes(enfant, 'cornerRadius', 0)
    || COINS.every((coin) => memes(enfant, coin, 0));
  return enfants.some((enfant) => peintUn(enfant, 'fills') === true
    && memes(enfant, 'width', DEMI_PIXEL) && memes(enfant, 'height', DEMI_PIXEL) && memesCoins(enfant));
}

/** Ce que Figma ne dessine pas de l'ombre de ce calque ; `null` quand il la dessine, ou que rien ne le dit. */
export function ombreNonDessinee(node: SceneNode): OmbreNonDessinee | null {
  if (!CADRES.has(node.type)) return null;
  const effets = champDuNoeud<unknown>(node, 'effects');
  if (!Array.isArray(effets)) return null;
  // Une ombre que le contrat n'écrit pas (blend mode, visible derrière le calque) ne se dessine pas dans le code : rien à signaler.
  const ombres = (effets as Array<{ type?: unknown; visible?: unknown; spread?: unknown; blendMode?: unknown; showShadowBehindNode?: unknown } | null>)
    .filter((effet) => effet?.visible !== false && (effet?.type === 'DROP_SHADOW' || effet?.type === 'INNER_SHADOW')
      && ecartDeLOmbre(effet) === null);
  if (ombres.length === 0) return null;
  const rempli = peintUn(node, 'fills');
  if (rempli === null) return null;
  if (!rempli) {
    if (peintUn(node, 'strokes') !== false) return null;
    const enfants = enfantsDe(node).filter((enfant) => champDuNoeud(enfant, 'visible') !== false);
    if (enfants.length === 0) return 'absente';
    return unEnfantPrendLaPlaceDuCadre(node, enfants) ? null : 'autour-des-enfants';
  }
  const avecSpread = ombres.some((ombre) => ombre?.type === 'DROP_SHADOW' && typeof ombre.spread === 'number' && ombre.spread !== 0);
  return avecSpread && champDuNoeud(node, 'clipsContent') === false ? 'sans-spread' : null;
}

const TEXTES: Readonly<Record<OmbreNonDessinee, { manque: string; impact: string; action: string }>> = {
  'autour-des-enfants': {
    manque: 'sans fill visible, Figma dessine l’ombre autour des layers enfants.',
    impact: 'Dans le code, l’ombre suivra le contour de ce layer, pas celui des layers enfants.',
    action: 'Ajoutez un fill à ce layer, ou appliquez le style d’effets aux layers enfants, puis réexportez.',
  },
  absente: {
    manque: 'sans fill visible, Figma ne dessine pas l’ombre.',
    impact: 'Le développeur dessinera une ombre absente de la maquette.',
    action: 'Ajoutez un fill à ce layer, ou retirez son style d’effets, puis réexportez.',
  },
  'sans-spread': {
    manque: 'sans « Clip content », Figma ne dessine pas le spread de l’ombre.',
    impact: 'Dans le code, l’ombre n’aura pas la même taille que dans Figma.',
    action: 'Activez « Clip content » sur ce layer, ou mettez à 0 le spread du style d’effets, puis réexportez.',
  },
};

/** Avertit d'un calque dont Figma ne dessine pas l'ombre comme le code la rendra. */
export function signalerLOmbreNonDessinee(node: SceneNode, warnings: string[]): void {
  const cause = ombreNonDessinee(node);
  if (cause === null) return;
  const { manque, impact, action } = TEXTES[cause];
  if (estUneRacineDeVariant(warnings, node)) {
    pousserPourLesVariants(warnings, node, { famille: 'styles', titre: `effect : ${manque}`, impact, action });
    return;
  }
  pousserLocalise(warnings, 'Layer', node, { famille: 'styles', champ: 'effect', manque, impact, action });
}
