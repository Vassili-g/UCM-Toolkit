/** Un constat de ce fichier (style ou fait physique de C63) donne accès aux onglets du mode Tokens même sans déclaration UCM. */
import type { Constat } from '../../messages/commun';
import { estHorsUcm } from '../vues/horsUcm';

export const ongletsTokensAccessibles = (architecture: string | null, constats: readonly Constat[]): boolean => !estHorsUcm(architecture) || constats.length > 0;
