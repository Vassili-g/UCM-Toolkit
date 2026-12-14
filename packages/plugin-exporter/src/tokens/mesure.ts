/** Trace du mode Tokens, indépendante de la mesure globale d'une analyse de composant. */
import type { LectureDesVariables } from './exportTokens';
import type { MesureDuCalculDeTokens, RequeteDeTokens } from '../messages';

/** Figma n'expose pas toujours performance.now dans son sandbox. */
const maintenant = (): number => typeof performance !== 'undefined' ? performance.now() : Date.now();

/** Les durées de transport et de calcul, sans donnée du document. La première requête porte l'attente du démarrage. */
export function mesureDuWorker(requete: RequeteDeTokens['type'], generation: number, mesure: MesureDuCalculDeTokens) {
  return { voie: 'worker', requete, generation, etapes: {
    demarrage: mesure.demarrage ? Math.max(0, mesure.travailleurRecuA - mesure.recuA) : 0,
    attente: Math.max(0, mesure.calculDebutA - (mesure.demarrage ? mesure.travailleurRecuA : mesure.recuA)),
    calcul: Math.max(0, mesure.calculFinA - mesure.calculDebutA),
    retour: Math.max(0, Date.now() - mesure.calculFinA),
  } };
}

export type Declencheur = 'ouverture' | 'case' | 'actualiser' | 'publier' | 'telecharger';
type Etape = 'lireLesVariables' | 'lireLesStyles' | 'instantane' | 'vueDuChoix' | 'construireLeContenu' | 'verifierLExport';

/** Une trace appartient à un déclencheur, même quand les lectures attendent Figma en parallèle. */
export function ouvrirMesureTokens(declencheur: Declencheur) {
  const etapes: Record<Etape, number> = { lireLesVariables: 0, lireLesStyles: 0, instantane: 0, vueDuChoix: 0, construireLeContenu: 0, verifierLExport: 0 };
  function mesurer<T>(etape: Etape, calcul: () => T): T {
    const debut = maintenant();
    try { return calcul(); } finally { etapes[etape] += maintenant() - debut; }
  }
  async function attendre<T>(etape: Etape, calcul: () => Promise<T>): Promise<T> {
    const debut = maintenant();
    try { return await calcul(); } finally { etapes[etape] += maintenant() - debut; }
  }
  return { mesurer, attendre, fermer(lecture: LectureDesVariables | null): void {
    console.log('[ucm:mesure-tokens]', JSON.stringify({ voie: 'sandbox', declencheur, etapes,
      variables: lecture ? lecture.variables.length + lecture.variablesDistantes.length : 0,
      collections: lecture ? lecture.collections.length + lecture.collectionsDistantes.length : 0,
      modes: lecture ? [...lecture.collections, ...lecture.collectionsDistantes].reduce((n, c) => n + c.modes.length, 0) : 0,
    }));
  } };
}
