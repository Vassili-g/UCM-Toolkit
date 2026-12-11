/** Trace du mode Tokens, indépendante de la mesure globale d'une analyse de composant. */
import type { LectureDesVariables } from './exportTokens';
import { maintenant } from '../banc/mesures';

export type Declencheur = 'ouverture' | 'case' | 'actualiser' | 'publier' | 'telecharger';
type Etape = 'lireLesVariables' | 'instantane' | 'vueDuChoix' | 'construireLeContenu' | 'verifierLExport';

/** Une trace appartient à un déclencheur, même quand les lectures attendent Figma en parallèle. */
export function ouvrirMesureTokens(declencheur: Declencheur) {
  const etapes: Record<Etape, number> = { lireLesVariables: 0, instantane: 0, vueDuChoix: 0, construireLeContenu: 0, verifierLExport: 0 };
  function mesurer<T>(etape: Etape, calcul: () => T): T {
    const debut = maintenant();
    try { return calcul(); } finally { etapes[etape] += maintenant() - debut; }
  }
  async function attendre<T>(etape: Etape, calcul: () => Promise<T>): Promise<T> {
    const debut = maintenant();
    try { return await calcul(); } finally { etapes[etape] += maintenant() - debut; }
  }
  return { mesurer, attendre, fermer(lecture: LectureDesVariables | null): void {
    console.log('[ucm:mesure-tokens]', JSON.stringify({ declencheur, etapes,
      variables: lecture ? lecture.variables.length + lecture.variablesDistantes.length : 0,
      collections: lecture ? lecture.collections.length + lecture.collectionsDistantes.length : 0,
      modes: lecture ? [...lecture.collections, ...lecture.collectionsDistantes].reduce((n, c) => n + c.modes.length, 0) : 0,
    }));
  } };
}
