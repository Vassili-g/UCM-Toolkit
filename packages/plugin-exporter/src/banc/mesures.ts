/** Durées du banc en millisecondes. Les résultats et les messages d'erreur ne quittent jamais le calcul. */
export type Statistiques = { froid: number | null; mediane: number | null; minimum: number | null; maximum: number | null; passages: number };
export type Mesure = Statistiques & { erreurs: number };

/** Le premier passage reste séparé, même s'il échoue. Les passages échoués sont absents des statistiques. */
export function statistiques(passages: readonly (number | null)[]): Statistiques {
  const chauds = passages.slice(1).filter((n): n is number => n !== null).sort((a, b) => a - b);
  const milieu = Math.floor(chauds.length / 2);
  return {
    froid: passages[0] ?? null,
    mediane: chauds.length ? (chauds.length % 2 ? chauds[milieu] : (chauds[milieu - 1] + chauds[milieu]) / 2) : null,
    minimum: chauds[0] ?? null, maximum: chauds[chauds.length - 1] ?? null, passages: chauds.length,
  };
}

/** Figma n'expose pas toujours performance.now dans son sandbox. */
export const maintenant = (): number => typeof performance !== 'undefined' ? performance.now() : Date.now();
export const ceder = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Passages de chaque mesure dans Figma, le froid compris : sur le fichier du client, six passages figeaient Figma une dizaine de minutes. */
export const PASSAGES_DANS_FIGMA = 4;

/**
 * Un froid plus long arrête la mesure à ce seul passage : sur le fichier du client, quatre passages de chaque
 * calcul lourd figeaient Figma plus de quinze minutes, et le froid d'un calcul lourd diffère de moins de 10 %
 * des passages chauds (banc Node du relevé réel).
 */
export const FROID_D_UN_CALCUL_LOURD_MS = 2000;

/** Chaque passage cède avant son calcul. Le compteur synchrone exclut l'attente des API asynchrones. */
export function creerMesures(horloge = maintenant, pause = ceder) {
  let plusLongueMs = 0;
  let plusDe50Ms = 0;
  function observer(duree: number): void {
    plusLongueMs = Math.max(plusLongueMs, duree);
    if (duree > 50) plusDe50Ms++;
  }
  async function mesurer<T>(calcul: () => T | Promise<T>, recevoir?: (resultat: T) => void): Promise<Mesure> {
    const passages: (number | null)[] = [];
    for (let i = 0; i < PASSAGES_DANS_FIGMA; i++) {
      await pause();
      const debut = horloge();
      let finSynchrone: number | undefined;
      try {
        const enCours = calcul();
        finSynchrone = horloge();
        const resultat = await enCours;
        const duree = horloge() - debut;
        recevoir?.(resultat);
        passages.push(duree);
      } catch {
        passages.push(null);
      } finally {
        observer((finSynchrone ?? horloge()) - debut);
      }
      const froid = passages[0];
      if (i === 0 && froid != null && froid > FROID_D_UN_CALCUL_LOURD_MS) break;
    }
    return { ...statistiques(passages), erreurs: passages.filter((n) => n === null).length };
  }
  return { mesurer, taches: () => ({ plusLongueMs, plusDe50Ms }) };
}

/** Même convention pour Node et QuickJS, sans boucle asynchrone dans la machine virtuelle. */
export function mesurerSynchrone<T>(calcul: () => T, recevoir?: (valeur: T) => void): Mesure {
  const passages: (number | null)[] = [];
  for (let i = 0; i < 6; i++) {
    const debut = maintenant();
    try { const valeur = calcul(); const duree = maintenant() - debut; recevoir?.(valeur); passages.push(duree); }
    catch { passages.push(null); }
  }
  return { ...statistiques(passages), erreurs: passages.filter((n) => n === null).length };
}
