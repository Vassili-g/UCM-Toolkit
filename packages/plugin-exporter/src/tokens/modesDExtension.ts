/** Le mode de la collection racine que surcharge un mode de collection étendue. */

/**
 * Un mode d'extension désigne le mode de sa parente, qui peut être lui-même un mode d'extension : la remontée s'arrête au mode de
 * `racine`. Elle rend `undefined` quand `racine` ne porte plus ce mode, ce qui arrive quand le choix du designer l'écarte.
 */
export function remonteeVersLaRacine(racine: VariableCollection, etendues: readonly ExtendedVariableCollection[]): (modeId: string) => string | undefined {
  const deLaRacine = new Set(racine.modes.map(({ modeId }) => modeId));
  const parentDuMode = new Map<string, string>();
  for (const collection of etendues) for (const mode of collection.modes) parentDuMode.set(mode.modeId, mode.parentModeId);
  return (modeId) => {
    const vus = new Set<string>();
    let courant = modeId;
    while (!deLaRacine.has(courant) && parentDuMode.has(courant) && !vus.has(courant)) {
      vus.add(courant);
      courant = parentDuMode.get(courant) as string;
    }
    return deLaRacine.has(courant) ? courant : undefined;
  };
}
