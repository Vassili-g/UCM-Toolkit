/** Les textes de C86 : une variable liée vient d'une library qui n'est plus activée dans le fichier. Le titre de la section est dans `elements.ts`. */

import { TEXTES_DES_CONSTATS } from '@ucm-kit/core/controles';

const pluriel = (n: number): string => (n > 1 ? 's' : '');

export const TEXTES_LIBRARIES = {
  // Les phrases de C86 sont dans le kit ; la carte de correction garde son titre.
  ancienneLibrary: {
    ...TEXTES_DES_CONSTATS.ancienneLibrary,
    /** Le titre de la carte qui propose la correction : les layers que la même ancienne variable lie, et la library active. */
    relier: (layers: number, library: string): string => `Relier ${layers} layer${pluriel(layers)} à ${library}`,
  },
};
