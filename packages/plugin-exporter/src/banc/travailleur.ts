/** Le Worker du banc exécute les calculs communs et ne rend que leurs empreintes. */
import { rehydraterLInstantane } from '../tokens/instantane';
import { creerCalculsTokens } from './calculTokens';
import { FROID_D_UN_CALCUL_LOURD_MS, maintenant, statistiques, type Mesure } from './mesures';

export type RequeteDuBanc = { demande: number; texte: string; envoyeA: number };
export type ReponseDuBanc = { type: 'resultat'; demande: number; recuA: number; envoyeA: number;
  rehydratationMs: number; etapes: Record<string, Mesure>; sorties: readonly (string | undefined)[] };

/** Un froid sous le seuil commun au sandbox autorise un seul chaud par étape. */
export function mesurerDansLeTravailleur(requete: RequeteDuBanc): ReponseDuBanc {
  const recuA = Date.now();
  const debut = maintenant();
  const lecture = rehydraterLInstantane(JSON.parse(requete.texte));
  const rehydratationMs = maintenant() - debut;
  const plan = creerCalculsTokens(lecture);
  const etapes: Record<string, Mesure> = {};
  for (const calcul of plan.calculs) {
    const passages: (number | null)[] = [];
    for (let i = 0; i < 2; i++) {
      const depart = maintenant();
      try {
        const valeur = calcul.calculer();
        passages.push(maintenant() - depart);
        calcul.retenir(valeur);
      } catch { passages[i] = null; }
      if (i === 0 && passages[0] !== null && passages[0] >= FROID_D_UN_CALCUL_LOURD_MS) break;
    }
    etapes[calcul.etape] = { ...statistiques(passages), erreurs: passages.filter(p => p === null).length };
  }
  return { type: 'resultat', demande: requete.demande, recuA, rehydratationMs, etapes, sorties: plan.sorties(), envoyeA: Date.now() };
}
