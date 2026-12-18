/**
 * La ligne du sceau de validation (P34) sous le résumé du panneau d'analyse : validé pour l'export, ou pourquoi le sceau n'est pas posé.
 * Le sandbox dit si le sceau est posé et pourquoi ; le nombre de points ouverts est celui du panneau (`pointsDeLAnalyse`), jamais le nombre
 * de constats ni celui du message. Sans message `sceau`, aucune ligne.
 */
import type { TypeDAlerte } from 'ucm-plugin-socle/src/ui/Alerte';

import type { MessageDuSceau } from '../../messages/sceau';
import { TEXTES } from '../textes';

const T = TEXTES.panneauDesConstats.sceau;

export interface LigneDuSceau {
  readonly type: TypeDAlerte;
  readonly texte: string;
}

/** `points` : le nombre de points ouverts du panneau, que seul `constats-ouverts` dit. Un panneau sans point (état que le sandbox ne produit pas) laisse le nombre du message. */
export function ligneDuSceau(message: MessageDuSceau, points: number): LigneDuSceau {
  if (message.etat !== 'non-pose') return { type: 'tenu', texte: T.valide };
  switch (message.raison) {
    case 'constats-ouverts': return { type: 'verifier', texte: T.pointsOuverts(points > 0 ? points : message.ouverts) };
    case 'analyse-partielle': return { type: 'verifier', texte: T.analysePartielle };
    case 'lecture-echouee': return { type: 'verifier', texte: T.lectureEchouee };
    case 'ecriture-refusee': return { type: 'verifier', texte: T.ecritureRefusee };
  }
}
