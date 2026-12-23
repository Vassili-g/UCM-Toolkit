/**
 * La trace de l'ouverture d'un plugin : une ligne `[ucm:demarrage]` dans la console, avec le temps écoulé depuis le lancement du code
 * à chaque étape. Elle ne porte aucune donnée du document. Le chargement du code par Figma la précède et n'y figure pas.
 */
export interface TraceDuDemarrage {
  /** Range le temps de l'étape. Le premier passage compte, les suivants n'ont pas d'effet. */
  noter(etape: string): void;
  /** Écrit la ligne une seule fois. */
  ecrire(): void;
}

export function ouvrirLaTraceDuDemarrage(plugin: string, horloge: () => number = Date.now): TraceDuDemarrage {
  const lancement = horloge();
  const etapesMs: Record<string, number> = {};
  let ecrite = false;
  return {
    noter(etape) { etapesMs[etape] ??= horloge() - lancement; },
    ecrire() {
      if (ecrite) return;
      ecrite = true;
      console.log('[ucm:demarrage]', JSON.stringify({ plugin, etapesMs }));
    },
  };
}
