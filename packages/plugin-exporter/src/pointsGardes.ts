/** Relit les décisions du designer sans retirer les diagnostics du contrat publié. */
import { constatsIdentifiesDuMoteur, type PointsDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { lireLesGardes, type PortDeLectureDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';

export interface PointGardeDansLaDemande {
  readonly phrase: string;
  readonly titre: string;
  readonly impact: string;
}

/** Relit les marques à chaque préparation de l’artefact, même si l’analyse est déjà en mémoire. */
export function pointsGardesDuMoteur(moteur: PointsDuMoteur, root: PortDeLectureDesIgnores['root']) {
  const gardes = new Set(lireLesGardes({ root }));
  return constatsIdentifiesDuMoteur(moteur).flatMap(({ id, phrase, point }) => gardes.has(id) && point
    ? [{ id, phrase, titre: point.titre, impact: point.impact }] : []);
}
