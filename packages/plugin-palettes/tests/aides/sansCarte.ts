import type { Constat } from '../../src/i18n/fr';

/** Le message sans ce que la carte de constat ajoute (titre et objets) : ces tests lisent les trois phrases et le détail. */
export const sansCarte = <T extends Constat>({ titre: _titre, objets: _objets, ...reste }: T): Omit<T, 'titre' | 'objets'> => reste;
