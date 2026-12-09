/**
 * La ligne du sceau de validation (P34) sous le résumé du panneau d'analyse : validé pour l'export, ou pourquoi le sceau n'est pas posé.
 * Le sandbox compte les constats ouverts ; l'interface ne recalcule pas la règle. Sans message `sceau`, aucune ligne.
 */
import type { TypeDAlerte } from 'ucm-plugin-socle/src/ui/Alerte';

import type { MessageDuSceau } from '../../messages/sceau';
import { TEXTES } from '../textes';

const T = TEXTES.panneauDesConstats.sceau;

export interface LigneDuSceau {
  readonly type: TypeDAlerte;
  readonly texte: string;
}

export function ligneDuSceau(message: MessageDuSceau): LigneDuSceau {
  if (message.etat !== 'non-pose') return { type: 'tenu', texte: T.valide };
  switch (message.raison) {
    case 'constats-ouverts': return { type: 'verifier', texte: T.constatsOuverts(message.ouverts) };
    case 'analyse-partielle': return { type: 'verifier', texte: T.analysePartielle };
    case 'lecture-echouee': return { type: 'verifier', texte: T.lectureEchouee };
    case 'ecriture-refusee': return { type: 'verifier', texte: T.ecritureRefusee };
  }
}
