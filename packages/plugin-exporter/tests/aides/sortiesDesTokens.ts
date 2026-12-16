/** Un petit fichier de variables sans défaut, dont `fichiersDeSortie` écrit les fichiers, et sa version en `DISPLAY_P3`, que le kit refuse. */
import type { LectureDesVariables } from '../../src/tokens/exportTokens';
import { collection, rgba, variable } from '../fichierDeVariables';
import type { FichierDeVariables, ProfilColorimetrique } from '../fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './lectureDuFichier';

/** La première ligne d'un fichier TypeScript de sortie, telle que le kit l'écrit. */
export const ENTETE_ATTENDUE = '// Fichier généré par UCM depuis tokens.json. Ne pas le modifier à la main.';

/** Deux collections : `Base` (une couleur, une dimension) et `Theme` (une couleur par mode). */
export function fichierPropre(): FichierDeVariables {
  const base = collection('base', 'Base', ['Mode 1']);
  const theme = collection('theme', 'Theme', ['Clair', 'Sombre']);
  const variables = [
    variable(base, 'accent', 'color/accent', 'COLOR', [rgba(1, 0, 0, 1)]),
    variable(base, 'pas', 'dimensions/pas', 'FLOAT', [8]),
    variable(theme, 'fond', 'color/fond', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)]),
  ];
  return avecDesCles({ collections: [base, theme], variables, textStyles: [] });
}

export function lecturePropre(profil: ProfilColorimetrique = 'SRGB'): LectureDesVariables {
  const lecture = lectureDuFichier(fichierPropre());
  return { ...lecture, document: { name: 'Fichier inventé', documentColorProfile: profil } };
}
