/**
 * La jauge d'avancement : une piste et un remplissage de `--texte-marque` (`langage.css`), sous `role="progressbar"`.
 *
 * `valeur` va de 0 à 1 et fixe `aria-valuenow` et la largeur du remplissage ; hors de cet intervalle, elle est ramenée à la borne.
 * `null` donne le mode indéterminé : pas d'`aria-valuenow`, le remplissage va et vient sur la piste (`.indeterminee`). Le nom
 * accessible vient de l'appelant : le socle ne dit rien au designer.
 */
export interface DescriptionDeJauge {
  /** La part faite, de 0 à 1 ; `null` quand l'avancement est inconnu. */
  readonly valeur: number | null;
  readonly nomAccessible: string;
}

export function creerJauge({ valeur, nomAccessible }: DescriptionDeJauge): HTMLElement {
  const jauge = document.createElement('div');
  jauge.className = 'jauge';
  jauge.setAttribute('role', 'progressbar');
  jauge.setAttribute('aria-label', nomAccessible);
  jauge.setAttribute('aria-valuemin', '0');
  jauge.setAttribute('aria-valuemax', '1');
  const remplissage = document.createElement('div');
  remplissage.className = 'jauge-remplissage';
  if (valeur === null) {
    jauge.classList.add('indeterminee');
  } else {
    const bornee = Math.min(1, Math.max(0, valeur));
    jauge.setAttribute('aria-valuenow', String(bornee));
    remplissage.style.width = `${bornee * 100}%`;
  }
  jauge.append(remplissage);
  return jauge;
}
