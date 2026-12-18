/** Constats et Règles restent accessibles dans tout fichier. */
import type { Onglet } from '../nomenclature/etat';

export const ongletsTokensAccessibles = (_architecture: string | null): readonly Onglet[] => ['a-appliquer', 'regles'];
