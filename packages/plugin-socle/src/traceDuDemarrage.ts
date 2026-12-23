/**
 * La trace de l'ouverture d'un plugin : une ligne `[ucm:demarrage]` dans la console, avec le temps écoulé depuis le lancement du code
 * à chaque étape. Elle ne porte aucune donnée du document. Le chargement du code par Figma la précède et n'y figure pas.
 */
export interface TraceDuDemarrage {
  /** Range le temps de l'étape. Le premier passage compte, les suivants n'ont pas d'effet. La dernière étape attendue écrit la ligne. */
  noter(etape: string): void;
  /** Ajoute une étape à celles que la ligne attend. */
  attendre(etape: string): void;
}

/** L'étape que chaque plugin attend : l'écran de chargement a cédé à la première vue. */
export const PREMIERE_VUE = 'premiereVue';

export function ouvrirLaTraceDuDemarrage(plugin: string, horloge: () => number = Date.now): TraceDuDemarrage {
  const lancement = horloge();
  const etapesMs: Record<string, number> = {};
  const attendues = new Set([PREMIERE_VUE]);
  let ecrite = false;
  return {
    attendre(etape) { if (!(etape in etapesMs)) attendues.add(etape); },
    noter(etape) {
      if (ecrite) return;
      etapesMs[etape] ??= horloge() - lancement;
      attendues.delete(etape);
      if (attendues.size > 0) return;
      ecrite = true;
      console.log('[ucm:demarrage]', JSON.stringify({ plugin, etapesMs }));
    },
  };
}
