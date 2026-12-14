/** Les constats de styles donnent accès aux onglets du mode Tokens même sans déclaration UCM. */
import type { Constat } from '../../messages/commun';
import { estUnConstatDeStyle } from '../structure/stylesEnDur';
import { estHorsUcm } from '../vues/horsUcm';

export const ongletsTokensAccessibles = (architecture: string | null, constats: readonly Constat[]): boolean => !estHorsUcm(architecture) || constats.some(estUnConstatDeStyle);
