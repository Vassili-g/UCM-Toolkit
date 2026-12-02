/** Les textes de C86 : une variable liée vient d'une library qui n'est plus activée dans le fichier. Le titre de la section est dans `elements.ts`. */

const pluriel = (n: number): string => (n > 1 ? 's' : '');

export const TEXTES_LIBRARIES = {
  ancienneLibrary: {
    /** Le titre de la carte qui propose la correction : les layers que la même ancienne variable lie, et la library active. */
    relier: (layers: number, library: string): string => `Relier ${layers} layer${pluriel(layers)} à ${library}`,
    mesuresBloquees: (nombre: number): string => nombre === 1 ? 'Cette variable bloque une mesure de contraste.' : `Cette variable bloque ${nombre} mesures de contraste.`,
    sansRemplacementUnique: (variable: string, motif: string, candidat = ''): string => {
      if (motif === 'un-candidat-du-groupe') return `\`${variable}\` vient d’une library qui n’est plus activée. \`${candidat}\` est la seule variable inutilisée de ce groupe qui donne la valeur affichée. Cochez-la pour relier ce layer, ou reliez-le vous-même dans Figma.`;
      const cause = motif === 'inventaire-incomplet' ? 'Le plugin n’a pas pu lire toutes les libraries activées.'
        : motif === 'plusieurs-candidats' ? 'Plusieurs variables ont un nom équivalent et le même type.'
          : 'Le plugin n’a trouvé aucun remplacement de même nom et de même type.';
      return `\`${variable}\` vient d’une library qui n’est plus activée. ${cause} Reliez ce layer à la bonne variable dans Figma.`;
    },
    /** La carte sans correction. Sans nom de library active (aucune, ou plusieurs), la deuxième phrase vaut pour toutes. */
    sansCorrection: (variable: string, library: string | null): string =>
      `\`${variable}\` vient d’une library qui n’est plus activée.${library === null ? ' Aucune library activée ne porte une variable de ce nom.' : ` Aucune variable de ${library} ne porte ce nom.`} Reliez ce layer à la bonne variable dans Figma.`,
  },
};
