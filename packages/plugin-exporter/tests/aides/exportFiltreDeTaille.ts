/**
 * Les exports filtrés de la fixture de `fichierDeTaille` que les tests d'acceptation (Style Dictionary, DTCG, axes, CLI)
 * jugent, à côté de l'export sans choix. Le choix exclut une collection (layout), un mode d'une collection à plusieurs
 * modes (theme / sombre), un dossier (primitives / surface), et décoche la library de socle ; la variante `libraryCochee`
 * la recoche ensuite.
 */
import { cocherUnDossier, cocherUnMode, cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../../src/tokens/choix';
import type { EtatDuChoix } from '../../src/tokens/choix';
import { releverLesCollections } from '../../src/tokens/collections';
import { construireLesTokens } from '../../src/tokens/exportTokens';
import type { LectureDesVariables } from '../../src/tokens/exportTokens';
import { fichierDeTaille } from './fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './lectureDuFichier';

export type ExportDeTaille = { nom: string; content: string; tokens: any };

function lectureDeTaille(): LectureDesVariables {
  const f = fichierDeTaille({ parCollection: 60 });
  avecDesCles(f.fichier);
  return lectureDuFichier(f.fichier, f);
}

function choixFiltre(lecture: LectureDesVariables, libraryCochee: boolean): EtatDuChoix {
  const releve = releverLesCollections(lecture);
  let etat = rapprocherLeChoix(releve, null);
  etat = cocherUneCollection(etat, 'layout', false);
  etat = cocherUnMode(etat, 'theme', 'sombre', false, releve);
  etat = cocherUnDossier(etat, 'primitives', 'surface', false);
  for (const { key } of etat.libraries) etat = cocherUneLibrary(etat, key, false);
  if (libraryCochee) for (const { key } of etat.libraries) etat = cocherUneLibrary(etat, key, true);
  return etat;
}

function exporter(nom: string, lecture: LectureDesVariables, etat?: EtatDuChoix): ExportDeTaille {
  const { content } = construireLesTokens(lecture, etat);
  return { nom, content, tokens: JSON.parse(content) };
}

/** L'export sans choix, puis les deux exports filtrés. */
export function exportsDeTaille(): { complet: ExportDeTaille; filtres: ExportDeTaille[] } {
  const lecture = lectureDeTaille();
  return {
    complet: exporter('sans choix', lecture),
    filtres: [
      exporter('filtré, library décochée', lecture, choixFiltre(lecture, false)),
      exporter('filtré, library décochée puis cochée', lecture, choixFiltre(lecture, true)),
    ],
  };
}
