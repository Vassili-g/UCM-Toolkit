/** Les textes de C86 : une variable liée vient d'une library qui n'est plus activée dans le fichier. Le titre de la section est dans `elements.ts`. */

const pluriel = (n: number): string => (n > 1 ? 's' : '');

export const TEXTES_LIBRARIES = {
  ancienneLibrary: {
    /** Le titre de la carte qui propose la correction : les layers que la même ancienne variable lie, et la library active. */
    relier: (layers: number, library: string): string => `Relier ${layers} layer${pluriel(layers)} à ${library}`,
    mesuresBloquees: (nombre: number): string => nombre === 1 ? 'Cette variable bloque une mesure de contraste.' : `Cette variable bloque ${nombre} mesures de contraste.`,
    sansRemplacementUnique: (variable: string, motif: string): string => {
      const cause = motif === 'inventaire-incomplet' ? 'Le plugin n’a pas pu lire toutes les libraries activées.'
        : motif === 'plusieurs-candidats' ? 'Plusieurs variables ont un nom équivalent et le même type.'
          : 'Le plugin n’a trouvé aucun remplacement de même nom et de même type.';
      return `\`${variable}\` vient d’une library qui n’est plus activée. ${cause} Reliez ce layer à la bonne variable dans Figma.`;
    },
    /** Le remplaçant de même nom est un token d'une autre collection que `components` : le composant ne s'y lie pas. Provisoire : à relire par le mainteneur. */
    remplacantHorsDuComposant: (variable: string, remplacant: string, couche: string, composant: string): string =>
      `\`${variable}\` vient d’une library qui n’est plus activée. Son remplaçant, \`${remplacant}\`, est un token de ${couche}. ${composant} ne doit se lier qu’à ses propres tokens.`,
    /** La carte sans correction. Sans nom de library active (aucune, ou plusieurs), la deuxième phrase vaut pour toutes. */
    sansCorrection: (variable: string, library: string | null): string =>
      `\`${variable}\` vient d’une library qui n’est plus activée.${library === null ? ' Aucune library activée ne porte une variable de ce nom.' : ` Aucune variable de ${library} ne porte ce nom.`} Reliez ce layer à la bonne variable dans Figma.`,
  },
};
