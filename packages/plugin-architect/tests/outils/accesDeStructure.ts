/** Les accès de `lire-structure` pour un test : aucun catalogue, aucun réglage, aucune écriture, sauf ce que `plus` remplace. */
import type { Acces } from '../../src/sandbox/structure';

export function accesDeStructure(plus: Partial<Acces>): Acces {
  return {
    catalogue: async () => null,
    reglages: async () => ({ ecriture: null, cles: [] }),
    ecrire: async () => ({ ecrites: [], sautees: [], sansAnnulation: [] }),
    rangement: () => { throw new Error('inutile'); },
    ...plus,
  };
}
