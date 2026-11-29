/**
 * Les codes des deux pertes d'état d'une occurrence de pièce (forme 15.0, §2.11).
 *
 * `ContractDiagnostic.code` est l'identifiant stable qu'un lecteur filtre ; le
 * message s'adresse au designer et se réécrit. La validation du contrat (point 14
 * du §2.13) et le moteur écrivent et lisent ces deux codes ici, et nulle part
 * ailleurs.
 */

/** Une sélection d'axes exposés ou d'état atteint zéro variante, ou plusieurs. */
export const CODE_SELECTION_NON_UNIQUE = 'UCM_PIECE_SELECTION_NON_UNIQUE';

/** Un écart du renvoi traverse deux calques frères de même nom : l'appariement n'est pas certain. */
export const CODE_APPARIEMENT_AMBIGU = 'UCM_PIECE_APPARIEMENT_AMBIGU';
