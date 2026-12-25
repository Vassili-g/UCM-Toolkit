/**
 * Ce que le choix change sur les cartes : le nombre de variables de chaque library que les valeurs exportées atteignent, les conflits
 * de publication de chaque porteur et les cibles de library illisibles que ces valeurs atteignent (M15). Le sandbox le recalcule à
 * chaque choix, avec la lecture que l'interface n'a pas.
 */
import { releverLesCollections } from './collections';
import type { ConstatDeCollection } from './collections';
import { aliasCites, conflitsDePublication, perimetreDeLExport } from './exportTokens';
import type { ConflitDePublication, LectureDesVariables } from './exportTokens';
import type { EtatDuChoix } from './choix';
import { stylesChoisis, type SorteDeStyles } from './choix';
import { aliasDesStyles, stylesAConstruire } from './stylesComposes';

export type VueDuChoix = {
  styles?: { sorte: SorteDeStyles; collectionsNonPubliees: string[] }[];
  libraries: { key: string; nombreDeVariables: number }[];
  conflits: ConflitDePublication[];
  /** Les constats bloquants : une cible de library illisible atteinte depuis une variable exportée. Une cible que seule une collection exclue atteint n'y figure pas. */
  blocages: ConstatDeCollection[];
};

export function vueDuChoix(lecture: LectureDesVariables, choix: EtatDuChoix): VueDuChoix {
  const perimetre = perimetreDeLExport(lecture, choix);
  const releve = releverLesCollections(lecture, new Set(perimetre.variables.map(({ id }) => id)), {
    collections: perimetre.collections,
    styles: stylesChoisis(lecture, choix),
    cochees: new Set(choix.libraries.filter(({ exportee }) => exportee).map(({ key }) => key)),
  });
  return {
    ...(choix.styles?.length ? { styles: dependancesDesStyles(lecture, choix) } : {}),
    libraries: releve.libraries.map(({ key, nombreDeVariables }) => ({ key, nombreDeVariables })),
    conflits: conflitsDePublication(lecture, choix),
    blocages: releve.constats.filter(({ bloquant }) => bloquant),
  };
}

/** Une collection n'est mentionnée que si un champ choisi atteint une de ses variables. */
function dependancesDesStyles(lecture: LectureDesVariables, choix: EtatDuChoix): NonNullable<VueDuChoix['styles']> {
  const styles = stylesChoisis(lecture, choix);
  const variables = new Map([...lecture.variables, ...lecture.variablesDistantes].map(v => [v.id, v]));
  return stylesAConstruire(styles).map(([sorte]) => {
    const source = { stylesDeTexte: sorte === 'typography' ? styles.stylesDeTexte : [],
      stylesDEffet: sorte === 'shadow' ? styles.stylesDEffet : [], stylesDePeinture: sorte === 'gradient' ? styles.stylesDePeinture : [] };
    const aLire = aliasDesStyles(source).map(a => a.id);
    const lues = new Set<string>();
    const collections = new Set<string>();
    while (aLire.length) {
      const id = aLire.pop()!;
      if (lues.has(id)) continue;
      lues.add(id);
      const variable = variables.get(id);
      if (!variable) continue;
      collections.add(variable.variableCollectionId);
      for (const valeur of Object.values(variable.valuesByMode)) aLire.push(...aliasCites(valeur).map(a => a.id));
    }
    return { sorte, collectionsNonPubliees: choix.collections.filter(c => !c.exportee && collections.has(c.id)).map(c => c.nom) };
  });
}
