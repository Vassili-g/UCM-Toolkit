/**
 * La fenêtre d'UCM Exporter : ses bornes et sa clé. La lecture, le rangement
 * et le bornage sont ceux du socle.
 */
import * as socle from 'ucm-plugin-socle/src/fenetre';

export type { TailleFenetre } from 'ucm-plugin-socle/src/fenetre';

/** La taille d'ouverture, tant que rien n'a été rangé. */
export const TAILLE_PAR_DEFAUT = { largeur: 520, hauteur: 600 } as const;

/** Le diff du kit garde ses deux colonnes à partir de 520 px (`langage.css`, `@media (max-width: 519px)`). */
export const TAILLE_MINIMALE = { largeur: 520, hauteur: 320 } as const;

const BORNES: socle.BornesFenetre = { defaut: TAILLE_PAR_DEFAUT, minimale: TAILLE_MINIMALE, cle: 'tailleFenetre' };

/** Ramène une demande de taille dans les bornes d'UCM Exporter. */
export function tailleValide(brut: Partial<socle.TailleFenetre> | null | undefined): socle.TailleFenetre {
  return socle.tailleValide(brut, BORNES);
}

/** La taille rangée la fois précédente, ou celle par défaut. */
export function lireTaille(): Promise<socle.TailleFenetre> {
  return socle.lireTaille(BORNES);
}

/** Range la taille pour la prochaine ouverture, après l'avoir bornée. */
export function rangerTaille(taille: socle.TailleFenetre): Promise<void> {
  return socle.rangerTaille(taille, BORNES);
}

/** Le redimensionnement de la fenêtre dans les bornes d'UCM Exporter ; `appliquer` redimensionne l'iframe. */
export function creerRedimensionnement(appliquer: (taille: socle.TailleFenetre) => void) {
  return socle.creerRedimensionnement(tailleValide, appliquer, rangerTaille);
}
