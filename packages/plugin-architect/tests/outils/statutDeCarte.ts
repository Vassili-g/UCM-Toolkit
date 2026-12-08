/** Le geste d'une carte à faire, puis sa conséquence après un point, en texte : ce que les tests lisaient avant la carte commune (P43, lot 4.1). */
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';

import type { CarteDAFaire } from '../../src/ui/ignores/modele';

export function statutDe(carte: Pick<CarteDAFaire, 'geste' | 'consequence'>): string | null {
  const geste = carte.geste ?? [];
  const consequence = carte.consequence ?? [];
  const morceaux = [...geste, ...(geste.length > 0 && consequence.length > 0 ? [{ texte: '. ' }] : []), ...consequence];
  return morceaux.length === 0 ? null : aplatirLesMorceaux(morceaux);
}
