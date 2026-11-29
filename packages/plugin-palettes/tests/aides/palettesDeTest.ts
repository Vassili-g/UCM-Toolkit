/** Recette et palettes d'entrée partagées par les tests purs des vues de Palette. */
import { recetteAvecTexteDesBoutons, type Palette, type Recette } from 'ucm-couleur';
import { changerReference } from '../../src/edition';
import { recetteAuxPartsDe045 } from '../recetteAuxPartsDe045';

/** Fixtures d'entrée partagées par les tests du bilan et de la palette ouverte. */
export const DEFAUT = recetteAuxPartsDe045();

export const nouvelle = (id: string, reference: string): Palette => changerReference(DEFAUT, {
  id,
  reference: '#000000',
  derive: { lien: true, soft: { clair: 0, sombre: 0, origine: 'tailwind' }, vivid: { clair: 0, sombre: 0, origine: 'tailwind' } },
}, reference)!;

/** Cyan, Ardoise et Jaune tiennent leurs garanties sans alerte ; Voisin est à moins du seuil de Cyan. */
export const CYAN = nouvelle('p-0000000a', '#0891B2');
export const VOISIN = nouvelle('p-0000000b', '#0992B3');
export const ARDOISE = nouvelle('p-0000000c', '#6B7280');
export const JAUNE = nouvelle('p-0000000d', '#FACC15');
/** Bleu confond ses deux profils sur trois nuances au moins. */
export const BLEU: Palette = { ...nouvelle('p-0000000e', '#1E6FD9'), parts: { soft: 0.1, vivid: 0.105, origine: 'designer' } };
/** Jaune confond ses deux profils comme Bleu, mais tient ses garanties avec le texte noir en Light. */
export const JAUNE_CONFONDU: Palette = { ...nouvelle('p-00000010', '#FACC15'), parts: { soft: 0.1, vivid: 0.105, origine: 'designer' } };
/** Bleu roi (#1E6FD9) manque en Light le texte noir des boutons sur solid/default. */
export const BLEU_ROI = nouvelle('p-0000000f', '#1E6FD9');

const NOIR_EN_LIGHT = recetteAvecTexteDesBoutons(DEFAUT, 'light', 'noir');
if (!('recette' in NOIR_EN_LIGHT)) throw new Error('le texte noir se pose en Light');

export const avec = (...palettes: Palette[]): Recette => ({ ...DEFAUT, palettes });
/** La recette dont le texte des boutons est noir en Light, avec une palette témoin qui manque une garantie. */
export const avecLeNoir = (...palettes: Palette[]): Recette => ({ ...NOIR_EN_LIGHT.recette, palettes });
