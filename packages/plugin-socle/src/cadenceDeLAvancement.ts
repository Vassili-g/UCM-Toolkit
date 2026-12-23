/**
 * La cadence des avancements qu'une lecture du sandbox envoie à l'interface : l'écran redessine chacun d'eux, et une lecture en rend
 * un par variable. Le début et la fin d'une étape partent toujours ; entre les deux, un avancement au plus par `INTERVALLE_D_AVANCEMENT_MS`.
 */
export const INTERVALLE_D_AVANCEMENT_MS = 80;

export interface Avancement<Phase extends string> {
  readonly phase: Phase;
  readonly fait: number;
  readonly total: number;
}

export function cadencerLAvancement<Phase extends string>(envoyer: (avancement: Avancement<Phase>) => void, horloge: () => number = Date.now): (avancement: Avancement<Phase>) => void {
  let phase: Phase | null = null;
  let envoye = 0;
  return (avancement) => {
    const maintenant = horloge();
    if (avancement.phase === phase && avancement.fait < avancement.total && maintenant - envoye < INTERVALLE_D_AVANCEMENT_MS) return;
    phase = avancement.phase;
    envoye = maintenant;
    envoyer(avancement);
  };
}
