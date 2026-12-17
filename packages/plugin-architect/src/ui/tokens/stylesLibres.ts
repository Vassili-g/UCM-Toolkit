/** Constats reste accessible dans tout fichier ; Règles demande une structure UCM. */
import type { Onglet } from '../nomenclature/etat';
import { estHorsUcm } from '../vues/horsUcm';

export const ongletsTokensAccessibles = (architecture: string | null): readonly Onglet[] => estHorsUcm(architecture) ? ['a-appliquer'] : ['a-appliquer', 'regles'];
