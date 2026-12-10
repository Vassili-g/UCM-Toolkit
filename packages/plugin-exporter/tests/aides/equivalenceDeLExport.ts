/** Le tirage du banc est commun aux tests de la garde et de la résolution D2. */
export * from '../../src/tokens/garde';

import { cocherUneCollection, cocherUnMode, cocherUnDossier, cocherUneExtension, cocherUneLibrary } from "../../src/tokens/choix";
import type { EtatDuChoix } from "../../src/tokens/choix";
import type { ReleveDesCollections } from "../../src/tokens/collections";

/**
 * Une combinaison tirée au sort : chaque famille d'exclusion, des collections aux libraries, ensemble. Une combinaison sur
 * deux est légère : sans elle, presque tous les tirages perdraient un mode et le test n'éprouverait pas les exports sans constat.
 */
export function tiree(b: { releve: ReleveDesCollections; depart: EtatDuChoix }, hasard: () => number): EtatDuChoix {
  const { releve } = b;
  const poids = hasard() < 0.5 ? 0.15 : 1;
  let etat = b.depart;
  for (const collection of releve.collections) {
    if (hasard() < 0.15 * poids) etat = cocherUneCollection(etat, collection.id, false);
    for (const mode of collection.modes.filter(({ modeId }) => modeId !== collection.modeParDefaut)) {
      if (hasard() < 0.3 * poids) etat = cocherUnMode(etat, collection.id, mode.name, false, releve);
    }
    for (const dossier of collection.dossiers) {
      if (hasard() < 0.12 * poids) etat = cocherUnDossier(etat, collection.id, dossier.segment, false);
    }
    const rangees = (liste: typeof collection.extensions): string[] => liste.flatMap((rangee) => [rangee.nom, ...rangees(rangee.descendantes)]);
    for (const rangee of rangees(collection.extensions)) {
      if (hasard() < 0.2 * poids) etat = cocherUneExtension(etat, collection.id, rangee, false, releve);
    }
  }
  for (const { key } of etat.libraries) etat = cocherUneLibrary(etat, key, hasard() < 0.5);
  return etat;
}
