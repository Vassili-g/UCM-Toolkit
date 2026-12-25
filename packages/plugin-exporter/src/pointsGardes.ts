/** Relit les décisions du designer sans retirer les diagnostics du contrat publié. */
import { constatsGardablesDuMoteur, type PointsEtPertesDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { lireLesGardes, type PortDeLectureDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';

export interface PointGardeDansLaDemande {
  readonly phrase: string;
  readonly titre: string;
  readonly impact: string;
}

/** Relit les marques à chaque préparation de l’artefact, même si l’analyse est déjà en mémoire. */
export function pointsGardesDuMoteur(moteur: PointsEtPertesDuMoteur, root: PortDeLectureDesIgnores['root']) {
  const gardes = new Set(lireLesGardes({ root }));
  const { points, pertes } = constatsGardablesDuMoteur(moteur);
  return [...points, ...pertes].flatMap(({ id, phrase, point }) => gardes.has(id) && point
    ? [{ id, phrase, titre: point.titre, impact: point.impact }] : []);
}
