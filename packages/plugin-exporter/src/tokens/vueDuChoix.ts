/**
 * Ce que le choix change sur les cartes : le nombre de variables de chaque library que les valeurs exportées atteignent, les conflits
 * de publication de chaque porteur et les cibles de library illisibles que ces valeurs atteignent (M15). Le sandbox le recalcule à
 * chaque choix, avec la lecture que l'interface n'a pas.
 */
import { releverLesCollections } from './collections';
import type { ConstatDeCollection } from './collections';
import { conflitsDePublication, perimetreDeLExport } from './exportTokens';
import type { ConflitDePublication, LectureDesVariables } from './exportTokens';
import type { EtatDuChoix } from './choix';

export type VueDuChoix = {
  libraries: { key: string; nombreDeVariables: number }[];
  conflits: ConflitDePublication[];
  /** Les constats bloquants : une cible de library illisible atteinte depuis une variable exportée. Une cible que seule une collection exclue atteint n'y figure pas. */
  blocages: ConstatDeCollection[];
};

export function vueDuChoix(lecture: LectureDesVariables, choix: EtatDuChoix): VueDuChoix {
  const exportees = new Set(perimetreDeLExport(lecture, choix).variables.map(({ id }) => id));
  const releve = releverLesCollections(lecture, exportees);
  return {
    libraries: releve.libraries.map(({ key, nombreDeVariables }) => ({ key, nombreDeVariables })),
    conflits: conflitsDePublication(lecture, choix),
    blocages: releve.constats.filter(({ bloquant }) => bloquant),
  };
}
